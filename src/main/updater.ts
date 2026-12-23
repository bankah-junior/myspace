// The opt-in update check: the only part of MySpace that goes online, and only once the user turns it on.
//
// It asks GitHub whether a newer release of MySpace exists. Nothing about the user or their computer is
// sent: GitHub sees an ordinary request from their IP address, and nothing else.
//   - Windows installer and Linux AppImage: electron-updater downloads the update in the background, and it
//     installs when MySpace restarts.
//   - Everything else (portable .exe, .deb, macOS until it's signed, development): GitHub's latest-release
//     answer is read, and the user gets a link to the release page.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { app, net, Notification, shell } from 'electron';
import electronUpdater from 'electron-updater';
import {
  CHECK_EVERY_MS,
  FIRST_CHECK_DELAY_MS,
  isNewer,
  readLatestRelease,
  updateMethod,
  type UpdateMethod,
} from '../core/updates';
import type { UpdateAction, UpdateChange, UpdateState, UpdateStatus } from '../shared/ipc';
import { log } from './log';

const OWNER = 'bankah-junior';
const REPO = 'myspace';
const LATEST_API = `https://api.github.com/repos/${OWNER}/${REPO}/releases/latest`;
const LATEST_PAGE = `https://github.com/${OWNER}/${REPO}/releases/latest`;

interface Saved {
  enabled: boolean;
  asked: boolean;
}

export class Updater {
  private enabled: boolean;
  private asked: boolean;
  readonly method: UpdateMethod;
  private status: UpdateStatus;
  private latest: string | null = null;
  private latestUrl = LATEST_PAGE;
  private progress: number | null = null;
  private checkedAt: number | null = null;
  private error: string | null = null;
  private first: NodeJS.Timeout | undefined;
  private every: NodeJS.Timeout | undefined;
  private busy = false;
  private loggedStatus: UpdateStatus | null = null;
  private wired = false;
  /** Versions already announced with a notification, so each is announced once. */
  private readonly announced = new Set<string>();

  constructor(
    saved: Saved,
    private readonly persist: (saved: Saved) => void,
    private readonly onChange: () => void,
    private readonly openSettings: () => void,
  ) {
    this.enabled = saved.enabled;
    this.asked = saved.asked;
    this.method = updateMethod({
      os: process.platform,
      packaged: app.isPackaged,
      portable: Boolean(process.env['PORTABLE_EXECUTABLE_DIR']),
      appImage: Boolean(process.env['APPIMAGE']),
      hasUpdateConfig: app.isPackaged && existsSync(join(process.resourcesPath, 'app-update.yml')),
    });
    this.status = this.enabled ? 'up-to-date' : 'off';
    log.info(`updates: ${this.enabled ? 'on' : 'off'}, ${this.method}`);
  }

  get state(): UpdateState {
    return {
      enabled: this.enabled,
      asked: this.asked,
      method: this.method,
      status: this.status,
      current: app.getVersion(),
      latest: this.latest,
      progress: this.progress,
      checkedAt: this.checkedAt,
      error: this.error,
    };
  }

  /** Starts the schedule if the user has turned checking on. */
  begin(): void {
    if (this.enabled) this.schedule(FIRST_CHECK_DELAY_MS);
  }

  set(change: UpdateChange): void {
    if (change.asked !== undefined) this.asked = this.asked || change.asked;
    if (change.enabled !== undefined && change.enabled !== this.enabled) {
      this.enabled = change.enabled;
      this.asked = true;
      if (this.enabled) {
        this.status = 'up-to-date';
        this.schedule(0);
      } else {
        this.stop();
        // A downloaded update stays ready; turning checks off only stops looking.
        if (this.status !== 'ready') this.reset('off');
      }
    }
    this.persist({ enabled: this.enabled, asked: this.asked });
    this.onChange();
  }

  act(action: UpdateAction): void {
    if (action === 'check') {
      if (this.enabled) void this.check();
    } else if (action === 'restart') {
      if (this.status === 'ready') electronUpdater.autoUpdater.quitAndInstall(false, true);
    } else {
      void shell.openExternal(this.latestUrl);
    }
  }

  dispose(): void {
    this.stop();
  }

