# 03 — Architecture

## Stack

Electron + TypeScript + React, built with electron-vite ([ADR-001](adr/ADR-001-electron.md), [ADR-002](adr/ADR-002-typescript-react-electron-vite.md)). OS calls Electron doesn't offer go through **koffi** (FFI from JavaScript to system DLLs), so there is no C++ add-on to compile.

## Processes

```
┌─────────────────────────── main process (Node) ───────────────────────────┐
│  app lifecycle · tray · windows · IPC handlers                            │
│  core/      pure logic: focus sessions, rules, eye breaks, time totals   │
│  platform/  OS adapters behind one interface (windows/, linux/, macos/)   │
│  storage    settings (JSON) · activity (SQLite)                           │
└──────────────┬──────────────────────────────────────────┬─────────────────┘
               │ typed IPC (contextBridge)                │ SetWindowPos etc.
┌──────────────▼──────────────┐              ┌────────────▼─────────────┐
│ renderer: main window (React)│              │ overlay windows (1/display)│
│ dashboard · lists · settings │              │ click-through, no focus    │
└──────────────────────────────┘              └────────────────────────────┘
                                   later: privileged helper (Windows service) for website blocking
```

- **Main process** owns all state and every OS call. The renderer never touches Node or the OS directly.
- **Renderer** (React) only displays state and sends requests over a typed IPC contract defined in `src/shared/`.
- **Overlay windows** are plain transparent Electron windows; the main process places them.

## Folders

```
src/
  main/        Electron main process: entry, windows, IPC handlers
  preload/     The bridge: exposes a typed, minimal API to the renderer
  renderer/    React UI (index.html + src/)
  shared/      Types shared by main, preload and renderer (the IPC contract)
  core/        Platform-neutral logic. No Electron, no OS calls. Unit-tested.
  platform/    The Platform interface and one adapter per OS
    windows/   Win32 through koffi
    linux/     (later)
    macos/     (later)
spikes/        Throwaway experiments, each with RESULT.md. Never imported by src/.
docs/          This documentation.
```

### Rules

1. `core/` imports nothing from `electron`, `platform/` or Node's OS modules. That keeps it testable and portable.
2. Only `platform/<os>/` calls OS APIs. Everything else uses the `Platform` interface.
3. The renderer gets data only through `window.api` (preload). `contextIsolation` on, `nodeIntegration` off, sandbox on.
4. IPC channels and payloads are declared once in `src/shared/ipc.ts`.

## The platform layer

`src/platform/index.ts` defines what each OS adapter must provide, for example:

- `foregroundWindow()` → window id, process id, process path
- `placeBelow(overlay, target)`
- `setBlur(overlay, kind)` → whether blur is available
- `idleSeconds()`
- later: `listProcesses()`, `hideApp()`, `blockDomains()`

`src/platform/select.ts` picks the adapter for the running OS. Features that an OS can't support return "unsupported" rather than throwing, so the UI can explain it.

## Data

| Data                       | Where                             | Format                                                                                                                                                                                                                                                              |
| -------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Settings, lists, schedules | `%APPDATA%/MySpace/settings.json` | JSON, versioned (`version: 1`), validated field by field on load (also every list or schedule change from the page); written atomically (temp file, then rename), about 300 ms after a change and on quit; a damaged file is kept as `settings.damaged-<time>.json` |
| Activity (time, breaks)    | `%APPDATA%/MySpace/activity.db`   | SQLite via `node:sqlite`: `apps` (program path, name), `sessions` (app, day, start, end) and `breaks` (day, time, taken / skipped / snoozed); `PRAGMA user_version` holds the schema version                                                                        |
| Logs                       | `%APPDATA%/MySpace/logs/`         | text, rotated                                                                                                                                                                                                                                                       |

No network access is needed by any feature ([ADR-004](adr/ADR-004-local-only-no-backend.md)).

## Security

- Renderer is sandboxed; a strict Content-Security-Policy is set in `index.html`.
- The preload exposes named functions only, never `ipcRenderer` itself.
- No privileged helper: website blocking uses the per-user proxy setting. Its local server listens on 127.0.0.1 only, answers loopback clients only, and never forwards a request, so it can't be used as a proxy.
- MySpace only removes a proxy setting it set itself (its own script address), and never changes one the user set.
