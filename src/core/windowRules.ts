// Which front windows the focus overlay should follow. Pure logic: no OS calls.

export interface WindowFacts {
  className: string;
  topmost: boolean;
}

/**
 * - `desktop`: the wallpaper is in front, so hide the overlay.
 * - `keep`: a shell surface or topmost window; keep the previous target. Placing the overlay
 *   below a topmost window would make the overlay topmost and cover everything.
 * - `follow`: an ordinary window; place the overlay directly below it.
 */
export type WindowDecision = 'desktop' | 'keep' | 'follow';

const DESKTOP_CLASSES = new Set(['Progman', 'WorkerW']);

const SHELL_CLASSES = new Set([
  'Shell_TrayWnd',
  'Shell_SecondaryTrayWnd',
  'Windows.UI.Core.CoreWindow',
  'XamlExplorerHostIslandWindow',
  'NotifyIconOverflowWindow',
  'TaskListThumbnailWnd',
  'ForegroundStaging',
  'MultitaskingViewFrame',
]);

export function decide(window: WindowFacts): WindowDecision {
  if (DESKTOP_CLASSES.has(window.className)) return 'desktop';
  if (SHELL_CLASSES.has(window.className) || window.topmost) return 'keep';
  return 'follow';
}
