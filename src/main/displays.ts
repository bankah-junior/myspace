import { screen, type Display } from 'electron';
import { isExempt, type DisplayKey } from '../core/displays';
import type { DisplayInfo } from '../shared/ipc';

export function displayKey(display: Display): DisplayKey {
  return {
    id: display.id,
    label: display.label,
    width: Math.round(display.bounds.width * display.scaleFactor),
    height: Math.round(display.bounds.height * display.scaleFactor),
  };
}

/** The connected screens, in the order the OS lists them, as the UI shows them. */
export function describeDisplays(exempt: readonly DisplayKey[]): DisplayInfo[] {
  const primaryId = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((display, index) => {
    const key = displayKey(display);
    return {
      id: display.id,
      name: `Screen ${index + 1}`,
      label: display.label || (display.internal ? 'Built-in display' : ''),
      width: key.width,
      height: key.height,
      bounds: { ...display.bounds },
      primary: display.id === primaryId,
      exempt: isExempt(key, exempt),
    };
  });
}
