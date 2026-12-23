# MySpace brand

Everything here is made by `make.py` from the logo's shapes, so the app, the website and these files always match. Rebuild with `python assets/brand/make.py` (needs Pillow and numpy).

## The mark

A rounded square with a screen inside it, and a brighter screen inside that: **one window in focus, everything else quiet.** That's the whole product in one shape.

| File                                   | Use                                                                                       |
| -------------------------------------- | ----------------------------------------------------------------------------------------- |
| `logo.svg`, `logo-<size>.png`          | The mark in colour. The default everywhere.                                               |
| `logo-white.svg`                       | One colour, for dark or busy backgrounds and print.                                       |
| `logo-dark.svg`                        | One colour, for light backgrounds when colour isn't possible.                             |
| `lockup-dark.png`, `lockup-light.png`  | Mark and name together, for dark and light backgrounds.                                   |
| `../../resources/icon.png`             | The app icon (1024 px), turned into `.ico` and `.icns` when packaging.                    |
| `../../docs/images/social-preview.png` | GitHub's social preview, 1280 × 640. Upload it under the repository's Settings → General. |

Give the mark clear space of at least a quarter of its width on every side. Don't stretch it, rotate it, recolour the gradient, or add effects.

## Name

**MySpace**, one word, capital M and S. In running text: "MySpace blurs everything except the window you're using."

## Colours

| Name            | Hex       | Use                                          |
| --------------- | --------- | -------------------------------------------- |
| Indigo (accent) | `#5b5bf6` | Primary actions, links, the gradient's start |
| Teal (accent 2) | `#14b8a6` | The gradient's end, success, "on"            |
| Night           | `#0d0f14` | Dark backgrounds                             |
| Ink             | `#1a1d23` | Text on light backgrounds                    |
| Mist            | `#eceef2` | Text on dark backgrounds                     |
| Amber           | `#f59e0b` | Warnings, the camera dot                     |
| Rose            | `#f0566a` | Errors, blocked                              |

The gradient always runs indigo (top left) to teal (bottom right).

## Type

The app uses the system font: **Segoe UI Variable** on Windows, falling back to `system-ui`. The website uses the same system stack, so it loads no font files and matches what users see in the app.

## Voice

Calm, short and plain. Say what it does, not how clever it is: "Blurs everything except the window you're using", not "AI-powered focus optimisation". Privacy is stated as fact: "Nothing leaves your computer."

## Tagline

> A calmer desktop for focused work.

Short form: **Blur · Block · Breathe.**
