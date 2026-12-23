// Preload for the message card shown over the privacy cover. Its only action: "Show my screen".
import { contextBridge, ipcRenderer } from 'electron';
import { IpcChannel, type CardApi } from '../shared/ipc';

const api: CardApi = {
  dismiss: () => ipcRenderer.send(IpcChannel.cardDismiss),
};

contextBridge.exposeInMainWorld('card', api);
