// Illustrations of the upcoming features. They use sample data and are labelled as previews.
import { Icon } from '../components/Icon';
import type { UpcomingId } from './upcoming';

export function UpcomingPreview({ id }: { id: UpcomingId }): React.JSX.Element {
  switch (id) {
    case 'apps':
      return <AppsPreview />;
    case 'eyes':
      return <EyesPreview />;
    case 'web':
      return <WebPreview />;
  }
}

const APPS = [
  { name: 'Chat', hue: 210, blocked: true },
  { name: 'Code', hue: 260, blocked: false },
  { name: 'Games', hue: 330, blocked: true },
  { name: 'Docs', hue: 200, blocked: false },
  { name: 'Video', hue: 0, blocked: true },
  { name: 'Notes', hue: 45, blocked: false },
  { name: 'Social', hue: 290, blocked: true },
  { name: 'Mail', hue: 160, blocked: false },
];

function AppsPreview() {
  return (
    <div className="preview preview-apps" aria-hidden="true">
      <div className="preview-toolbar">
        <span className="mini-seg active">Block list</span>
        <span className="mini-seg">Allow list</span>
        <span className="preview-session">Focus session · 9:00–12:00</span>
      </div>
      <div className="app-grid">
        {APPS.map((a) => (
          <div key={a.name} className={`app-tile ${a.blocked ? 'blocked' : ''}`}>
            <span className="app-icon" style={{ background: `hsl(${a.hue} 70% 55%)` }}>
              {a.name[0]}
            </span>
            <span className="app-name">{a.name}</span>
            {a.blocked && (
              <span className="app-lock">
                <Icon name="lock" size={12} />
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function EyesPreview() {
  const r = 70;
  const c = 2 * Math.PI * r;
  return (
    <div className="preview preview-eyes" aria-hidden="true">
      <svg viewBox="0 0 180 180" className="ring">
        <circle cx="90" cy="90" r={r} className="ring-track" />
        <circle
          cx="90"
          cy="90"
          r={r}
          className="ring-progress"
          strokeDasharray={c}
          style={{ ['--ring-c' as string]: c }}
        />
      </svg>
      <div className="ring-center">
        <span className="ring-time">14:32</span>
        <span className="muted small">until your next break</span>
      </div>
      <div className="eyes-rule">
        <span>
          <b>20</b> min on screen
        </span>
        <span>
          <b>6 m</b> look away
        </span>
        <span>
          <b>20</b> sec rest
        </span>
      </div>
    </div>
  );
}

function WebPreview() {
  return (
    <div className="preview preview-web" aria-hidden="true">
      <div className="browser">
        <div className="browser-bar">
          <i />
          <i />
          <i />
          <span className="address">
            <Icon name="lock" size={11} /> video.example
          </span>
        </div>
        <div className="browser-page">
          <span className="blocked-shield">
            <Icon name="shield" size={28} />
          </span>
          <strong>Blocked during focus time</strong>
          <span className="muted small">Back at 12:00, when your session ends</span>
        </div>
      </div>
      <div className="domain-chips">
        {['video.example', 'social.example', 'news.example', 'shop.example'].map((d) => (
          <span key={d} className="domain-chip">
            {d}
          </span>
        ))}
      </div>
    </div>
  );
}
