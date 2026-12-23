// The parts App blocking and Website blocking share: the session card (start, live clock, hold to
// end) and weekly schedules that block everything on the list or particular items from it.
import { useEffect, useRef, useState } from 'react';
import {
  END_HOLD_MS,
  MINUTES_PER_DAY,
  type BlockKind,
  type FocusStatus,
  type Schedule,
  type SessionMinutes,
} from '../../../shared/ipc';
import { dayName, describeDays, formatMinutes, parseMinutes, WEEK_ORDER } from '../../../shared/schedules';
import { Dot, Segmented, Switch } from './controls';
import { Icon, type IconName } from './Icon';

type LengthKey = '25' | '50' | '60' | '120' | 'open';
const LENGTHS: { value: LengthKey; label: string; minutes: SessionMinutes }[] = [
  { value: '25', label: '25 min', minutes: 25 },
  { value: '50', label: '50 min', minutes: 50 },
  { value: '60', label: '1 hour', minutes: 60 },
  { value: '120', label: '2 hours', minutes: 120 },
  { value: 'open', label: 'Until I end it', minutes: null },
];

const NOUN: Record<BlockKind, { plural: string; title: string }> = {
  apps: { plural: 'apps', title: 'Apps' },
  sites: { plural: 'sites', title: 'Sites' },
};

export const timeOfDay = (ms: number): string =>
  new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

function clock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0');
  return h ? `${h}:${mm}:${String(s).padStart(2, '0')}` : `${mm}:${String(s).padStart(2, '0')}`;
}

/** "today at 09:00", "tomorrow at 09:00" or "Mon at 09:00". */
export function when(ms: number, now: number): string {
  const day = (t: number): number => new Date(t).setHours(0, 0, 0, 0);
  const diff = Math.round((day(ms) - day(now)) / 86_400_000);
  const prefix = diff === 0 ? 'today' : diff === 1 ? 'tomorrow' : dayName(new Date(ms).getDay());
  return `${prefix} at ${timeOfDay(ms)}`;
}

/** Ticks once a second while `on`, for live countdowns. */
export function useNow(on: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [on]);
  return now;
}

export const isAllDay = (s: Schedule): boolean => s.start === 0 && s.end === MINUTES_PER_DAY;

/** "Weekdays · 09:00–17:00" or "Weekends · all day". */
export function describeSchedule(s: Schedule): string {
  const times = isAllDay(s)
    ? 'all day'
    : `${formatMinutes(s.start)}–${formatMinutes(s.end)}${s.end < s.start ? ' (next day)' : ''}`;
  return `${describeDays(s.days)} · ${times}`;
}

/** "Steam and Discord", "Steam, Discord and 2 more". */
export function nameList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length <= 3) return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
}

export interface FocusHeroProps {
  kind: BlockKind;
  icon: IconName;
  status: (FocusStatus & { available: boolean; schedules: Schedule[] }) | null;
  /** The display name of an app path or a site, for "Blocking Steam". */
  nameOf: (item: string) => string;
  /** What blocking has done so far, while on. */
  progress?: string | undefined;
  /** Shown under Start when it would block nothing. */
  emptyNote?: string | null;
  onStart: (minutes: SessionMinutes) => void;
  onEnd: () => void;
}

