// The short notice shown when a blocked app is minimised: a card in the corner of the screen you're
// on that closes itself. It takes no clicks and never takes the keyboard.
import { BrowserWindow, screen } from 'electron';
import type { BlockMode } from '../shared/ipc';
import { pageUrl } from './pages';

const WIDTH = 360;
const HEIGHT = 116;
const MARGIN = 16;
const SHOW_MS = 4000;

export interface NoticeInfo {
  name: string;
  /** When the session ends, or null if it runs until ended. */
  until: number | null;
  mode: BlockMode;
  /** False if Windows wouldn't let MySpace minimise it (an app running as administrator). */
  minimised: boolean;
}

export class BlockNotice {
  private window: BrowserWindow | null = null;
  private timer: NodeJS.Timeout | undefined;

  show(info: NoticeInfo): void {
    const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
    const bounds = {
      width: WIDTH,
      height: HEIGHT,
      x: area.x + area.width - WIDTH - MARGIN,
      y: area.y + area.height - HEIGHT - MARGIN,
    };
    const query = {
      name: info.name,
      until: info.until ? new Date(info.until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
      mode: info.mode,
      minimised: info.minimised ? '1' : '0',
    };

    if (!this.window || this.window.isDestroyed()) {
      this.window = new BrowserWindow({
        ...bounds,
        frame: false,
        transparent: true,
        backgroundColor: '#00000000',
        resizable: false,
        movable: false,
        minimizable: false,
        maximizable: false,
        focusable: false,
        skipTaskbar: true,
        hasShadow: false,
        alwaysOnTop: true,
        show: false,
        webPreferences: { sandbox: true, contextIsolation: true },
      });
      this.window.setAlwaysOnTop(true, 'pop-up-menu');
      this.window.setIgnoreMouseEvents(true);
      const w = this.window;
      w.once('ready-to-show', () => w.showInactive());
    } else {
      this.window.setBounds(bounds);
      this.window.showInactive();
    }
    void this.window.loadURL(pageUrl('blocked.html', query));

    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.hide(), SHOW_MS);
  }

  hide(): void {
    clearTimeout(this.timer);
    if (this.window && !this.window.isDestroyed()) this.window.hide();
  }

  dispose(): void {
    clearTimeout(this.timer);
    if (this.window && !this.window.isDestroyed()) this.window.destroy();
    this.window = null;
  }
}
