// Runs in a hidden window: reads the camera, counts faces, reports the count. Frames stay in memory
// here and are never saved or sent anywhere (ADR-006).
import { FaceDetector, type WasmFileset } from '@mediapipe/tasks-vision';
import type { CameraStatus, DetectorApi } from '../../shared/ipc';

declare global {
  interface Window {
    detector: DetectorApi;
  }
}

const INTERVAL_MS = 250; // about 4 frames a second is enough to notice someone within a second
const MIN_CONFIDENCE = 0.6;

// Served from the app itself (copied by scripts/copy-assets.mjs), never from a CDN.
const fileset: WasmFileset = {
  wasmLoaderPath: new URL('./mediapipe/vision_wasm_internal.js', location.href).toString(),
  wasmBinaryPath: new URL('./mediapipe/vision_wasm_internal.wasm', location.href).toString(),
};
const MODEL_URL = new URL('./models/blaze_face_short_range.tflite', location.href).toString();

function statusFor(error: unknown): CameraStatus {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'no-camera';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotReadableError' || name === 'AbortError') return 'busy';
  return 'error';
}

async function start(): Promise<void> {
  window.detector.status('starting');

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 10, max: 15 } },
      audio: false,
    });
  } catch (error) {
    console.error('camera:', error);
    window.detector.status(statusFor(error));
    return;
  }

  const video = document.getElementById('camera') as HTMLVideoElement;
  video.srcObject = stream;
  await video.play();

  const detector = await FaceDetector.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
    runningMode: 'VIDEO',
    minDetectionConfidence: MIN_CONFIDENCE,
  });

  // If the camera is unplugged or taken over, say so.
  for (const track of stream.getVideoTracks()) {
    track.addEventListener('ended', () => window.detector.status('no-camera'));
  }

  window.detector.status('watching');
  let last = -1;
  setInterval(() => {
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    const now = performance.now();
    if (now <= last) return;
    last = now;
    const result = detector.detectForVideo(video, now);
    window.detector.faces(result.detections.length);
  }, INTERVAL_MS);
}

start().catch((error: unknown) => {
  console.error('detector:', error);
  window.detector.status('error');
});
