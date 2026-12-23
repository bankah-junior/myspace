// What every OS adapter provides. Code outside src/platform/ only uses this interface.

/** A native window handle as a number (HWND on Windows). */
export type WindowId = number;

export interface ForegroundWindow {
  id: WindowId;
  className: string;
  processId: number;
  topmost: boolean;
}

/** The app that owns the front window, for time tracking. */
export interface FrontApp {
  /** Full path of its program file. Identifies the app. */
  path: string;
  processId: number;
  /** The window in front (for a Store app, its frame). */
  window: WindowId;
}

export type BlurKind = 'blur' | 'acrylic';

/** The user's own proxy settings, as Windows' Internet options hold them. */
export interface ProxySettings {
  /** "Use a proxy server" is on. */
  manualProxy: boolean;
  /** "Use setup script": its address, or null. */
  pacUrl: string | null;
}

export interface Platform {
  readonly name: 'windows' | 'linux' | 'macos' | 'unsupported';
  /** Whether overlays can be kept below the front window on this OS. */
  readonly supportsOverlay: boolean;
  /** Whether a blur can be drawn behind an overlay on this OS and build. */
  readonly supportsBlur: boolean;

  /** Converts Electron's `getNativeWindowHandle()` buffer to a WindowId. */
  windowId(nativeHandle: Buffer): WindowId;
  foregroundWindow(): ForegroundWindow | null;
  /** The app window under the mouse pointer (a menu or child control counts as its app's window). */
  windowUnderCursor(): ForegroundWindow | null;
  /** Brings `target` to the front of ordinary windows without activating it. False if the OS refused. */
  raise(target: WindowId): boolean;
  /** The app in front, or null (nothing in front, or the OS won't say). Store apps resolve to the real app. */
  frontApp(): FrontApp | null;
  /** A program's display name ("Visual Studio Code"), or null if it has none. */
  appDisplayName(path: string): string | null;
  /** True while a full-screen app, game, video or presentation is in front. */
  fullScreenActive(): boolean;
  /** True while another app uses the microphone or camera (a call, most likely). */
  callActive(): boolean;
  /** Minimises `app`'s window and every other visible window of its process. Returns how many. */
  minimizeApp(app: FrontApp): number;
  /** Apps with a visible window, as on the taskbar (Store apps resolve to the real app). */
  openApps(): FrontApp[];
  /** The current user's proxy settings, or null if they can't be read. */
  proxySettings(): ProxySettings | null;
  /** Sets (or with null, removes) the user's setup script address and tells running apps. */
  setPacUrl(url: string | null): boolean;
  /** Puts `overlay` directly below `target` without activating it. False if the OS refused. */
  placeBelow(overlay: WindowId, target: WindowId): boolean;
  /** Turns on a blur behind `overlay`. False if the OS refused. */
  setBlur(overlay: WindowId, kind: BlurKind): boolean;
}
