# Architecture decision records

One file per significant decision. Status is **Proposed**, **Accepted**, **Superseded by ADR-NNN** or **Rejected**. To add one, copy [ADR-000-template.md](ADR-000-template.md) and take the next number.

| #                                                              | Decision                                                                         | Status   |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------- | -------- |
| [001](ADR-001-electron.md)                                     | Electron as the app platform                                                     | Accepted |
| [002](ADR-002-typescript-react-electron-vite.md)               | TypeScript, React and electron-vite                                              | Accepted |
| [003](ADR-003-windows-blur-accent-policy-with-dim-fallback.md) | Windows blur: accent policy on 21H2, documented backdrop on 22H2+, dim fallback  | Accepted |
| [004](ADR-004-local-only-no-backend.md)                        | Local only: no backend, no account, no telemetry                                 | Accepted |
| [005](ADR-005-platform-order.md)                               | Platform order: Windows, then Linux, then macOS                                  | Accepted |
| [006](ADR-006-onlooker-guard.md)                               | Onlooker guard: count faces on the device with MediaPipe, then hide every screen | Accepted |
| [007](ADR-007-opt-in-update-check.md)                          | Updates: an opt-in check against GitHub Releases                                 | Accepted |
