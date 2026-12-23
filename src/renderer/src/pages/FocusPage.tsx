import { Segmented, Switch } from '../components/controls';
import { DeskPreview } from '../components/DeskPreview';
import { Icon } from '../components/Icon';
import { ErrorNote, PageHeader } from '../components/PageHeader';
import { ScreenMap } from '../components/ScreenMap';
import type { useFocus } from '../hooks';

type Props = ReturnType<typeof useFocus>;

export function FocusPage({ focus, setFocus, error }: Props): React.JSX.Element {
  const enabled = focus?.enabled ?? false;
  const displays = focus?.displays ?? [];
  const exemptCount = displays.filter((d) => d.exempt).length;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Protect"
        title="Focus blur"
        subtitle="Everything except the window you're using fades into the background."
      />

      <section className="hero-card">
        <div className="hero-main">
          <div className="hero-state">
            <span className={`hero-badge ${enabled ? 'on' : ''}`}>
              <Icon name="focus" size={22} />
            </span>
            <div>
              <h2>{enabled ? 'Focus blur is on' : 'Focus blur is off'}</h2>
              <p className="muted">
                {enabled
                  ? `Only the window in front is sharp${exemptCount ? `, plus ${exemptCount} screen${exemptCount > 1 ? 's' : ''} you keep sharp` : ''}.`
                  : 'Turn it on to soften everything behind the window you’re working in.'}
              </p>
            </div>
          </div>
          <Switch
            size="large"
            label="Focus blur"
            checked={enabled}
            disabled={!focus}
            onChange={(on) => setFocus({ enabled: on })}
          />
        </div>
        <DeskPreview active={enabled} mode={focus?.mode ?? 'blur'} />
      </section>

      <div className="grid-2">
        <section className="panel">
          <h3>Effect</h3>
          <p className="muted">How the background looks.</p>
          <Segmented
            label="Effect"
            value={focus?.mode}
            disabled={!focus}
            onChange={(mode) => setFocus({ mode })}
            options={[
              { value: 'blur', label: 'Blur', disabled: !focus?.blurAvailable, hint: 'Frosted glass' },
              { value: 'dim', label: 'Dim', hint: 'Darkened, works everywhere' },
            ]}
          />
          <p className="muted small">
            {focus && !focus.blurAvailable
              ? "This system can't blur, so MySpace dims instead."
              : focus?.mode === 'dim'
                ? 'Dim darkens the background. It uses the least power.'
                : 'Blur frosts the background like glass. If Windows turns blur off (Battery Saver, transparency effects), MySpace dims instead.'}
          </p>
        </section>

        <section className="panel">
          <h3>How it follows you</h3>
          <ul className="facts">
            <li>
              <Icon name="check" size={16} /> Follows the window you click or switch to.
            </li>
            <li>
              <Icon name="check" size={16} /> Steps aside when you’re on the desktop.
            </li>
            <li>
              <Icon name="check" size={16} /> Never takes your clicks or keyboard.
            </li>
          </ul>
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h3>Screens</h3>
            <p className="muted">
              {displays.length > 1
                ? 'Every screen is blurred by default. Click a screen to keep it sharp, for notes or a call.'
                : 'Connect another screen to choose which ones are blurred.'}
            </p>
          </div>
          {exemptCount > 0 && <span className="tag">{exemptCount} kept sharp</span>}
        </div>
        <ScreenMap
          displays={displays}
          active={enabled}
          {...(displays.length > 1 ? { onToggle: (d) => setFocus({ display: { id: d.id, exempt: !d.exempt } }) } : {})}
        />
        {displays.length > 0 && displays.every((d) => d.exempt) && (
          <p className="muted small">Every screen is kept sharp, so nothing is blurred.</p>
        )}
      </section>

      <ErrorNote error={error} />
    </div>
  );
}
