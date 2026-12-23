import { app, BrowserWindow, dialog, ipcMain, nativeTheme, screen, shell } from 'electron';
import { withExemption } from '../core/displays';
import {
  IpcChannel,
  type AppInfo,
  type CardPlacement,
  SESSION_MINUTES,
  type AppChoice,
  type AppRef,
  type BlockingChange,
  type BlockingState,
  type BlockRules,
  type SessionTarget,
  type BreakStyle,
  type SessionMinutes,
  type EyeBreakAction,
  type EyeBreakChange,
  type EyeBreakState,
  type FocusChange,
  type FollowMode,
  type FocusState,
  type IdleMinutes,
  type TimeChange,
  type OnlookerChange,
  type OnlookerState,
  type TimeState,
  type OverlayMode,
  type RestoreMode,
  type Theme,
  type UpdateAction,
  type UpdateState,
} from '../shared/ipc';
import type { Platform } from '../platform';
import { describeDisplays, displayKey } from './displays';
import type { OnlookerGuard } from './onlooker';
import type { FocusOverlay } from './overlay';
import type { SettingsStore } from './settingsStore';
import type { ActivityStore } from './activityStore';
import type { TimeTracker } from './timeTracker';
import type { EyeBreaks } from './eyeBreaks';
import type { AppBlocker } from './appBlocker';
import type { SiteBlocker } from './siteBlocker';
import type { Updater } from './updater';
import { loosensApps, loosensSites } from '../core/focusSessions';
import { parseSettings, SETTINGS_VERSION } from '../core/settings';
import { IDLE_MINUTES } from '../core/timeTracking';

const MODES: readonly OverlayMode[] = ['blur', 'dim'];
const FOLLOWS: readonly FollowMode[] = ['click', 'hover'];
const RESTORES: readonly RestoreMode[] = ['auto', 'manual'];
const PLACEMENTS: readonly CardPlacement[] = ['all', 'main'];
const THEMES: readonly Theme[] = ['system', 'light', 'dark'];

export function broadcast(channel: string, value: unknown): void {
  for (const w of BrowserWindow.getAllWindows()) {
    if (!w.isDestroyed()) w.webContents.send(channel, value);
  }
}

// Never trust what the renderer sends: check its shape before using it.

function asObject(value: unknown, what: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) throw new Error(`invalid ${what}`);
  return value as Record<string, unknown>;
}

function parseFocusChange(value: unknown): FocusChange {
  const v = asObject(value, 'focus change');
  const change: FocusChange = {};
  if (v.enabled !== undefined) {
    if (typeof v.enabled !== 'boolean') throw new Error('enabled must be a boolean');
    change.enabled = v.enabled;
  }
  if (v.mode !== undefined) {
    if (!MODES.includes(v.mode as OverlayMode)) throw new Error('unknown mode');
    change.mode = v.mode as OverlayMode;
  }
  if (v.follow !== undefined) {
    if (!FOLLOWS.includes(v.follow as FollowMode)) throw new Error('unknown follow mode');
    change.follow = v.follow as FollowMode;
  }
  if (v.display !== undefined) {
    const d = v.display as Record<string, unknown> | null;
    if (typeof d !== 'object' || d === null || typeof d.id !== 'number' || typeof d.exempt !== 'boolean') {
      throw new Error('display must be { id: number, exempt: boolean }');
    }
    change.display = { id: d.id, exempt: d.exempt };
  }
  return change;
}

function parseOnlookerChange(value: unknown): OnlookerChange {
  const v = asObject(value, 'onlooker change');
  const change: OnlookerChange = {};
  if (v.enabled !== undefined) {
    if (typeof v.enabled !== 'boolean') throw new Error('enabled must be a boolean');
    change.enabled = v.enabled;
  }
  if (v.restore !== undefined) {
    if (!RESTORES.includes(v.restore as RestoreMode)) throw new Error('unknown restore mode');
    change.restore = v.restore as RestoreMode;
  }
  if (v.cardPlacement !== undefined) {
    if (!PLACEMENTS.includes(v.cardPlacement as CardPlacement)) throw new Error('unknown card placement');
    change.cardPlacement = v.cardPlacement as CardPlacement;
  }
  return change;
}

/** Focus blur: starts from the saved settings and saves every change. */
/** Applies a change exactly as the UI does (saved, shown everywhere), for the tray. */
export interface Controller<Change, State> {
  apply(change: Change): State;
  state(): State;
}

