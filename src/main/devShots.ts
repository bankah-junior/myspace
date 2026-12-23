// Development only: MYSPACE_SHOTS=<folder> opens every page in light and dark, saves a screenshot of
// each, then quits. Used to check the UI without clicking through it. Also exercises saving settings
// (the theme changes go through the same path as the Settings page).
import { app, type BrowserWindow } from 'electron';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { NAV_COUNT } from '../shared/devNav';
import { log } from './log';

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export function captureShotsWhenReady(window: BrowserWindow, dir: string): void {
  window.webContents.once('did-finish-load', () => {
    void (async () => {
      mkdirSync(dir, { recursive: true });
      await wait(1200);
      for (const theme of ['light', 'dark'] as const) {
        await window.webContents.executeJavaScript(`window.api.setTheme('${theme}')`);
        await wait(500);
        for (let i = 1; i <= NAV_COUNT; i++) {
          window.webContents.sendInputEvent({ type: 'keyDown', keyCode: String(i), modifiers: ['control'] });
          window.webContents.sendInputEvent({ type: 'keyUp', keyCode: String(i), modifiers: ['control'] });
          await wait(900);
          const image = await window.webContents.capturePage();
          writeFileSync(join(dir, `${theme}-${i}.png`), image.toPNG());
        }
      }
      log.info(`screenshots saved in ${dir}`);
      app.quit();
    })();
  });
}
