import { Dot, Switch } from '../components/controls';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { ScreenMap } from '../components/ScreenMap';
import {
  useWeekReport,
  type useBlocking,
  type useEyeBreaks,
  type useFocus,
  type useOnlooker,
  type useTime,
} from '../hooks';
import { appTotals, formatDuration } from '../timeFormat';
import type { PageId } from '../nav';

interface Props {
  focus: ReturnType<typeof useFocus>;
  guard: ReturnType<typeof useOnlooker>;
  time: ReturnType<typeof useTime>;
  eyes: ReturnType<typeof useEyeBreaks>;
  blocking: ReturnType<typeof useBlocking>;
  onNavigate: (page: PageId) => void;
}

function greeting(now: Date): string {
  const h = now.getHours();
  if (h < 5) return 'Working late';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

/** "a", "a and b", "a, b and c". */
function listOf(items: string[]): string {
  return items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export function OverviewPage({ focus, guard, time, eyes, blocking, onNavigate }: Props): React.JSX.Element {
  const now = new Date();
  const f = focus.focus;
  const g = guard.guard;
  const t = time.time;
  const e = eyes.eyes;
  const b = blocking.blocking;
  const { week } = useWeekReport(t);
  const today = week ? appTotals(week.report, [week.today]) : [];
  const todayMs = today.reduce((sum, a) => sum + a.ms, 0);
  const date = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  const running = [
    b?.apps.active && 'app blocking',
    b?.sites.active && 'website blocking',
    f?.enabled && 'focus blur',
    g?.enabled && 'the onlooker guard',
    e?.enabled && 'eye breaks',
    t?.enabled && 'time tracking',
  ].filter((x): x is string => Boolean(x));

  return (
    <div className="page">
      <PageHeader
        eyebrow={date}
        title={greeting(now)}
        subtitle={
          running.length === 0
            ? 'Nothing is running yet. Pick what you need for this session.'
            : `Running now: ${listOf(running)}.`
        }
      />

      {b?.apps.available && <SessionBanner blocking={blocking} onNavigate={onNavigate} />}

      <div className="grid-2">
        <section className={`tile ${f?.enabled ? 'tile-on' : ''}`}>
          <div className="tile-top">
            <span className="tile-icon">
              <Icon name="focus" size={20} />
            </span>
            <Switch
              label="Focus blur"
              checked={f?.enabled ?? false}
              disabled={!f}
              onChange={(on) => focus.setFocus({ enabled: on })}
            />
          </div>
          <h3>Focus blur</h3>
          <p className="muted">
            {f?.enabled
              ? `${f.mode === 'blur' ? 'Blurring' : 'Dimming'} everything behind your window.`
              : 'Blur everything behind the window you’re using.'}
          </p>
          <button type="button" className="link" onClick={() => onNavigate('focus')}>
            Effect and screens <Icon name="arrow" size={14} />
          </button>
        </section>

        <section className={`tile ${g?.enabled ? (g.alert ? 'tile-alert' : 'tile-on tile-live') : ''}`}>
          <div className="tile-top">
            <span className="tile-icon">
              <Icon name="shield" size={20} />
            </span>
            <Switch
              label="Onlooker guard"
              checked={g?.enabled ?? false}
              disabled={!g}
              onChange={(on) => guard.setGuard({ enabled: on })}
            />
          </div>
          <h3>Onlooker guard</h3>
          <p className="muted status-line">
            {g?.enabled ? (
              <>
                <Dot tone={g.alert ? 'alert' : g.camera === 'watching' ? 'live' : 'warn'} />
                {g.alert
                  ? 'Someone else is in view. Screens hidden.'
                  : g.camera === 'watching'
                    ? `Watching · ${g.faces ?? 0} face${g.faces === 1 ? '' : 's'} in view`
                    : 'Starting the camera…'}
              </>
            ) : (
              'Hide your screens when someone looks over your shoulder.'
            )}
          </p>
          <button type="button" className="link" onClick={() => onNavigate('privacy')}>
            Guard options <Icon name="arrow" size={14} />
          </button>
        </section>
      </div>

      <div className="grid-2">
        <section className={`tile ${e?.enabled ? 'tile-on tile-live' : ''}`}>
          <div className="tile-top">
            <span className="tile-icon">
              <Icon name="eye" size={20} />
            </span>
            <Switch
              label="Eye breaks"
              checked={e?.enabled ?? false}
              disabled={!e}
              onChange={(on) => eyes.setEyes({ enabled: on })}
            />
          </div>
          <h3>Eye breaks</h3>
          <p className="muted status-line">
            {e?.enabled ? (
              <>
                <Dot tone={e.phase === 'working' ? 'live' : e.phase === 'resting' ? 'on' : 'off'} />
                {e.phase === 'working'
                  ? `Next break in ${Math.max(1, Math.ceil(e.untilBreakMs / 60_000))} min · ${e.today.taken} taken today`
                  : e.phase === 'resting'
                    ? 'Break time: look away for 20 seconds.'
                    : e.phase === 'held'
                      ? 'A break is waiting for you to be free.'
                      : 'Paused for your meeting.'}
              </>
            ) : (
              'A reminder to rest your eyes every 20 minutes.'
            )}
          </p>
          <button type="button" className="link" onClick={() => onNavigate('eyes')}>
            Reminder and today <Icon name="arrow" size={14} />
          </button>
        </section>

        <section className={`tile ${t?.enabled ? 'tile-on tile-live' : ''}`}>
          <div className="tile-top">
            <span className="tile-icon">
              <Icon name="chart" size={20} />
            </span>
            <Switch
              label="Time tracking"
              checked={t?.enabled ?? false}
              disabled={!t?.available}
              onChange={(on) => time.setTime({ enabled: on })}
            />
          </div>
          <h3>Time tracking</h3>
          <p className="muted status-line">
            {t?.enabled ? (
              <>
                <Dot tone={t.status === 'counting' ? 'live' : 'off'} />
                {todayMs > 0
                  ? `${formatDuration(todayMs)} today${today[0] ? ` · most in ${today[0].name}` : ''}`
                  : t.status === 'counting'
                    ? `Counting time in ${t.current ?? 'this app'}`
                    : 'Paused while you’re away'}
              </>
            ) : (
              'See where your day goes, app by app.'
            )}
          </p>
          <button type="button" className="link" onClick={() => onNavigate('time')}>
            Today and this week <Icon name="arrow" size={14} />
          </button>
        </section>
      </div>

      {f && f.displays.length > 0 && (
        <section className="panel screens-glance">
          <div className="panel-head">
            <div>
              <h3>Your screens</h3>
              <p className="muted">
                {f.displays.length} screen{f.displays.length > 1 ? 's' : ''} ·{' '}
                {f.enabled ? `${f.displays.filter((d) => !d.exempt).length} blurred` : 'focus blur is off'}
              </p>
            </div>
            <button type="button" className="link" onClick={() => onNavigate('focus')}>
              Choose screens <Icon name="arrow" size={14} />
            </button>
          </div>
          <ScreenMap displays={f.displays} active={f.enabled} compact />
        </section>
      )}
    </div>
  );
}

function SessionBanner({
  blocking: { blocking: b, start },
  onNavigate,
}: {
  blocking: ReturnType<typeof useBlocking>;
  onNavigate: (page: PageId) => void;
}) {
  if (!b) return null;
  const { apps, sites } = b;
  const time = (at: number | null): string =>
    at
      ? `until ${new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`
      : 'until you end it';
  const count = apps.mode === 'block' ? apps.blockList.length : apps.allowList.length;
  const appList =
    apps.mode === 'block'
      ? `${count} ${count === 1 ? 'app' : 'apps'}`
      : `all but ${count} allowed ${count === 1 ? 'app' : 'apps'}`;
  const siteCount = sites.available ? sites.list.length : 0;
  const siteList = `${siteCount} ${siteCount === 1 ? 'site' : 'sites'}`;
  const live = apps.active || sites.active;

  // Apps and sites run on their own timings: say what each is doing.
  const parts = [apps.active && `apps ${time(apps.until)}`, sites.active && `sites ${time(sites.until)}`].filter(
    (x): x is string => Boolean(x),
  );
  const title = live ? `Blocking ${parts.join(' · ')}` : 'Focus session';
  const idle = [!apps.active && appList, !sites.active && siteCount > 0 && siteList].filter((x): x is string =>
    Boolean(x),
  );
  const text = live
    ? apps.active && apps.blockedCount
      ? `Blocked an app ${apps.blockedCount === 1 ? 'once' : `${apps.blockedCount} times`} so far. Stay with it.`
      : 'Stay with it.'
    : `Block distractions for a while: ${idle.join(' and ')}.`;
  // Start whichever kind is idle; "both" when neither is blocking.
  const sitesIdle = sites.available && !sites.active && siteCount > 0;
  const startTarget = !live ? 'both' : !apps.active ? 'apps' : sitesIdle ? 'sites' : null;
  const startLabel = { both: 'Block both', apps: 'Block apps', sites: 'Block sites' };

  return (
    <section className={`session-banner ${live ? 'is-live' : ''}`}>
      <span className="tile-icon">
        <Icon name="apps" size={20} />
      </span>
      <div className="session-banner-text">
        <h3>{title}</h3>
        <p className="muted">{text}</p>
      </div>
      <button type="button" className="link" onClick={() => onNavigate('apps')}>
        Apps
      </button>
      <button type="button" className="link" onClick={() => onNavigate('web')}>
        Sites
      </button>
      {startTarget && (
        <button
          type="button"
          className={`button ${live ? '' : 'button-primary'}`}
          onClick={() => start(startTarget, 50)}
        >
          <Icon name="play" size={16} /> {startLabel[startTarget]}, 50 min
        </button>
      )}
    </section>
  );
}
