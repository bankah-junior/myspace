// Windows adapter. Proven on Windows 11 21H2 in spikes/electron-overlay.
import type { BlurKind, ForegroundWindow, FrontApp, Platform, ProxySettings, WindowId } from '../types';
import * as w from './win32';

function describe(id: WindowId): ForegroundWindow {
  return { id, className: className(id), processId: processId(id), topmost: isTopmost(id) };
}

const hex4 = (n: number): string => n.toString(16).padStart(4, '0');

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

function imagePath(pid: number): string | null {
  const handle = w.OpenProcess(w.PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
  if (!handle) return null; // e.g. an elevated (admin) app; see R4
  try {
    const buf = Buffer.alloc(2048);
    const size = [1024];
    if (!w.QueryFullProcessImageNameW(handle, 0, buf, size)) return null;
    return buf.toString('utf16le', 0, (size[0] ?? 0) * 2);
  } finally {
    w.CloseHandle(handle);
  }
}

const STORE_APP_HOST = 'applicationframehost.exe';

/** The app behind `window`: its process, or for a Store app's frame, the app framed inside it. */
function appOf(window: WindowId): FrontApp | null {
  let pid = processId(window);
  let path = imagePath(pid);
  if (path && path.toLowerCase().endsWith(STORE_APP_HOST)) {
    const core = Number(w.FindWindowExW(window, 0, 'Windows.UI.Core.CoreWindow', null));
    const corePid = core ? processId(core) : 0;
    const corePath = corePid ? imagePath(corePid) : null;
    if (corePath) {
      pid = corePid;
      path = corePath;
    }
  }
  return path ? { path, processId: pid, window } : null;
}

/** Visible top-level windows, as the taskbar shows them: unowned, not tool windows, not hidden by DWM
 * (suspended Store apps are "visible" but cloaked). */
function taskbarWindows(): WindowId[] {
  const out: WindowId[] = [];
  let hwnd = 0;
  for (let i = 0; i < 5000; i++) {
    hwnd = Number(w.FindWindowExW(0, hwnd, null, null));
    if (!hwnd) break;
    if (!w.IsWindowVisible(hwnd) || Number(w.GetWindow(hwnd, w.GW_OWNER))) continue;
    if ((Number(w.GetWindowLongPtrW(hwnd, w.GWL_EXSTYLE)) & w.WS_EX_TOOLWINDOW) !== 0) continue;
    if (!w.GetWindowTextLengthW(hwnd)) continue;
    const cloaked = [0];
    if (w.DwmGetWindowAttribute(hwnd, w.DWMWA_CLOAKED, cloaked, 4) === 0 && cloaked[0]) continue;
    out.push(hwnd);
  }
  return out;
}

function versionString(block: Buffer, subBlock: string): string | null {
  const out: unknown[] = [null];
  const length = [0];
  if (!w.VerQueryValueW(block, subBlock, out, length) || !out[0] || !length[0]) return null;
  return w.koffi.decode(out[0], 'char16_t', length[0]).replace(/\0+$/, '').trim() || null;
}

const MAX_NAME_LENGTH = 60;

// Windows records which apps use the microphone and camera under ConsentStore: an app is using one
// right now when its LastUsedTimeStart is set and LastUsedTimeStop is 0. This is what drives the
// taskbar's "in use" icon. Desktop apps sit under NonPackaged, with \ in their path written as #.
const CONSENT_STORE = 'Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore';

function openKey(parent: number, path: string): number | null {
  const out = [0];
  return w.RegOpenKeyExW(parent, path, 0, w.KEY_READ, out) === w.ERROR_SUCCESS && out[0] ? out[0] : null;
}

function subKeys(key: number): string[] {
  const names: string[] = [];
  const buf = Buffer.alloc(1024);
  for (let i = 0; i < 2000; i++) {
    const length = [512];
    if (w.RegEnumKeyExW(key, i, buf, length, null, null, null, null) !== w.ERROR_SUCCESS) break;
    names.push(buf.toString('utf16le', 0, (length[0] ?? 0) * 2));
  }
  return names;
}

function qword(key: number, name: string): bigint {
  const data = Buffer.alloc(8);
  const size = [8];
  const type = [0];
  if (w.RegQueryValueExW(key, name, null, type, data, size) !== w.ERROR_SUCCESS || size[0] !== 8) return 0n;
  return data.readBigUInt64LE(0);
}

function inUse(parent: number, name: string): boolean {
  const key = openKey(parent, name);
  if (!key) return false;
  try {
    return qword(key, 'LastUsedTimeStart') > 0n && qword(key, 'LastUsedTimeStop') === 0n;
  } finally {
    w.RegCloseKey(key);
  }
}

// The current user's Internet options (what Settings > Network > Proxy shows). Per user: no admin.
const INTERNET_SETTINGS = 'Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings';

function dword(key: number, name: string): number | null {
  const data = Buffer.alloc(4);
  const size = [4];
  const type = [0];
  if (w.RegQueryValueExW(key, name, null, type, data, size) !== w.ERROR_SUCCESS || type[0] !== w.REG_DWORD) return null;
  return data.readUInt32LE(0);
}

function text(key: number, name: string): string | null {
  const data = Buffer.alloc(4096);
  const size = [data.length];
  const type = [0];
  if (w.RegQueryValueExW(key, name, null, type, data, size) !== w.ERROR_SUCCESS || type[0] !== w.REG_SZ) return null;
  return data.toString('utf16le', 0, size[0] ?? 0).replace(/\0+$/, '') || null;
}

/** Whether any app but the excluded ones is using `capability` ("microphone" or "webcam") now. */
function capabilityInUse(capability: string, exclude: ReadonlySet<string>): boolean {
  const root = openKey(w.HKEY_CURRENT_USER, `${CONSENT_STORE}\\${capability}`);
  if (!root) return false;
  try {
    for (const name of subKeys(root)) {
      if (name === 'NonPackaged') {
        const desktop = openKey(root, name);
        if (!desktop) continue;
        try {
          for (const app of subKeys(desktop)) {
            if (!exclude.has(app.toLowerCase()) && inUse(desktop, app)) return true;
          }
        } finally {
          w.RegCloseKey(desktop);
        }
      } else if (inUse(root, name)) {
        return true;
      }
    }
    return false;
  } finally {
    w.RegCloseKey(root);
  }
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

  frontApp(): FrontApp | null {
    const front = Number(w.GetForegroundWindow());
    // Store apps (Settings, Calculator…) are framed by ApplicationFrameHost; appOf finds the real app.
    return front ? appOf(front) : null;
  },

  minimizeApp(app: FrontApp): number {
    const targets = new Set<WindowId>([app.window]);
    for (const hwnd of taskbarWindows()) if (processId(hwnd) === app.processId) targets.add(hwnd);
    let count = 0;
    for (const hwnd of targets) {
      if (w.IsIconic(hwnd)) continue;
      // Async: never waits on an app that has stopped responding. An elevated app refuses (R4).
      if (w.ShowWindowAsync(hwnd, w.SW_MINIMIZE)) count++;
    }
    return count;
  },

  openApps(): FrontApp[] {
    const byPath = new Map<string, FrontApp>();
    for (const hwnd of taskbarWindows()) {
      const app = appOf(hwnd);
      if (app && !byPath.has(app.path.toLowerCase())) byPath.set(app.path.toLowerCase(), app);
    }
    return [...byPath.values()];
  },

  appDisplayName(path: string): string | null {
    const handle = [0];
    const size = w.GetFileVersionInfoSizeW(path, handle);
    if (!size) return null;
    const block = Buffer.alloc(size);
    if (!w.GetFileVersionInfoW(path, 0, size, block)) return null;

    // The first language the file lists, then English (US) as a fallback.
    const languages: string[] = [];
    const out: unknown[] = [null];
    const length = [0];
    if (w.VerQueryValueW(block, '\\VarFileInfo\\Translation', out, length) && out[0] && (length[0] ?? 0) >= 4) {
      const [lang, codePage] = w.koffi.decode(out[0], 'uint16_t', 2) as number[];
      languages.push(`${hex4(lang ?? 0)}${hex4(codePage ?? 0)}`);
    }
    languages.push('040904b0', '040904e4');

    for (const language of languages) {
      for (const field of ['FileDescription', 'ProductName']) {
        const value = versionString(block, `\\StringFileInfo\\${language}\\${field}`);
        if (value && value.length <= MAX_NAME_LENGTH) return value;
      }
    }
    return null;
  },

  fullScreenActive(): boolean {
    const state = [0];
    if (w.SHQueryUserNotificationState(state) !== 0) return false;
    const s = state[0];
    return s === w.QUNS_BUSY || s === w.QUNS_RUNNING_D3D_FULL_SCREEN || s === w.QUNS_PRESENTATION_MODE;
  },

  callActive(): boolean {
    // MySpace's own camera use (the onlooker guard) is not a call.
    const self = new Set([process.execPath.replace(/\\/g, '#').toLowerCase()]);
    return capabilityInUse('microphone', self) || capabilityInUse('webcam', self);
  },

  proxySettings(): ProxySettings | null {
    const key = openKey(w.HKEY_CURRENT_USER, INTERNET_SETTINGS);
    if (!key) return null;
    try {
      return { manualProxy: dword(key, 'ProxyEnable') === 1, pacUrl: text(key, 'AutoConfigURL') };
    } finally {
      w.RegCloseKey(key);
    }
  },

  setPacUrl(url: string | null): boolean {
    const out = [0];
    if (
      w.RegOpenKeyExW(w.HKEY_CURRENT_USER, INTERNET_SETTINGS, 0, w.KEY_READ | w.KEY_SET_VALUE, out) !== w.ERROR_SUCCESS
    ) {
      return false;
    }
    const key = out[0] ?? 0;
    let ok: boolean;
    try {
      if (url === null) {
        const r = w.RegDeleteValueW(key, 'AutoConfigURL');
        ok = r === w.ERROR_SUCCESS || r === w.ERROR_FILE_NOT_FOUND;
      } else {
        const data = Buffer.from(`${url}\0`, 'utf16le');
        ok = w.RegSetValueExW(key, 'AutoConfigURL', 0, w.REG_SZ, data, data.length) === w.ERROR_SUCCESS;
      }
    } finally {
      w.RegCloseKey(key);
    }
    // Browsers and other apps re-read their proxy settings on these two notices.
    w.InternetSetOptionW(0, w.INTERNET_OPTION_SETTINGS_CHANGED, null, 0);
    w.InternetSetOptionW(0, w.INTERNET_OPTION_REFRESH, null, 0);
    return ok;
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
