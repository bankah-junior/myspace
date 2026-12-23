// The focus overlay: one click-through, never-activated window per display, kept directly
// below the front window so everything behind it is blurred or dimmed.
import { BrowserWindow, screen } from 'electron';
import { decide } from '../core/windowRules';
import type { OverlayMode } from '../shared/ipc';
import type { Platform, WindowId } from '../platform';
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

  constructor(private readonly platform: Platform) {}

  get running(): boolean {
    return this.overlays.length > 0;
  }

  /** Starts the overlay. Returns the mode actually used: blur falls back to dim if unavailable. */
  start(mode: OverlayMode): OverlayMode {
    this.stop();
    if (!this.platform.supportsOverlay) return mode;
    this.mode = mode === 'blur' && !this.platform.supportsBlur ? 'dim' : mode;

    for (const display of screen.getAllDisplays()) {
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

    this.timers.push(setInterval(() => this.follow(), POLL_MS));
    this.timers.push(setInterval(() => this.place(), SAFETY_REPLACE_MS));
    screen.on('display-added', this.rebuild);
    screen.on('display-removed', this.rebuild);
    screen.on('display-metrics-changed', this.rebuild);
    log.info(`focus overlay on: ${this.mode}, ${this.overlays.length} display(s)`);
    return this.mode;
  }

  stop(): void {
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
    screen.off('display-added', this.rebuild);
    screen.off('display-removed', this.rebuild);
    screen.off('display-metrics-changed', this.rebuild);
    for (const o of this.overlays) o.window.destroy();
    if (this.overlays.length) log.info('focus overlay off');
    this.overlays = [];
    this.target = 0;
    this.hidden = false;
  }

  private rebuild = (): void => {
    this.start(this.mode);
  };

  private isOwn(id: WindowId): boolean {
    return this.overlays.some((o) => o.id === id);
  }

  private follow(): void {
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
        this.target = front.id;
        this.setHidden(false);
        this.place();
        setTimeout(() => this.place(), REPLACE_AFTER_MS);
    }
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
