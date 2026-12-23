# Security policy

## Supported versions

Only the latest release gets security fixes.

## Reporting a vulnerability

Please **don't open a public issue** for a security problem. Report it privately with GitHub's [private vulnerability reporting](https://github.com/bankah-junior/myspace/security/advisories/new) instead.

Include what you found, how to reproduce it, and what an attacker could do with it. You'll get a reply within a week. Once it's fixed, you'll be credited in the release notes unless you'd rather not be.

## What's in scope

MySpace runs with your user's rights and changes a few things on your computer. Problems here are especially welcome:

- **Website blocking** sets your per-user proxy script and runs a small server on `127.0.0.1`. It must answer only local connections, never forward traffic, and remove the setting on exit or after a crash.
- **The onlooker guard** uses your camera. Frames must never leave memory: never saved, never sent.
- **Time tracking** stores app names and paths in a local database. It must never store window titles.
- **IPC** between the window and the main process: the main process must validate everything it receives.
- **The update check** (opt-in) asks GitHub for the latest release. It must send nothing about the user, open only release pages on github.com, and install only what electron-updater has verified.
- Anything that makes MySpace send data off your computer. Apart from that update request, it should never do that.
