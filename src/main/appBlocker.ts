// App blocking in the main process (F2): while apps are blocked (a session started by hand, or a
// schedule), minimises any blocked app that comes to the front, with a short notice. Nothing is
// closed. A schedule may block only particular apps; a session blocks the whole list.
import { basename } from 'node:path';
import { isBlocked, type BlockContext } from '../core/focusSessions';
import type { FrontApp, Platform } from '../platform';
import type { AppBlockingState, AppRules, FocusStatus, Session, SessionMinutes } from '../shared/ipc';
import { BlockNotice } from './blockNotice';
import { FocusTimer } from './focusTimer';
import { log } from './log';

/** How often the app in front is checked while blocking. */
const CHECK_MS = 300;
/** How often every open window is checked, for blocked apps visible but not in front. */
const SWEEP_MS = 2000;
/** The same app blocked again this soon shows no new notice. */
const NOTICE_AGAIN_MS = 4000;

export class AppBlocker {
  private rules: AppRules;
  private readonly timer: FocusTimer;
  private status: FocusStatus;
  private checkTimer: NodeJS.Timeout | undefined;
  private blockedCount = 0;
  private lastBlocked: string | null = null;
  private lastNotice = { path: '', at: 0 };
  private lastSweep = 0;
  private readonly notice = new BlockNotice();
  private readonly ctx: BlockContext;

  constructor(
    private readonly platform: Platform,
    rules: AppRules,
    saved: Session | null,
    private readonly nameOf: (path: string) => string,
    /** Called whenever the state changes; `persist` is the hand-started session to keep, if any. */
    private readonly onChange: (persist: Session | null) => void,
  ) {
    this.rules = rules;
    this.ctx = { selfPath: process.execPath, systemRoot: process.env['SystemRoot'] ?? null };
    this.timer = new FocusTimer('apps', rules.schedules, saved, (status) => this.statusChanged(status));
    this.status = { ...this.timer.status, active: false };
  }

  /** Starts checking; call once whoever listens to `onChange` is ready. */
  begin(): void {
    this.timer.begin();
  }

  get available(): boolean {
    return this.platform.name === 'windows';
  }

  get snapshot(): AppBlockingState {
    return {
      ...this.rules,
      ...this.timer.status,
      available: this.available,
      blockedCount: this.blockedCount,
      lastBlocked: this.lastBlocked,
    };
  }

  get currentRules(): AppRules {
    return this.rules;
  }

  setRules(rules: AppRules): void {
    this.rules = rules;
    this.timer.setSchedules(rules.schedules);
    if (this.status.active) this.sweep();
    this.changed();
  }

  start(minutes: SessionMinutes): void {
    this.timer.start(minutes);
  }

  /** Ends app blocking now; a schedule's run stays off until that run would have ended. */
  end(): void {
    this.timer.end();
  }

  dispose(): void {
    this.timer.dispose();
    clearInterval(this.checkTimer);
    this.notice.dispose();
  }

  private statusChanged(status: FocusStatus): void {
    const wasActive = this.status.active;
    this.status = status;
    if (status.active && !wasActive) {
      this.blockedCount = 0;
      this.lastBlocked = null;
    }
    if (status.active && this.available) {
      this.checkTimer ??= setInterval(() => this.check(), CHECK_MS);
      this.sweep();
    } else if (!status.active) {
      if (wasActive) log.info(`apps: blocking off (${this.blockedCount} block(s))`);
      clearInterval(this.checkTimer);
      this.checkTimer = undefined;
      this.notice.hide();
    }
    this.changed();
  }

  private changed(): void {
    this.onChange(this.timer.persist);
  }

  private blocks(path: string): boolean {
    return isBlocked(path, this.rules, this.ctx, this.status.blocking);
  }

  /** Minimises every blocked app with a window showing: when blocking starts, then every few seconds,
   * for apps that open or restore without coming to the front. */
  private sweep(): void {
    if (!this.available) return;
    this.lastSweep = Date.now();
    for (const app of this.platform.openApps()) {
      if (this.blocks(app.path) && this.platform.minimizeApp(app) > 0) this.blocked(app.path, true);
    }
  }

  private check(): void {
    if (!this.status.active) return;
    if (Date.now() - this.lastSweep >= SWEEP_MS) this.sweep();
    let front: FrontApp | null;
    try {
      front = this.platform.frontApp();
    } catch (e) {
      log.warn(`could not read the app in front: ${String(e)}`);
      return;
    }
    if (!front || !this.blocks(front.path)) return;

    this.blocked(front.path, this.platform.minimizeApp(front) > 0);
  }

  private blocked(path: string, minimised: boolean): void {
    if (!this.status.active) return;
    const name = this.listedName(path) ?? this.nameOf(path) ?? basename(path);
    this.blockedCount++;
    this.lastBlocked = name;
    const now = Date.now();
    if (this.lastNotice.path !== path || now - this.lastNotice.at > NOTICE_AGAIN_MS) {
      // Particular apps from a schedule are on the block list, so the notice reads as block mode.
      const mode = this.status.blocking === 'all' ? this.rules.mode : 'block';
      this.notice.show({ name, until: this.status.until, mode, minimised });
      log.info(`blocked ${name}${minimised ? '' : " (couldn't minimise it)"}`);
      this.changed();
    }
    this.lastNotice = { path, at: now };
  }

  private listedName(path: string): string | null {
    const p = path.toLowerCase();
    return [...this.rules.blockList, ...this.rules.allowList].find((a) => a.path.toLowerCase() === p)?.name ?? null;
  }
}
