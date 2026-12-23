# ADR-006: Onlooker guard — count faces on the device with MediaPipe, then hide every screen

- **Status**: Accepted
- **Date**: 2026-12-23

## Context

The user wants the screen hidden when someone else can see it: a second person behind them. When that happens, every screen should be blurred (the front window too, and screens exempted from focus blur), with a floating card showing a fixed message. Restoring is automatic by default (when the other person leaves), with a manual option. The card shows on every screen by default, or on the main screen only. Everything stays on the machine ([ADR-004](ADR-004-local-only-no-backend.md)).

## Options considered

1. **MediaPipe face detector** (`@mediapipe/tasks-vision`, BlazeFace short-range model) in a hidden Electron window. On-device, offline, Apache-2.0, works the same on Windows, Linux and macOS. About 14 MB of WebAssembly ships with the app. The short-range model is tuned for faces within about 2 m.
2. **Windows.Media.FaceAnalysis** (built into Windows). No download, but Windows-only, and a WinRT API that is hard to call from Electron without a native add-on.
3. **Chromium's Shape Detection `FaceDetector`.** Experimental and behind a flag; not reliable to ship.
4. **Recognising the owner's face** (trigger on anyone who isn't the user). Catches someone taking the user's seat, but it is biometric data and much harder to make reliable.

## Decision

Option 1, counting faces only (no recognition). Two or more faces seen steadily for about 1 second → alert. In automatic mode, fewer than two faces for about 2 seconds → restore. After a manual "Show my screen", it won't alert again until the second face has gone and come back. The rules live in `src/core/onlooker.ts` with tests.

Camera frames are processed in memory in the detector window and never saved or sent. Only the face count reaches the main process.

To fetch the WebAssembly and model in a packaged app, pages load from a privileged `app://` protocol rather than `file://`.

## Consequences

- The guard is off by default; turning it on lights the camera LED while it runs and costs some CPU (about 4 frames a second at 320×240).
- If the camera is missing, denied in Windows privacy settings, or busy, the UI says so.
- A face on a poster or in a video may count as a person. The 1 s steady-trigger reduces brief false alarms but not steady ones.

## Revisit when

False alarms are common in real use (consider the long-range model or a minimum face size), or users ask for owner recognition.
