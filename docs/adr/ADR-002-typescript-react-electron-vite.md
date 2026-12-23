# ADR-002: TypeScript, React and electron-vite

- **Status**: Accepted
- **Date**: 2026-12-23

## Context

The app needs several screens (dashboard, block lists, time charts, settings) and code shared between Electron's main, preload and renderer processes.

## Options considered

1. **React** — largest ecosystem, most examples, mature chart and component libraries.
2. **Svelte** — less code, smaller bundles; smaller ecosystem.
3. **Vue** — approachable; middle ground.

Build tool: **electron-vite** (one config for main, preload and renderer; fast hot reload) versus **Electron Forge** (official, includes packaging, slower dev loop with webpack or Vite plugin).

## Decision

TypeScript (strict) + React, built with electron-vite. Packaging is added later with electron-builder (M7). Tests use Vitest, which shares Vite's config.

## Consequences

- One language and type system across all processes; the IPC contract is a shared TypeScript file.
- Packaging and auto-update are a separate step to set up in M7.

## Revisit when

electron-vite stops keeping up with Electron releases.