/** One kind's card: start a session, or the live clock with hold-to-end. */
export function FocusHero({ kind, icon, status: st, nameOf, progress, emptyNote, onStart, onEnd }: FocusHeroProps) {
  const [length, setLength] = useState<LengthKey>('50');
  const now = useNow(true);
  const noun = NOUN[kind];
  const active = st?.active ?? false;

  let detail = '';
  if (st?.active) {
    detail = st.until ? `Until ${timeOfDay(st.until)}` : 'Until you end it';
    if (!st.session && st.running.length === 1) {
      const sch = st.schedules.find((s) => s.id === st.running[0]?.id);
      if (sch) detail += ` · your ${describeDays(sch.days).toLowerCase()} schedule`;
    }
    if (st.blocking !== 'all') detail += ` · ${nameList(st.blocking.map(nameOf))}`;
  }

  return (
    <section className={`hero-card ${active ? 'is-live' : ''}`}>
      <div className="hero-main">
        <div className="hero-state">
          <span className={`hero-badge ${active ? 'on' : ''}`}>
            <Icon name={icon} size={22} />
          </span>
          <div>
            <h2>{active ? `${noun.title} blocked` : 'Not blocking'}</h2>
            <p className="muted status-line">
              {st?.active ? (
                <>
                  <Dot tone="live" />
                  {detail}
                </>
              ) : st?.nextScheduleAt ? (
                `Next schedule starts ${when(st.nextScheduleAt, now)}.`
              ) : (
                `Start a focus session for your ${noun.plural}, or add a schedule below.`
              )}
            </p>
          </div>
        </div>
      </div>

      {st?.active ? (
        <div className="session-body">
          <div className="session-clock">
            <span className="session-time">
              {st.until ? clock(st.until - now) : clock(now - (st.session?.startedAt ?? now))}
            </span>
            <span className="muted small">{st.until ? 'left' : 'so far'}</span>
          </div>
          <div className="session-side">
            {progress && <p className="muted">{progress}</p>}
            <HoldButton label={`Hold to stop blocking ${noun.plural}`} onDone={onEnd} />
          </div>
        </div>
      ) : (
        <div className="session-start">
          <Segmented<LengthKey> label="Session length" value={length} options={LENGTHS} onChange={setLength} />
          <button
            type="button"
            className="button button-primary"
            disabled={!st?.available}
            onClick={() => onStart(LENGTHS.find((l) => l.value === length)?.minutes ?? 50)}
          >
            <Icon name="play" size={16} /> Block {noun.plural}
          </button>
          {emptyNote && <span className="muted small">{emptyNote}</span>}
        </div>
      )}
    </section>
  );
}

/** A button that must be held for END_HOLD_MS (mouse, touch, or Space / Enter). */
export function HoldButton({ label, onDone }: { label: string; onDone: () => void }) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (!holding) return;
    const started = performance.now();
    let frame = 0;
    const tick = (): void => {
      const p = (performance.now() - started) / END_HOLD_MS;
      if (p >= 1) {
        setHolding(false);
        setProgress(0);
        done.current();
        return;
      }
      setProgress(p);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      setProgress(0);
    };
  }, [holding]);

  const stop = (): void => setHolding(false);
  const left = Math.ceil((1 - progress) * (END_HOLD_MS / 1000));
  return (
    <button
      type="button"
      className="button hold-button"
      style={{ '--hold': progress } as React.CSSProperties}
      onPointerDown={() => setHolding(true)}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          setHolding(true);
        }
      }}
      onKeyUp={stop}
      onBlur={stop}
    >
      <span className="hold-fill" aria-hidden="true" />
      <span className="hold-label">{holding ? `Keep holding… ${left}` : label}</span>
    </button>
  );
}

export interface ScheduleTarget {
  /** An app path or a domain. */
  value: string;
  label: string;
}

