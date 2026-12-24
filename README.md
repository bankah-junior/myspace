<div align="center">

<img src="assets/brand/logo-128.png" width="96" height="96" alt="">

# MySpace

**A calmer desktop for focused work.**

MySpace blurs everything except the window you're using, blocks the apps and websites that pull you away, shows where your time goes, and reminds you to rest your eyes. Everything stays on your computer.

[![CI](https://github.com/bankah-junior/myspace/actions/workflows/ci.yml/badge.svg)](https://github.com/bankah-junior/myspace/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/bankah-junior/myspace?include_prereleases&label=release)](https://github.com/bankah-junior/myspace/releases/latest)
[![MIT licence](https://img.shields.io/badge/licence-MIT-5b5bf6)](LICENSE)
![Windows 10 and 11](https://img.shields.io/badge/Windows-10%20%7C%2011-14b8a6)

[Website](https://myspace-focus.netlify.app) · [Download](#download) · [Features](#features) · [Docs](docs/README.md) · [Contributing](CONTRIBUTING.md)

<img src="docs/images/demo-focus-blur.gif" width="860" alt="Focus blur in action: clicking a second window brings it into focus while everything else fades behind a blur">

</div>

## Why MySpace

Notifications, a second screen, one more tab. Most focus tools only block things. MySpace also makes the rest of the screen go quiet, so the window you're working in is the only thing that stands out, and it does it without an account, a subscription or a server.

- **Private by design.** No account, no cloud, no telemetry. The camera check runs on your computer and frames are never saved or sent. The only thing that ever goes online is an update check, and only if you turn it on.
- **Gentle, not punishing.** Blocked apps are minimised, never closed. Stopping early takes a deliberate 10-second hold.
- **Free and open source**, under the MIT licence.

<div align="center">

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/images/overview-light.png">
  <img src="docs/images/overview-dark.png" width="860" alt="The MySpace window: an Overview page with focus blur, app and website blocking, eye breaks and today's time at a glance">
</picture>

</div>

## Features

### Focus blur

Everything except the window you're using is blurred or dimmed, on every screen. Choose whether focus follows your click or your mouse, and leave any screen sharp.

<img src="docs/images/focus-blur-dark.png" width="760" alt="The Focus blur page: blur or dim, follow the click or the mouse, and screens to keep sharp">

### App blocking

Keep a **block list** (these apps can't be used) or an **allow list** (only these can). Start a session for 25 minutes to 2 hours, or set **weekly schedules** for every listed app or just some: "games launcher all weekend" alongside "everything on weekday mornings".

<img src="docs/images/app-blocking-dark.png" width="760" alt="The App blocking page during a session: a countdown, the block list, and weekday and weekend schedules">

### Website blocking

Block distracting sites in every browser, with sessions and schedules of their own, so sites can stay blocked all workday while apps are blocked only in the morning. It works through your user's proxy setting, needs no admin rights, and is removed as soon as blocking ends.

<img src="docs/images/website-blocking-dark.png" width="760" alt="The Website blocking page: a list of blocked sites and their schedules">

### Onlooker guard

When a second face appears on your camera, MySpace hides your screens until you're alone again. Face detection runs entirely on your computer.

<img src="docs/images/onlooker-guard-dark.png" width="760" alt="The Onlooker guard page: automatic or manual restore, and which screens to hide">

### Eye breaks

The 20-20-20 rule: every 20 minutes, look 20 feet (6 m) away for 20 seconds. Reminders wait while you're in a call or a full-screen app, and you can snooze, skip, or pause them for a meeting.

<img src="docs/images/eye-breaks-dark.png" width="760" alt="The Eye breaks page: the next break, reminder style and today's breaks">

### Time tracking

See how long you spend in each app, today and this week. Away time and the locked screen aren't counted. Only app names and times are stored, never window titles. Off until you turn it on.

<img src="docs/images/time-tracking-dark.png" width="760" alt="The Time tracking page: today's total, a week chart and the most used apps">

<details>
<summary>Light theme</summary>
<br>
<img src="docs/images/app-blocking-light.png" width="760" alt="The App blocking page in the light theme">
<img src="docs/images/time-tracking-light.png" width="760" alt="The Time tracking page in the light theme">
</details>

## Download

Get the latest version from [GitHub Releases](https://github.com/bankah-junior/myspace/releases/latest).

| System                          | File                                                                 | Status                                                |
| ------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------- |
| Windows 10 and 11 (64-bit)      | `MySpace-<version>-setup-x64.exe` (installer) or `-portable-x64.exe` | Supported                                             |
| Linux (64-bit)                  | `.AppImage` or `.deb`                                                | Preview: opens, but the features aren't available yet |
| macOS (Apple silicon and Intel) | `.dmg`                                                               | Preview: opens, but the features aren't available yet |

Turn on **Settings → Updates** (MySpace asks once) to hear about new versions: the Windows installer and the AppImage update themselves, and the other builds link to the download.

The builds aren't code-signed yet. On Windows, SmartScreen may say "Windows protected your PC": choose **More info**, then **Run anyway**. On macOS, right-click the app and choose **Open** the first time.

### Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org). MySpace has applied to their programme for open-source projects; until it's in place, releases are unsigned.

- Committers, reviewers and approvers: [bankah-junior](https://github.com/bankah-junior). Every release is built by GitHub Actions from a tagged commit and approved by hand before signing.
- Privacy: this program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it. The only such request is the opt-in update check to GitHub; see the [privacy page](https://myspace-focus.netlify.app/privacy.html).

The full policy is at [myspace-focus.netlify.app/code-signing.html](https://myspace-focus.netlify.app/code-signing.html).

## Privacy

MySpace makes no network requests, except the update check if you turn it on. In detail:

| Feature                  | What it reads                                                                        | What it stores                               |
| ------------------------ | ------------------------------------------------------------------------------------ | -------------------------------------------- |
| Focus blur, app blocking | Which window is in front and its program                                             | Your settings                                |
| Website blocking         | Nothing; it sets your proxy script while blocking, then removes it                   | Your list and schedules                      |
| Onlooker guard           | Camera frames, in memory only                                                        | Nothing                                      |
| Time tracking (opt-in)   | The program in front, idle time, lock state                                          | App names, paths and times, in `activity.db` |
| Eye breaks               | Idle time, whether a call or full-screen app is running                              | Today's breaks                               |
| Update check (opt-in)    | Asks GitHub for the latest version; GitHub sees only the request and your IP address | Nothing                                      |

Your data lives in `%APPDATA%\MySpace` and can be cleared from the app.

## Build from source

You need [Node.js 24](https://nodejs.org/) and Git.

```powershell
git clone https://github.com/bankah-junior/myspace.git
cd myspace
npm ci
npm run dev
```

| Command            | What it does                                         |
| ------------------ | ---------------------------------------------------- |
| `npm run dev`      | Run with hot reload                                  |
| `npm run check`    | Type-check, lint, check formatting and run the tests |
| `npm run build`    | Type-check and build into `out/`                     |
| `npm start`        | Run the built app                                    |
| `npm run dist`     | Make installers for this system in `dist/`           |
| `npm run dist:dir` | Make an unpacked app in `dist/`, quicker for a test  |

### How it's built

Electron, TypeScript and React, built with electron-vite. Platform-neutral logic lives in `src/core/` with unit tests; only `src/platform/<os>/` talks to the operating system, through koffi on Windows.

```
src/
  core/       Platform-neutral logic, unit-tested
  main/       Electron main process
  platform/   OS adapters: windows/ now, linux/ and macos/ next
  preload/    Typed bridge between the window and the main process
  renderer/   React interface
  shared/     IPC contract shared by every process
docs/         Product, architecture, roadmap and decision records
website/      The website, deployed to Netlify
```

GitHub Actions checks every change on Windows, Linux and macOS, and a version tag builds the installers for all three ([workflows](.github/workflows)).

## Roadmap

Windows comes first, then Linux, then macOS. See the [roadmap](docs/04-roadmap.md) for what's done and what's next, and the [features](docs/02-features.md) for exactly how each one behaves.

## Contributing

Bug reports, ideas and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) to get started; the Linux and macOS platform layers are the biggest open pieces. Please follow the [code of conduct](CODE_OF_CONDUCT.md), and report security problems [privately](SECURITY.md).

## Licence

[MIT](LICENSE). Third-party components and their licences are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