export function registerFocusIpc(
  platform: Platform,
  overlay: FocusOverlay,
  store: SettingsStore,
): Controller<FocusChange, FocusState> {
  const saved = store.settings.focus;
  let enabled = saved.enabled;
  let mode: OverlayMode = saved.mode === 'blur' && !platform.supportsBlur ? 'dim' : saved.mode;
  let follow = saved.follow;
  let exempt = [...saved.exemptDisplays];

  overlay.setExempt(exempt);
  overlay.setFollow(follow);
  if (enabled) mode = overlay.start(mode);

  const state = (): FocusState => ({
    enabled,
    mode,
    follow,
    blurAvailable: platform.supportsBlur,
    platform: platform.name,
    displays: describeDisplays(exempt),
  });

  const notify = (): void => broadcast(IpcChannel.focusChanged, state());

  // Keep the screen list in the UI current as monitors come and go.
  screen.on('display-added', notify);
  screen.on('display-removed', notify);
  screen.on('display-metrics-changed', notify);

  ipcMain.handle(IpcChannel.getFocusState, () => state());

  const apply = (change: FocusChange): FocusState => {
    if (change.display) {
      const display = screen.getAllDisplays().find((d) => d.id === change.display?.id);
      if (!display) throw new Error('that screen is no longer connected');
      exempt = withExemption(exempt, displayKey(display), change.display.exempt);
      overlay.setExempt(exempt);
    }

    if (change.follow) {
      follow = change.follow;
      overlay.setFollow(follow);
    }

    const restart = change.mode !== undefined && change.mode !== mode;
    if (change.mode) mode = change.mode;
    if (change.enabled !== undefined && change.enabled !== enabled) {
      enabled = change.enabled;
      if (enabled) mode = overlay.start(mode);
      else overlay.stop();
    } else if (enabled && restart) {
      mode = overlay.start(mode);
    }

    store.update((s) => {
      s.focus = { enabled, mode, follow, exemptDisplays: exempt };
    });
    notify();
    return state();
  };

  ipcMain.handle(IpcChannel.setFocus, (_event, raw: unknown) => apply(parseFocusChange(raw)));
  return { apply, state };
}

/** Onlooker guard: the guard is created from saved settings; this saves every change. */
export function registerOnlookerIpc(
  guard: OnlookerGuard,
  store: SettingsStore,
): Controller<OnlookerChange, OnlookerState> {
  ipcMain.handle(IpcChannel.getOnlookerState, () => guard.state);

  const apply = (change: OnlookerChange): OnlookerState => {
    if (change.restore) guard.setRestore(change.restore);
    if (change.cardPlacement) guard.setCardPlacement(change.cardPlacement);
    if (change.enabled !== undefined) guard.setEnabled(change.enabled);
    store.update((s) => {
      s.onlooker = {
        enabled: guard.state.enabled,
        restore: guard.state.restore,
        cardPlacement: guard.state.cardPlacement,
      };
    });
    broadcast(IpcChannel.onlookerChanged, guard.state);
    return guard.state;
  };

  ipcMain.handle(IpcChannel.setOnlooker, (_event, raw: unknown) => apply(parseOnlookerChange(raw)));
  ipcMain.handle(IpcChannel.previewPrivacy, () => guard.preview());
  return { apply, state: () => guard.state };
}

function parseTimeChange(value: unknown): TimeChange {
  const v = asObject(value, 'time tracking change');
  const change: TimeChange = {};
  if (v.enabled !== undefined) {
    if (typeof v.enabled !== 'boolean') throw new Error('enabled must be a boolean');
    change.enabled = v.enabled;
  }
  if (v.idleMinutes !== undefined) {
    if (!IDLE_MINUTES.includes(v.idleMinutes as IdleMinutes)) throw new Error('unknown idle limit');
    change.idleMinutes = v.idleMinutes as IdleMinutes;
  }
  return change;
}

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_REPORT_DAYS = 366;

function parseDayRange(from: unknown, to: unknown): [string, string] {
  if (typeof from !== 'string' || typeof to !== 'string' || !DAY_KEY.test(from) || !DAY_KEY.test(to)) {
    throw new Error('days must be "YYYY-MM-DD"');
  }
  const span = (Date.parse(to) - Date.parse(from)) / 86_400_000;
  if (!(span >= 0 && span < MAX_REPORT_DAYS)) throw new Error('at most a year, from before to');
  return [from, to];
}

