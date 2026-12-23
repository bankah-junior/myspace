import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { UPCOMING, type UpcomingId } from './upcoming';
import { UpcomingPreview } from './UpcomingPreviews';

export function UpcomingPage({ id }: { id: UpcomingId }): React.JSX.Element {
  const f = UPCOMING[id];
  return (
    <div className="page">
      <PageHeader
        eyebrow={
          <span className="upcoming-eyebrow">
            <Icon name="sparkle" size={14} /> Upcoming · {f.milestone}
          </span>
        }
        title={f.title}
        subtitle={f.tagline}
      />

      <section className="upcoming-stage">
        <span className="preview-label">Preview</span>
        <UpcomingPreview id={id} />
      </section>

      <div className="grid-2">
        <section className="panel">
          <h3>What it will do</h3>
          <ul className="facts">
            {f.will.map((w) => (
              <li key={w}>
                <Icon name="check" size={16} /> {w}
              </li>
            ))}
          </ul>
        </section>
        <section className="panel">
          <h3>Good to know</h3>
          <p className="muted">{f.goodToKnow}</p>
          <div className="upcoming-status">
            <Icon name="info" size={16} />
            <span>This feature isn’t available yet. It’s planned for {f.milestone.toLowerCase()}.</span>
          </div>
        </section>
      </div>
    </div>
  );
}
