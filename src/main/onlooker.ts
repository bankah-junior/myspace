// The onlooker guard (ADR-006): a hidden camera window counts faces; the rules in core/onlooker
// decide when to hide and restore the screens.
import { BrowserWindow, ipcMain, screen, session, type WebContents } from 'electron';
import { DEFAULT_ONLOOKER_SETTINGS, dismiss, initialOnlookerState, step, type StepResult } from '../core/onlooker';
import { IpcChannel, type CameraStatus, type OnlookerState } from '../shared/ipc';
import type { Platform } from '../platform';
import { log } from './log';
import { pageUrl, preloadPath } from './pages';
import { PrivacyScreen } from './privacyScreen';

const STATUSES: readonly CameraStatus[] = ['starting', 'watching', 'no-camera', 'denied', 'busy', 'error'];
const PREVIEW_MS = 5000;

export interface OnlookerStart {
  restore: OnlookerState['restore'];
  cardPlacement: OnlookerState['cardPlacement'];
}

export class OnlookerGuard {
  readonly state: OnlookerState;

  private rules = initialOnlookerState();
  private detector: BrowserWindow | null = null;
  private readonly privacy: PrivacyScreen;
  private previewTimer: NodeJS.Timeout | null = null;

  /** `onChange` is called whenever `state` changes, so the UI can update. Call setEnabled to start. */
  constructor(
    platform: Platform,
    start: OnlookerStart,
    private readonly onChange: () => void,
  ) {
    this.state = {
      enabled: false,
      restore: start.restore,
      cardPlacement: start.cardPlacement,
      camera: 'off',
      faces: null,
      alert: false,
    };
    this.privacy = new PrivacyScreen(platform);
    this.allowCameraForDetectorOnly();

    ipcMain.on(IpcChannel.detectorFaces, (event, count: unknown) => {
      if (!this.fromDetector(event.sender) || typeof count !== 'number' || !Number.isInteger(count) || count < 0)
        return;
      this.onFaces(count);
    });
    ipcMain.on(IpcChannel.detectorStatus, (event, status: unknown) => {
      if (!this.fromDetector(event.sender) || !STATUSES.includes(status as CameraStatus)) return;
      this.state.camera = status as CameraStatus;
      if (status !== 'watching') this.state.faces = null;
      log.info(`camera: ${this.state.camera}`);
      this.onChange();
    });
    ipcMain.on(IpcChannel.cardDismiss, (event) => {
      if (!this.privacy.isCard(event.sender)) return;
      if (this.previewTimer) this.endPreview();
      else this.apply(dismiss(this.rules));
    });

    // Screens added or removed while hidden: cover the new layout.
    const recover = (): void => {
      if (this.state.alert) this.privacy.show(this.state.cardPlacement, this.state.restore);
    };
    screen.on('display-added', recover);
    screen.on('display-removed', recover);
  }

  setEnabled(enabled: boolean): void {
    if (enabled === this.state.enabled) return;
    this.state.enabled = enabled;
    if (enabled) this.startDetector();
    else this.stopDetector();
  }

  setRestore(restore: OnlookerState['restore']): void {
    this.state.restore = restore;
    if (this.state.alert) this.privacy.show(this.state.cardPlacement, restore);
  }

  setCardPlacement(placement: OnlookerState['cardPlacement']): void {
    this.state.cardPlacement = placement;
    if (this.state.alert) this.privacy.show(placement, this.state.restore);
  }

  /** Shows the cover and card for a few seconds, so the user can see what happens. */
  preview(): void {
    if (this.state.alert) return; // the real thing is already showing
    if (this.previewTimer) clearTimeout(this.previewTimer);
    this.privacy.show(this.state.cardPlacement, this.state.restore, true);
    this.previewTimer = setTimeout(() => this.endPreview(), PREVIEW_MS);
  }

  dispose(): void {
    this.stopDetector();
  }

  private endPreview(): void {
    if (this.previewTimer) clearTimeout(this.previewTimer);
    this.previewTimer = null;
    if (!this.state.alert) this.privacy.hide();
  }

  private onFaces(count: number): void {
    const changed = count !== this.state.faces;
    this.state.faces = count;
    if (changed) log.info(`onlooker: ${count} face(s) in view`);
    const settings = { ...DEFAULT_ONLOOKER_SETTINGS, restore: this.state.restore };
    const result = step(this.rules, { faces: count, at: performance.now() }, settings);
    this.apply(result, changed);
  }

  private apply(result: StepResult, notify = false): void {
    this.rules = result.state;
    if (result.event === 'alert') {
      log.info('onlooker: second face seen, hiding screens');
      if (this.previewTimer) clearTimeout(this.previewTimer);
      this.previewTimer = null;
      this.state.alert = true;
      this.privacy.show(this.state.cardPlacement, this.state.restore);
    } else if (result.event === 'clear') {
      log.info('onlooker: screens restored');
      this.state.alert = false;
      this.privacy.hide();
    }
    if (notify || result.event) this.onChange();
  }

  private startDetector(): void {
    this.state.camera = 'starting';
    this.detector = new BrowserWindow({
      width: 320,
      height: 240,
      show: false,
      skipTaskbar: true,
      webPreferences: {
        preload: preloadPath('detector'),
        sandbox: true,
        contextIsolation: true,
        backgroundThrottling: false, // keeps detecting while hidden
      },
    });
    this.detector.webContents.on('console-message', (details) => {
      if (details.level === 'error' || details.level === 'warning') log.warn(`detector: ${details.message}`);
    });
    this.detector.webContents.on('render-process-gone', (_e, details) => {
      log.error(`detector stopped: ${details.reason}`);
      this.state.camera = 'error';
      this.state.faces = null;
      this.onChange();
    });
    void this.detector.loadURL(pageUrl('detector.html'));
    this.onChange();
  }

  private stopDetector(): void {
    if (this.detector && !this.detector.isDestroyed()) this.detector.destroy();
    this.detector = null;
    this.rules = initialOnlookerState();
    this.state.camera = 'off';
    this.state.faces = null;
    this.state.alert = false;
    this.privacy.hide();
    this.onChange();
  }

  private fromDetector(contents: WebContents): boolean {
    return this.detector !== null && !this.detector.isDestroyed() && this.detector.webContents === contents;
  }

  /** Only the hidden detector window may use the camera; every other permission request is refused. */
  private allowCameraForDetectorOnly(): void {
    const ses = session.defaultSession;
    ses.setPermissionRequestHandler((contents, permission, callback, details) => {
      const wantsVideoOnly =
        permission === 'media' && 'mediaTypes' in details && (details.mediaTypes ?? []).every((t) => t === 'video');
      callback(wantsVideoOnly && this.fromDetector(contents));
    });
    ses.setPermissionCheckHandler((contents, permission) => {
      return permission === 'media' && contents !== null && this.fromDetector(contents);
    });
  }
}
