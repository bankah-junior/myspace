# Spikes

Throwaway experiments that answer one question before a feature is built. Each spike:

- lives in its own folder with its own `package.json` (never imported by `src/`),
- states its question at the top of `RESULT.md`, with the setup, the runs and the answer,
- is kept after it's done, as evidence for the decision it informed.

| Spike | Question | Answer |
|---|---|---|
| [electron-overlay](electron-overlay/RESULT.md) | Can Electron blur or dim everything but the front window on Windows 11 21H2? | Yes |
