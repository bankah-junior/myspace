// The focus overlay: one click-through, never-activated window per display, kept directly
// below the front window so everything behind it is blurred or dimmed.
import { BrowserWindow, screen } from 'electron';
import { isExempt, type DisplayKey } from '../core/displays';
import { dwell, initialDwell, type DwellState } from '../core/hoverDwell';
import { decide } from '../core/windowRules';
import { displayKey } from './displays';
import type { FollowMode, OverlayMode } from '../shared/ipc';
import type { ForegroundWindow, Platform, WindowId } from '../platform';
import { log } from './log';

const POLL_MS = 100;
const REPLACE_AFTER_MS = 40; // the foreground change can arrive before the window is raised
const SAFETY_REPLACE_MS = 1000;

const DIM_PAGE = 'data:text/html,<body style="margin:0;background:rgba(0,0,0,.55)"></body>';
const CLEAR_PAGE = 'data:text/html,<body style="margin:0;background:transparent"></body>';

interface Overlay {
  window: BrowserWindow;
  id: WindowId;
}

export class FocusOverlay {
  private overlays: Overlay[] = [];
  private target: WindowId = 0;
  private hidden = false;
  private timers: NodeJS.Timeout[] = [];
  private mode: OverlayMode = 'blur';
  private running = false;
  /** Screens the user chose to keep sharp. Empty by default: every screen is blurred. */
  private exempt: readonly DisplayKey[] = [];
  private followMode: FollowMode = 'click';
  private hover: DwellState = initialDwell;

  constructor(private readonly platform: Platform) {}

  /** Changes which screens stay sharp. Applies at once if the overlay is on. */
  setExempt(exempt: readonly DisplayKey[]): void {
    this.exempt = exempt;
    if (this.running) this.start(this.mode);
  }

  /** Click: the active window stays sharp. Hover: the window under the mouse does. Applies at once. */
  setFollow(follow: FollowMode): void {
    if (follow === this.followMode) return;
    this.followMode = follow;
    this.hover = initialDwell;
    // Back in click mode, return to the active window straight away.
    if (follow === 'click') this.target = 0;
    log.info(`focus follows ${follow === 'click' ? 'the active window' : 'the mouse'}`);
  }

  /** Starts the overlay. Returns the mode actually used: blur falls back to dim if unavailable. */
  start(mode: OverlayMode): OverlayMode {
    this.stop();
    if (!this.platform.supportsOverlay) return mode;
    this.mode = mode === 'blur' && !this.platform.supportsBlur ? 'dim' : mode;
    this.running = true;

    // Listen even if every screen is exempt, so a newly connected screen still gets an overlay.
    screen.on('display-added', this.rebuild);
    screen.on('display-removed', this.rebuild);
    screen.on('display-metrics-changed', this.rebuild);

    const displays = screen.getAllDisplays();
    for (const display of displays) {
      if (isExempt(displayKey(display), this.exempt)) continue;
      const window = new BrowserWindow({
        ...display.bounds,
        frame: false,
        transparent: true,
        backgroundColor: '#00000000',
        resizable: false,
        movable: false,
        focusable: false,
        skipTaskbar: true,
        hasShadow: false,
        show: false,
        webPreferences: { sandbox: true, backgroundThrottling: false },
      });
      window.setIgnoreMouseEvents(true);
      const id = this.platform.windowId(window.getNativeWindowHandle());
      if (this.mode === 'blur' && !this.platform.setBlur(id, 'blur')) {
        log.warn('blur refused by the OS; dimming instead');
        this.mode = 'dim';
      }
      void window.loadURL(this.mode === 'dim' ? DIM_PAGE : CLEAR_PAGE);
      window.once('ready-to-show', () => window.showInactive());
      this.overlays.push({ window, id });
    }

    const exempted = displays.length - this.overlays.length;
    log.info(`focus overlay on: ${this.mode}, ${this.overlays.length} screen(s) blurred, ${exempted} exempt`);
    // Nothing to follow when every screen is exempt.
    if (this.overlays.length > 0) {
      this.timers.push(setInterval(() => this.follow(), POLL_MS));
      this.timers.push(setInterval(() => this.place(), SAFETY_REPLACE_MS));
    }
    return this.mode;
  }

  stop(): void {
    if (this.running) log.info('focus overlay off');
    this.running = false;
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
    screen.off('display-added', this.rebuild);
    screen.off('display-removed', this.rebuild);
    screen.off('display-metrics-changed', this.rebuild);
    for (const o of this.overlays) o.window.destroy();
    this.overlays = [];
    this.target = 0;
    this.hidden = false;
    this.hover = initialDwell;
  }

  private rebuild = (): void => {
    this.start(this.mode);
  };

  private isOwn(id: WindowId): boolean {
    return this.overlays.some((o) => o.id === id);
  }

  private follow(): void {
    // Hover mode starts from the active window, then moves with the mouse.
    if (this.followMode === 'hover' && this.target) this.followMouse();
    else this.followActive();
  }

  private followActive(): void {
    const front = this.platform.foregroundWindow();
    if (!front || front.id === this.target || this.isOwn(front.id)) return;

    switch (decide(front)) {
      case 'desktop':
        this.target = front.id;
        this.setHidden(true);
        return;
      case 'keep':
        return;
      case 'follow':
        this.moveTo(front);
    }
  }

  private followMouse(): void {
    const under = this.platform.windowUnderCursor();
    const id = under && !this.isOwn(under.id) ? under.id : 0;
    const step = dwell(this.hover, id, Date.now());
    this.hover = step.state;
    if (!under || !step.settled || under.id === this.target) return;
    // Over the desktop, the taskbar or a topmost window: keep the last window sharp.
    if (decide(under) !== 'follow') return;
    // Bring it in front (without taking the keyboard), so the window you left is blurred too.
    this.platform.raise(under.id);
    this.moveTo(under);
  }

  private moveTo(window: ForegroundWindow): void {
    this.target = window.id;
    this.setHidden(false);
    this.place();
    setTimeout(() => this.place(), REPLACE_AFTER_MS);
  }

  private place(): void {
    if (!this.target || this.hidden) return;
    for (const o of this.overlays) {
      if (!this.platform.placeBelow(o.id, this.target)) {
        // Most often an elevated (admin) window in front: Windows refuses (UIPI). See R4.
        log.warn(`could not place overlay below window ${this.target}`);
      }
    }
  }

  private setHidden(hidden: boolean): void {
    if (hidden === this.hidden) return;
    this.hidden = hidden;
    for (const o of this.overlays) {
      if (hidden) o.window.hide();
      else o.window.showInactive();
    }
  }
}
