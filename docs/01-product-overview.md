# 01 — Product overview

## What MySpace is

A desktop app that helps one person stay focused and look after their eyes while working at a computer. It runs quietly in the background all day and combines, in one place:

1. **Focus blur** — everything except the window in use is blurred (or dimmed), so attention stays on one thing.
2. **App control** — distracting apps can be blocked, or only an allowed set of apps can be used during focus time.
3. **Time tracking** — how long is spent in each app, per day and week, recorded locally.
4. **20-20-20 eye breaks** — every 20 minutes, a prompt to look at something 20 feet (6 m) away for 20 seconds.
5. **Website blocking** — chosen domains are blocked during focus time.
6. **Onlooker guard** — when someone else appears in the webcam, every screen is hidden until they've gone.

## Who it is for

People who work long hours at a computer and lose time to distractions: students, developers, writers, remote workers. It assumes a single user on their own machine.

## Principles

- **Local only.** No account, no server, no telemetry. All data stays on the machine ([ADR-004](adr/ADR-004-local-only-no-backend.md)); the only request is an update check the user opts into ([ADR-007](adr/ADR-007-opt-in-update-check.md)).
- **Light in the background.** It runs all day, so idle CPU and memory use are product features, not afterthoughts.
- **Never in the way.** The overlay never takes focus or clicks; breaks can be postponed; blocking always has a clear way out that takes deliberate effort.
- **Honest about the platform.** Where an OS can't support a feature (for example blur on Linux Wayland), the app says so instead of half-working.

## Platforms

Windows first, then Linux, then macOS ([ADR-005](adr/ADR-005-platform-order.md)). Windows 11 21H2 and later is the first target.

## Not in scope (for now)

- Syncing between devices, teams, or managers viewing someone's data.
- Parental controls or blocking that resists an administrator.
- Mobile apps.
