// Illustrations of the upcoming features. They use sample data and are labelled as previews.
import { Icon } from '../components/Icon';
import type { UpcomingId } from './upcoming';

export function UpcomingPreview({ id }: { id: UpcomingId }): React.JSX.Element {
  switch (id) {
    case 'web':
      return <WebPreview />;
  }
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
