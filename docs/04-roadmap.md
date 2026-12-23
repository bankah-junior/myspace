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
- [x] Tray icon: open, switch focus blur / onlooker guard / eye breaks / time tracking, quit; closing the window keeps MySpace running
- **Done when:** focus blur runs all day without visible glitches, and idle CPU stays under 1%

## M2 — Settings and storage

- [x] Settings file with validation: each bad field falls back to its default, a damaged file is kept aside (`src/core/settings.ts`, `src/main/settingsStore.ts`)
- [x] Saved: focus blur on/off, blur/dim, exempt screens, onlooker guard on/off, restore mode, card placement, theme
- [x] Redesigned main window: sidebar, Overview, Focus blur, Onlooker guard, Settings, and Upcoming pages with previews
- [x] Choose which window stays sharp: the one you click (default) or the one under the mouse
- [ ] Blur strength and tint
- [ ] Start with Windows (optional)

## M3 — Time tracking

- [x] Foreground sampler, idle and lock detection, full-screen exception, SQLite store (`node:sqlite`)
- [x] Page: today, this week, top apps with icons; idle limit; clear history
- [ ] Per-website time (with M6)
- **Done when:** a full day's data is correct against manual notes (not yet checked)

## M4 — 20-20-20 eye breaks

- [x] Active-time rules (`core/eyeBreaks.ts`), hands-off countdown, idle and lock count as a break
- [x] Reminder: corner card (default), full-screen pause, notification; snooze, skip, "In a meeting" (1 hour)
- [x] Waits during calls (microphone or camera in use) and full-screen apps
- [x] Page, Overview tile, title bar pill, tray actions; today's history in `activity.db`
- **Done when:** a working day with breaks feels right, and no reminder interrupts a call (not yet checked)

## M5 — App control

- [x] Rules (`core/focusSessions.ts`): sessions, weekly schedules (past midnight too), block and allow lists, stricter-only changes during a session
- [x] Minimise blocked apps in front and visible ones, with a notice; nothing is closed
- [x] Page with app picker, schedules and a 10-second hold to end early; Overview banner, title bar pill, tray menu
- [x] Apps and sites timed apart; schedules for particular apps or all of them, and all-day schedules (settings version 2 copies older shared schedules to both)
- [ ] Optional stricter action: close the app (decided against for now: minimising loses no work)
- **Done when:** a week of real sessions shows no blocked app getting through and nothing else minimised (not yet checked)

## M6 — Website blocking

- [x] Mechanism decided (Q1): a per-user proxy setup script served by MySpace, no admin
- [x] Rules (`core/siteBlocking.ts`, `shared/sites.ts`): domains, subdomains, presets, the PAC script
- [x] Local server: refuses blocked sites, never forwards; setting removed at session end, on quit, and after a crash
- [x] Page with presets; Overview banner counts sites; the Upcoming section is gone
- [x] Checked by hand in the user's browsers: listed sites blocked, the rest load
- **Done when:** a week of sessions in Chrome, Edge and Firefox blocks every listed site and nothing else (not yet checked)

## M7 — Ship Windows 1.0

- [x] Installers for Windows, Linux and macOS (electron-builder), built by GitHub Actions
- [x] Opt-in update check: installs itself on the Windows installer and Linux AppImage, links to the download elsewhere ([ADR-007](adr/ADR-007-opt-in-update-check.md))
- [ ] Code signing (Windows and macOS)
- Crash and error logging (local), accessibility pass

## M8 — Linux · M9 — macOS

- Port the platform adapters; document reduced features where the OS doesn't allow them (Wayland)
