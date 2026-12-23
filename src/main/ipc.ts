import { BrowserWindow, ipcMain, screen } from 'electron';
import { withExemption, type DisplayKey } from '../core/displays';
import {
  IpcChannel,
  type CardPlacement,
  type FocusChange,
  type FocusState,
  type OnlookerChange,
  type OverlayMode,
  type RestoreMode,
} from '../shared/ipc';
import type { Platform } from '../platform';
import { describeDisplays, displayKey } from './displays';
import type { OnlookerGuard } from './onlooker';
import type { FocusOverlay } from './overlay';

const MODES: readonly OverlayMode[] = ['blur', 'dim'];
const RESTORES: readonly RestoreMode[] = ['auto', 'manual'];
const PLACEMENTS: readonly CardPlacement[] = ['all', 'main'];

function parseOnlookerChange(value: unknown): OnlookerChange {
  if (typeof value !== 'object' || value === null) throw new Error('invalid onlooker change');
  const v = value as Record<string, unknown>;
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

export function broadcast(channel: string, value: unknown): void {
  for (const w of BrowserWindow.getAllWindows()) {
    if (!w.isDestroyed()) w.webContents.send(channel, value);
  }
}

export function registerOnlookerIpc(guard: OnlookerGuard): void {
  ipcMain.handle(IpcChannel.getOnlookerState, () => guard.state);
  ipcMain.handle(IpcChannel.setOnlooker, (_event, raw: unknown) => {
    const change = parseOnlookerChange(raw);
    if (change.restore) guard.setRestore(change.restore);
    if (change.cardPlacement) guard.setCardPlacement(change.cardPlacement);
    if (change.enabled !== undefined) guard.setEnabled(change.enabled);
    broadcast(IpcChannel.onlookerChanged, guard.state);
    return guard.state;
  });
}

/** Never trust what the renderer sends: check its shape before using it. */
function parseChange(value: unknown): FocusChange {
  if (typeof value !== 'object' || value === null) throw new Error('invalid focus change');
  const v = value as Record<string, unknown>;
  const change: FocusChange = {};
  if (v.enabled !== undefined) {
    if (typeof v.enabled !== 'boolean') throw new Error('enabled must be a boolean');
    change.enabled = v.enabled;
  }
  if (v.mode !== undefined) {
    if (!MODES.includes(v.mode as OverlayMode)) throw new Error('unknown mode');
    change.mode = v.mode as OverlayMode;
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

export function registerIpc(platform: Platform, overlay: FocusOverlay): void {
  let enabled = false;
  let mode: OverlayMode = platform.supportsBlur ? 'blur' : 'dim';
  // Opt-in: no screen is exempt until the user chooses one. Not saved yet (settings arrive in M2).
  let exempt: DisplayKey[] = [];

  const state = (): FocusState => ({
    enabled,
    mode,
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
    const change = parseChange(raw);

    if (change.display) {
      const display = screen.getAllDisplays().find((d) => d.id === change.display?.id);
      if (!display) throw new Error('that screen is no longer connected');
      exempt = withExemption(exempt, displayKey(display), change.display.exempt);
      overlay.setExempt(exempt);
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

    notify();
    return state();
  });
}