/** Time tracking: starts from saved settings; saves every change; serves reports and app icons. */
export function registerTimeIpc(
  tracker: TimeTracker,
  activity: ActivityStore,
  store: SettingsStore,
): Controller<TimeChange, TimeState> {
  const icons = new Map<number, string | null>();

  ipcMain.handle(IpcChannel.getTimeState, () => tracker.snapshot);

  const apply = (change: TimeChange): TimeState => {
    if (change.idleMinutes) tracker.setIdleMinutes(change.idleMinutes);
    if (change.enabled !== undefined) tracker.setEnabled(change.enabled);
    store.update((s) => {
      s.tracking = { enabled: tracker.snapshot.enabled, idleMinutes: tracker.snapshot.idleMinutes };
    });
    broadcast(IpcChannel.timeChanged, tracker.snapshot);
    return tracker.snapshot;
  };

  ipcMain.handle(IpcChannel.setTime, (_event, raw: unknown) => apply(parseTimeChange(raw)));

  ipcMain.handle(IpcChannel.getTimeReport, (_event, from: unknown, to: unknown) => {
    const [f, t] = parseDayRange(from, to);
    tracker.saveOpen(); // include the session still running, up to now
    return activity.report(f, t);
  });

  ipcMain.handle(IpcChannel.getAppIcons, async (_event, ids: unknown) => {
    if (!Array.isArray(ids) || ids.length > 200 || !ids.every((id) => Number.isInteger(id))) {
      throw new Error('ids must be a list of app ids');
    }
    const result: Record<number, string> = {};
    for (const id of ids as number[]) {
      if (!icons.has(id)) {
        const path = activity.pathOf(id);
        const icon = path ? await app.getFileIcon(path, { size: 'normal' }).catch(() => null) : null;
        icons.set(id, icon && !icon.isEmpty() ? icon.toDataURL() : null);
      }
      const icon = icons.get(id);
      if (icon) result[id] = icon;
    }
    return result;
  });

  ipcMain.handle(IpcChannel.clearTimeHistory, () => {
    activity.clear();
    icons.clear();
    tracker.restart();
  });

  return { apply, state: () => tracker.snapshot };
}

const BREAK_STYLES: readonly BreakStyle[] = ['card', 'screen', 'notification'];
const EYE_ACTIONS: readonly EyeBreakAction[] = ['now', 'snooze', 'skip', 'meeting', 'resume'];
/** What the reminder itself may do. */
const REMINDER_ACTIONS: readonly EyeBreakAction[] = ['snooze', 'skip', 'meeting'];

function parseEyeBreakChange(value: unknown): EyeBreakChange {
  const v = asObject(value, 'eye break change');
  const change: EyeBreakChange = {};
  if (v.enabled !== undefined) {
    if (typeof v.enabled !== 'boolean') throw new Error('enabled must be a boolean');
    change.enabled = v.enabled;
  }
  if (v.style !== undefined) {
    if (!BREAK_STYLES.includes(v.style as BreakStyle)) throw new Error('unknown reminder style');
    change.style = v.style as BreakStyle;
  }
  return change;
}

export interface EyeController extends Controller<EyeBreakChange, EyeBreakState> {
  act(action: EyeBreakAction): EyeBreakState;
}

/** Eye breaks: starts from saved settings, saves every change, and takes actions from the page and reminder. */
export function registerEyesIpc(eyes: EyeBreaks, store: SettingsStore): EyeController {
  const apply = (change: EyeBreakChange): EyeBreakState => {
    if (change.style) eyes.setStyle(change.style);
    if (change.enabled !== undefined) eyes.setEnabled(change.enabled);
    store.update((s) => {
      s.eyes = { enabled: eyes.snapshot.enabled, style: eyes.snapshot.style };
    });
    broadcast(IpcChannel.eyesChanged, eyes.snapshot);
    return eyes.snapshot;
  };
  const act = (action: EyeBreakAction): EyeBreakState => {
    eyes.act(action);
    return eyes.snapshot;
  };

  ipcMain.handle(IpcChannel.getEyes, () => eyes.snapshot);
  ipcMain.handle(IpcChannel.setEyes, (_event, raw: unknown) => apply(parseEyeBreakChange(raw)));
  ipcMain.handle(IpcChannel.eyesAction, (_event, action: unknown) => {
    if (!EYE_ACTIONS.includes(action as EyeBreakAction)) throw new Error('unknown eye break action');
    return act(action as EyeBreakAction);
  });
  // From the reminder card or full-screen pause: only its own buttons, only from its own windows.
  ipcMain.on(IpcChannel.breakAction, (event, action: unknown) => {
    if (!eyes.isReminder(event.sender) || !REMINDER_ACTIONS.includes(action as EyeBreakAction)) return;
    act(action as EyeBreakAction);
  });

  return { apply, act, state: () => eyes.snapshot };
}

