import type { Platform } from './types';

/** Used on any OS without an adapter yet: every OS feature reports itself unavailable. */
export const unsupportedPlatform: Platform = {
  name: 'unsupported',
  supportsOverlay: false,
  supportsBlur: false,
  windowId: () => 0,
  foregroundWindow: () => null,
  windowUnderCursor: () => null,
  raise: () => false,
  frontApp: () => null,
  appDisplayName: () => null,
  fullScreenActive: () => false,
  callActive: () => false,
  minimizeApp: () => 0,
  openApps: () => [],
  proxySettings: () => null,
  setPacUrl: () => false,
  placeBelow: () => false,
  setBlur: () => false,
};
