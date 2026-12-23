// Preload for the hidden camera window. It can only send face counts and its status: nothing else.
import { contextBridge, ipcRenderer } from 'electron';
import { IpcChannel, type CameraStatus, type DetectorApi } from '../shared/ipc';

const api: DetectorApi = {
  faces: (count: number) => ipcRenderer.send(IpcChannel.detectorFaces, count),
  status: (status: CameraStatus) => ipcRenderer.send(IpcChannel.detectorStatus, status),
};

contextBridge.exposeInMainWorld('detector', api);
