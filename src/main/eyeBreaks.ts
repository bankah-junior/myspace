// Eye breaks in the main process: feeds the rules in core/eyeBreaks once a second with idle time,
// the lock screen, full-screen apps and calls; shows and hides the reminder; records each outcome.
import { powerMonitor } from 'electron';
import {
  breakNow,
  canSnooze,
  initialEyes,
  pauseForMeeting,
  REST_MS,
  resume,
  skip,
  snooze,
  step,
  untilBreakMs,
  type Busy,
  type EyeState,
  type EyeStep,
} from '../core/eyeBreaks';
import { localDays } from '../core/timeTracking';
import type { Platform } from '../platform';
import type { BreakStyle, EyeBreakAction, EyeBreakState } from '../shared/ipc';
import type { ActivityStore } from './activityStore';
import { BreakReminder } from './breakReminder';
import { log } from './log';

const TICK_MS = 1000;
/** Checking for calls reads the registry, so not every second. */
const CALL_CHECK_MS = 5000;
/** A longer gap between ticks means the computer slept: that time counts as away. */
const MAX_TICK_GAP_MS = 5000;

export class EyeBreaks {
  private state: EyeState = initialEyes;
  private enabled = false;
  private timer: NodeJS.Timeout | undefined;
  private lastTick = 0;
  private lockedSince = 0;
  private lastIdleMs = 0;
  private call = false;
  private lastCallCheck = 0;
  private readonly reminder: BreakReminder;
  /** Today's counts, read from the store when the day or the counts change. */
  private today: { day: string; counts: EyeBreakState['today'] } | null = null;

  constructor(
    private readonly platform: Platform,
    private readonly activity: ActivityStore,
    private style: BreakStyle,
    private readonly onChange: () => void,
  ) {
    this.reminder = new BreakReminder(platform);
  }

  get snapshot(): EyeBreakState {
    const s = this.state;
    const day = localDays.key(Date.now());
    if (this.today?.day !== day) this.today = { day, counts: this.activity.breaksOn(day) };
    const today = this.today.counts;
    return {
      enabled: this.enabled,
      style: this.style,
      phase: this.enabled ? s.phase : 'off',
      untilBreakMs: untilBreakMs(s),
      restMs: REST_MS,
      restLeftMs: s.restLeftMs,
      handsOn: s.phase === 'resting' && this.lastIdleMs < TICK_MS,
      heldFor: s.phase === 'held' ? s.heldFor : null,
      pausedUntil: s.phase === 'paused' ? s.pausedUntil : null,
      canSnooze: canSnooze(s),
      today,
    };
  }

  isReminder(contents: Electron.WebContents): boolean {
    return this.reminder.isReminder(contents);
  }

  setEnabled(enabled: boolean): void {
    if (enabled === this.enabled) return;
    this.enabled = enabled;
    clearInterval(this.timer);
    this.timer = undefined;
    this.state = initialEyes;
    this.reminder.hide();
    if (enabled) {
      this.lastTick = Date.now();
      this.timer = setInterval(() => this.tick(), TICK_MS);
    }
    log.info(`eye breaks ${enabled ? 'on' : 'off'}`);
    this.onChange();
  }

  setStyle(style: BreakStyle): void {
    this.style = style;
    // A reminder showing now switches to the new style.
    if (this.state.phase === 'resting' && this.reminder.showing) this.reminder.show(style);
  }

  act(action: EyeBreakAction): void {
    if (!this.enabled) return;
    const at = Date.now();
    switch (action) {
      case 'now':
        return this.apply(breakNow(this.state));
      case 'snooze':
        return this.apply(snooze(this.state));
      case 'skip':
        return this.apply(skip(this.state));
      case 'meeting':
        return this.apply(pauseForMeeting(this.state, at));
      case 'resume':
        return this.apply(resume(this.state));
    }
  }

  dispose(): void {
    clearInterval(this.timer);
    this.reminder.hide();
  }

  private busy(now: number): Busy {
    if (now - this.lastCallCheck >= CALL_CHECK_MS) {
      this.lastCallCheck = now;
      try {
        this.call = this.platform.callActive();
      } catch (e) {
        log.warn(`could not check for calls: ${String(e)}`);
        this.call = false;
      }
    }
    if (this.call) return 'call';
    // Once a break shows, only a call holds it: the full-screen pause is itself full screen.
    if (this.state.phase === 'resting') return null;
    return this.platform.fullScreenActive() ? 'fullscreen' : null;
  }

  private tick(): void {
    const now = Date.now();
    const elapsedMs = now - this.lastTick;
    this.lastTick = now;

    let idleMs = powerMonitor.getSystemIdleTime() * 1000;
    if (powerMonitor.getSystemIdleState(1) === 'locked') {
      if (!this.lockedSince) this.lockedSince = now;
      idleMs = Math.max(idleMs, now - this.lockedSince);
    } else {
      this.lockedSince = 0;
    }
    // Asleep in between: that was away time.
    if (elapsedMs > MAX_TICK_GAP_MS) idleMs = Math.max(idleMs, elapsedMs);
    this.lastIdleMs = idleMs;

    this.apply(step(this.state, { at: now, elapsedMs, idleMs, busy: this.busy(now) }));
    // The page and the reminder show live countdowns.
    this.onChange();
  }

  private apply({ state, event }: EyeStep): void {
    const was = this.state.phase;
    this.state = state;

    if (event === 'taken' || event === 'skipped' || event === 'snoozed') {
      this.activity.recordBreak(localDays.key(Date.now()), Date.now(), event);
      this.today = null;
      log.info(`eye break ${event}`);
    }
    if (event === 'due') this.reminder.show(this.style);
    else if (was === 'resting' && state.phase !== 'resting') this.reminder.hide(event === 'taken');

    if (event) this.onChange();
  }
}
