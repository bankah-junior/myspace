import { useState } from 'react';
import { normalizeDomain, SITE_PRESETS } from '../../../shared/sites';
import { Dot } from '../components/controls';
import { Icon } from '../components/Icon';
import { ErrorNote, PageHeader } from '../components/PageHeader';
import type { useBlocking } from '../hooks';
import type { PageId } from '../nav';

type Props = ReturnType<typeof useBlocking> & { onNavigate: (page: PageId) => void };

const timeOfDay = (ms: number): string =>
  new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

export function WebPage({ blocking: b, setBlocking, start, error, onNavigate }: Props): React.JSX.Element {
  const [typed, setTyped] = useState('');
  const [invalid, setInvalid] = useState(false);
  const sites = b?.sites ?? [];
  const session = b?.session ?? null;
  const locked = session !== null;
  const available = b?.sitesAvailable ?? false;

  const addSites = (domains: string[]): void => {
    const next = [...sites, ...domains.filter((d) => !sites.includes(d))];
    if (next.length !== sites.length) setBlocking({ sites: next });
  };
  const removeSites = (domains: string[]): void => setBlocking({ sites: sites.filter((d) => !domains.includes(d)) });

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

  const status = !b
    ? '…'
    : !available
      ? 'Not available on this computer.'
      : session
        ? b.sitesActive
          ? `Blocking ${sites.length} ${sites.length === 1 ? 'site' : 'sites'} ${session.endsAt ? `until ${timeOfDay(session.endsAt)}` : 'until you end the session'}.`
          : 'Add sites below to block them in this session.'
        : sites.length
          ? `${sites.length} ${sites.length === 1 ? 'site' : 'sites'} will be blocked in your next focus session.`
          : 'Add the sites that pull you away, then start a focus session.';

  return (
    <div className="page">
      <PageHeader
        eyebrow="Protect"
        title="Website blocking"
        subtitle="During a focus session, the sites you list won’t load, in every browser that uses Windows’ proxy settings."
      />

      {b && !available && b.sitesUnavailableReason && <p className="note">{b.sitesUnavailableReason}</p>}

      <section className={`hero-card ${b?.sitesActive ? 'is-live' : ''}`}>
        <div className="hero-main">
          <div className="hero-state">
            <span className={`hero-badge ${b?.sitesActive ? 'on' : ''}`}>
              <Icon name="globe" size={22} />
            </span>
            <div>
              <h2>{session ? 'Focus session on' : 'No focus session'}</h2>
              <p className="muted status-line">
                {b?.sitesActive && <Dot tone="live" />}
                {status}
              </p>
            </div>
          </div>
        </div>
        <div className="session-start">
          {!session && (
            <button type="button" className="button button-primary" disabled={!b?.available} onClick={() => start(50)}>
              <Icon name="play" size={16} /> Start 50 min
            </button>
          )}
          <button type="button" className="link" onClick={() => onNavigate('apps')}>
            {session ? 'Session and apps' : 'Session lengths, apps and schedules'} <Icon name="arrow" size={14} />
          </button>
        </div>
      </section>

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
                    title={locked ? 'Locked during a focus session' : 'Remove'}
                    disabled={locked}
                    onClick={() => removeSites([d])}
                  >
                    <Icon name="close" size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {locked && <p className="muted small">During a session you can add sites, but not remove them.</p>}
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
                      title={locked ? 'Locked during a focus session' : undefined}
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
          </li>
        </ul>
      </section>

      <ErrorNote error={error} />
    </div>
  );
}
