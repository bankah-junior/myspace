// A miniature desktop that shows, live, what the current focus blur settings do: the window in
// front stays sharp, the windows behind are blurred or dimmed.
import type { OverlayMode } from '../../../shared/ipc';

export function DeskPreview({ active, mode }: { active: boolean; mode: OverlayMode }): React.JSX.Element {
  const effect = !active ? 'none' : mode;
  return (
    <div className={`desk desk-${effect}`} aria-hidden="true">
      <div className="desk-wall" />
      <FakeWindow className="win win-back-1" lines={5} />
      <FakeWindow className="win win-back-2" lines={7} />
      <FakeWindow className="win win-back-3" lines={3} />
      <div className="desk-veil" />
      <FakeWindow className="win win-front" lines={6} accent />
      <div className="desk-taskbar">
        <span />
        <span />
        <span className="current" />
        <span />
      </div>
    </div>
  );
}

function FakeWindow({ className, lines, accent = false }: { className: string; lines: number; accent?: boolean }) {
  return (
    <div className={className}>
      <div className="win-bar">
        <i />
        <i />
        <i />
      </div>
      <div className="win-body">
        {accent && <div className="win-hero" />}
        {Array.from({ length: lines }, (_, i) => (
          <div key={i} className="win-line" style={{ width: `${55 + ((i * 37) % 40)}%` }} />
        ))}
      </div>
    </div>
  );
}
