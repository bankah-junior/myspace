# MySpace

A desktop app for focused work: it blurs everything except the window you're using, blocks distracting apps and websites, tracks where your time goes, and reminds you to rest your eyes (20-20-20). Local only: no account, no server, no telemetry.

**Status:** early development (milestone M0). Windows first, then Linux, then macOS.

## Quick start

Needs Node.js 24 ([details](docs/06-development-setup.md)).

```powershell
npm install
npm run dev
```

## Project layout

```
docs/       Product, architecture, roadmap, risks and decision records (start at docs/README.md)
src/
  main/       Electron main process
  preload/    Typed bridge between UI and main
  renderer/   React UI
  shared/     IPC contract shared by all processes
  core/       Platform-neutral logic, unit-tested
  platform/   OS adapters (windows/ now; linux/ and macos/ later)
spikes/     Throwaway experiments, each with a RESULT.md
```

## Commands

| Command         | What it does                             |
| --------------- | ---------------------------------------- |
| `npm run dev`   | Run with hot reload                      |
| `npm run build` | Type-check and build into `out/`         |
| `npm start`     | Run the built app                        |
| `npm run check` | Type-check, lint, format check and tests |

## Documentation

Start at [docs/README.md](docs/README.md). Decisions are recorded in [docs/adr](docs/adr/README.md).

## Acknowledgements

The focus-blur design borrows from [Focal](https://github.com/ellaboevans/focal) (MIT), whose Windows research and decision records informed this app.
