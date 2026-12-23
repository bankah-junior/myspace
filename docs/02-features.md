# 02 — Features

Each feature: what the user gets, how it behaves, and what it needs from the operating system. "Windows" notes describe the first target; Linux and macOS notes are expectations to verify.

## F1 — Focus blur

**User gets:** everything except the front window is blurred or dimmed, on every display.

**Behaviour**

- One click-through, never-activated overlay per display, kept directly below the foreground window in the z-order.
- Follows the front window as it changes; re-places 40 ms after each change, plus a 1 s safety re-place.
- **Which window stays sharp** (saved; default _the one I click_):
  - _Click_: the active window, the one you clicked or switched to.
  - _Hover_: the window under the mouse, once the pointer has rested on it for 300 ms (`src/core/hoverDwell.ts`). It is brought to the front without being activated, so the keyboard stays with the window you last clicked. A menu or child control counts as its app's window. Over the desktop, the taskbar or a topmost window, the last window stays sharp. Windows ignores a plain "bring to front" from a background app, so the window is made topmost and then not topmost.
- Hides when the desktop is in front; keeps the previous target when the taskbar, Start or another shell surface is in front.
- Modes: **blur** (when available) and **dim** (always available). Falls back to dim automatically.
- **Screen exemption (opt-in):** every screen is blurred by default; the user can choose screens to keep sharp. An exempt screen gets no overlay at all. A screen is remembered by its id plus its name and physical resolution, so it is still recognised after the id changes (another port, a dock). The list in the UI shows only when more than one screen is connected. Logic: `src/core/displays.ts`.

**Needs from the OS (Windows):** `GetForegroundWindow` or WinEvent hooks, `SetWindowPos` below a foreign window, and on 21H2 the undocumented accent-policy blur ([ADR-003](adr/ADR-003-windows-blur-accent-policy-with-dim-fallback.md)). Proven in [the overlay spike](../spikes/electron-overlay/RESULT.md).

**Known limits:** an elevated (admin) window in front can't have the overlay placed under it (UIPI); the blur may lag while dragging; Transparency effects off or Battery Saver on may disable blur.

## F2 — App control (block list / allow list)

**User gets:** while apps are blocked, either listed apps can't be used (block list, the default), or only listed apps can be used (allow list).

**Behaviour**

- **Timed apart from websites (F5).** Apps and sites each have their own sessions and schedules, so sites can be blocked all workday and apps only in the morning. The Overview and the tray can start both at once: that starts two separate sessions, each ended on its own.
- A session started by hand (25 min, 50 min, 1 hour, 2 hours, or until ended), from the page, the Overview or the tray, blocks the whole list. A session with an end time survives a restart.
- **Weekly schedules** (days; from and to, which may run past midnight, or all day) block either every listed app or only the apps picked for that schedule: "Games launcher all day at weekends" next to "every listed app on weekday mornings". Schedules that overlap add up. Picking apps is for the block list; in allow-list mode a schedule blocks everything but the allowed apps.
- While apps are blocked, a blocked app that comes to the front is minimised at once (checked every 300 ms), and blocked apps with a window showing are minimised every 2 s. A short notice says what was blocked and until when. Nothing is ever closed.
- Stopping early takes a 10-second hold on the page (the tray opens the page). It stops the session and today's run of every schedule in force; each schedule comes back on its next run.
- While apps are blocked the rules only get stricter: apps can be added to the block list and new schedules added; nothing can be removed, and the list type and existing schedules can't change. Removing an app also removes it from the schedules that picked it.
- MySpace and the Windows shell are never blocked; in allow-list mode, Windows' own programs (the Windows folder) are let through.
- Apps are picked from open apps, apps time tracking has seen, or a program file.
- An app running as administrator can't be minimised (Windows refuses); the notice says so.

**Needs from the OS (Windows):** the front window and its program (shared with F1 and F3), the visible top-level windows, and minimising another app's window (`ShowWindowAsync`). No admin rights.

## F3 — Time tracking

**User gets:** time spent per app (and, later, per website): today, this week, and the apps used most. Off until the user turns it on.

**Behaviour** (rules in `src/core/timeTracking.ts`, sampling in `src/main/timeTracker.ts`)

- Samples the front app once a second; consecutive samples of the same app form one session.
- **Away time isn't counted.** After the idle limit with no input (2, 5, 10 or 15 minutes; default 5), the session is cut back to the last input, so the wait isn't counted either. A locked screen counts as away at once. A full-screen app (film, game, presentation) never counts as idle.
- A gap in the samples (sleep, a hang) ends the session at the last sample; sessions never cross midnight.
- Store apps resolve to the real app, not ApplicationFrameHost. Names come from the program's version information ("Visual Studio Code"), else its file name.
- Stored in `activity.db` (SQLite), only program paths, names and times; never window titles or screen contents. The session still running is saved every 15 s and on quit. Kept until the user clears it.
- Keeps running when the window is closed: MySpace stays in the tray (see the app shell below).

**Needs from the OS (Windows):** `GetForegroundWindow`, `GetWindowThreadProcessId`, `QueryFullProcessImageNameW`, version information (`GetFileVersionInfoW`), `SHQueryUserNotificationState` for full screen, and Electron's `powerMonitor` for idle time and the lock screen.

**App shell:** closing the window hides MySpace to the tray (a one-time note says so); the tray icon opens the window, and its menu switches focus blur, the onlooker guard and time tracking, or quits. Launching MySpace again opens the running copy.

## F4 — 20-20-20 eye breaks

