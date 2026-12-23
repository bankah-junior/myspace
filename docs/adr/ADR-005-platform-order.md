# ADR-005: Platform order — Windows, then Linux, then macOS

- **Status**: Accepted
- **Date**: 2026-12-23

## Context

The developer works on Windows. Each OS needs its own adapter for window tracking, overlays, blocking and blur.

## Decision

Windows first (development machine, largest desktop share), Linux second, macOS third. Code outside `src/platform/` stays OS-neutral from day one, so later ports only add adapters.

## Consequences

- Linux will ship with reduced features on Wayland desktops, where ordinary apps can't track the front window or place overlays over other apps (see [Focal's Linux research](https://github.com/ellaboevans/focal/tree/main/docs/linux-research)). Eye breaks, time tracking where possible, and website blocking still work.
- macOS needs Accessibility and Screen Recording permissions for some features; a Mac is needed to test it.

## Revisit when

Users on one platform clearly outnumber the planned order.
