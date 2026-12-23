// Copies files the renderer serves as-is into src/renderer/public/ (git-ignored), so the app never
// loads them from the internet: the face detector's WebAssembly and the face model (ADR-006).
// Runs before dev, build and start.
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'src', 'renderer', 'public');

const files = [
  ['node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js', 'mediapipe/vision_wasm_internal.js'],
  ['node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm', 'mediapipe/vision_wasm_internal.wasm'],
  ['assets/models/blaze_face_short_range.tflite', 'models/blaze_face_short_range.tflite'],
];

for (const [from, to] of files) {
  const target = join(pub, to);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(join(root, from), target);
}
console.log(`copied ${files.length} assets into src/renderer/public`);