**User gets:** every 20 minutes of active use, a gentle prompt to look away for 20 seconds.

**Behaviour**

- Off until turned on. Counts active time only: 5 minutes away (idle or locked) counts as a break and starts over.
- The 20 s countdown runs only while the mouse and keyboard are untouched.
- Reminder styles: a card with a countdown in the corner of the screen you're on (default, never takes the keyboard), a soft full-screen pause on every screen, or a Windows notification.
- Snooze 5 minutes (twice in a row at most), skip, or "In a meeting": no breaks for an hour, for meetings MySpace can't see.
- A due break waits during calls (another app is using the microphone or camera) and full-screen apps, and shows when you're free.
- "Take a break now", and the meeting pause, also in the tray menu. Today's breaks taken, snoozed and skipped are on the page.

**Needs from the OS:** a timer, idle detection, full-screen state, and which apps use the microphone or camera (Windows privacy settings in the registry, read only). No special permissions.

## F5 — Website blocking

**User gets:** chosen sites don't load while sites are blocked, in every browser that uses Windows' proxy settings. Sites have their own sessions and schedules, apart from apps (F2), and work the same way: a session blocks every listed site, a schedule blocks every listed site or the ones picked for it.

**Behaviour**

- A list of domains, subdomains included (youtube.com also blocks m.youtube.com). Typed addresses are cleaned up ("https://www.youtube.com/watch" becomes youtube.com). Presets add common groups: Social, Video, News.
- While sites are blocked, MySpace sets the user's proxy **setup script** (per user, no admin) to a PAC script served by MySpace on 127.0.0.1. The script sends only the listed sites to MySpace; every other site connects directly, as before.
- MySpace's local server never forwards anything. A secure (https) request is refused, so the browser shows its own "can't connect" page (MySpace never looks inside secure traffic). A plain http request gets a short "blocked until 11:30" page.
- The setting is removed when blocking stops and when MySpace quits. If MySpace crashes, browsers can't fetch the script and connect directly; the next start removes the leftover setting.
- If the user already uses a proxy server or a setup script (common at work), website blocking doesn't run and says why: MySpace never overwrites someone else's proxy settings.
- While sites are blocked, sites and new schedules can be added; nothing can be removed or changed.

**Works in:** Chrome, Edge, Brave, Opera, and Firefox with its default "Use system proxy settings". Other apps that use Windows' proxy settings are covered too.

**Limits:** a browser set to its own proxy settings, a VPN with its own proxy, or changing the proxy setting by hand gets around it. It's a nudge for focus, not a lock.

**Needs from the OS (Windows):** the per-user Internet settings (`HKCU\...\Internet Settings\AutoConfigURL`) and the "settings changed" notice to running apps (`InternetSetOptionW`). No admin rights, no driver, nothing installed.

## F6 — Onlooker guard

**User gets:** when someone else appears in the webcam, every screen is hidden at once, with a card saying "Someone else may be looking at your screen" and a **Show my screen** button.

**Behaviour** ([ADR-006](adr/ADR-006-onlooker-guard.md))

- Off by default. While on, a hidden window reads the camera at 320×240, about 4 frames a second, and counts faces on the device (MediaPipe BlazeFace). Frames are never saved or sent.
- Two or more faces seen steadily for 1 s → every screen is covered by a blurred, tinted cover above all windows, the front window included, and exempt screens too. Clicks behind it are blocked.
- **Bring the screen back:** automatically when fewer than two faces have been seen for 2 s (default), or only when the user chooses. **Show my screen** (or Esc) works in both modes; after it, the guard waits until the second face has gone before it can alert again.
- **Card placement:** every screen (default) or the main screen only. Fixed message.
- The UI shows the camera status and how many faces are in view; it explains a missing, blocked or busy camera.

**Needs from the OS:** camera access for desktop apps (Windows Settings › Privacy & security › Camera), topmost windows, and the same blur as F1.

**Known limits:** faces on posters, photos or videos count as people; the short-range model is tuned for faces within about 2 m; the camera LED stays on while the guard runs.

## Shared building blocks

| Building block                      | Used by      |
| ----------------------------------- | ------------ |
| Foreground window tracker           | F1, F2, F3   |
| Focus session (on/off, schedule)    | F1, F2, F5   |
| Idle detector                       | F3, F4       |
| Settings store                      | all          |
| Privileged helper (Windows service) | F5, maybe F2 |

## F7 — Updates (opt-in)

**User gets:** word when a new version is out and, on the Windows installer and the Linux AppImage, the update itself, installed on restart. Off until the user turns it on ([ADR-007](adr/ADR-007-opt-in-update-check.md)).

**Behaviour** (rules in `src/core/updates.ts`, checking in `src/main/updater.ts`)

- A banner on first launch asks once: "Check for new versions?" ("Not now" or "Check for updates"). Settings → Updates switches it at any time.
- When on: a check a minute after starting, then every six hours, plus "Check now".
- **Windows installer, AppImage:** the update downloads in the background (with progress in Settings), then "Version X is ready", a notification, and "Restart to update" in Settings and the tray. Otherwise it installs when MySpace next quits.
- **Portable .exe, .deb, macOS:** "Version X is out", a notification, and "Download X" in Settings and the tray, which opens the release page on github.com.
- Only stable releases count; drafts and pre-releases are skipped. Only release pages on github.com are opened.
- Offline or GitHub unreachable: says so quietly in Settings and tries again at the next check. A private repository or no release yet: "No published version to compare with yet."

**Needs from the OS:** nothing beyond network access; electron-updater handles installing on Windows and Linux.
