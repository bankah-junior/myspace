# ADR-004: Local only — no backend, no account, no telemetry

- **Status**: Accepted
- **Date**: 2026-12-23

## Context

MySpace records which apps someone uses and for how long. That is personal data. There is one developer and no budget for running servers.

## Options considered

1. **Local only** — data stays on the machine; no servers to run or secure.
2. **Optional sync backend** — multi-device, but accounts, servers, privacy policy and ongoing cost.

## Decision

Local only. No feature makes network requests. Settings are JSON and activity is SQLite, in the user's app-data folder.

## Consequences

- No multi-device sync or cloud backup. Export/import of settings and data can cover backups.
- Updates are the one exception: an opt-in check, off until the user says yes ([ADR-007](ADR-007-opt-in-update-check.md)).

## Revisit when

Users clearly need sync across devices.
