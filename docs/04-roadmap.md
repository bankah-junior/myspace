# 04 — Roadmap

Milestones in order. Each ends with something that runs. Platform order: Windows → Linux → macOS ([ADR-005](adr/ADR-005-platform-order.md)).

## M0 — Foundations ✅ in progress

- [x] Overlay spike on Windows 11 21H2 ([result](../spikes/electron-overlay/RESULT.md))
- [x] Project structure, docs, ADRs
- [x] TypeScript + React + electron-vite skeleton that builds, lints and tests
- [ ] Finish spike checks: dragging, elevated windows, memory over an hour

## M1 — Focus blur (Windows)

- Move the spike's overlay code into `src/platform/windows/` and `src/main/overlay.ts`
- Blur/dim modes, fallback to dim, multi-display, desktop and shell handling
- Tray icon: focus on/off, quit
- **Done when:** focus blur runs all day without visible glitches, and idle CPU stays under 1%

## M2 — Settings and storage

- Settings file with schema validation and migrations
- Save choices that reset on restart today: blur/dim mode, exempt screens, onlooker guard on/off, restore mode, card placement
- Main window: settings screen (blur mode, strength, tint, displays)
- Start with Windows (optional)

## M3 — Time tracking

- Foreground sampler, idle detection, SQLite store
- Dashboard: today, this week, top apps
- **Done when:** a full day's data is correct against manual notes

## M4 — 20-20-20 eye breaks

- Active-time timer, notification and full-screen prompt, snooze/skip
- Pause for full-screen video, presentations, calls

## M5 — App control

- Block list and allow list, applied during focus sessions
- Focus sessions with schedules (for example weekdays 9–12)

## M6 — Website blocking

- Decide the mechanism (Q1 in [risks](05-risks-and-open-questions.md))
- Privileged helper if needed; install and uninstall cleanly

## M7 — Ship Windows 1.0

- Installer and auto-update (electron-builder), code signing
- Crash and error logging (local), accessibility pass

## M8 — Linux · M9 — macOS

- Port the platform adapters; document reduced features where the OS doesn't allow them (Wayland)
