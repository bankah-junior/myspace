// Shows a due eye break: a card in the corner of the screen you're on, a soft full-screen pause on
// every screen, or a Windows notification. The windows show the live countdown from eyes:changed,
// which reaches every window (see broadcast in ipc.ts).
import { BrowserWindow, Notification, screen } from 'electron';
import type { Platform } from '../platform';
import type { BreakStyle } from '../shared/ipc';
import { log } from './log';
import { pageUrl, preloadPath } from './pages';

const CARD_WIDTH = 380;
const CARD_HEIGHT = 196;
const CARD_MARGIN = 16;
/** Long enough for the "done" moment on the card. */
const CLOSE_AFTER_DONE_MS = 1800;

export class BreakReminder {
  private windows: BrowserWindow[] = [];
  private notification: Notification | null = null;
  private closeTimer: NodeJS.Timeout | undefined;

  constructor(private readonly platform: Platform) {}

  get showing(): boolean {
    return this.windows.length > 0 || this.notification !== null;
  }

  isReminder(contents: Electron.WebContents): boolean {
    return this.windows.some((w) => !w.isDestroyed() && w.webContents === contents);
  }

  show(style: BreakStyle): void {
    this.hide();
    const here = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    if (style === 'notification') {
      this.notification = new Notification({
        title: 'Time for an eye break',
        body: 'Look at something about 6 metres away for 20 seconds. Keep your hands off the mouse and keyboard.',
      });
      this.notification.show();
    } else if (style === 'card') {
      this.windows.push(this.makeCard(here.workArea));
    } else {
      for (const display of screen.getAllDisplays()) {
        this.windows.push(this.makeScreen(display.bounds, display.id === here.id));
      }
    }
    log.info(`eye break reminder: ${style}`);
  }

  /** Closes the reminder; after a break taken, a moment later so the card can say "done". */
  hide(taken = false): void {
    clearTimeout(this.closeTimer);
    this.notification?.close();
    this.notification = null;
    const windows = this.windows;
    this.windows = [];
    const close = (): void => {
      for (const w of windows) if (!w.isDestroyed()) w.destroy();
    };
    if (taken && windows.length) this.closeTimer = setTimeout(close, CLOSE_AFTER_DONE_MS);
    else close();
  }

  private base(bounds: Electron.Rectangle): Electron.BrowserWindowConstructorOptions {
    return {
      ...bounds,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      // Never takes the keyboard from what you're doing; its buttons still take clicks.
      focusable: false,
      skipTaskbar: true,
      hasShadow: false,
      alwaysOnTop: true,
      show: false,
      webPreferences: { preload: preloadPath('break'), sandbox: true, contextIsolation: true },
    };
  }

  private makeCard(area: Electron.Rectangle): BrowserWindow {
    const card = new BrowserWindow(
      this.base({
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        x: area.x + area.width - CARD_WIDTH - CARD_MARGIN,
        y: area.y + area.height - CARD_HEIGHT - CARD_MARGIN,
      }),
    );
    card.setAlwaysOnTop(true, 'pop-up-menu');
    void card.loadURL(pageUrl('break.html', { view: 'card' }));
    card.once('ready-to-show', () => card.showInactive());
    return card;
  }

  private makeScreen(bounds: Electron.Rectangle, main: boolean): BrowserWindow {
    const cover = new BrowserWindow(this.base(bounds));
    cover.setAlwaysOnTop(true, 'screen-saver');
    const id = this.platform.windowId(cover.getNativeWindowHandle());
    const blurred = this.platform.supportsBlur && this.platform.setBlur(id, 'acrylic');
    void cover.loadURL(pageUrl('break.html', { view: 'screen', main: main ? '1' : '0', blurred: blurred ? '1' : '0' }));
    cover.once('ready-to-show', () => cover.showInactive());
    return cover;
  }
}
