# Third-party notices

MySpace is MIT licensed. It ships with these works from others:

| What                                                                                               | Used for                              | Licence                                                      |
| -------------------------------------------------------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------ |
| [Electron](https://www.electronjs.org/) (with Chromium and Node.js)                                | The app runtime                       | MIT, plus the licences in the app's `LICENSES.chromium.html` |
| [React](https://react.dev/)                                                                        | The window's interface                | MIT                                                          |
| [koffi](https://koffi.dev/)                                                                        | Calling Windows APIs                  | MIT                                                          |
| [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe)                              | Face detection for the onlooker guard | Apache-2.0                                                   |
| [BlazeFace short-range model](https://ai.google.dev/edge/mediapipe/solutions/vision/face_detector) | Face detection for the onlooker guard | Apache-2.0                                                   |

The full list of packages and their licences is in `package-lock.json`; `npx license-checker --production` prints it.