/** Checks a blocking change with the same rules as the settings file: any problem rejects it. */
function parseBlockingChange(value: unknown, current: BlockRules): BlockRules {
  const v = asObject(value, 'blocking change');
  const unknownKinds = Object.keys(v).filter((k) => k !== 'apps' && k !== 'sites');
  if (unknownKinds.length) throw new Error(`unknown blocking fields: ${unknownKinds.join(', ')}`);
  const merge = <T extends object>(kind: string, now: T, fields: string[]): T => {
    if (v[kind] === undefined) return now;
    const c = asObject(v[kind], `${kind} change`);
    const unknown = Object.keys(c).filter((k) => !fields.includes(k));
    if (unknown.length) throw new Error(`unknown ${kind} fields: ${unknown.join(', ')}`);
    return { ...now, ...c };
  };
  const apps = merge('apps', current.apps, ['mode', 'blockList', 'allowList', 'schedules']);
  const sites = merge('sites', current.sites, ['list', 'schedules']);
  const { settings, problems } = parseSettings({ version: SETTINGS_VERSION, blocking: { apps, sites } });
  if (problems.length) throw new Error(problems.join('; '));
  const { mode, blockList, allowList, schedules } = settings.blocking.apps;
  const s = settings.blocking.sites;
  return { apps: { mode, blockList, allowList, schedules }, sites: { list: s.list, schedules: s.schedules } };
}

export interface BlockingController extends Controller<BlockingChange, BlockingState> {
  start(target: SessionTarget, minutes: SessionMinutes): BlockingState;
}

/** App and website blocking: lists, schedules and sessions, each kind on its own. While a kind is
 * blocking, its rules can only get stricter. */
