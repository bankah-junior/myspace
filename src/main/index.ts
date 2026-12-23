import { app, BrowserWindow, nativeTheme, shell, type Tray } from 'electron';
import { loadPlatform } from '../platform';
import { IpcChannel, type SessionMinutes, type SessionTarget } from '../shared/ipc';
import { ActivityStore } from './activityStore';
import { appIcon } from './appIcon';
import { AppBlocker } from './appBlocker';
import { SiteBlocker } from './siteBlocker';
import { EyeBreaks } from './eyeBreaks';
import {
  broadcast,
  registerAppIpc,
  registerBlockingIpc,
  registerEyesIpc,
  registerFocusIpc,
  registerOnlookerIpc,
  registerTimeIpc,
  registerUpdatesIpc,
} from './ipc';
import { log } from './log';
import { OnlookerGuard } from './onlooker';
import { FocusOverlay } from './overlay';
import { pageUrl, preloadPath, registerAppScheme, serveAppScheme } from './pages';
import { SettingsStore } from './settingsStore';
import { TimeTracker } from './timeTracker';
import { createTray, type TrayAction } from './tray';
import { Updater } from './updater';

let overlay: FocusOverlay | undefined;
let guard: OnlookerGuard | undefined;
let store: SettingsStore | undefined;
let tracker: TimeTracker | undefined;
let eyes: EyeBreaks | undefined;
let blocker: AppBlocker | undefined;
let sites: SiteBlocker | undefined;
let activity: ActivityStore | undefined;
let tray: Tray | undefined;
let updater: Updater | undefined;
let mainWindow: BrowserWindow | null = null;
/** Set once the user really quits; until then closing the window only hides it to the tray. */
let quitting = false;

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
    icon: appIcon(256),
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
  // Closing hides to the tray, so everything keeps running. Quit is in the tray menu.
  window.on('close', (event) => {
    if (quitting) return;
    event.preventDefault();
    window.hide();
    try {
      showTrayNoteOnce();
    } catch (e) {
      log.warn(`could not show the tray note: ${String(e)}`);
    }
  });
  window.on('closed', () => {
    mainWindow = null;
  });

  // Links open in the user's browser, never inside the app.
  window.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  void window.loadURL(pageUrl('index.html'));
  return window;
}

/** Shows the window, on `page` if given (from the tray). */
function openMainWindow(page?: string): void {
  if (!mainWindow || mainWindow.isDestroyed()) mainWindow = createMainWindow();
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  if (page) {
    const contents = mainWindow.webContents;
    const send = (): void => contents.send(IpcChannel.showPage, page);
    if (contents.isLoading()) contents.once('did-finish-load', send);
    else send();
  }
}

