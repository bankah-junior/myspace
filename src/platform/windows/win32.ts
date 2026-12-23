// Raw Win32 bindings through koffi. Keep this file to declarations; behaviour lives in index.ts.
// HWNDs are passed as intptr_t numbers so they compare with ===.
import koffi from 'koffi';

const user32 = koffi.load('user32.dll');

export const GetForegroundWindow = user32.func('intptr_t __stdcall GetForegroundWindow()') as () => number;

export const SetWindowPos = user32.func(
  'int __stdcall SetWindowPos(intptr_t hWnd, intptr_t hWndInsertAfter, int X, int Y, int cx, int cy, uint32_t uFlags)',
) as (hWnd: number, after: number, x: number, y: number, cx: number, cy: number, flags: number) => number;

export const GetClassNameW = user32.func(
  'int __stdcall GetClassNameW(intptr_t hWnd, _Out_ void *lpClassName, int nMaxCount)',
) as (hWnd: number, out: Buffer, max: number) => number;

export const GetWindowLongPtrW = user32.func('intptr_t __stdcall GetWindowLongPtrW(intptr_t hWnd, int nIndex)') as (
  hWnd: number,
  index: number,
) => number;

export const GetWindowThreadProcessId = user32.func(
  'uint32_t __stdcall GetWindowThreadProcessId(intptr_t hWnd, _Out_ uint32_t *pid)',
) as (hWnd: number, pid: number[]) => number;

export const POINT = koffi.struct('POINT', { x: 'int32_t', y: 'int32_t' });

export const GetCursorPos = user32.func('int __stdcall GetCursorPos(_Out_ POINT *lpPoint)') as (point: {
  x?: number;
  y?: number;
}) => number;

export const WindowFromPoint = user32.func('intptr_t __stdcall WindowFromPoint(POINT point)') as (point: {
  x: number;
  y: number;
}) => number;

export const GetAncestor = user32.func('intptr_t __stdcall GetAncestor(intptr_t hWnd, uint32_t gaFlags)') as (
  hWnd: number,
  flags: number,
) => number;

// Undocumented, but the only blur Windows 11 21H2 offers to an arbitrary window (ADR-003).
export const ACCENT_POLICY = koffi.struct('ACCENT_POLICY', {
  AccentState: 'int',
  AccentFlags: 'int',
  GradientColor: 'uint32_t',
  AnimationId: 'int',
});

koffi.struct('WINDOWCOMPOSITIONATTRIBDATA', {
  Attrib: 'int',
  pvData: 'void *',
  cbData: 'size_t',
});

export const SetWindowCompositionAttribute = user32.func(
  'int __stdcall SetWindowCompositionAttribute(intptr_t hWnd, WINDOWCOMPOSITIONATTRIBDATA *data)',
) as (hWnd: number, data: { Attrib: number; pvData: unknown; cbData: number }) => number;

export const SWP_NOSIZE = 0x1;
export const SWP_NOMOVE = 0x2;
export const SWP_NOACTIVATE = 0x10;
export const HWND_TOPMOST = -1;
export const HWND_NOTOPMOST = -2;
export const GA_ROOTOWNER = 3;
export const GWL_EXSTYLE = -20;
export const WS_EX_TOPMOST = 0x8;
export const WCA_ACCENT_POLICY = 19;
export const ACCENT_ENABLE_BLURBEHIND = 3;
export const ACCENT_ENABLE_ACRYLICBLURBEHIND = 4;

export { koffi };
