import { app, BrowserWindow, nativeTheme, shell } from 'electron';
import { loadPlatform } from '../platform';
import { IpcChannel } from '../shared/ipc';
import { broadcast, registerAppIpc, registerFocusIpc, registerOnlookerIpc } from './ipc';
import { log } from './log';
import { OnlookerGuard } from './onlooker';
import { FocusOverlay } from './overlay';
import { pageUrl, preloadPath, registerAppScheme, serveAppScheme } from './pages';
import { SettingsStore } from './settingsStore';

let overlay: FocusOverlay | undefined;
let guard: OnlookerGuard | undefined;
let store: SettingsStore | undefined;
let mainWindow: BrowserWindow | null = null;

// Development only: keep settings and caches in another folder, for testing a fresh install.
const devDataDir = process.env['MYSPACE_USER_DATA'];
if (!app.isPackaged && devDataDir) app.setPath('userData', devDataDir);

registerAppScheme();

/** Window controls drawn by Windows over our own title bar, coloured to match it. */
function titleBarOverlay(): Electron.TitleBarOverlay {
  const dark = nativeTheme.shouldUseDarkColors;
  return { color: dark ? '#16181d' : '#f4f5f8', symbolColor: dark ? '#e8eaed' : '#1c1f24', height: 44 };
}

function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1120,
    height: 760,
    minWidth: 860,
    minHeight: 560,
    show: false,
    title: 'MySpace',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#16181d' : '#f4f5f8',
    titleBarStyle: 'hidden',
    titleBarOverlay: titleBarOverlay(),
    webPreferences: {
      preload: preloadPath('index'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  window.once('ready-to-show', () => window.show());
  window.on('closed', () => {
    mainWindow = null;
    // Until the tray arrives (M1), closing the main window quits the app. Hidden windows (the
    // camera, overlays) would otherwise keep it running.
    app.quit();
  });

  // Links open in the user's browser, never inside the app.
  window.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  void window.loadURL(pageUrl('index.html'));
  return window;
}

function restyleTitleBar(): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setTitleBarOverlay(titleBarOverlay());
    mainWindow.setBackgroundColor(nativeTheme.shouldUseDarkColors ? '#16181d' : '#f4f5f8');
  }
}

// One instance only: a second launch focuses the existing window.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  void app.whenReady().then(async () => {
    serveAppScheme();
    const platform = await loadPlatform();
    log.info(`MySpace ${app.getVersion()} on ${platform.name}, Electron ${process.versions.electron}`);

    store = new SettingsStore();
    const saved = store.settings;

    registerAppIpc(store, platform, restyleTitleBar);
    nativeTheme.on('updated', restyleTitleBar);

    overlay = new FocusOverlay(platform);
    registerFocusIpc(platform, overlay, store);

    guard = new OnlookerGuard(platform, saved.onlooker, () => {
      if (guard) broadcast(IpcChannel.onlookerChanged, guard.state);
    });
    registerOnlookerIpc(guard, store);

    mainWindow = createMainWindow();

    const shots = process.env['MYSPACE_SHOTS'];
    if (!app.isPackaged && shots) {
      const { captureShotsWhenReady } = await import('./devShots');
      captureShotsWhenReady(mainWindow, shots);
    }

    // Saved as on, or (development only) MYSPACE_ONLOOKER=1 for testing without clicking.
    const devOnlooker = !app.isPackaged && process.env['MYSPACE_ONLOOKER'] === '1';
    if (saved.onlooker.enabled || devOnlooker) guard.setEnabled(true);

    app.on('activate', () => {
      if (!mainWindow) mainWindow = createMainWindow();
    });
  });

  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => {
    store?.flush();
    overlay?.stop();
    guard?.dispose();
  });
}
