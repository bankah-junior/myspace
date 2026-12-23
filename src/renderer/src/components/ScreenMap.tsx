// The user's real screen layout, drawn to scale. Click a screen to keep it sharp or blur it again.
import type { DisplayInfo } from '../../../shared/ipc';

interface ScreenMapProps {
  displays: DisplayInfo[];
  /** Whether focus blur is on: off draws every screen sharp. */
  active: boolean;
  onToggle?: (display: DisplayInfo) => void;
  compact?: boolean;
}

export function ScreenMap({ displays, active, onToggle, compact = false }: ScreenMapProps): React.JSX.Element {
  if (displays.length === 0) return <div className="screen-map-empty">No screens found</div>;

  const minX = Math.min(...displays.map((d) => d.bounds.x));
  const minY = Math.min(...displays.map((d) => d.bounds.y));
  const maxX = Math.max(...displays.map((d) => d.bounds.x + d.bounds.width));
  const maxY = Math.max(...displays.map((d) => d.bounds.y + d.bounds.height));
  const width = maxX - minX;
  const height = maxY - minY;
  const pad = Math.max(width, height) * 0.04;
  const gap = Math.max(width, height) * 0.012; // a little space between touching screens
  const font = Math.min(width, height) * (compact ? 0.11 : 0.075);

  return (
    <svg
      className={`screen-map ${compact ? 'compact' : ''}`}
      viewBox={`${minX - pad} ${minY - pad} ${width + pad * 2} ${height + pad * 2}`}
      role="group"
      aria-label="Your screens"
    >
      <defs>
        <pattern id="blurred" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="40" height="40" fill="var(--map-blur)" />
          <rect width="18" height="40" fill="var(--map-blur-2)" />
        </pattern>
      </defs>
      {displays.map((d) => {
        const blurred = active && !d.exempt;
        const { x, y, width: w, height: h } = d.bounds;
        const toggle = onToggle ? () => onToggle(d) : undefined;
        return (
          <g
            key={d.id}
            className={`screen ${blurred ? 'is-blurred' : 'is-sharp'} ${toggle ? 'is-interactive' : ''}`}
            role={toggle ? 'button' : undefined}
            tabIndex={toggle ? 0 : undefined}
            aria-pressed={toggle ? !d.exempt : undefined}
            aria-label={
              toggle ? `${d.name}${d.label ? `, ${d.label}` : ''}: ${d.exempt ? 'kept sharp' : 'blurred'}` : undefined
            }
            onClick={toggle}
            onKeyDown={(e) => {
              if (toggle && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                toggle();
              }
            }}
          >
            <rect
              x={x + gap}
              y={y + gap}
              width={w - gap * 2}
              height={h - gap * 2}
              rx={Math.min(w, h) * 0.04}
              className="screen-face"
              fill={blurred ? 'url(#blurred)' : 'var(--map-sharp)'}
            />
            <text x={x + w / 2} y={y + h / 2 - font * 0.15} fontSize={font} className="screen-name">
              {d.name.replace('Screen ', '')}
            </text>
            {!compact && (
              <text x={x + w / 2} y={y + h / 2 + font * 1.05} fontSize={font * 0.55} className="screen-sub">
                {d.exempt ? 'Kept sharp' : active ? 'Blurred' : 'Blur off'}
                {d.primary ? ' · Main' : ''}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
