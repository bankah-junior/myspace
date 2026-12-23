// One kind's focus timing (apps or sites): a session started by hand plus weekly schedules. Each
// blocker owns one, so apps and sites start, run and end on their own.
import { focusStatus, sessionOver, startSession } from '../core/focusSessions';
import type { BlockKind, FocusStatus, Schedule, Session, SessionMinutes } from '../shared/ipc';
import { log } from './log';

/** How often schedules are checked. */
const TICK_MS = 5000;

export class FocusTimer {
  private session: Session | null = null;
  private readonly endedEarly = new Map<string, number>();
  private readonly timer: NodeJS.Timeout;
  private last = '';

  constructor(
    private readonly kind: BlockKind,
    private schedules: Schedule[],
    saved: Session | null,
    /** Called when what is blocked changes. */
    private readonly onChange: (status: FocusStatus) => void,
  ) {
    if (saved && !sessionOver(saved, Date.now())) {
      this.session = saved;
      log.info(`${kind}: focus session restored`);
    }
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  get status(): FocusStatus {
    return focusStatus(this.session, this.schedules, Date.now(), this.endedEarly);
  }

  /** The hand-started session to keep across a restart: only one with an end time. */
  get persist(): Session | null {
    const s = this.status.session;
    return s?.endsAt ? s : null;
  }

  /** Reports the state once now; call when whoever listens is ready. */
  begin(): void {
    this.tick(true);
  }

  setSchedules(schedules: Schedule[]): void {
    this.schedules = schedules;
    this.tick();
  }

  start(minutes: SessionMinutes): void {
    if (this.status.session) throw new Error(`a focus session for ${this.kind} is already running`);
    this.session = startSession(minutes, Date.now());
    const until = this.session.endsAt ? new Date(this.session.endsAt).toLocaleTimeString() : 'ended by hand';
    log.info(`${this.kind}: focus session started, until ${until}`);
    this.tick(true);
  }

  /** Ends blocking now: the session, and today's run of any schedule in force. */
  end(): void {
    const status = this.status;
    this.session = null;
    for (const r of status.running) this.endedEarly.set(r.id, r.endsAt);
    log.info(`${this.kind}: blocking ended early`);
    this.tick(true);
  }

  dispose(): void {
    clearInterval(this.timer);
  }

  private tick(force = false): void {
    const now = Date.now();
    for (const [id, until] of this.endedEarly) if (until <= now) this.endedEarly.delete(id);
    if (this.session && sessionOver(this.session, now)) {
      this.session = null;
      log.info(`${this.kind}: focus session over`);
    }
    const status = this.status;
    const key = JSON.stringify([status.active, status.until, status.blocking, status.session, status.nextScheduleAt]);
    if (force || key !== this.last) {
      if (status.active && !this.last.startsWith('[true')) log.info(`${this.kind}: blocking on`);
      this.last = key;
      this.onChange(status);
    }
  }
}
