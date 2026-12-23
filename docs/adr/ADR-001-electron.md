# ADR-001: Electron as the app platform

- **Status**: Accepted
- **Date**: 2026-12-23

## Context

MySpace is a full app (dashboard, lists, charts, settings) with OS-level features: an overlay kept under the front window, foreground tracking, app and website blocking. It is built by one developer with web experience and no Rust experience, Windows first, then Linux and macOS.

## Options considered

1. **Electron** — one language (TypeScript) for everything; huge ecosystem; OS calls through FFI (koffi). Heavier: bundles Chromium and Node (~100+ MB install, more memory).
2. **Tauri 2** — web UI with a Rust core; small and light; can reuse Focal's Rust Windows code. Requires learning Rust for every OS feature.
3. **Native Rust (Focal's approach)** — lightest and closest to the OS; slowest way to build a full UI, and the steepest learning curve.

## Decision

Electron. It lets one developer build the whole app in one language now. [The overlay spike](../../spikes/electron-overlay/RESULT.md) showed the hardest feature works from Electron on Windows 11 21H2: tracking the front window, placing overlays under it on two displays (0 failures, ≤3.5 ms), and a visible blur.

## Consequences

- OS calls are written in TypeScript with koffi inside `src/platform/`; no C++ build.
- Memory and CPU must be measured from M0/M1 because the app runs all day (R3).
- A privileged helper for website blocking can still be written in another language later if needed.

## Revisit when

- Idle memory or CPU is unacceptable after optimisation, or
- an OS feature can't be reached through koffi. Then move that part (or the whole core) to Tauri/Rust, reusing Focal's code.
