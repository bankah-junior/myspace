# 06 — Development setup

## Install once (global)

| Tool                | Version               | Why                                              |
| ------------------- | --------------------- | ------------------------------------------------ |
| Node.js             | 24 LTS (see `.nvmrc`) | Runs the build tools and Electron's main process |
| npm                 | comes with Node       | Package manager                                  |
| Git                 | latest                | Version control                                  |
| VS Code (suggested) | latest                | Editor; recommended extensions: ESLint, Prettier |

No C++ compiler is needed: OS calls go through koffi, which ships prebuilt binaries.

## Install per project

```powershell
npm install
```

## Commands

| Command             | What it does                                     |
| ------------------- | ------------------------------------------------ |
| `npm run dev`       | Starts the app with hot reload for the UI        |
| `npm run build`     | Type-checks and builds into `out/`               |
| `npm start`         | Runs the built app from `out/`                   |
| `npm test`          | Unit tests (Vitest)                              |
| `npm run lint`      | ESLint                                           |
| `npm run format`    | Prettier, rewrites files                         |
| `npm run typecheck` | TypeScript only, no build                        |
| `npm run check`     | typecheck + lint + test: run before every commit |

## Conventions

- **TypeScript strict**, no `any` without a comment saying why.
- **Tests** sit next to the code: `eyeBreaks.ts` → `eyeBreaks.test.ts`. `core/` has tests for every rule.
- **Commits:** small, one change each, imperative subject (`Add idle detector`).
- **Branches:** `main` always builds; work on `feature/<name>` branches.
- **Docs:** a decision that is hard to undo gets an ADR before the code.

## Development switches

Environment variables read only when the app isn't packaged:

| Variable                     | Effect                                                                                            |
| ---------------------------- | ------------------------------------------------------------------------------------------------- |
| `MYSPACE_USER_DATA=<folder>` | Keeps settings and caches in that folder instead of `%APPDATA%\MySpace`, to test a fresh install. |
| `MYSPACE_SHOTS=<folder>`     | Opens every page in light and dark, saves a PNG of each, then quits (`src/main/devShots.ts`).     |
| `MYSPACE_ONLOOKER=1`         | Turns the onlooker guard on at start, without clicking.                                           |
| `MYSPACE_BREAK_NOW=1`        | Starts an eye break 3 s after launch (if eye breaks are on), to see the reminder.                 |

For example, to check the UI against a throwaway settings folder:

```powershell
$env:MYSPACE_USER_DATA = "$env:TEMP\myspace-test"; $env:MYSPACE_SHOTS = "$env:TEMP\myspace-shots"; npm start
```

## Spikes

Spikes in `spikes/` are standalone (own `package.json`). Run them from their folder; see each `RESULT.md`.
