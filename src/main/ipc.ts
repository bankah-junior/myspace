import { BrowserWindow, ipcMain } from 'electron';
import { IpcChannel, type FocusChange, type FocusState, type OverlayMode } from '../shared/ipc';
import type { Platform } from '../platform';
import type { FocusOverlay } from './overlay';

const MODES: readonly OverlayMode[] = ['blur', 'dim'];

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
  return change;
}

export function registerIpc(platform: Platform, overlay: FocusOverlay): void {
  const state: FocusState = {
    enabled: false,
    mode: platform.supportsBlur ? 'blur' : 'dim',
    blurAvailable: platform.supportsBlur,
    platform: platform.name,
  };

  const broadcast = (): void => {
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send(IpcChannel.focusChanged, state);
  };

  ipcMain.handle(IpcChannel.getFocusState, () => state);

  ipcMain.handle(IpcChannel.setFocus, (_event, raw: unknown) => {
    const change = parseChange(raw);
    if (change.mode) state.mode = change.mode;
    if (change.enabled !== undefined) state.enabled = change.enabled;

    if (state.enabled) state.mode = overlay.start(state.mode);
    else overlay.stop();

    broadcast();
    return state;
  });
}
