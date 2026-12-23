// The only bridge between the UI and the main process. Expose named functions, never ipcRenderer itself.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { IpcChannel, type FocusChange, type FocusState, type MySpaceApi } from '../shared/ipc';

const api: MySpaceApi = {
  getFocusState: () => ipcRenderer.invoke(IpcChannel.getFocusState) as Promise<FocusState>,
  setFocus: (change: FocusChange) => ipcRenderer.invoke(IpcChannel.setFocus, change) as Promise<FocusState>,
  onFocusChanged: (listener) => {
    const handler = (_event: IpcRendererEvent, state: FocusState): void => listener(state);
    ipcRenderer.on(IpcChannel.focusChanged, handler);
    return () => ipcRenderer.off(IpcChannel.focusChanged, handler);
  },
};

contextBridge.exposeInMainWorld('api', api);
