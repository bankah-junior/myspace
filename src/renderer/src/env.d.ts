/// <reference types="vite/client" />
import type { MySpaceApi } from '../../shared/ipc';

declare global {
  interface Window {
    api: MySpaceApi;
  }
}

export {};
