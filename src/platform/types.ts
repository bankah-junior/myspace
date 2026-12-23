// What every OS adapter provides. Code outside src/platform/ only uses this interface.

/** A native window handle as a number (HWND on Windows). */
export type WindowId = number;

export interface ForegroundWindow {
  id: WindowId;
  className: string;
  processId: number;
  topmost: boolean;
}

export type BlurKind = 'blur' | 'acrylic';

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
  /** Puts `overlay` directly below `target` without activating it. False if the OS refused. */
  placeBelow(overlay: WindowId, target: WindowId): boolean;
  /** Turns on a blur behind `overlay`. False if the OS refused. */
  setBlur(overlay: WindowId, kind: BlurKind): boolean;
}
