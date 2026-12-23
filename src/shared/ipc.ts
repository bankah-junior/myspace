// The contract between the main process and the UI. Every channel and payload is declared here,
// so main, preload and renderer can't drift apart.

export type OverlayMode = 'blur' | 'dim';

/** Which window stays sharp: the one you clicked (Windows' active window) or the one under the mouse. */
export type FollowMode = 'click' | 'hover';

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
  /** Position and size on the desktop, in Windows' scaled units, for drawing the screen layout. */
  bounds: { x: number; y: number; width: number; height: number };
  primary: boolean;
  /** True when the user chose to keep this screen sharp. */
  exempt: boolean;
}

export interface FocusState {
  enabled: boolean;
  mode: OverlayMode;
  follow: FollowMode;
  /** False when this OS (or this build of it) can't blur; the overlay then dims. */
  blurAvailable: boolean;
  platform: string;
  displays: DisplayInfo[];
}

export interface FocusChange {
  enabled?: boolean;
  mode?: OverlayMode;
  follow?: FollowMode;
  /** Keep one screen sharp (`exempt: true`) or blur it again (`exempt: false`). */
  display?: { id: number; exempt: boolean };
}

export type RestoreMode = 'auto' | 'manual';
export type CardPlacement = 'all' | 'main';

/** What the camera detector reports about itself. */
export type CameraStatus = 'off' | 'starting' | 'watching' | 'no-camera' | 'denied' | 'busy' | 'error';

export interface OnlookerState {
  enabled: boolean;
  /** Automatic: the screen comes back when the other person leaves. Manual: only from the card. */
  restore: RestoreMode;
  /** Show the message card on every screen, or on the main screen only. */
  cardPlacement: CardPlacement;
  camera: CameraStatus;
  /** Faces in the latest frame, or null when the camera isn't running. */
  faces: number | null;
  /** True while the screens are hidden. */
  alert: boolean;
}

export interface OnlookerChange {
  enabled?: boolean;
  restore?: RestoreMode;
  cardPlacement?: CardPlacement;
}

export type Theme = 'system' | 'light' | 'dark';

export interface AppInfo {
  version: string;
  platform: string;
  theme: Theme;
  /** Where settings are saved. */
  settingsFile: string;
}

export const IpcChannel = {
  getAppInfo: 'app:info',
  setTheme: 'app:theme',
  revealSettings: 'app:reveal-settings',
  previewPrivacy: 'onlooker:preview',
  getFocusState: 'focus:get',
  setFocus: 'focus:set',
  focusChanged: 'focus:changed',
  getOnlookerState: 'onlooker:get',
  setOnlooker: 'onlooker:set',
  onlookerChanged: 'onlooker:changed',
  detectorFaces: 'detector:faces',
  detectorStatus: 'detector:status',
  cardDismiss: 'card:dismiss',
} as const;

/** What the preload exposes to the main window as `window.api`. */
export interface MySpaceApi {
  getFocusState(): Promise<FocusState>;
  setFocus(change: FocusChange): Promise<FocusState>;
  /** Returns a function that stops listening. */
  onFocusChanged(listener: (state: FocusState) => void): () => void;
  getOnlookerState(): Promise<OnlookerState>;
  setOnlooker(change: OnlookerChange): Promise<OnlookerState>;
  onOnlookerChanged(listener: (state: OnlookerState) => void): () => void;
  /** Shows the privacy cover and card for a few seconds, without a second face. */
  previewPrivacyScreen(): Promise<void>;
  getAppInfo(): Promise<AppInfo>;
  setTheme(theme: Theme): Promise<AppInfo>;
  /** Opens File Explorer at the settings file. */
  revealSettingsFile(): Promise<void>;
}

/** Exposed to the hidden camera window as `window.detector`. It can only report. */
export interface DetectorApi {
  faces(count: number): void;
  status(status: CameraStatus): void;
}

/** Exposed to the message card as `window.card`. */
export interface CardApi {
  dismiss(): void;
}
