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

export const FindWindowExW = user32.func(
  'intptr_t __stdcall FindWindowExW(intptr_t hWndParent, intptr_t hWndChildAfter, const char16_t *lpszClass, const char16_t *lpszWindow)',
) as (parent: number, after: number, className: string | null, title: string | null) => number;

export const IsWindowVisible = user32.func('int __stdcall IsWindowVisible(intptr_t hWnd)') as (hwnd: number) => number;

export const IsIconic = user32.func('int __stdcall IsIconic(intptr_t hWnd)') as (hwnd: number) => number;

export const GetWindow = user32.func('intptr_t __stdcall GetWindow(intptr_t hWnd, uint32_t uCmd)') as (
  hwnd: number,
  cmd: number,
) => number;

export const GetWindowTextLengthW = user32.func('int __stdcall GetWindowTextLengthW(intptr_t hWnd)') as (
  hwnd: number,
) => number;

export const ShowWindowAsync = user32.func('int __stdcall ShowWindowAsync(intptr_t hWnd, int nCmdShow)') as (
  hwnd: number,
  cmd: number,
) => number;

const dwmapi = koffi.load('dwmapi.dll');

export const DwmGetWindowAttribute = dwmapi.func(
  'int32_t __stdcall DwmGetWindowAttribute(intptr_t hwnd, uint32_t dwAttribute, _Out_ uint32_t *pvAttribute, uint32_t cbAttribute)',
) as (hwnd: number, attribute: number, value: number[], size: number) => number;

const kernel32 = koffi.load('kernel32.dll');

export const OpenProcess = kernel32.func(
  'intptr_t __stdcall OpenProcess(uint32_t dwDesiredAccess, int bInheritHandle, uint32_t dwProcessId)',
) as (access: number, inherit: number, pid: number) => number;

export const QueryFullProcessImageNameW = kernel32.func(
  'int __stdcall QueryFullProcessImageNameW(intptr_t hProcess, uint32_t dwFlags, _Out_ void *lpExeName, _Inout_ uint32_t *lpdwSize)',
) as (process: number, flags: number, out: Buffer, size: number[]) => number;

export const CloseHandle = kernel32.func('int __stdcall CloseHandle(intptr_t hObject)') as (handle: number) => number;

const version = koffi.load('version.dll');

export const GetFileVersionInfoSizeW = version.func(
  'uint32_t __stdcall GetFileVersionInfoSizeW(const char16_t *lptstrFilename, _Out_ uint32_t *lpdwHandle)',
) as (file: string, handle: number[]) => number;

export const GetFileVersionInfoW = version.func(
  'int __stdcall GetFileVersionInfoW(const char16_t *lptstrFilename, uint32_t dwHandle, uint32_t dwLen, _Out_ void *lpData)',
) as (file: string, handle: number, length: number, data: Buffer) => number;

export const VerQueryValueW = version.func(
  'int __stdcall VerQueryValueW(void *pBlock, const char16_t *lpSubBlock, _Out_ void **lplpBuffer, _Out_ uint32_t *puLen)',
) as (block: Buffer, subBlock: string, out: unknown[], length: number[]) => number;

const advapi32 = koffi.load('advapi32.dll');

export const RegOpenKeyExW = advapi32.func(
  'int32_t __stdcall RegOpenKeyExW(intptr_t hKey, const char16_t *lpSubKey, uint32_t ulOptions, uint32_t samDesired, _Out_ intptr_t *phkResult)',
) as (key: number, subKey: string, options: number, access: number, out: number[]) => number;

export const RegEnumKeyExW = advapi32.func(
  'int32_t __stdcall RegEnumKeyExW(intptr_t hKey, uint32_t dwIndex, _Out_ void *lpName, _Inout_ uint32_t *lpcchName, void *lpReserved, void *lpClass, void *lpcchClass, void *lpftLastWriteTime)',
) as (
  key: number,
  index: number,
  name: Buffer,
  length: number[],
  reserved: null,
  cls: null,
  clsLength: null,
  lastWrite: null,
) => number;

export const RegQueryValueExW = advapi32.func(
  'int32_t __stdcall RegQueryValueExW(intptr_t hKey, const char16_t *lpValueName, void *lpReserved, _Out_ uint32_t *lpType, _Out_ void *lpData, _Inout_ uint32_t *lpcbData)',
) as (key: number, name: string, reserved: null, type: number[], data: Buffer, size: number[]) => number;

export const RegCloseKey = advapi32.func('int32_t __stdcall RegCloseKey(intptr_t hKey)') as (key: number) => number;

export const RegSetValueExW = advapi32.func(
  'int32_t __stdcall RegSetValueExW(intptr_t hKey, const char16_t *lpValueName, uint32_t Reserved, uint32_t dwType, const void *lpData, uint32_t cbData)',
) as (key: number, name: string, reserved: number, type: number, data: Buffer, size: number) => number;

export const RegDeleteValueW = advapi32.func(
  'int32_t __stdcall RegDeleteValueW(intptr_t hKey, const char16_t *lpValueName)',
) as (key: number, name: string) => number;

const wininet = koffi.load('wininet.dll');

/** Tells running apps that the Internet settings changed (INTERNET_OPTION_SETTINGS_CHANGED, REFRESH). */
export const InternetSetOptionW = wininet.func(
  'int __stdcall InternetSetOptionW(intptr_t hInternet, uint32_t dwOption, void *lpBuffer, uint32_t dwBufferLength)',
) as (handle: number, option: number, buffer: null, length: number) => number;

const shell32 = koffi.load('shell32.dll');

export const SHQueryUserNotificationState = shell32.func(
  'int32_t __stdcall SHQueryUserNotificationState(_Out_ int32_t *pquns)',
) as (state: number[]) => number;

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
export const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
export const QUNS_BUSY = 2; // a full-screen app
export const QUNS_RUNNING_D3D_FULL_SCREEN = 3; // a full-screen game or video
export const QUNS_PRESENTATION_MODE = 4;
/** HKEY_CURRENT_USER as a sign-extended handle. */
export const HKEY_CURRENT_USER = -0x7fffffff;
export const KEY_READ = 0x20019;
export const KEY_SET_VALUE = 0x2;
export const REG_SZ = 1;
export const REG_DWORD = 4;
export const ERROR_FILE_NOT_FOUND = 2;
export const INTERNET_OPTION_REFRESH = 37;
export const INTERNET_OPTION_SETTINGS_CHANGED = 39;
export const ERROR_SUCCESS = 0;
export const HWND_TOPMOST = -1;
export const HWND_NOTOPMOST = -2;
export const GA_ROOTOWNER = 3;
export const GW_OWNER = 4;
export const SW_MINIMIZE = 6;
export const WS_EX_TOOLWINDOW = 0x80;
export const DWMWA_CLOAKED = 14;
export const GWL_EXSTYLE = -20;
export const WS_EX_TOPMOST = 0x8;
export const WCA_ACCENT_POLICY = 19;
export const ACCENT_ENABLE_BLURBEHIND = 3;
export const ACCENT_ENABLE_ACRYLICBLURBEHIND = 4;

export { koffi };
