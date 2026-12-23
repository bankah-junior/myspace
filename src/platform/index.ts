import type { Platform } from './types';
import { unsupportedPlatform } from './unsupported';

export type * from './types';

/**
 * Loads the adapter for the running OS. Adapters are imported lazily so that, for example,
 * the Windows adapter never tries to load user32.dll on Linux.
 */
export async function loadPlatform(): Promise<Platform> {
  switch (process.platform) {
    case 'win32':
      return (await import('./windows')).windowsPlatform;
    default:
      return unsupportedPlatform;
  }
}
