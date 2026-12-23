import { useEffect, useState } from 'react';
import { Dot } from './components/controls';
import { Icon } from './components/Icon';
import { Logo } from './components/Logo';
import { useAppInfo, useFocus, useOnlooker } from './hooks';
import { NAV, type NavItem, type PageId } from './nav';
import { FocusPage } from './pages/FocusPage';
import { OverviewPage } from './pages/OverviewPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { SettingsPage } from './pages/SettingsPage';
import { UpcomingPage } from './pages/UpcomingPage';

export function App(): React.JSX.Element {
  const [page, setPage] = useState<PageId>('overview');
  const focus = useFocus();
  const guard = useOnlooker();
  const app = useAppInfo();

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
      <TitleBar focusOn={focus.focus?.enabled ?? false} guard={guard.guard} />
      <Sidebar page={page} onNavigate={setPage} version={app.info?.version} />
      <main className="content" key={page}>
        {page === 'overview' && <OverviewPage focus={focus} guard={guard} onNavigate={setPage} />}
        {page === 'focus' && <FocusPage {...focus} />}
        {page === 'privacy' && <PrivacyPage {...guard} />}
        {(page === 'apps' || page === 'time' || page === 'eyes' || page === 'web') && <UpcomingPage id={page} />}
        {page === 'settings' && <SettingsPage {...app} />}
      </main>
    </div>
  );
}

function TitleBar({ focusOn, guard }: { focusOn: boolean; guard: ReturnType<typeof useOnlooker>['guard'] }) {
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
      </div>
    </header>
  );
}

const GROUPS: { id: NavItem['group']; label?: string }[] = [
  { id: 'main' },
  { id: 'protect', label: 'Protect' },
  { id: 'upcoming', label: 'Upcoming' },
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
        {n.group === 'upcoming' && <span className="chip-soon">Soon</span>}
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
