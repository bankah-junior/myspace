import { app, BrowserWindow, ipcMain, nativeTheme, screen, shell } from 'electron';
import { withExemption } from '../core/displays';
import {
  IpcChannel,
  type AppInfo,
  type CardPlacement,
  type FocusChange,
  type FollowMode,
  type FocusState,
  type OnlookerChange,
  type OverlayMode,
  type RestoreMode,
  type Theme,
} from '../shared/ipc';
import type { Platform } from '../platform';
import { describeDisplays, displayKey } from './displays';
import type { OnlookerGuard } from './onlooker';
import type { FocusOverlay } from './overlay';
import type { SettingsStore } from './settingsStore';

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
export function registerFocusIpc(platform: Platform, overlay: FocusOverlay, store: SettingsStore): void {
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

  ipcMain.handle(IpcChannel.setFocus, (_event, raw: unknown) => {
    const change = parseFocusChange(raw);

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
  });
}

/** Onlooker guard: the guard is created from saved settings; this saves every change. */
export function registerOnlookerIpc(guard: OnlookerGuard, store: SettingsStore): void {
  ipcMain.handle(IpcChannel.getOnlookerState, () => guard.state);

  ipcMain.handle(IpcChannel.setOnlooker, (_event, raw: unknown) => {
    const change = parseOnlookerChange(raw);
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
  });

  ipcMain.handle(IpcChannel.previewPrivacy, () => guard.preview());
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
