// The only bridge between the main window's UI and the main process.
// Expose named functions, never ipcRenderer itself.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import {
  IpcChannel,
  type FocusChange,
  type FocusState,
  type MySpaceApi,
  type OnlookerChange,
  type OnlookerState,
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
};

contextBridge.exposeInMainWorld('api', api);
