// The tray icon: MySpace keeps running there when its window is closed, so focus blur, the onlooker
// guard and time tracking carry on. Left-click opens the window; right-click shows quick switches.
import { Menu, screen, Tray } from 'electron';
import { appIcon } from './appIcon';

export interface TraySwitch {
  label: string;
  on: boolean;
  /** False when this switch can't be used here (e.g. no time tracking on this OS). */
  available?: boolean;
  set(on: boolean): void;
}

export interface TrayActions {
  open(): void;
  quit(): void;
  /** Read each time the menu opens, so it always shows the current state. */
  switches(): TraySwitch[];
  /** One-off actions under the switches, also read each time. */
  actions(): TrayAction[];
}

export interface TrayAction {
  label: string;
  run?(): void;
  /** Shown greyed out (a status line). */
  enabled?: boolean;
  submenu?: TrayAction[];
}

function item(a: TrayAction): Electron.MenuItemConstructorOptions {
  return {
    label: a.label,
    enabled: a.enabled !== false,
    ...(a.submenu ? { submenu: a.submenu.map(item) } : {}),
    ...(a.run ? { click: () => a.run?.() } : {}),
  };
}

export function createTray(actions: TrayActions): Tray {
  const size = Math.round(16 * screen.getPrimaryDisplay().scaleFactor);
  const tray = new Tray(appIcon(size));
  tray.setToolTip('MySpace');

  tray.on('click', () => actions.open());
  tray.on('right-click', () => {
    const menu = Menu.buildFromTemplate([
      { label: 'Open MySpace', click: () => actions.open() },
      { type: 'separator' },
      ...actions.switches().map((s) => ({
        label: s.label,
        type: 'checkbox' as const,
        checked: s.on,
        enabled: s.available !== false,
        click: () => s.set(!s.on),
      })),
      ...(() => {
        const extra = actions.actions();
        return extra.length ? [{ type: 'separator' as const }, ...extra.map(item)] : [];
      })(),
      { type: 'separator' },
      { label: 'Quit MySpace', click: () => actions.quit() },
    ]);
    tray.popUpContextMenu(menu);
  });
  return tray;
}
