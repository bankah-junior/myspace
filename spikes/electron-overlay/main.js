// Spike: one click-through overlay per display, kept directly below the window in front,
// so everything behind that window is dimmed or blurred.
//
//   npm start -- [dim|acrylic|blur|material] [seconds]
//
//   dim       semi-transparent black, works on any Windows
//   acrylic   undocumented accent-policy acrylic (the only blur open to 21H2)
//   blur      undocumented accent-policy plain blur
//   material  Electron's own setBackgroundMaterial('acrylic'), documented for 22H2+ only
//
// Quits by itself after the given seconds (default 60), or on Ctrl+Alt+Shift+Q.
// Everything it does goes to spike.log next to this file.

const { app, BrowserWindow, screen, globalShortcut } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const w = require('./win32');

const mode = process.argv.find((a) => ['dim', 'acrylic', 'blur', 'material'].includes(a)) || 'dim';
const seconds = Number(process.argv.find((a) => /^\d+$/.test(a)) || 60);

const logFile = path.join(__dirname, 'spike.log');
fs.writeFileSync(logFile, '');
function log(...parts) {
  const line = `${new Date().toISOString().slice(11, 23)} ${parts.join(' ')}`;
  console.log(line);
  fs.appendFileSync(logFile, line + '\n');
}

// Windows the overlay must never go below (they are topmost or are the shell itself).
const SHELL = new Set([
  'Shell_TrayWnd', 'Shell_SecondaryTrayWnd', 'Windows.UI.Core.CoreWindow',
  'XamlExplorerHostIslandWindow', 'NotifyIconOverflowWindow', 'TaskListThumbnailWnd',
  'ForegroundStaging', 'MultitaskingViewFrame',
]);
const DESKTOP = new Set(['Progman', 'WorkerW']);

let overlays = []; // { win, hwnd }
let ownHwnds = new Set();
let target = 0;
let hidden = false;
let stats = { placed: 0, failed: 0, slowest: 0 };

function makeOverlays() {
  for (const d of screen.getAllDisplays()) {
    const win = new BrowserWindow({
      ...d.bounds,
      frame: false,
      transparent: mode !== 'material',
      backgroundColor: '#00000000',
      resizable: false,
      movable: false,
      focusable: false,
      skipTaskbar: true,
      hasShadow: false,
      show: false,
      webPreferences: { backgroundThrottling: false },
    });
    win.setIgnoreMouseEvents(true);
    win.loadFile('overlay.html', { query: { mode } });
    const hwnd = w.hwndOf(win);

    if (mode === 'acrylic' || mode === 'blur') {
      log(`accent ${mode} on display ${d.id}:`, w.setAccent(hwnd, mode) ? 'accepted' : 'REFUSED');
    } else if (mode === 'material') {
      try {
        win.setBackgroundMaterial('acrylic');
        log(`setBackgroundMaterial(acrylic) on display ${d.id}: called (look for blur; 21H2 is expected to show none)`);
      } catch (e) {
        log('setBackgroundMaterial threw:', e.message);
      }
    }

    win.once('ready-to-show', () => win.showInactive());
    overlays.push({ win, hwnd });
    ownHwnds.add(hwnd);
    log(`overlay for display ${d.id} ${d.bounds.width}x${d.bounds.height} @${d.scaleFactor}x, hwnd ${hwnd}`);
  }
}

function setHidden(h) {
  if (h === hidden) return;
  hidden = h;
  for (const o of overlays) (h ? o.win.hide() : o.win.showInactive());
  log(h ? 'desktop in front: overlays hidden' : 'overlays shown again');
}

function place(reason) {
  if (!target) return;
  for (const o of overlays) {
    const t0 = process.hrtime.bigint();
    const ok = w.placeBelow(o.hwnd, target);
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    stats.slowest = Math.max(stats.slowest, ms);
    ok ? stats.placed++ : stats.failed++;
    if (!ok) log(`SetWindowPos below ${target} FAILED (${reason}); an elevated window? (UIPI)`);
  }
}

function tick() {
  const fg = w.GetForegroundWindow();
  if (!fg || fg === target || ownHwnds.has(fg)) return;
  const cls = w.className(fg);

  if (DESKTOP.has(cls)) {
    target = fg;
    setHidden(true);
    return;
  }
  if (SHELL.has(cls) || w.isTopmost(fg)) {
    log(`skip ${cls}${w.isTopmost(fg) ? ' (topmost)' : ''}: keep the previous target`);
    target = target || 0;
    return;
  }

  target = fg;
  setHidden(false);
  log(`front window: ${cls} hwnd ${fg} pid ${w.processId(fg)}`);
  place('foreground changed');
  // The foreground event can come before the window is raised (Focal's S6 finding): place again shortly after.
  setTimeout(() => place('re-place after 40 ms'), 40);
}

app.whenReady().then(() => {
  log(`mode ${mode}, ${seconds}s, Windows ${os.release()}, Electron ${process.versions.electron}`);
  makeOverlays();

  setInterval(tick, 100);
  setInterval(() => place('1 s safety re-place'), 1000);
  screen.on('display-added', () => log('display added (spike does not rebuild overlays)'));
  screen.on('display-removed', () => log('display removed (spike does not rebuild overlays)'));

  globalShortcut.register('Control+Alt+Shift+Q', () => app.quit());
  setTimeout(() => app.quit(), seconds * 1000);
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  log(`done: ${stats.placed} placements, ${stats.failed} failed, slowest ${stats.slowest.toFixed(1)} ms`);
  const m = process.memoryUsage();
  log(`main process RSS ${(m.rss / 1048576).toFixed(0)} MB (the renderer and GPU processes add more)`);
});
