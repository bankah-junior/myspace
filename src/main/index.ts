import { app, BrowserWindow, shell } from 'electron';
import { join } from 'node:path';
import { loadPlatform } from '../platform';
import { registerIpc } from './ipc';
import { log } from './log';
import { FocusOverlay } from './overlay';

let overlay: FocusOverlay | undefined;

function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1000,
    height: 680,
    minWidth: 720,
    minHeight: 480,
    show: false,
    title: 'MySpace',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  window.once('ready-to-show', () => window.show());

  // Links open in the user's browser, never inside the app.
  window.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  const devServer = process.env['ELECTRON_RENDERER_URL'];
  if (!app.isPackaged && devServer) void window.loadURL(devServer);
  else void window.loadFile(join(import.meta.dirname, '../renderer/index.html'));

  return window;
}

// One instance only: a second launch focuses the existing window.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows().filter((w) => w.isFocusable());
    if (window) {
      if (window.isMinimized()) window.restore();
      window.focus();
    }
  });

  void app.whenReady().then(async () => {
    const platform = await loadPlatform();
    log.info(`MySpace ${app.getVersion()} on ${platform.name}, Electron ${process.versions.electron}`);
    overlay = new FocusOverlay(platform);
    registerIpc(platform, overlay);
    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
    });
  });

  // Until the tray arrives (M1), closing the main window quits the app.
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => overlay?.stop());
}
