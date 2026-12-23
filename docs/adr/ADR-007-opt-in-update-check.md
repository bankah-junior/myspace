# ADR-007: Updates: an opt-in check against GitHub Releases

- **Status**: Accepted
- **Date**: 2026-12-23

## Context

MySpace is local only ([ADR-004](ADR-004-local-only-no-backend.md)): no feature makes network requests. But without any check, people only learn about a new version by visiting the website or the repository, and a version that can't find updates can never be updated without a manual download. ADR-004 named updates as the one exception to consider.

## Options considered

1. **No update check** — keeps the promise absolute; users stay on old versions, with old bugs.
2. **Automatic, always on** — what most apps do; breaks the promise silently.
3. **Opt-in check, asked once** — off until the user says yes; one plain question explains what is sent.

## Decision

Option 3. The check is off by default. On first launch a banner asks once ("Check for new versions?"); Settings → Updates turns it on or off at any time. When on, MySpace asks GitHub a minute after starting and every six hours.

How a found update is handled depends on the install (`src/core/updates.ts`):

- **Windows installer, Linux AppImage:** `electron-updater` downloads it in the background; it installs on the next restart, or at once with "Restart to update".
- **Portable .exe, .deb, macOS, development:** GitHub's latest-release answer is read, and the user gets a notification and a link to the release page. macOS can install updates itself only once the app is code-signed.

Only the request itself is sent (GitHub sees the user's IP address); nothing about the user, their settings or their data. Only release pages on github.com are opened.

## Consequences

- The promise becomes "no network requests except the update check, which is off until you turn it on". The README, website, privacy page, `SECURITY.md` and `CONTRIBUTING.md` say exactly that.
- Release builds must keep publishing `latest*.yml` files (electron-builder's `publish: github`), which electron-updater reads.
- While the repository is private, GitHub answers 404 and the check reports "no published version yet".

## Revisit when

- The app is code-signed on macOS (then it can install updates itself there too).
- Users ask for a channel for pre-releases.