/** Weekly schedules. Each blocks everything on the list or the `choices` picked for it. */
export function Schedules({
  kind,
  schedules,
  choices,
  allLabel,
  locked,
  onChange,
}: {
  kind: BlockKind;
  schedules: Schedule[];
  /** What a schedule can pick from; null when it can only block everything (allow-list mode). */
  choices: ScheduleTarget[] | null;
  allLabel: string;
  locked: boolean;
  onChange: (s: Schedule[]) => void;
}) {
  const update = (id: string, change: Partial<Schedule>): void =>
    onChange(schedules.map((s) => (s.id === id ? { ...s, ...change } : s)));

  const add = (): void => {
    const id = `s${Date.now().toString(36)}`;
    onChange([...schedules, { id, days: [1, 2, 3, 4, 5], start: 9 * 60, end: 12 * 60, enabled: true, targets: 'all' }]);
  };

  const toggleTarget = (s: Schedule, value: string): void => {
    const now = s.targets === 'all' ? [] : s.targets;
    const next = now.includes(value) ? now.filter((t) => t !== value) : [...now, value];
    // Picking none would block nothing: back to everything.
    update(s.id, { targets: next.length ? next : 'all' });
  };

  return (
    <>
      {schedules.length === 0 && <p className="muted empty-note">No schedules yet.</p>}
      <ul className="schedule-list">
        {schedules.map((s) => {
          const picked = s.targets === 'all' ? [] : s.targets;
          const allDay = isAllDay(s);
          return (
            <li key={s.id} className={`schedule ${s.enabled ? '' : 'is-off'}`}>
              <div className="schedule-top">
                <Switch
                  label={describeSchedule(s)}
                  checked={s.enabled}
                  disabled={locked}
                  onChange={(on) => update(s.id, { enabled: on })}
                />
                <span className="schedule-summary">{describeSchedule(s)}</span>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Delete schedule"
                  disabled={locked}
                  onClick={() => onChange(schedules.filter((x) => x.id !== s.id))}
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
              <div className="schedule-times">
                {!allDay && (
                  <>
                    <TimeField
                      label="From"
                      value={s.start}
                      disabled={locked}
                      onChange={(v) => v !== s.end && update(s.id, { start: v })}
                    />
                    <span className="muted">to</span>
                    <TimeField
                      label="To"
                      value={s.end % MINUTES_PER_DAY}
                      disabled={locked}
                      onChange={(v) => v !== s.start && update(s.id, { end: v })}
                    />
                  </>
                )}
                <label className="check">
                  <input
                    type="checkbox"
                    checked={allDay}
                    disabled={locked}
                    onChange={(e) =>
                      update(s.id, e.target.checked ? { start: 0, end: MINUTES_PER_DAY } : { start: 540, end: 1020 })
                    }
                  />
                  All day
                </label>
              </div>
              <div className="day-chips" role="group" aria-label="Days">
                {WEEK_ORDER.map((d) => {
                  const on = s.days.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      className={`day-chip ${on ? 'on' : ''}`}
                      aria-pressed={on}
                      disabled={locked || (on && s.days.length === 1)}
                      onClick={() => update(s.id, { days: on ? s.days.filter((x) => x !== d) : [...s.days, d] })}
                    >
                      {dayName(d).slice(0, 2)}
                    </button>
                  );
                })}
              </div>
              {choices && choices.length > 0 && (
                <div className="target-chips" role="group" aria-label={`What this schedule blocks`}>
                  <button
                    type="button"
                    className={`target-chip ${s.targets === 'all' ? 'on' : ''}`}
                    aria-pressed={s.targets === 'all'}
                    disabled={locked}
                    onClick={() => update(s.id, { targets: 'all' })}
                  >
                    {allLabel}
                  </button>
                  {choices.map((c) => {
                    const on = picked.includes(c.value);
                    return (
                      <button
                        key={c.value}
                        type="button"
                        className={`target-chip ${on ? 'on' : ''}`}
                        aria-pressed={on}
                        title={c.value}
                        disabled={locked}
                        onClick={() => toggleTarget(s, c.value)}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {locked ? (
        <p className="muted small">Schedules are locked while {NOUN[kind].plural} are blocked.</p>
      ) : (
        schedules.length < 20 && (
          <button type="button" className="button" onClick={add}>
            <Icon name="plus" size={16} /> Add schedule
          </button>
        )
      )}
    </>
  );
}

function TimeField({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  disabled: boolean;
  onChange: (minutes: number) => void;
}) {
  return (
    <input
      className="text-input time-input"
      type="time"
      aria-label={label}
      value={formatMinutes(value)}
      disabled={disabled}
      onChange={(e) => {
        const m = parseMinutes(e.target.value);
        if (m !== null) onChange(m);
      }}
    />
  );
}
