// The only bridge between the main window's UI and the main process.
// Expose named functions, never ipcRenderer itself.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import {
  IpcChannel,
  type AppChoice,
  type AppInfo,
  type AppRef,
  type BlockingChange,
  type BlockingState,
  type BlockKind,
  type SessionMinutes,
  type SessionTarget,
  type EyeBreakAction,
  type EyeBreakChange,
  type EyeBreakState,
  type FocusChange,
  type FocusState,
  type MySpaceApi,
  type OnlookerChange,
  type OnlookerState,
  type Theme,
  type TimeChange,
  type TimeReport,
  type TimeState,
  type UpdateAction,
  type UpdateChange,
  type UpdateState,
} from '../shared/ipc';

function subscribe<T>(channel: string, listener: (value: T) => void): () => void {
  const handler = (_event: IpcRendererEvent, value: T): void => listener(value);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.off(channel, handler);
}

const api: MySpaceApi = {
  getFocusState: () => ipcRenderer.invoke(IpcChannel.getFocusState) as Promise<FocusState>,
  setFocus: (change: FocusChange) => ipcRenderer.invoke(IpcChannel.setFocus, change) as Promise<FocusState>,
  onFocusChanged: (listener) => subscribe(IpcChannel.focusChanged, listener),
  getOnlookerState: () => ipcRenderer.invoke(IpcChannel.getOnlookerState) as Promise<OnlookerState>,
  setOnlooker: (change: OnlookerChange) => ipcRenderer.invoke(IpcChannel.setOnlooker, change) as Promise<OnlookerState>,
  onOnlookerChanged: (listener) => subscribe(IpcChannel.onlookerChanged, listener),
  previewPrivacyScreen: () => ipcRenderer.invoke(IpcChannel.previewPrivacy) as Promise<void>,
  getTimeState: () => ipcRenderer.invoke(IpcChannel.getTimeState) as Promise<TimeState>,
  setTime: (change: TimeChange) => ipcRenderer.invoke(IpcChannel.setTime, change) as Promise<TimeState>,
  onTimeChanged: (listener) => subscribe(IpcChannel.timeChanged, listener),
  getTimeReport: (from: string, to: string) =>
    ipcRenderer.invoke(IpcChannel.getTimeReport, from, to) as Promise<TimeReport>,
  getAppIcons: (ids: number[]) => ipcRenderer.invoke(IpcChannel.getAppIcons, ids) as Promise<Record<number, string>>,
  clearTimeHistory: () => ipcRenderer.invoke(IpcChannel.clearTimeHistory) as Promise<void>,
  getEyeBreaks: () => ipcRenderer.invoke(IpcChannel.getEyes) as Promise<EyeBreakState>,
  setEyeBreaks: (change: EyeBreakChange) => ipcRenderer.invoke(IpcChannel.setEyes, change) as Promise<EyeBreakState>,
  onEyeBreaksChanged: (listener) => subscribe(IpcChannel.eyesChanged, listener),
  eyeBreakAction: (action: EyeBreakAction) =>
    ipcRenderer.invoke(IpcChannel.eyesAction, action) as Promise<EyeBreakState>,
  getBlocking: () => ipcRenderer.invoke(IpcChannel.getBlocking) as Promise<BlockingState>,
  setBlocking: (change: BlockingChange) => ipcRenderer.invoke(IpcChannel.setBlocking, change) as Promise<BlockingState>,
  onBlockingChanged: (listener) => subscribe(IpcChannel.blockingChanged, listener),
  startSession: (target: SessionTarget, minutes: SessionMinutes) =>
    ipcRenderer.invoke(IpcChannel.startSession, target, minutes) as Promise<BlockingState>,
  endSession: (kind: BlockKind) => ipcRenderer.invoke(IpcChannel.endSession, kind) as Promise<BlockingState>,
  getAppChoices: () => ipcRenderer.invoke(IpcChannel.getAppChoices) as Promise<AppChoice[]>,
  browseApp: () => ipcRenderer.invoke(IpcChannel.browseApp) as Promise<AppRef | null>,
  getPathIcons: (paths: string[]) =>
    ipcRenderer.invoke(IpcChannel.getPathIcons, paths) as Promise<Record<string, string>>,
  onShowPage: (listener) => subscribe(IpcChannel.showPage, listener),
  getAppInfo: () => ipcRenderer.invoke(IpcChannel.getAppInfo) as Promise<AppInfo>,
  setTheme: (theme: Theme) => ipcRenderer.invoke(IpcChannel.setTheme, theme) as Promise<AppInfo>,
  revealSettingsFile: () => ipcRenderer.invoke(IpcChannel.revealSettings) as Promise<void>,
  getUpdates: () => ipcRenderer.invoke(IpcChannel.getUpdates) as Promise<UpdateState>,
  setUpdates: (change: UpdateChange) => ipcRenderer.invoke(IpcChannel.setUpdates, change) as Promise<UpdateState>,
  onUpdatesChanged: (listener) => subscribe(IpcChannel.updatesChanged, listener),
  updatesAction: (action: UpdateAction) => ipcRenderer.invoke(IpcChannel.updatesAction, action) as Promise<UpdateState>,
};

contextBridge.exposeInMainWorld('api', api);