/** The first time the window is closed, say where MySpace went. */
function showTrayNoteOnce(): void {
  if (!store || !tray || store.settings.general.trayNoteShown) return;
  tray.displayBalloon({
    iconType: 'info',
    title: 'MySpace is still running',
    content: 'It keeps working here in the tray. Right-click the icon to quit.',
  });
  store.update((s) => {
    s.general.trayNoteShown = true;
  });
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
  app.on('second-instance', () => openMainWindow());

  void app.whenReady().then(async () => {
    serveAppScheme();
    const platform = await loadPlatform();
    log.info(`MySpace ${app.getVersion()} on ${platform.name}, Electron ${process.versions.electron}`);

    store = new SettingsStore();
    const saved = store.settings;

    registerAppIpc(store, platform, restyleTitleBar);
    nativeTheme.on('updated', restyleTitleBar);

    overlay = new FocusOverlay(platform);
    const focus = registerFocusIpc(platform, overlay, store);

    guard = new OnlookerGuard(platform, saved.onlooker, () => {
      if (guard) broadcast(IpcChannel.onlookerChanged, guard.state);
    });
    const onlooker = registerOnlookerIpc(guard, store);

    activity = new ActivityStore((path) => tracker?.displayName(path) ?? path);
    tracker = new TimeTracker(platform, activity, saved.tracking.idleMinutes, () => {
      if (tracker) broadcast(IpcChannel.timeChanged, tracker.snapshot);
    });
    const time = registerTimeIpc(tracker, activity, store);
    if (saved.tracking.enabled && platform.name === 'windows') tracker.setEnabled(true);

    eyes = new EyeBreaks(platform, activity, saved.eyes.style, () => {
      if (eyes) broadcast(IpcChannel.eyesChanged, eyes.snapshot);
    });
    const eyeBreaks = registerEyesIpc(eyes, store);
    if (saved.eyes.enabled) eyes.setEnabled(true);
    // Development only: MYSPACE_BREAK_NOW=1 starts an eye break 3 s after launch, to see the reminder.
    if (!app.isPackaged && process.env['MYSPACE_BREAK_NOW'] === '1') {
      setTimeout(() => eyeBreaks.act('now'), 3000);
    }

    const nameOf = (path: string): string => tracker?.displayName(path) ?? path;
    const publishBlocking = (): void => {
      if (blocker && sites) broadcast(IpcChannel.blockingChanged, { apps: blocker.snapshot, sites: sites.snapshot });
    };
    // Apps and sites are timed on their own; each keeps its own hand-started session across restarts.
    blocker = new AppBlocker(platform, saved.blocking.apps, saved.blocking.apps.session, nameOf, (persist) => {
      store?.update((s) => {
        s.blocking.apps.session = persist;
      });
      publishBlocking();
    });
    sites = new SiteBlocker(platform, saved.blocking.sites, saved.blocking.sites.session, (persist) => {
      store?.update((s) => {
        s.blocking.sites.session = persist;
      });
      publishBlocking();
    });
    blocker.begin();
    sites.begin();
    const blocking = registerBlockingIpc(blocker, sites, store, platform, activity, nameOf, () => mainWindow);

    // Off until the user says yes: it's the only part of MySpace that goes online.
    updater = new Updater(
      saved.updates,
      (u) =>
        store?.update((s) => {
          s.updates = u;
        }),
      () => {
        if (updater) broadcast(IpcChannel.updatesChanged, updater.state);
      },
      () => openMainWindow('settings'),
    );
    registerUpdatesIpc(updater);
    updater.begin();

    tray = createTray({
      open: () => openMainWindow(),
      quit: () => app.quit(),
      switches: () => [
        { label: 'Focus blur', on: focus.state().enabled, set: (on) => focus.apply({ enabled: on }) },
        { label: 'Onlooker guard', on: onlooker.state().enabled, set: (on) => onlooker.apply({ enabled: on }) },
        { label: 'Eye breaks', on: eyeBreaks.state().enabled, set: (on) => eyeBreaks.apply({ enabled: on }) },
        {
          label: 'Time tracking',
          on: time.state().enabled,
          available: time.state().available,
          set: (on) => time.apply({ enabled: on }),
        },
      ],
      actions: () => {
        const items: TrayAction[] = [];
        const u = updater?.state;
        if (u?.status === 'ready') {
          items.push({ label: `Restart to update to ${u.latest}`, run: () => updater?.act('restart') });
        } else if (u?.status === 'available') {
          items.push({ label: `Download MySpace ${u.latest}…`, run: () => updater?.act('download') });
        }
        const { apps, sites: web } = blocking.state();
        const until = (at: number | null): string =>
          at
            ? `until ${new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
            : 'until you end it';
        // Ending early takes a hold on the page, never one click.
        if (apps.active) {
          items.push({ label: `Apps blocked ${until(apps.until)}`, enabled: false });
          items.push({ label: 'End app blocking…', run: () => openMainWindow('apps') });
        }
        if (web.active) {
          items.push({ label: `Sites blocked ${until(web.until)}`, enabled: false });
          items.push({ label: 'End website blocking…', run: () => openMainWindow('web') });
        }
        const lengths: [string, SessionMinutes][] = [
          ['25 minutes', 25],
          ['50 minutes', 50],
          ['1 hour', 60],
          ['2 hours', 120],
          ['Until I end it', null],
        ];
        const startFor = (target: SessionTarget): TrayAction[] =>
          lengths.map(([label, m]) => ({ label, run: () => blocking.start(target, m) }));
        const canApps = apps.available && !apps.session;
        const canSites = web.available && !web.session;
        const choices: TrayAction[] = [];
        if (canApps && canSites) choices.push({ label: 'Apps and sites', submenu: startFor('both') });
        if (canApps) choices.push({ label: 'Apps only', submenu: startFor('apps') });
        if (canSites) choices.push({ label: 'Sites only', submenu: startFor('sites') });
        if (choices.length) items.push({ label: 'Start a focus session', submenu: choices });
        const e = eyeBreaks.state();
        if (e.enabled) {
          if (e.phase === 'paused') items.push({ label: 'Resume eye breaks', run: () => eyeBreaks.act('resume') });
          else {
            items.push({ label: 'Take an eye break now', run: () => eyeBreaks.act('now') });
            items.push({ label: 'In a meeting: pause eye breaks for 1 hour', run: () => eyeBreaks.act('meeting') });
          }
        }
        return items;
      },
    });

    mainWindow = createMainWindow();

    const shots = process.env['MYSPACE_SHOTS'];
    if (!app.isPackaged && shots) {
      const { captureShotsWhenReady } = await import('./devShots');
      captureShotsWhenReady(mainWindow, shots);
    }

    // Saved as on, or (development only) MYSPACE_ONLOOKER=1 for testing without clicking.
    const devOnlooker = !app.isPackaged && process.env['MYSPACE_ONLOOKER'] === '1';
    if (saved.onlooker.enabled || devOnlooker) guard.setEnabled(true);

    app.on('activate', () => openMainWindow());
  });

  // The window only hides when closed, so this means the app is quitting anyway.
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => {
    quitting = true;
    updater?.dispose();
    eyes?.dispose();
    blocker?.dispose();
    sites?.dispose(); // removes the proxy setting
    tracker?.dispose(); // saves the session still running
    activity?.close();
    store?.flush();
    overlay?.stop();
    guard?.dispose();
    tray?.destroy();
  });
}
