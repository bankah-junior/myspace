// Which screens the user has exempted from the focus blur. Pure logic: no Electron, no OS calls.
//
// A screen's id can change (another port, a dock), so an exemption also remembers the screen's
// name and physical resolution, and matches on those when the id no longer does.

export interface DisplayKey {
  id: number;
  /** The monitor's name as the OS reports it; may be empty. */
  label: string;
  /** Physical pixels, so a scaling change doesn't break the match. */
  width: number;
  height: number;
}

export function sameDisplay(a: DisplayKey, b: DisplayKey): boolean {
  if (a.id === b.id) return true;
  // Without a name, a matching resolution alone is too weak a match.
  return a.label !== '' && a.label === b.label && a.width === b.width && a.height === b.height;
}

export function isExempt(display: DisplayKey, exempt: readonly DisplayKey[]): boolean {
  return exempt.some((k) => sameDisplay(display, k));
}

/** Returns a new exemption list with `display` added (exempt) or removed (not exempt). */
export function withExemption(exempt: readonly DisplayKey[], display: DisplayKey, value: boolean): DisplayKey[] {
  const rest = exempt.filter((k) => !sameDisplay(display, k));
  if (!value) return rest;
  const { id, label, width, height } = display;
  return [...rest, { id, label, width, height }];
}
