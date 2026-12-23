import { useState } from 'react';
import { END_HOLD_MS } from '../../../shared/ipc';
import { normalizeDomain, SITE_PRESETS } from '../../../shared/sites';
import { FocusHero, Schedules } from '../components/Focus';
import { Icon } from '../components/Icon';
import { ErrorNote, PageHeader } from '../components/PageHeader';
import type { useBlocking } from '../hooks';

type Props = ReturnType<typeof useBlocking>;

export function WebPage({ blocking, setBlocking, start, end, error }: Props): React.JSX.Element {
  const [typed, setTyped] = useState('');
  const [invalid, setInvalid] = useState(false);
  const b = blocking?.sites ?? null;
  const sites = b?.list ?? [];
  const locked = b?.active ?? false;

  const addSites = (domains: string[]): void => {
    const next = [...sites, ...domains.filter((d) => !sites.includes(d))];
    if (next.length !== sites.length) setBlocking({ sites: { list: next } });
  };
  // A removed site also leaves the schedules that named it.
  const removeSites = (domains: string[]): void => {
    const schedules = (b?.schedules ?? []).map((s) => {
      if (s.targets === 'all') return s;
      const targets = s.targets.filter((t) => !domains.includes(t));
      return { ...s, targets: targets.length ? targets : ('all' as const) };
    });
    setBlocking({ sites: { list: sites.filter((d) => !domains.includes(d)), schedules } });
  };

  const submit = (e: React.FormEvent): void => {
    e.preventDefault();
    const domain = normalizeDomain(typed);
    if (!domain) {
      setInvalid(true);
      return;
    }
    addSites([domain]);
    setTyped('');
    setInvalid(false);
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Protect"
        title="Website blocking"
        subtitle="While sites are blocked, the sites you list won’t load, in every browser that uses Windows’ proxy settings."
      />

      {b && !b.available && b.unavailableReason && <p className="note">{b.unavailableReason}</p>}

      <FocusHero
        kind="sites"
        icon="globe"
        status={b}
        nameOf={(d) => d}
        progress={
          b?.applied
            ? 'Blocked sites won’t load in your browsers. Every other site works as usual.'
            : b?.active && b.blocking !== 'all' && b.blocking.length === 0
              ? 'This schedule’s sites are no longer on your list.'
              : undefined
        }
        emptyNote={sites.length === 0 ? 'Your list is empty, so nothing will be blocked yet.' : null}
        onStart={(m) => start('sites', m)}
        onEnd={() => end('sites')}
      />

      <div className="grid-2">
        <section className="panel">
          <h3>Sites</h3>
          <form className="site-form" onSubmit={submit}>
            <input
              className={`text-input ${invalid ? 'is-invalid' : ''}`}
              type="text"
              inputMode="url"
              placeholder="youtube.com"
              aria-label="Website to block"
              aria-invalid={invalid}
              value={typed}
              onChange={(e) => {
                setTyped(e.target.value);
                setInvalid(false);
              }}
            />
            <button type="submit" className="button" disabled={!typed.trim()}>
              <Icon name="plus" size={16} /> Add
            </button>
          </form>
          {invalid && <p className="field-error">That isn’t a website address. Try something like youtube.com.</p>}
          <p className="muted small">Subdomains are included: youtube.com also blocks m.youtube.com.</p>
          {sites.length === 0 ? (
            <p className="muted empty-note">No sites yet.</p>
          ) : (
            <ul className="site-list">
              {sites.map((d) => (
                <li key={d} className="site-chip">
                  <span>{d}</span>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Remove ${d}`}
                    title={locked ? 'Locked while sites are blocked' : 'Remove'}
                    disabled={locked}
                    onClick={() => removeSites([d])}
                  >
                    <Icon name="close" size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {locked && <p className="muted small">While sites are blocked you can add sites, but not remove them.</p>}
        </section>

        <section className="panel">
          <h3>Quick add</h3>
          <p className="muted small">Common distractions, a group at a time.</p>
          <ul className="preset-list">
            {SITE_PRESETS.map((p) => {
              const added = p.domains.filter((d) => sites.includes(d)).length;
              const all = added === p.domains.length;
              return (
                <li key={p.id} className="preset">
                  <div className="preset-text">
                    <span className="preset-name">{p.label}</span>
                    <span className="muted small preset-domains" title={p.domains.join(', ')}>
                      {p.domains.join(', ')}
                    </span>
                  </div>
                  {all ? (
                    <button
                      type="button"
                      className="button"
                      disabled={locked}
                      title={locked ? 'Locked while sites are blocked' : undefined}
                      onClick={() => removeSites(p.domains)}
                    >
                      <Icon name="check" size={16} /> Added
                    </button>
                  ) : (
                    <button type="button" className="button" onClick={() => addSites(p.domains)}>
                      <Icon name="plus" size={16} /> {added ? `Add ${p.domains.length - added} more` : 'Add all'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className="panel">
        <h3>Schedules</h3>
        <p className="muted small">
          Block sites at set times every week, apart from app blocking: all of them, or only the ones you pick.
        </p>
        <Schedules
          kind="sites"
          schedules={b?.schedules ?? []}
          choices={sites.map((d) => ({ value: d, label: d }))}
          allLabel="All listed sites"
          locked={locked}
          onChange={(s) => setBlocking({ sites: { schedules: s } })}
        />
      </section>

      <section className="panel">
        <h3>How it works</h3>
        <ul className="facts facts-2">
          <li>
            <Icon name="check" size={16} /> Works in Chrome, Edge, Brave and Opera, and in Firefox with its usual “Use
            system proxy settings”.
          </li>
          <li>
            <Icon name="check" size={16} /> Secure (https) sites show the browser’s own “can’t connect” page; MySpace
            never looks inside your traffic.
          </li>
          <li>
            <Icon name="check" size={16} /> Nothing to install and no administrator rights. The setting is removed when
            the session ends or MySpace quits.
          </li>
          <li>
            <Icon name="check" size={16} /> Only listed sites go through MySpace; every other site connects as usual.
            Stopping early takes a {END_HOLD_MS / 1000}-second hold.
          </li>
        </ul>
      </section>

      <ErrorNote error={error} />
    </div>
  );
}
