import { useEffect, useMemo, useState } from 'react';
import { END_HOLD_MS, type AppChoice, type AppRef, type BlockMode } from '../../../shared/ipc';
import { AppIcon } from '../components/AppIcon';
import { Segmented } from '../components/controls';
import { FocusHero, Schedules } from '../components/Focus';
import { Icon } from '../components/Icon';
import { ErrorNote, PageHeader } from '../components/PageHeader';
import { usePathIcons, type useBlocking } from '../hooks';

type Props = ReturnType<typeof useBlocking>;

const MODES: { value: BlockMode; label: string; hint: string }[] = [
  { value: 'block', label: 'Block list', hint: 'Listed apps can’t be used' },
  { value: 'allow', label: 'Allow list', hint: 'Only listed apps can be used' },
];

export function AppsPage({ blocking, setBlocking, start, end, error }: Props): React.JSX.Element {
  const [picking, setPicking] = useState(false);
  const b = blocking?.apps ?? null;
  const locked = b?.active ?? false;
  const mode = b?.mode ?? 'block';
  const list = mode === 'block' ? (b?.blockList ?? []) : (b?.allowList ?? []);
  const icons = usePathIcons(list.map((a) => a.path));
  const nameOf = (path: string): string =>
    b?.blockList.find((a) => a.path.toLowerCase() === path.toLowerCase())?.name ?? path;

  const setList = (apps: AppRef[]): void => {
    if (mode === 'allow') return setBlocking({ apps: { allowList: apps } });
    // A removed app also leaves the schedules that named it.
    const kept = new Set(apps.map((a) => a.path.toLowerCase()));
    const schedules = (b?.schedules ?? []).map((s) => {
      if (s.targets === 'all') return s;
      const targets = s.targets.filter((t) => kept.has(t.toLowerCase()));
      return { ...s, targets: targets.length ? targets : ('all' as const) };
    });
    setBlocking({ apps: { blockList: apps, schedules } });
  };

  const add = (app: AppRef): void => {
    if (!list.some((a) => a.path.toLowerCase() === app.path.toLowerCase())) setList([...list, app]);
  };

  // While apps are blocked only the block list may grow; nothing may be removed or switched.
  const canAdd = !locked || mode === 'block';

  return (
    <div className="page">
      <PageHeader
        eyebrow="Protect"
        title="App blocking"
        subtitle="While apps are blocked, the apps on your list are minimised whenever they come to the front."
      />

      {b && !b.available && (
        <p className="note">App blocking needs Windows for now. Your lists are kept for when it arrives.</p>
      )}

      <FocusHero
        kind="apps"
        icon="apps"
        status={b}
        nameOf={nameOf}
        progress={
          b && b.blockedCount > 0
            ? `Blocked ${b.blockedCount === 1 ? 'once' : `${b.blockedCount} times`}, last ${b.lastBlocked}.`
            : 'Nothing blocked yet. Keep it up.'
        }
        emptyNote={
          list.length === 0 && mode === 'block' ? 'Your block list is empty, so nothing will be blocked yet.' : null
        }
        onStart={(m) => start('apps', m)}
        onEnd={() => end('apps')}
      />

      <div className="grid-2">
        <section className="panel">
          <div className="panel-head">
            <h3>Apps</h3>
            <Segmented<BlockMode>
              label="List type"
              value={mode}
              options={MODES}
              disabled={locked}
              onChange={(m) => setBlocking({ apps: { mode: m } })}
            />
          </div>
          <p className="muted small">
            {mode === 'block'
              ? 'These apps are minimised while apps are blocked.'
              : 'Only these apps (and Windows itself) can be used while apps are blocked.'}
          </p>
          {list.length === 0 ? (
            <p className="muted empty-note">
              {mode === 'block' ? 'No apps blocked yet.' : 'No apps allowed yet: every app would be blocked.'}
            </p>
          ) : (
            <ul className="app-list picked">
              {list.map((a) => (
                <li key={a.path} className="app-row">
                  <AppIcon name={a.name} icon={icons[a.path]} />
                  <div className="app-row-main">
                    <span className="app-row-name">{a.name}</span>
                    <span className="muted small app-row-path" title={a.path}>
                      {a.path}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Remove ${a.name}`}
                    title={locked ? 'Locked while apps are blocked' : 'Remove'}
                    disabled={locked}
                    onClick={() => setList(list.filter((x) => x.path !== a.path))}
                  >
                    <Icon name="close" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {canAdd && !picking && (
            <button type="button" className="button" onClick={() => setPicking(true)}>
              <Icon name="plus" size={16} /> Add apps
            </button>
          )}
          {canAdd && picking && <AppPicker taken={list} onAdd={add} onClose={() => setPicking(false)} />}
          {locked && (
            <p className="muted small">
              {mode === 'block'
                ? 'While apps are blocked you can add apps, but not remove them.'
                : 'The allow list is locked while apps are blocked.'}
            </p>
          )}
        </section>

        <section className="panel">
          <h3>Schedules</h3>
          <p className="muted small">
            {mode === 'block'
              ? 'Block apps at set times every week: all of them, or only the ones you pick.'
              : 'Block apps at set times every week: everything except your allowed apps.'}
          </p>
          <Schedules
            kind="apps"
            schedules={b?.schedules ?? []}
            choices={mode === 'block' ? (b?.blockList ?? []).map((a) => ({ value: a.path, label: a.name })) : null}
            allLabel="All listed apps"
            locked={locked}
            onChange={(s) => setBlocking({ apps: { schedules: s } })}
          />
        </section>
      </div>

      <section className="panel">
        <h3>How it works</h3>
        <ul className="facts facts-2">
          <li>
            <Icon name="check" size={16} /> A blocked app is minimised, never closed, so no work is lost.
          </li>
          <li>
            <Icon name="check" size={16} /> Stopping early takes a {END_HOLD_MS / 1000}-second hold. Website blocking
            has its own timing.
          </li>
          <li>
            <Icon name="check" size={16} /> MySpace and the Windows taskbar and desktop are never blocked.
          </li>
          <li>
            <Icon name="check" size={16} /> Apps running as administrator can’t be minimised by MySpace.
          </li>
        </ul>
      </section>

      <ErrorNote error={error} />
    </div>
  );
}

function AppPicker({ taken, onAdd, onClose }: { taken: AppRef[]; onAdd: (app: AppRef) => void; onClose: () => void }) {
  const [choices, setChoices] = useState<AppChoice[] | null>(null);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    void window.api.getAppChoices().then(setChoices);
  }, []);

  const takenPaths = useMemo(() => new Set(taken.map((a) => a.path.toLowerCase())), [taken]);
  const shown = (choices ?? []).filter(
    (c) => !takenPaths.has(c.path.toLowerCase()) && c.name.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  const icons = usePathIcons(shown.slice(0, 40).map((c) => c.path));

  const browse = (): void => {
    void window.api.browseApp().then((app) => {
      if (app) onAdd(app);
    });
  };

  return (
    <div className="picker">
      <div className="picker-head">
        <input
          className="text-input"
          type="search"
          placeholder="Find an app"
          value={filter}
          autoFocus
          onChange={(e) => setFilter(e.target.value)}
        />
        <button type="button" className="button" onClick={browse}>
          Browse…
        </button>
        <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
          <Icon name="close" size={16} />
        </button>
      </div>
      {choices === null ? (
        <p className="muted empty-note">Looking for apps…</p>
      ) : shown.length === 0 ? (
        <p className="muted empty-note">No apps to add. Use Browse… to pick a program file.</p>
      ) : (
        <ul className="picker-list">
          {shown.slice(0, 40).map((c) => (
            <li key={c.path}>
              <button
                type="button"
                className="picker-item"
                title={c.path}
                onClick={() => onAdd({ path: c.path, name: c.name })}
              >
                <AppIcon name={c.name} icon={icons[c.path]} />
                <span className="app-row-name">{c.name}</span>
                {c.open && <span className="chip-open">Open</span>}
                <Icon name="plus" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
