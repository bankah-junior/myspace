// The contract between the main process and the UI. Every channel and payload is declared here,
// so main, preload and renderer can't drift apart.

export type OverlayMode = 'blur' | 'dim';

export interface FocusState {
  enabled: boolean;
  mode: OverlayMode;
  /** False when this OS (or this build of it) can't blur; the overlay then dims. */
  blurAvailable: boolean;
  platform: string;
}

export interface FocusChange {
  enabled?: boolean;
  mode?: OverlayMode;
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
