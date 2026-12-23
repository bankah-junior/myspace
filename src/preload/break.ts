// Preload for the eye break reminder (corner card or full-screen pause). It shows the countdown and
// can only snooze, skip or pause for a meeting.
import { contextBridge, ipcRenderer } from 'electron';
import { IpcChannel, type BreakApi, type EyeBreakState } from '../shared/ipc';

const api: BreakApi = {
  onState: (listener) => {
    ipcRenderer.on(IpcChannel.eyesChanged, (_event, state: EyeBreakState) => listener(state));
  },
  act: (action) => ipcRenderer.send(IpcChannel.breakAction, action),
};

contextBridge.exposeInMainWorld('eyeBreak', api);
