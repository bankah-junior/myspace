import type { Platform } from './types';

/** Used on any OS without an adapter yet: every OS feature reports itself unavailable. */
export const unsupportedPlatform: Platform = {
  name: 'unsupported',
  supportsOverlay: false,
  supportsBlur: false,
  windowId: () => 0,
  foregroundWindow: () => null,
  placeBelow: () => false,
  setBlur: () => false,
};