export function registerBlockingIpc(
  apps: AppBlocker,
  sites: SiteBlocker,
  store: SettingsStore,
  platform: Platform,
  activity: ActivityStore,
  nameOf: (path: string) => string,
  parentWindow: () => BrowserWindow | null,
): BlockingController {
  const state = (): BlockingState => ({ apps: apps.snapshot, sites: sites.snapshot });
  const publish = (): BlockingState => {
    const s = state();
    broadcast(IpcChannel.blockingChanged, s);
    return s;
  };

  const apply = (change: BlockingChange): BlockingState => {
    const now = { apps: apps.currentRules, sites: sites.currentRules };
    const next = parseBlockingChange(change, now);
    if (apps.snapshot.active && loosensApps(now.apps, next.apps)) {
      throw new Error('While apps are blocked you can only add apps and new schedules.');
    }
    if (sites.snapshot.active && loosensSites(now.sites, next.sites)) {
      throw new Error('While sites are blocked you can only add sites and new schedules.');
    }
    apps.setRules(next.apps);
    sites.setRules(next.sites);
    store.update((s) => {
      s.blocking = {
        apps: { ...next.apps, session: s.blocking.apps.session },
        sites: { ...next.sites, session: s.blocking.sites.session },
      };
    });
    return publish();
  };

  const start = (target: SessionTarget, minutes: SessionMinutes): BlockingState => {
    if (!SESSION_MINUTES.includes(minutes)) throw new Error('unknown session length');
    if (target !== 'apps' && target !== 'sites' && target !== 'both') throw new Error('unknown session target');
    // Each kind runs on its own; "both" just starts the two together, skipping one already running.
    if (target === 'both') {
      if (!apps.snapshot.session) apps.start(minutes);
      if (!sites.snapshot.session) sites.start(minutes);
    } else if (target === 'apps') apps.start(minutes);
    else sites.start(minutes);
    return publish();
  };

  ipcMain.handle(IpcChannel.getBlocking, state);
  ipcMain.handle(IpcChannel.setBlocking, (_event, raw: unknown) => apply(raw as BlockingChange));
  ipcMain.handle(IpcChannel.startSession, (_event, target: unknown, minutes: unknown) =>
    start(target as SessionTarget, minutes as SessionMinutes),
  );
  ipcMain.handle(IpcChannel.endSession, (_event, kind: unknown) => {
    if (kind === 'apps') apps.end();
    else if (kind === 'sites') sites.end();
    else throw new Error('unknown kind');
    return publish();
  });

  ipcMain.handle(IpcChannel.getAppChoices, (): AppChoice[] => {
    const self = process.execPath.toLowerCase();
    const choices = new Map<string, AppChoice>();
    const add = (path: string, open: boolean): void => {
      const key = path.toLowerCase();
      if (key === self || key.endsWith('\\explorer.exe') || choices.has(key)) return;
      choices.set(key, { path, name: nameOf(path), open });
    };
    for (const a of platform.openApps()) add(a.path, true);
    for (const a of activity.apps()) add(a.path, false);
    return [...choices.values()];
  });

  ipcMain.handle(IpcChannel.browseApp, async (): Promise<AppRef | null> => {
    const options: Electron.OpenDialogOptions = {
      title: 'Choose an app',
      properties: ['openFile'],
      filters: [{ name: 'Programs', extensions: ['exe'] }],
    };
    const parent = parentWindow();
    const result = parent ? await dialog.showOpenDialog(parent, options) : await dialog.showOpenDialog(options);
    const path = result.canceled ? undefined : result.filePaths[0];
    return path ? { path, name: nameOf(path) } : null;
  });

  const icons = new Map<string, string | null>();
  ipcMain.handle(IpcChannel.getPathIcons, async (_event, paths: unknown) => {
    const ok = (p: unknown): p is string => typeof p === 'string' && p.length <= 1024 && /^[a-z]:\\.+\.exe$/i.test(p);
    if (!Array.isArray(paths) || paths.length > 300 || !paths.every(ok)) throw new Error('paths must be programs');
    const result: Record<string, string> = {};
    for (const path of paths) {
      if (!icons.has(path)) {
        const icon = await app.getFileIcon(path, { size: 'normal' }).catch(() => null);
        icons.set(path, icon && !icon.isEmpty() ? icon.toDataURL() : null);
      }
      const icon = icons.get(path);
      if (icon) result[path] = icon;
    }
    return result;
  });

  return { apply, start, state };
}

/** App-wide: version, theme, where settings live. `onTheme` lets windows restyle their title bar. */
export function registerAppIpc(store: SettingsStore, platform: Platform, onTheme: () => void): void {
  nativeTheme.themeSource = store.settings.appearance.theme;

  const info = (): AppInfo => ({
    version: app.getVersion(),
    platform: platform.name,
    theme: store.settings.appearance.theme,
    settingsFile: store.file,
  });

  ipcMain.handle(IpcChannel.getAppInfo, () => info());

  ipcMain.handle(IpcChannel.setTheme, (_event, theme: unknown) => {
    if (!THEMES.includes(theme as Theme)) throw new Error('unknown theme');
    store.update((s) => {
      s.appearance.theme = theme as Theme;
    });
    nativeTheme.themeSource = theme as Theme;
    onTheme();
    return info();
  });

  ipcMain.handle(IpcChannel.revealSettings, () => {
    // Save first, so a brand-new install has a file to show.
    store.update(() => {});
    store.flush();
    shell.showItemInFolder(store.file);
  });
}

const UPDATE_ACTIONS: readonly UpdateAction[] = ['check', 'restart', 'download'];

export function registerUpdatesIpc(updater: Updater): void {
  ipcMain.handle(IpcChannel.getUpdates, (): UpdateState => updater.state);

  ipcMain.handle(IpcChannel.setUpdates, (_event, change: unknown): UpdateState => {
    if (typeof change !== 'object' || change === null) throw new Error('expected an object');
    const { enabled, asked } = change as Record<string, unknown>;
    if (enabled !== undefined && typeof enabled !== 'boolean') throw new Error('enabled: expected true or false');
    if (asked !== undefined && asked !== true) throw new Error('asked: expected true');
    updater.set({ ...(enabled !== undefined && { enabled }), ...(asked === true && { asked }) });
    return updater.state;
  });

  ipcMain.handle(IpcChannel.updatesAction, (_event, action: unknown): UpdateState => {
    if (!UPDATE_ACTIONS.includes(action as UpdateAction)) throw new Error('unknown update action');
    updater.act(action as UpdateAction);
    return updater.state;
  });
}
