// Windows adapter. Proven on Windows 11 21H2 in spikes/electron-overlay.
import type { BlurKind, ForegroundWindow, Platform, WindowId } from '../types';
import * as w from './win32';

function describe(id: WindowId): ForegroundWindow {
  return { id, className: className(id), processId: processId(id), topmost: isTopmost(id) };
}

function className(hwnd: WindowId): string {
  const buf = Buffer.alloc(512);
  const length = w.GetClassNameW(hwnd, buf, 256);
  return buf.toString('utf16le', 0, length * 2);
}

function isTopmost(hwnd: WindowId): boolean {
  return (Number(w.GetWindowLongPtrW(hwnd, w.GWL_EXSTYLE)) & w.WS_EX_TOPMOST) !== 0;
}

function processId(hwnd: WindowId): number {
  const pid = [0];
  w.GetWindowThreadProcessId(hwnd, pid);
  return pid[0] ?? 0;
}

export const windowsPlatform: Platform = {
  name: 'windows',
  supportsOverlay: true,
  // 21H2 uses the undocumented accent policy; 22H2+ will use the documented backdrop (ADR-003).
  supportsBlur: true,

  windowId(nativeHandle: Buffer): WindowId {
    return Number(nativeHandle.length === 8 ? nativeHandle.readBigUInt64LE(0) : nativeHandle.readUInt32LE(0));
  },

  foregroundWindow(): ForegroundWindow | null {
    const id = Number(w.GetForegroundWindow());
    return id ? describe(id) : null;
  },

  windowUnderCursor(): ForegroundWindow | null {
    const point: { x?: number; y?: number } = {};
    if (!w.GetCursorPos(point)) return null; // e.g. on the secure desktop (lock screen, UAC)
    // Click-through windows (our overlays) are skipped by WindowFromPoint. A child control, menu or
    // dropdown is traced back to the app window that owns it, so opening a menu doesn't move the focus.
    const hit = Number(w.WindowFromPoint({ x: point.x ?? 0, y: point.y ?? 0 }));
    const id = hit ? Number(w.GetAncestor(hit, w.GA_ROOTOWNER)) || hit : 0;
    return id ? describe(id) : null;
  },

  raise(target: WindowId): boolean {
    // Windows ignores HWND_TOP from an app that isn't in front. Making the window topmost and then
    // not topmost leaves it at the front of ordinary windows, still without activating it.
    const flags = w.SWP_NOMOVE | w.SWP_NOSIZE | w.SWP_NOACTIVATE;
    const up = w.SetWindowPos(target, w.HWND_TOPMOST, 0, 0, 0, 0, flags) !== 0;
    const down = w.SetWindowPos(target, w.HWND_NOTOPMOST, 0, 0, 0, 0, flags) !== 0;
    return up && down;
  },

  placeBelow(overlay: WindowId, target: WindowId): boolean {
    return w.SetWindowPos(overlay, target, 0, 0, 0, 0, w.SWP_NOMOVE | w.SWP_NOSIZE | w.SWP_NOACTIVATE) !== 0;
  },

  setBlur(overlay: WindowId, kind: BlurKind): boolean {
    const accent = w.koffi.alloc(w.ACCENT_POLICY, 1);
    try {
      w.koffi.encode(accent, w.ACCENT_POLICY, {
        AccentState: kind === 'acrylic' ? w.ACCENT_ENABLE_ACRYLICBLURBEHIND : w.ACCENT_ENABLE_BLURBEHIND,
        AccentFlags: 0,
        GradientColor: 0x40000000, // 0xAABBGGRR tint, used by acrylic only
        AnimationId: 0,
      });
      return (
        w.SetWindowCompositionAttribute(overlay, {
          Attrib: w.WCA_ACCENT_POLICY,
          pvData: accent,
          cbData: w.koffi.sizeof(w.ACCENT_POLICY),
        }) !== 0
      );
    } finally {
      w.koffi.free(accent);
    }
  },
};
