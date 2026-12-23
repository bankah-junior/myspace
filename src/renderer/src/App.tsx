import { useEffect, useState } from 'react';
import { Dot } from './components/controls';
import { Icon } from './components/Icon';
import { Logo } from './components/Logo';
import { UpdateQuestion } from './components/Updates';
import { useAppInfo, useBlocking, useEyeBreaks, useFocus, useOnlooker, useTime, useUpdates } from './hooks';
import { NAV, type NavItem, type PageId } from './nav';
import { AppsPage } from './pages/AppsPage';
import { EyesPage } from './pages/EyesPage';
import { FocusPage } from './pages/FocusPage';
import { OverviewPage } from './pages/OverviewPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { SettingsPage } from './pages/SettingsPage';
import { TimePage } from './pages/TimePage';
import { WebPage } from './pages/WebPage';

export function App(): React.JSX.Element {
  const [page, setPage] = useState<PageId>('overview');
  const focus = useFocus();
  const guard = useOnlooker();
  const app = useAppInfo();
  const time = useTime();
  const eyes = useEyeBreaks();
  const blocking = useBlocking();
  const updates = useUpdates();

  // The tray can ask for a page ("End focus session…" opens App blocking).
  useEffect(
    () =>
      window.api.onShowPage((p) => {
        if (NAV.some((n) => n.id === p)) setPage(p as PageId);
      }),
    [],
  );

  // Ctrl+1 … Ctrl+8 jump to pages, in sidebar order.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!e.ctrlKey || e.altKey || e.shiftKey) return;
      const item = NAV[Number(e.key) - 1];
      if (item) {
        e.preventDefault();
        setPage(item.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="shell">
      <TitleBar
        focusOn={focus.focus?.enabled ?? false}
        guard={guard.guard}
        time={time.time}
        eyes={eyes.eyes}
        blocking={blocking.blocking}
      />
      <Sidebar page={page} onNavigate={setPage} version={app.info?.version} />
      <main className="content" key={page}>
        <UpdateQuestion {...updates} />
        {page === 'overview' && (
          <OverviewPage focus={focus} guard={guard} time={time} eyes={eyes} blocking={blocking} onNavigate={setPage} />
        )}
        {page === 'focus' && <FocusPage {...focus} />}
        {page === 'privacy' && <PrivacyPage {...guard} />}
        {page === 'time' && <TimePage {...time} />}
        {page === 'eyes' && <EyesPage {...eyes} />}
        {page === 'apps' && <AppsPage {...blocking} />}
        {page === 'web' && <WebPage {...blocking} />}
        {page === 'settings' && <SettingsPage {...app} updates={updates} />}
      </main>
    </div>
  );
}

function TitleBar({
  focusOn,
  guard,
  time,
  eyes,
  blocking,
}: {
  focusOn: boolean;
  guard: ReturnType<typeof useOnlooker>['guard'];
  time: ReturnType<typeof useTime>['time'];
  eyes: ReturnType<typeof useEyeBreaks>['eyes'];
  blocking: ReturnType<typeof useBlocking>['blocking'];
}) {
  return (
    <header className="titlebar">
      <div className="brand">
        <Logo />
        <span>MySpace</span>
      </div>
      <div className="titlebar-status" aria-live="polite">
        <span className={`pill ${focusOn ? 'pill-on' : ''}`}>
          <Dot tone={focusOn ? 'on' : 'off'} />
          Focus blur {focusOn ? 'on' : 'off'}
        </span>
        {guard?.enabled && (
          <span className={`pill ${guard.alert ? 'pill-alert' : 'pill-live'}`}>
            <Dot tone={guard.alert ? 'alert' : guard.camera === 'watching' ? 'live' : 'warn'} />
            {guard.alert ? 'Screens hidden' : guard.camera === 'watching' ? 'Guard watching' : 'Guard starting'}
          </span>
        )}
        {blocking?.apps.active && <BlockPill label="Apps blocked" until={blocking.apps.until} />}
        {blocking?.sites.active && <BlockPill label="Sites blocked" until={blocking.sites.until} />}
        {eyes?.enabled && <EyePill eyes={eyes} />}
        {time?.enabled && (
          <span className={`pill ${time.status === 'counting' ? 'pill-live' : ''}`}>
            <Dot tone={time.status === 'counting' ? 'live' : 'off'} />
            {time.status === 'counting' ? 'Tracking time' : 'Tracking paused'}
          </span>
        )}
      </div>
    </header>
  );
}

function BlockPill({ label, until }: { label: string; until: number | null }) {
  return (
    <span className="pill pill-on">
      <Dot tone="live" />
      {until
        ? `${label} until ${new Date(until).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`
        : label}
    </span>
  );
}

function EyePill({ eyes }: { eyes: NonNullable<ReturnType<typeof useEyeBreaks>['eyes']> }) {
  const label =
    eyes.phase === 'resting'
      ? 'Eye break now'
      : eyes.phase === 'held'
        ? 'Eye break waiting'
        : eyes.phase === 'paused'
          ? 'Eye breaks paused'
          : `Eye break in ${Math.max(1, Math.ceil(eyes.untilBreakMs / 60_000))}m`;
  return (
    <span className={`pill ${eyes.phase === 'resting' ? 'pill-on' : ''}`}>
      <Dot tone={eyes.phase === 'resting' ? 'on' : eyes.phase === 'working' ? 'live' : 'off'} />
      {label}
    </span>
  );
}

const GROUPS: { id: NavItem['group']; label?: string }[] = [
  { id: 'main' },
  { id: 'protect', label: 'Protect' },
  { id: 'wellbeing', label: 'Wellbeing' },
  { id: 'insights', label: 'Insights' },
];

function Sidebar({
  page,
  onNavigate,
  version,
}: {
  page: PageId;
  onNavigate: (page: PageId) => void;
  version: string | undefined;
}) {
  const item = (n: NavItem) => {
    const index = NAV.indexOf(n) + 1;
    return (
      <button
        key={n.id}
        type="button"
        className={`nav-item ${page === n.id ? 'active' : ''}`}
        aria-current={page === n.id ? 'page' : undefined}
        title={`${n.label} (Ctrl+${index})`}
        onClick={() => onNavigate(n.id)}
      >
        <Icon name={n.icon} />
        <span className="nav-label">{n.label}</span>
      </button>
    );
  };

  return (
    <nav className="sidebar" aria-label="Pages">
      {GROUPS.map((g) => (
        <div key={g.id} className="nav-group">
          {g.label && <div className="nav-heading">{g.label}</div>}
          {NAV.filter((n) => n.group === g.id).map(item)}
        </div>
      ))}
      <div className="nav-footer">
        {NAV.filter((n) => n.group === 'footer').map(item)}
        <div className="nav-version">{version ? `Version ${version}` : ''}</div>
      </div>
    </nav>
  );
}
