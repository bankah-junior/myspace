# Result: Electron overlay on Windows 11 21H2

**Question:** can Electron blur or dim everything except the window in front, on Windows 11 21H2 (build 22000), where the documented system backdrop (22H2+) isn't available?

**Answer: yes.** A click-through, non-activating overlay on each display, kept directly below the foreground window with `SetWindowPos` (called through koffi), follows the window in front. The undocumented accent-policy blur (`SetWindowCompositionAttribute`, `ACCENT_ENABLE_BLURBEHIND`) draws a visible blur behind it (owner confirmed on screen, 2026-12-23).

## Setup
- Windows 11 21H2, build 22000.2538. Two displays: 1536×864 at 1.25× and 1366×768 at 1×.
- Electron 45.8.2, koffi 3.5.1, Node 24.16.0.
- `npm install`, then `npm run dim | acrylic | blur | material`. 60 s per run; Ctrl+Alt+Shift+Q quits early. Log in `spike.log`.

## Runs

| Mode | Windows accepted it | Seen on screen | Placements | Failed | Slowest |
|---|---|---|---|---|---|
| `dim` (15 s) | n/a | Dimmed, front window sharp | 40 | 0 | 3.5 ms |
| `dim` (60 s, owner) | n/a | Dimmed, front window sharp | 146 | 0 | 2.9 ms |
| `acrylic` (15 s) | Yes, both displays | *(owner to confirm)* | 32 | 0 | 2.2 ms |
| `blur` (owner) | Yes, both displays | **Blurred** | — (stopped with Ctrl+C) | — | — |
| `material` | — | not run; expected no blur on 21H2 | | | |

Front windows followed: Chrome, MetaTrader 5, File Explorer.

## Limits found
- The blur is an **undocumented** Windows API. A Windows update could change or remove it. The documented alternative (`setBackgroundMaterial('acrylic')`) needs 22H2+.
- Main process alone uses about 90 MB; renderer and GPU processes add more.

## Not tested yet
- Dragging and resizing windows (the accent blur is reported to lag while dragging).
- An elevated (admin) window in front: `SetWindowPos` is expected to fail (UIPI).
- Transparency effects off, Battery Saver on.
- Full-screen apps and games, displays added or removed while running.
- Total memory and CPU across all Electron processes over a long run.
