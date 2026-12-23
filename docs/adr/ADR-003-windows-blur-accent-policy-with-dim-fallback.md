# ADR-003: Windows blur — accent policy on 21H2, documented backdrop on 22H2+, dim fallback

- **Status**: Accepted
- **Date**: 2026-12-23

## Context

The development machine runs Windows 11 21H2 (build 22000) and can't be upgraded yet. Electron's documented blur (`setBackgroundMaterial('acrylic')`) uses the DWM system backdrop, which needs 22H2 (build 22621). The undocumented `SetWindowCompositionAttribute` accent policy works on 21H2: [the spike](../../spikes/electron-overlay/RESULT.md) showed a visible blur on both displays.

## Options considered

1. **Accent policy everywhere** — works on 21H2 and later; undocumented, may break, reported drag lag.
2. **Documented backdrop only** — supported, but needs 22H2; nothing on 21H2.
3. **Capture renderer** (Windows.Graphics.Capture + GPU blur) — any blur strength; much more work and power.
4. **Dim only** — always works, no blur.

## Decision

Detect the Windows build at start:

- **22H2+**: documented backdrop (`setBackgroundMaterial`), once tested.
- **21H2**: accent policy (`ACCENT_ENABLE_BLURBEHIND`, or acrylic).
- **Always**: dim as the fallback when blur is unavailable or fails (Transparency effects off, Battery Saver, an API failure).

## Consequences

- The blur code sits behind `setBlur()` in `src/platform/windows/`, so the method can change without touching anything else.
- A 22H2+ machine is needed to test the documented path before 1.0.

## Revisit when

Windows changes or removes the accent policy, or 21H2 support is dropped.
