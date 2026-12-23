# MySpace promo video

Two cuts of one ~53-second video, drawn frame by frame in Python (Pillow) and encoded with ffmpeg, with a soundtrack synthesised in Python (`sound.py`): a calm music bed and soft effects on the on-screen cues. No AI models, no samples, nothing licensed. Silent cuts are kept as `*-silent.mp4`.

- `out/myspace-landscape.mp4`: 1920 × 1080, 30 fps, for YouTube and the website
- `out/myspace-portrait.mp4`: 1080 × 1920, 30 fps, for Shorts, Reels, TikTok and Stories (key content kept clear of the top 250 px and bottom 400 px)

## Render

Needs Python 3 with Pillow and numpy, and ffmpeg on the PATH. Uses the Windows fonts Segoe UI (the app's own font).

```powershell
python render.py landscape sheet     # key frames on one image: build/landscape-sheet.png
python render.py landscape all       # out/myspace-landscape.mp4
python render.py portrait all        # out/myspace-portrait.mp4
python render.py portrait apps       # one section: build/portrait/apps.mp4
python sound.py                      # soundtrack, levelled to -16 LUFS, onto both videos
python render.py landscape still apps 4.4
```

`build/` and `out/` aren't committed. To change the site address, edit `SITE` at the top of `render.py`.

## Timeline

| Time | Section | What happens                                                                                                            |
| ---- | ------- | ----------------------------------------------------------------------------------------------------------------------- |
| 0:00 | hook    | A desktop fills with notifications: "Your screen is loud." Everything blurs; one calm window: "MySpace makes it quiet." |
| 0:05 | intro   | Logo and name: "A calmer desktop for focused work."                                                                     |
| 0:09 | focus   | Focus blur: the cursor clicks another window and the blur follows it                                                    |
| 0:15 | apps    | App blocking: the real page, a zoom to the session clock, the real "Chat is blocked" notice, then schedules             |
| 0:22 | sites   | Website blocking: the real schedules, and a browser that can't connect to youtube.com                                   |
| 0:29 | guard   | Onlooker guard: a second person appears behind you, the camera dot turns amber, the screen hides                        |
| 0:34 | eyes    | Eye breaks: the real countdown, and the 20 minutes · 6 m · 20 seconds rule                                              |
| 0:40 | time    | Time tracking: the real page, today and this week                                                                       |
| 0:45 | privacy | "Yours. On your computer." No account, no server, no telemetry                                                          |
| 0:49 | outro   | Logo, "Blur. Block. Breathe.", the site address, "Windows first · Linux and macOS next"                                 |

## Real and drawn

- **Real:** the app screenshots in `assets/` (captured from MySpace with its development screenshot mode) and the "Chat is blocked" notice (the app's own notice page). The logo is drawn from the same shapes as `src/main/appIcon.ts`.
- **Sample data:** the app names and times in the screenshots (Code editor, Browser, Chat, Games launcher…) are made up for the video; the Time tracking section says "Sample data".
- **Drawn (illustrations):** the busy desktop and notifications, the focus-blur demo, the browser, the onlooker scene and its "Screens hidden" card.
