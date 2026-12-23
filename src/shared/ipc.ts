// The contract between the main process and the UI. Every channel and payload is declared here,
// so main, preload and renderer can't drift apart.

export type OverlayMode = 'blur' | 'dim';

export interface DisplayInfo {
  /** The OS's id for this screen while it stays connected. */
  id: number;
  /** "Screen 1", "Screen 2"…, in the order the OS lists them. */
  name: string;
  /** The monitor's own name, if the OS reports one. */
  label: string;
  /** Physical resolution. */
  width: number;
  height: number;
  primary: boolean;
  /** True when the user chose to keep this screen sharp. */
  exempt: boolean;
}

export interface FocusState {
  enabled: boolean;
  mode: OverlayMode;
  /** False when this OS (or this build of it) can't blur; the overlay then dims. */
  blurAvailable: boolean;
  platform: string;
  displays: DisplayInfo[];
}

export interface FocusChange {
  enabled?: boolean;
  mode?: OverlayMode;
  /** Keep one screen sharp (`exempt: true`) or blur it again (`exempt: false`). */
  display?: { id: number; exempt: boolean };
}

export const IpcChannel = {
  getFocusState: 'focus:get',
  setFocus: 'focus:set',
  focusChanged: 'focus:changed',
} as const;

/** What the preload exposes to the renderer as `window.api`. */
export interface MySpaceApi {
  getFocusState(): Promise<FocusState>;
  setFocus(change: FocusChange): Promise<FocusState>;
  /** Returns a function that stops listening. */
  onFocusChanged(listener: (state: FocusState) => void): () => void;
}
