// App blocking in the main process (F2): runs focus sessions (by hand or from a schedule) and, during
// one, minimises any blocked app that comes to the front, with a short notice. Nothing is closed.
import { basename } from 'node:path';
import {
  dueSchedule,
  isBlocked,
  nextScheduleStart,
  sessionOver,
  startSession,
  type BlockContext,
} from '../core/focusSessions';
import type { FrontApp, Platform } from '../platform';
import type { BlockingState, BlockRules, Session, SessionMinutes } from '../shared/ipc';
import { BlockNotice } from './blockNotice';
import { log } from './log';
import type { SiteStatus } from './siteBlocker';

/** How often the app in front is checked during a session. */
const CHECK_MS = 300;
/** How often every open window is checked, for blocked apps visible but not in front. */
const SWEEP_MS = 2000;
/** How often schedules are checked. */
const SCHEDULE_MS = 5000;
/** The same app blocked again this soon shows no new notice. */
const NOTICE_AGAIN_MS = 4000;

export class AppBlocker {
  private rules: BlockRules;
  private session: Session | null = null;
  private readonly endedEarly = new Map<string, number>();
  private checkTimer: NodeJS.Timeout | undefined;
  private readonly scheduleTimer: NodeJS.Timeout;
  private blockedCount = 0;
  private lastBlocked: string | null = null;
  private lastNotice = { path: '', at: 0 };
  private lastSweep = 0;
  private readonly notice = new BlockNotice();
  private readonly ctx: BlockContext;
  /** Website blocking's state, shown with the session (set once the site blocker exists). */
  siteStatus: () => SiteStatus = () => ({ sitesAvailable: false, sitesUnavailableReason: null, sitesActive: false });

  constructor(
    private readonly platform: Platform,
    rules: BlockRules,
    saved: Session | null,
    private readonly nameOf: (path: string) => string,
    /** Called whenever the state changes; `persist` is the hand-started session to keep, if any. */
    private readonly onChange: (persist: Session | null) => void,
  ) {
    this.rules = rules;
    this.ctx = { selfPath: process.execPath, systemRoot: process.env['SystemRoot'] ?? null };
    if (saved && !sessionOver(saved, Date.now())) this.begin(saved, 'restored');
    this.scheduleTimer = setInterval(() => this.checkSchedules(), SCHEDULE_MS);
    this.checkSchedules();
  }

  get available(): boolean {
    return this.platform.name === 'windows';
  }

  get snapshot(): BlockingState {
    return {
      ...this.rules,
      available: this.available,
      session: this.session,
      nextScheduleAt: nextScheduleStart(this.rules.schedules, Date.now()),
      blockedCount: this.blockedCount,
      lastBlocked: this.lastBlocked,
      ...this.siteStatus(),
    };
  }

  get currentRules(): BlockRules {
    return this.rules;
  }

  setRules(rules: BlockRules): void {
    this.rules = rules;
    if (this.session) this.sweep();
    this.checkSchedules();
    this.changed();
  }

  start(minutes: SessionMinutes): void {
    if (this.session) throw new Error('a focus session is already running');
    this.begin(startSession(minutes, Date.now()), 'started');
  }

  /** Ends the session early. A schedule's session stays off until that schedule's window ends. */
  end(): void {
    const s = this.session;
    if (!s) return;
    if (s.scheduleId && s.endsAt) this.endedEarly.set(s.scheduleId, s.endsAt);
    this.finish('ended early');
  }

  dispose(): void {
    clearInterval(this.scheduleTimer);
    clearInterval(this.checkTimer);
    this.notice.dispose();
  }

  private begin(session: Session, how: string): void {
    this.session = session;
    this.blockedCount = 0;
    this.lastBlocked = null;
    const until = session.endsAt ? new Date(session.endsAt).toLocaleTimeString() : 'ended by hand';
    log.info(`focus session ${how}${session.scheduleId ? ' by a schedule' : ''}, until ${until}`);
    clearInterval(this.checkTimer);
    if (this.available) {
      this.sweep();
      this.checkTimer = setInterval(() => this.check(), CHECK_MS);
    }
    this.changed();
  }

  private finish(how: string): void {
    this.session = null;
    clearInterval(this.checkTimer);
    this.checkTimer = undefined;
    this.notice.hide();
    log.info(`focus session ${how} (${this.blockedCount} block(s))`);
    this.changed();
  }

  private changed(): void {
    const s = this.session;
    this.onChange(s && !s.scheduleId && s.endsAt ? s : null);
  }

  private checkSchedules(): void {
    const now = Date.now();
    for (const [id, until] of this.endedEarly) if (until <= now) this.endedEarly.delete(id);
    if (this.session) {
      if (sessionOver(this.session, now)) this.finish('over');
      else return;
    }
    const due = dueSchedule(this.rules.schedules, now, this.endedEarly);
    if (due) this.begin(due, 'started');
  }

  /** Minimises every blocked app with a window showing: at the start of a session, then every few
   * seconds, for apps that open or restore without coming to the front. */
  private sweep(): void {
    if (!this.available) return;
    this.lastSweep = Date.now();
    for (const app of this.platform.openApps()) {
      if (isBlocked(app.path, this.rules, this.ctx) && this.platform.minimizeApp(app) > 0) this.blocked(app.path, true);
    }
  }

  private check(): void {
    const s = this.session;
    if (!s) return;
    if (sessionOver(s, Date.now())) return this.checkSchedules();
    if (Date.now() - this.lastSweep >= SWEEP_MS) this.sweep();
    let front: FrontApp | null;
    try {
      front = this.platform.frontApp();
    } catch (e) {
      log.warn(`could not read the app in front: ${String(e)}`);
      return;
    }
    if (!front || !isBlocked(front.path, this.rules, this.ctx)) return;

    this.blocked(front.path, this.platform.minimizeApp(front) > 0);
  }

  private blocked(path: string, minimised: boolean): void {
    const s = this.session;
    if (!s) return;
    const name = this.listedName(path) ?? this.nameOf(path) ?? basename(path);
    this.blockedCount++;
    this.lastBlocked = name;
    const now = Date.now();
    if (this.lastNotice.path !== path || now - this.lastNotice.at > NOTICE_AGAIN_MS) {
      this.notice.show({ name, until: s.endsAt, mode: this.rules.mode, minimised });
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
