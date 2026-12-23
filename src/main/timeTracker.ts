// Time tracking in the main process: samples the front app once a second, runs the rules in
// core/timeTracking, and saves sessions to the activity store.
import { powerMonitor } from 'electron';
import { basename } from 'node:path';
import {
  initialTracker,
  MAX_GAP_MS,
  SAMPLE_MS,
  stopTracking,
  track,
  type Session,
  type TrackerState,
} from '../core/timeTracking';
import type { Platform } from '../platform';
import type { IdleMinutes, TimeState, TimeStatus } from '../shared/ipc';
import type { ActivityStore } from './activityStore';
import { log } from './log';

/** How often the session still running is written, so a crash loses at most this much. */
const SAVE_OPEN_MS = 15_000;

/** "chrome.exe" → "Chrome", for programs without a display name. */
export function nameFromPath(path: string): string {
  const stem = basename(path).replace(/\.exe$/i, '');
  return stem.charAt(0).toUpperCase() + stem.slice(1);
}

export class TimeTracker {
  private state: TrackerState = initialTracker;
  private timer: NodeJS.Timeout | undefined;
  private enabled = false;
  private status: TimeStatus = 'off';
  /** The saved row of the session still running, if it has been written yet. */
  private openRow: { row: number; app: string; start: number } | null = null;
  private lastSave = 0;
  private notifiedApp: string | null = null;
  private readonly names = new Map<string, string>();

  constructor(
    private readonly platform: Platform,
    private readonly store: ActivityStore,
    private idleMinutes: IdleMinutes,
    private readonly onChange: () => void,
  ) {
    // Sleep: end what's running now rather than when the computer wakes.
    powerMonitor.on('suspend', this.pause);
  }

  get snapshot(): TimeState {
    const current = this.state.open ? this.displayName(this.state.open.app) : null;
    return {
      enabled: this.enabled,
      idleMinutes: this.idleMinutes,
      status: this.status,
      current: this.status === 'counting' ? current : null,
      available: this.platform.name === 'windows',
    };
  }

  /** The name the store saves for a program. MySpace itself shows as MySpace, also in development. */
  displayName(path: string): string {
    const known = this.names.get(path);
    if (known) return known;
    const name = path === process.execPath ? 'MySpace' : (this.platform.appDisplayName(path) ?? nameFromPath(path));
    this.names.set(path, name);
    return name;
  }

  setEnabled(enabled: boolean): void {
    if (enabled === this.enabled) return;
    this.enabled = enabled;
    if (enabled) {
      this.timer = setInterval(() => this.sample(), SAMPLE_MS);
      this.sample();
      log.info(`time tracking on (idle after ${this.idleMinutes} min)`);
    } else {
      clearInterval(this.timer);
      this.timer = undefined;
      this.pause();
      log.info('time tracking off');
    }
    this.setStatus(enabled ? this.status : 'off');
  }

  setIdleMinutes(minutes: IdleMinutes): void {
    this.idleMinutes = minutes;
  }

  /** Writes the session still running, so reports include it up to now. */
  saveOpen(): void {
    const open = this.state.open;
    if (!open || open.end <= open.start) return;
    if (this.openRow && this.openRow.app === open.app && this.openRow.start === open.start) {
      this.store.extend(this.openRow.row, open.end);
    } else {
      this.openRow = { row: this.store.insert(open), app: open.app, start: open.start };
    }
    this.lastSave = Date.now();
  }

  /** After the history is cleared: forget the rows that no longer exist and start counting afresh. */
  restart(): void {
    this.state = initialTracker;
    this.openRow = null;
  }

  dispose(): void {
    powerMonitor.off('suspend', this.pause);
    this.setEnabled(false);
  }

  private pause = (): void => {
    this.save(stopTracking(this.state).closed);
    this.state = initialTracker;
  };

  private sample(): void {
    let app: string | null = null;
    try {
      app = this.platform.frontApp()?.path ?? null;
    } catch (e) {
      log.warn(`could not read the front app: ${String(e)}`);
    }
    const idleSeconds = powerMonitor.getSystemIdleTime();
    const locked = powerMonitor.getSystemIdleState(1) === 'locked';
    const fullScreen = app !== null && this.platform.fullScreenActive();

    const step = track(
      this.state,
      { at: Date.now(), app, idleSeconds, locked, fullScreen },
      { idleMs: this.idleMinutes * 60_000, maxGapMs: MAX_GAP_MS },
    );
    this.state = step.state;
    this.save(step.closed);
    if (Date.now() - this.lastSave >= SAVE_OPEN_MS) this.saveOpen();

    // Tell the UI only when something it shows changes: the status or the app being timed.
    const status: TimeStatus = this.state.open ? 'counting' : app ? 'away' : 'paused';
    const current = this.state.open?.app ?? null;
    if (status !== this.status || current !== this.notifiedApp) {
      this.notifiedApp = current;
      this.setStatus(status);
    }
  }

  private save(closed: Session[]): void {
    for (const session of closed) {
      const row = this.openRow;
      if (row && row.app === session.app && row.start === session.start) {
        this.store.extend(row.row, session.end);
        this.openRow = null;
      } else {
        this.store.insert(session);
      }
    }
  }

  private setStatus(status: TimeStatus): void {
    this.status = status;
    this.onChange();
  }
}
