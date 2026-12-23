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

/** Minutes without input after which time stops counting. */
export type IdleMinutes = 2 | 5 | 10 | 15;

/** counting: an app is being timed. away: idle or locked. paused: nothing known in front. */
export type TimeStatus = 'off' | 'counting' | 'away' | 'paused';

export interface TimeState {
  enabled: boolean;
  idleMinutes: IdleMinutes;
  status: TimeStatus;
  /** The app being timed right now, when counting. */
  current: string | null;
  /** False on an OS where MySpace can't see the front app yet. */
  available: boolean;
}

export interface TimeChange {
  enabled?: boolean;
  idleMinutes?: IdleMinutes;
}

export interface TimeReport {
  /** The days asked for, "YYYY-MM-DD", inclusive. */
  from: string;
  to: string;
  /** Only days with time, in order. Each day's apps are sorted, most time first. */
  days: { day: string; totalMs: number; apps: { id: number; ms: number }[] }[];
  /** Every app that appears in `days`. */
  apps: { id: number; name: string }[];
}

// ---------- App blocking (F2) ----------

/** One app, identified by its program file. The name is only for showing. */
export interface AppRef {
  path: string;
  name: string;
}

/** block: listed apps can't be used during a session. allow: only listed apps can. */
export type BlockMode = 'block' | 'allow';

/** What a focus session blocks: apps or websites. Each has its own sessions and schedules. */
export type BlockKind = 'apps' | 'sites';
export const BLOCK_KINDS: readonly BlockKind[] = ['apps', 'sites'];

/** A weekly time window: on each of `days` (0 = Sunday), from `start` to `end` minutes after midnight.
 * An `end` before `start` runs past midnight into the next day; 0 to MINUTES_PER_DAY is all day. */
export interface Schedule {
  id: string;
  days: number[];
  start: number;
  end: number;
  enabled: boolean;
  /** 'all': everything on the list. Otherwise particular apps (paths) or sites (domains) from it. */
  targets: 'all' | string[];
}

export const MINUTES_PER_DAY = 24 * 60;

export interface AppRules {
  mode: BlockMode;
  blockList: AppRef[];
  allowList: AppRef[];
  schedules: Schedule[];
}

export interface SiteRules {
  /** Blocked websites: domains, subdomains included. */
  list: string[];
  schedules: Schedule[];
}

export interface BlockRules {
  apps: AppRules;
  sites: SiteRules;
}

/** A session started by hand: it blocks everything on the list. */
export interface Session {
  startedAt: number;
  /** null: until ended by hand. */
  endsAt: number | null;
}

/** Session lengths offered, in minutes; null is "until I end it". */
export const SESSION_MINUTES = [25, 50, 60, 120, null] as const;
export type SessionMinutes = (typeof SESSION_MINUTES)[number];

/** How long "End session" must be held. */
export const END_HOLD_MS = 10_000;

/** A schedule blocking right now, and when this occurrence ends. */
export interface RunningSchedule {
  id: string;
  endsAt: number;
}

/** What one kind is blocking right now. */
export interface FocusStatus {
  /** Started by hand, or null. */
  session: Session | null;
  running: RunningSchedule[];
  /** Something is blocked right now (a session or a schedule). */
  active: boolean;
  /** When blocking stops; null while active means "until you end it". */
  until: number | null;
  /** 'all', or the particular apps (paths) or sites blocked now. */
  blocking: 'all' | string[];
  /** When a schedule next starts, within a week. */
  nextScheduleAt: number | null;
}

export interface AppBlockingState extends AppRules, FocusStatus {
  available: boolean;
  /** Since blocking started: how many times an app was blocked, and the last one. */
  blockedCount: number;
  lastBlocked: string | null;
}

export interface SiteBlockingState extends SiteRules, FocusStatus {
  /** Whether it can run here, and why not. */
  available: boolean;
  unavailableReason: string | null;
  /** The proxy setting is in place. */
  applied: boolean;
}

export interface BlockingState {
  apps: AppBlockingState;
  sites: SiteBlockingState;
}

export interface BlockingChange {
  apps?: Partial<AppRules>;
  sites?: Partial<SiteRules>;
}

/** Which kinds a hand-started session blocks. */
export type SessionTarget = BlockKind | 'both';

/** An app for the picker, with where it was found. */
export interface AppChoice extends AppRef {
  open: boolean;
}

/** How a due eye break is shown. */
export type BreakStyle = 'card' | 'screen' | 'notification';

export type EyePhaseName = 'off' | 'working' | 'held' | 'resting' | 'paused';

export interface EyeBreakState {
  enabled: boolean;
  style: BreakStyle;
  phase: EyePhaseName;
  /** Active time left before the next break (working). */
  untilBreakMs: number;
  /** The break's length, and hands-off time still needed (resting). */
  restMs: number;
  restLeftMs: number;
  /** Resting, but the mouse or keyboard is in use, so the countdown is paused. */
  handsOn: boolean;
  /** Why a due break is waiting (held). */
  heldFor: 'call' | 'fullscreen' | null;
  /** When the meeting pause ends (paused), in ms. */
  pausedUntil: number | null;
  canSnooze: boolean;
  /** Today's breaks. */
  today: { taken: number; skipped: number; snoozed: number };
}

export interface EyeBreakChange {
  enabled?: boolean;
  style?: BreakStyle;
}

/** now: take a break now. meeting: pause breaks for an hour. resume: end that pause. */
export type EyeBreakAction = 'now' | 'snooze' | 'skip' | 'meeting' | 'resume';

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

