// Hides every screen while someone else may be looking (ADR-006): a blurred, tinted cover over each
// screen, above every other window including the one in front, and a message card on top of it.
// Unlike focus blur, this ignores exempt screens: it's about privacy.
import { BrowserWindow, screen } from 'electron';
import type { CardPlacement, RestoreMode } from '../shared/ipc';
import type { Platform } from '../platform';
import { log } from './log';
import { pageUrl, preloadPath } from './pages';

// Over the blur, a tint makes text unreadable even where the blur is light. Without blur, nearly opaque.
const BLURRED_COVER = 'data:text/html,<body style="margin:0;background:rgba(20,22,26,.55)"></body>';
const SOLID_COVER = 'data:text/html,<body style="margin:0;background:rgba(20,22,26,.97)"></body>';

const CARD_WIDTH = 420;
const CARD_HEIGHT = 168;

export class PrivacyScreen {
  private covers: BrowserWindow[] = [];
  private cards: BrowserWindow[] = [];

  constructor(private readonly platform: Platform) {}

  get shown(): boolean {
    return this.covers.length > 0;
  }

  show(placement: CardPlacement, restore: RestoreMode, preview = false): void {
    this.hide();
    const primaryId = screen.getPrimaryDisplay().id;

    for (const display of screen.getAllDisplays()) {
      this.covers.push(this.makeCover(display.bounds));
    }
    // Cards after covers, so that among topmost windows they sit above them.
    for (const display of screen.getAllDisplays()) {
      if (placement === 'main' && display.id !== primaryId) continue;
      this.cards.push(this.makeCard(display.workArea, restore, preview));
    }
    log.info(`privacy screen on: ${this.covers.length} screen(s), ${this.cards.length} card(s)`);
  }

  hide(): void {
    if (!this.shown) return;
    for (const w of [...this.cards, ...this.covers]) if (!w.isDestroyed()) w.destroy();
    this.cards = [];
    this.covers = [];
    log.info('privacy screen off');
  }

  private makeCover(bounds: Electron.Rectangle): BrowserWindow {
    const cover = new BrowserWindow({
      ...bounds,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      resizable: false,
      movable: false,
      focusable: false,
      skipTaskbar: true,
      hasShadow: false,
      alwaysOnTop: true,
      show: false,
      webPreferences: { sandbox: true },
    });
    cover.setAlwaysOnTop(true, 'screen-saver');
    // Clicks are swallowed, so nothing behind can be used while the screen is hidden.
    const id = this.platform.windowId(cover.getNativeWindowHandle());
    const blurred = this.platform.supportsBlur && this.platform.setBlur(id, 'acrylic');
    void cover.loadURL(blurred ? BLURRED_COVER : SOLID_COVER);
    cover.once('ready-to-show', () => cover.showInactive());
    return cover;
  }

  private makeCard(area: Electron.Rectangle, restore: RestoreMode, preview: boolean): BrowserWindow {
    const card = new BrowserWindow({
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
      x: Math.round(area.x + (area.width - CARD_WIDTH) / 2),
      y: Math.round(area.y + (area.height - CARD_HEIGHT) / 2),
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      show: false,
      webPreferences: { preload: preloadPath('card'), sandbox: true, contextIsolation: true },
    });
    card.setAlwaysOnTop(true, 'screen-saver');
    void card.loadURL(pageUrl('card.html', preview ? { restore, preview: '1' } : { restore }));
    card.once('ready-to-show', () => {
      card.show();
      card.moveTop();
    });
    return card;
  }

  /** True when an IPC message came from one of the cards. */
  isCard(contents: Electron.WebContents): boolean {
    return this.cards.some((c) => !c.isDestroyed() && c.webContents === contents);
  }
}
