# MySpace documentation

Everything about what MySpace is, how it is built, and why. Code lives in `src/`; throwaway experiments live in `spikes/`, each with its own `RESULT.md`.

| #   | Document                                                   | What it answers                                            |
| --- | ---------------------------------------------------------- | ---------------------------------------------------------- |
| 01  | [Product overview](01-product-overview.md)                 | What MySpace is, who it is for, what it is not             |
| 02  | [Features](02-features.md)                                 | Each feature, its behaviour, and what it needs from the OS |
| 03  | [Architecture](03-architecture.md)                         | Processes, folders, the platform layer, data and IPC       |
| 04  | [Roadmap](04-roadmap.md)                                   | Milestones, in order, with what "done" means for each      |
| 05  | [Risks and open questions](05-risks-and-open-questions.md) | What could sink a feature, and what is undecided           |
| 06  | [Development setup](06-development-setup.md)               | Tools to install, commands, conventions                    |
| —   | [Decision records (ADRs)](adr/README.md)                   | Each significant decision, its options and its reasons     |

## Spikes

| Spike                                                    | Question                                                                     | Result                                                |
| -------------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------- |
| [electron-overlay](../spikes/electron-overlay/RESULT.md) | Can Electron blur or dim everything but the front window on Windows 11 21H2? | Yes: window tracking works; undocumented blur visible |

## Writing docs here

- One topic per file, numbered in reading order. Keep files current rather than adding new ones that contradict them.
- A decision that is hard to reverse gets an ADR (copy [ADR-000-template.md](adr/ADR-000-template.md)). Don't edit an accepted ADR's decision: write a new one that supersedes it.
- Facts found by testing go in the spike's `RESULT.md`, then are summarised where they matter.
- Reference material: [Focal](https://github.com/ellaboevans/focal) (MIT) is a working native implementation of the blur feature. Its `docs/` and ADRs are worth reading before changing the overlay.
