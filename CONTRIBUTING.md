# Contributing to MySpace

Thanks for helping. MySpace is a small project, so a short, focused pull request is the easiest to review and merge.

## Ways to help

- **Report a bug** or **suggest a feature** with the [issue forms](https://github.com/bankah-junior/myspace/issues/new/choose).
- **Try it on your setup**: multiple screens, high DPI, a different Windows build. Reports of what works are useful too.
- **Linux and macOS**: the platform layer for these is the biggest open piece of work (see the [roadmap](docs/04-roadmap.md)). Open an issue first so we can agree on the approach.
- **Docs and translations**: fixes to wording are always welcome.

Before starting on something big, open an issue or a discussion so no one's work is wasted.

## Set up

You need Node 24 (see `.nvmrc`) and Git. Windows 10 or 11 is needed to run the features; the code builds everywhere.

```powershell
git clone https://github.com/bankah-junior/myspace.git
cd myspace
npm ci
npm run dev
```

The full guide, with development switches for screenshots and testing, is in [docs/06-development-setup.md](docs/06-development-setup.md).

## Before you open a pull request

```powershell
npm run check   # types, lint, formatting, tests
npm run build
```

CI runs the same on Windows, Linux and macOS, and attaches an unpacked build of your branch to the run so reviewers can try it.

## How the code is organised

Read [docs/03-architecture.md](docs/03-architecture.md) first. The rules that matter most:

- `src/core/` is pure TypeScript: no Electron, no OS calls. Put logic here, with tests next to it.
- Only `src/platform/<os>/` talks to the operating system.
- The renderer reaches the main process only through `window.api`, declared in `src/shared/ipc.ts`; the main process validates everything it receives.
- Big decisions get an ADR in `docs/adr/`.

## Privacy is a feature

MySpace never sends anything anywhere. The one exception is the update check, which is off until the user turns it on ([ADR-007](docs/adr/ADR-007-opt-in-update-check.md)). Changes must keep it that way:

- No network calls, analytics, telemetry or remote assets, apart from the opt-in update check. The face model and WebAssembly ship with the app.
- Camera frames are processed in memory and never saved or sent.
- Time tracking stores app names, paths and times, never window titles or page contents.
- Anything that changes a system setting (such as the proxy setting for website blocking) must undo it on exit and after a crash, and must never overwrite a setting it didn't make.

## Commits and pull requests

- Write commit messages in the imperative: "Add hover mode to focus blur".
- One topic per pull request; describe what changed and how you checked it.
- Add or update tests for logic in `src/core/`.
- Update the docs (`docs/02-features.md`, the roadmap) when behaviour changes.
- Add a line under **Unreleased** in [CHANGELOG.md](CHANGELOG.md) for anything a user would notice.

## Releases (maintainers)

```powershell
npm version 0.2.0
git push --follow-tags
```

The tag starts the Release workflow, which builds the Windows, Linux and macOS installers and attaches them to a draft release. Check the draft, write the notes from the changelog, and publish it.

## Code of conduct

Everyone taking part agrees to the [code of conduct](CODE_OF_CONDUCT.md).

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
