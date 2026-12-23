# Models

| File                            | What                                                                                                                                                         | Source                                                                                                                         | License    |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| `blaze_face_short_range.tflite` | MediaPipe BlazeFace short-range face detector (float16, v1), about 230 KB. Used by the onlooker guard ([ADR-006](../../docs/adr/ADR-006-onlooker-guard.md)). | `https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite` | Apache-2.0 |

`npm run assets` copies these into `src/renderer/public/models/` so the app serves them itself.
