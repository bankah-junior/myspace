import { app, BrowserWindow, shell } from 'electron';
import { loadPlatform } from '../platform';
import { IpcChannel } from '../shared/ipc';
import { broadcast, registerIpc, registerOnlookerIpc } from './ipc';
import { log } from './log';
import { OnlookerGuard } from './onlooker';
import { FocusOverlay } from './overlay';
import { pageUrl, preloadPath, registerAppScheme, serveAppScheme } from './pages';

let overlay: FocusOverlay | undefined;
let guard: OnlookerGuard | undefined;
let mainWindow: BrowserWindow | null = null;

registerAppScheme();

function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1000,
    height: 760,
    minWidth: 720,
    minHeight: 480,
    show: false,
    title: 'MySpace',
    autoHideMenuBar: true,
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

    overlay = new FocusOverlay(platform);
    registerIpc(platform, overlay);

    guard = new OnlookerGuard(platform, () => {
      if (guard) broadcast(IpcChannel.onlookerChanged, guard.state);
    });
    registerOnlookerIpc(guard);

    mainWindow = createMainWindow();

    // Development only: MYSPACE_ONLOOKER=1 turns the guard on at start, for testing without clicking.
    if (!app.isPackaged && process.env['MYSPACE_ONLOOKER'] === '1') guard.setEnabled(true);

    app.on('activate', () => {
      if (!mainWindow) mainWindow = createMainWindow();
    });
  });

  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => {
    overlay?.stop();
    guard?.dispose();
  });
}
