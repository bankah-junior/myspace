# 05 — Risks and open questions

## Risks

| #   | Risk                                                                                                  | Impact                                   | Likelihood                  | Mitigation                                                                                                                                                                  |
| --- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | The 21H2 blur is an undocumented API (`SetWindowCompositionAttribute`) and a Windows update breaks it | Blur stops working                       | Medium                      | Dim fallback always available; use the documented backdrop on 22H2+ ([ADR-003](adr/ADR-003-windows-blur-accent-policy-with-dim-fallback.md))                                |
| R2  | The accent blur lags while windows are dragged                                                        | Looks broken                             | Medium (reported elsewhere) | Test in spike; hide the overlay while dragging, as Focal does                                                                                                               |
| R3  | Electron's memory and CPU use is too high for an all-day app                                          | Users uninstall it                       | Medium                      | Measure early (M0/M1); one renderer for all overlays if needed; no work in hidden windows                                                                                   |
| R4  | Elevated (admin) windows can't have the overlay placed under them                                     | Wrong windows blurred                    | Certain                     | Pause blur while an elevated window is in front                                                                                                                             |
| R5  | Website blocking needs admin rights                                                                   | Harder install, more security surface    | Avoided                     | M6 uses a per-user proxy setup script instead: no admin, no helper (Q1)                                                                                                     |
| R6  | Linux Wayland doesn't allow window tracking or overlays for ordinary apps                             | F1–F3 unavailable on most Linux desktops | High                        | Plan Linux with reduced features; X11 and per-desktop integrations later (see [Focal's Linux research](https://github.com/ellaboevans/focal/tree/main/docs/linux-research)) |
| R7  | Learning curve: first desktop app, solo                                                               | Slow progress                            | Medium                      | Small milestones; spikes before features; tests on `core/`                                                                                                                  |

## Open questions

### Q1 — Website blocking mechanism

hosts file, local DNS filter, or browser extension? Trade-offs in [02 — F5](02-features.md#f5--website-blocking). Decide before M6, with a spike.

**Decided (M6):** none of these: a per-user proxy setup script (PAC) served by MySpace on 127.0.0.1. No admin, nothing to install, every browser that uses Windows' proxy settings. It is skipped when the user already has a proxy. Easier to get around than a hosts file, which is fine for a focus aid.

### Q2 — SQLite library (decided in M3)

Node's built-in `node:sqlite`: Electron 45 ships Node 24.24, where it works without a flag or warning, and it needs no native build. `better-sqlite3` would need rebuilding for every Electron version. Revisit only if `node:sqlite` turns out too slow or changes its API.

### Q3 — How strict is blocking?

Can the user turn blocking off mid-session? With a delay, a typed phrase, or not at all? Product decision before M5.

**Decided (M5):** yes, with a 10-second hold on the page; during a session the rules can only get stricter. Quitting MySpace still ends blocking, which is the deliberate way out.

### Q4 — Break prompt during meetings

How to detect calls and screen sharing reliably on Windows (microphone/camera in use, known apps)?

**Partly answered (M4):** a call is "another app is using the microphone or camera", read from the Windows privacy settings (`CapabilityAccessManager\ConsentStore`). Screen sharing without a microphone isn't detected; "In a meeting" pauses breaks by hand for that and for in-person meetings.

### Q5 — App name

"MySpace" is the working name. A public release needs a name check (trademarks, app stores).
