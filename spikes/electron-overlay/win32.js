// The Win32 calls Electron has no API for, through koffi (no C++ add-on to build).
// HWNDs are passed as intptr_t numbers so they can be compared directly.
const koffi = require('koffi');

const user32 = koffi.load('user32.dll');

const GetForegroundWindow = user32.func('intptr_t __stdcall GetForegroundWindow()');
const SetWindowPos = user32.func(
  'int __stdcall SetWindowPos(intptr_t hWnd, intptr_t hWndInsertAfter, int X, int Y, int cx, int cy, uint32_t uFlags)'
);
const GetClassNameW = user32.func('int __stdcall GetClassNameW(intptr_t hWnd, _Out_ void *lpClassName, int nMaxCount)');
const GetWindowLongPtrW = user32.func('intptr_t __stdcall GetWindowLongPtrW(intptr_t hWnd, int nIndex)');
const GetWindowThreadProcessId = user32.func('uint32_t __stdcall GetWindowThreadProcessId(intptr_t hWnd, _Out_ uint32_t *pid)');

// Undocumented, but the only blur Windows 11 21H2 offers to an arbitrary window.
const ACCENT_POLICY = koffi.struct('ACCENT_POLICY', {
  AccentState: 'int',
  AccentFlags: 'int',
  GradientColor: 'uint32_t',
  AnimationId: 'int',
});
const WINDOWCOMPOSITIONATTRIBDATA = koffi.struct('WINDOWCOMPOSITIONATTRIBDATA', {
  Attrib: 'int',
  pvData: 'void *',
  cbData: 'size_t',
});
const SetWindowCompositionAttribute = user32.func(
  'int __stdcall SetWindowCompositionAttribute(intptr_t hWnd, WINDOWCOMPOSITIONATTRIBDATA *data)'
);

const SWP_NOSIZE = 0x1;
const SWP_NOMOVE = 0x2;
const SWP_NOACTIVATE = 0x10;
const GWL_EXSTYLE = -20;
const WS_EX_TOPMOST = 0x8;
const WCA_ACCENT_POLICY = 19;

const ACCENT = { blur: 3, acrylic: 4 };

function hwndOf(win) {
  const buf = win.getNativeWindowHandle();
  return Number(buf.length === 8 ? buf.readBigUInt64LE(0) : buf.readUInt32LE(0));
}

function className(hwnd) {
  const buf = Buffer.alloc(512);
  const n = GetClassNameW(hwnd, buf, 256);
  return buf.toString('utf16le', 0, n * 2);
}

function isTopmost(hwnd) {
  return (Number(GetWindowLongPtrW(hwnd, GWL_EXSTYLE)) & WS_EX_TOPMOST) !== 0;
}

function processId(hwnd) {
  const pid = [0];
  GetWindowThreadProcessId(hwnd, pid);
  return pid[0];
}

// Put `overlay` directly below `target` in the z-order, without activating it.
function placeBelow(overlay, target) {
  return SetWindowPos(overlay, target, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE) !== 0;
}

// kind: 'blur' | 'acrylic'. color is 0xAABBGGRR (the tint drawn over the blur, acrylic only).
function setAccent(hwnd, kind, color = 0x40000000) {
  const accent = koffi.alloc(ACCENT_POLICY, 1);
  koffi.encode(accent, ACCENT_POLICY, { AccentState: ACCENT[kind], AccentFlags: 0, GradientColor: color, AnimationId: 0 });
  const ok = SetWindowCompositionAttribute(hwnd, {
    Attrib: WCA_ACCENT_POLICY,
    pvData: accent,
    cbData: koffi.sizeof(ACCENT_POLICY),
  });
  koffi.free(accent);
  return ok !== 0;
}

module.exports = { GetForegroundWindow, hwndOf, className, isTopmost, processId, placeBelow, setAccent };