/** Where the update check stands. */
export type UpdateStatus =
  | 'off'
  /** Checking GitHub for a newer version. */
  | 'checking'
  | 'up-to-date'
  /** No release is published yet, or GitHub can't be reached without signing in (a private repository). */
  | 'no-release'
  /** A newer version is out; this install only links to it. */
  | 'available'
  | 'downloading'
  /** Downloaded: installs when MySpace restarts. */
  | 'ready'
  | 'error';

export interface UpdateState {
  enabled: boolean;
  /** The one-time question has been answered. */
  asked: boolean;
  /** 'install': downloads and installs itself. 'notify': links to the download page. */
  method: 'install' | 'notify';
  status: UpdateStatus;
  current: string;
  /** The newer version, once one is found. */
  latest: string | null;
  /** Download progress, 0 to 100, while downloading. */
  progress: number | null;
  /** When GitHub last answered (ms since the epoch). */
  checkedAt: number | null;
  /** A short reason, for 'error'. */
  error: string | null;
}

export interface UpdateChange {
  enabled?: boolean;
  /** Answer the one-time question without changing `enabled` (a "not now"). */
  asked?: boolean;
}

/** check: look now. restart: install a downloaded update. download: open the release page. */
export type UpdateAction = 'check' | 'restart' | 'download';

export const IpcChannel = {
  getUpdates: 'updates:get',
  setUpdates: 'updates:set',
  updatesChanged: 'updates:changed',
  updatesAction: 'updates:action',
  getAppInfo: 'app:info',
  setTheme: 'app:theme',
  revealSettings: 'app:reveal-settings',
  previewPrivacy: 'onlooker:preview',
  getTimeState: 'time:get',
  setTime: 'time:set',
  timeChanged: 'time:changed',
  getTimeReport: 'time:report',
  getAppIcons: 'time:icons',
  clearTimeHistory: 'time:clear',
  getFocusState: 'focus:get',
  setFocus: 'focus:set',
  focusChanged: 'focus:changed',
  getOnlookerState: 'onlooker:get',
  setOnlooker: 'onlooker:set',
  onlookerChanged: 'onlooker:changed',
  detectorFaces: 'detector:faces',
  detectorStatus: 'detector:status',
  cardDismiss: 'card:dismiss',
  getEyes: 'eyes:get',
  setEyes: 'eyes:set',
  eyesChanged: 'eyes:changed',
  eyesAction: 'eyes:action',
  getBlocking: 'blocking:get',
  setBlocking: 'blocking:set',
  blockingChanged: 'blocking:changed',
  startSession: 'blocking:start',
  endSession: 'blocking:end',
  getAppChoices: 'blocking:choices',
  browseApp: 'blocking:browse',
  getPathIcons: 'blocking:icons',
  showPage: 'app:show-page',
  breakAction: 'break:action',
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
  getTimeState(): Promise<TimeState>;
  setTime(change: TimeChange): Promise<TimeState>;
  onTimeChanged(listener: (state: TimeState) => void): () => void;
  /** Time per app for days `from`…`to` ("YYYY-MM-DD", inclusive, at most a year). */
  getTimeReport(from: string, to: string): Promise<TimeReport>;
  /** App icons as data URLs, by app id. Apps without an icon are left out. */
  getAppIcons(ids: number[]): Promise<Record<number, string>>;
  /** Deletes all time tracking history. Cannot be undone. */
  clearTimeHistory(): Promise<void>;
  getEyeBreaks(): Promise<EyeBreakState>;
  setEyeBreaks(change: EyeBreakChange): Promise<EyeBreakState>;
  onEyeBreaksChanged(listener: (state: EyeBreakState) => void): () => void;
  eyeBreakAction(action: EyeBreakAction): Promise<EyeBreakState>;
  getBlocking(): Promise<BlockingState>;
  setBlocking(change: BlockingChange): Promise<BlockingState>;
  onBlockingChanged(listener: (state: BlockingState) => void): () => void;
  /** Starts a session for apps, sites or both; each kind then runs (and ends) on its own. */
  startSession(target: SessionTarget, minutes: SessionMinutes): Promise<BlockingState>;
  /** Ends one kind's blocking now, schedules included; the page asks for a hold first. */
  endSession(kind: BlockKind): Promise<BlockingState>;
  /** Open apps and apps from time tracking, to pick from. */
  getAppChoices(): Promise<AppChoice[]>;
  /** Picks a program file in a file dialog; null if cancelled. */
  browseApp(): Promise<AppRef | null>;
  /** Icons (data URLs) for program files, by path. */
  getPathIcons(paths: string[]): Promise<Record<string, string>>;
  /** Main asks the window to show a page (from the tray). */
  onShowPage(listener: (page: string) => void): () => void;
  getAppInfo(): Promise<AppInfo>;
  setTheme(theme: Theme): Promise<AppInfo>;
  /** Opens File Explorer at the settings file. */
  revealSettingsFile(): Promise<void>;
  getUpdates(): Promise<UpdateState>;
  setUpdates(change: UpdateChange): Promise<UpdateState>;
  onUpdatesChanged(listener: (state: UpdateState) => void): () => void;
  updatesAction(action: UpdateAction): Promise<UpdateState>;
}

/** Exposed to the hidden camera window as `window.detector`. It can only report. */
export interface DetectorApi {
  faces(count: number): void;
  status(status: CameraStatus): void;
}

/** Exposed to the eye break reminder (card or full-screen) as `window.eyeBreak`. */
export interface BreakApi {
  onState(listener: (state: EyeBreakState) => void): void;
  act(action: 'snooze' | 'skip' | 'meeting'): void;
}

/** Exposed to the message card as `window.card`. */
export interface CardApi {
  dismiss(): void;
}