  private schedule(firstInMs: number): void {
    this.stop();
    this.first = setTimeout(() => void this.check(), firstInMs);
    this.every = setInterval(() => void this.check(), CHECK_EVERY_MS);
  }

  private stop(): void {
    clearTimeout(this.first);
    clearInterval(this.every);
    this.first = undefined;
    this.every = undefined;
  }

  private reset(status: UpdateStatus): void {
    this.status = status;
    this.latest = null;
    this.progress = null;
    this.error = null;
  }

  private update(status: UpdateStatus, fields: Partial<Pick<UpdateState, 'latest' | 'progress' | 'error'>> = {}) {
    this.status = status;
    if (fields.latest !== undefined) this.latest = fields.latest;
    this.progress = fields.progress ?? null;
    this.error = fields.error ?? null;
    if (status !== 'checking' && status !== 'downloading') {
      this.checkedAt = Date.now();
      if (status !== this.loggedStatus) log.info(`update check: ${status}${this.latest ? ` (${this.latest})` : ''}`);
      this.loggedStatus = status;
    }
    this.onChange();
  }

  private async check(): Promise<void> {
    // Never interrupt a download, and keep a ready update ready.
    if (!this.enabled || this.busy || this.status === 'downloading' || this.status === 'ready') return;
    this.busy = true;
    this.update('checking');
    try {
      if (this.method === 'install') await this.checkAndDownload();
      else await this.checkRelease();
    } finally {
      this.busy = false;
    }
  }

  /** Reads GitHub's latest release and says whether it's newer. */
  private async checkRelease(): Promise<void> {
    try {
      const res = await net.fetch(LATEST_API, {
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'MySpace-update-check' },
        signal: AbortSignal.timeout(15_000),
      });
      // 404: nothing published yet, or the repository is private.
      if (res.status === 404) return this.update('no-release');
      if (!res.ok) return this.failed(`GitHub answered ${res.status}`);
      const release = readLatestRelease(await res.json());
      if (!release) return this.update('no-release');
      this.latestUrl = release.url;
      if (!isNewer(release.version, app.getVersion())) return this.update('up-to-date', { latest: null });
      this.update('available', { latest: release.version });
      this.announce(release.version, `MySpace ${release.version} is out`, 'Open MySpace to download it.');
    } catch (e) {
      this.failed(e instanceof Error && e.name === 'TimeoutError' ? 'GitHub took too long to answer' : 'offline');
    }
  }

  /** electron-updater: finds, downloads and stages the update, which installs on the next restart. */
  private async checkAndDownload(): Promise<void> {
    const updater = electronUpdater.autoUpdater;
    if (!this.wired) {
      this.wired = true;
      updater.autoDownload = true;
      updater.autoInstallOnAppQuit = true;
      updater.allowPrerelease = false;
      updater.logger = { info: () => {}, warn: (m: unknown) => log.warn(`updater: ${String(m)}`), error: () => {} };
      updater.on('update-available', (info: { version: string }) =>
        this.update('downloading', { latest: info.version, progress: 0 }),
      );
      updater.on('download-progress', (p: { percent: number }) =>
        this.update('downloading', { progress: Math.round(p.percent) }),
      );
      updater.on('update-downloaded', (info: { version: string }) => {
        this.update('ready', { latest: info.version });
        this.announce(info.version, `MySpace ${info.version} is ready`, 'It installs the next time MySpace restarts.');
      });
    }
    try {
      const result = await updater.checkForUpdates();
      if (!result?.isUpdateAvailable) this.update('up-to-date', { latest: null });
    } catch (e) {
      const text = String(e instanceof Error ? e.message : e);
      // A private repository or no published release: GitHub has nothing to offer yet.
      if (/404|Unable to find latest version|No published versions/i.test(text)) this.update('no-release');
      else this.failed(/ENOTFOUND|ECONN|ETIMEDOUT|net::/i.test(text) ? 'offline' : 'the update could not be checked');
    }
  }

  private failed(reason: string): void {
    log.warn(`update check: ${reason}`);
    this.update('error', { error: reason });
  }

  private announce(version: string, title: string, body: string): void {
    if (this.announced.has(version) || !Notification.isSupported()) return;
    this.announced.add(version);
    const note = new Notification({ title, body, silent: true });
    note.on('click', () => this.openSettings());
    note.show();
  }
}
