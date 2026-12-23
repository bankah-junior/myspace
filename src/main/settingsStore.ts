// Saves settings to settings.json in the app-data folder (%APPDATA%\MySpace on Windows).
//
// - Reading never fails: a missing file means defaults; a damaged one is kept as
//   settings.damaged-<time>.json for inspection, and defaults are used.
// - Writing is atomic: the new file is written next to the old one, then renamed over it, so a
//   crash mid-write can't leave half a file.
// - Changes are saved shortly after they happen (grouped), and once more when the app quits.
import { app } from 'electron';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { defaultSettings, parseSettings, type Settings } from '../core/settings';
import { log } from './log';

const SAVE_DELAY_MS = 300;

export class SettingsStore {
  readonly file: string;
  private data: Settings;
  private timer: NodeJS.Timeout | null = null;

  constructor(dir: string = app.getPath('userData')) {
    this.file = join(dir, 'settings.json');
    this.data = this.load();
  }

  get settings(): Readonly<Settings> {
    return this.data;
  }

  /** Changes settings and saves them soon. */
  update(change: (settings: Settings) => void): void {
    change(this.data);
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), SAVE_DELAY_MS);
  }

  /** Saves now, if anything is waiting to be saved. */
  flush(): void {
    if (!this.timer) return;
    clearTimeout(this.timer);
    this.timer = null;
    try {
      mkdirSync(dirname(this.file), { recursive: true });
      const temp = `${this.file}.tmp`;
      writeFileSync(temp, `${JSON.stringify(this.data, null, 2)}\n`, 'utf8');
      renameSync(temp, this.file);
    } catch (error) {
      log.error(`could not save settings to ${this.file}`, error);
    }
  }

  private load(): Settings {
    if (!existsSync(this.file)) {
      log.info(`no settings yet; using defaults (${this.file})`);
      return defaultSettings();
    }

    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(this.file, 'utf8'));
    } catch (error) {
      const kept = join(dirname(this.file), `settings.damaged-${Date.now()}.json`);
      log.error(`settings file is damaged; kept it as ${kept} and using defaults`, error);
      try {
        renameSync(this.file, kept);
      } catch {
        // Keeping the copy is a courtesy; carry on with defaults either way.
      }
      return defaultSettings();
    }

    const { settings, problems } = parseSettings(raw);
    for (const p of problems) log.warn(`settings: ${p}`);
    log.info(`settings loaded from ${this.file}`);
    return settings;
  }
}
