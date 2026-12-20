import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { GestureDetectionResult, HandLandmark } from '../types/game';
import { classifyHandLandmarks, HAND_CONNECTIONS } from './GestureClassifier';

export interface HandTrackingFrame {
  hands: HandLandmark[][];
  detection: GestureDetectionResult;
}

const MEDIAPIPE_WASM_URLS = [
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm',
  'https://unpkg.com/@mediapipe/tasks-vision@1.5.0/wasm',
];

const DETECT_INTERVAL_MS = 45; // ~22 Hz detection throttle to preserve locked 60 FPS rendering

/**
 * Local browser-side MediaPipe HandLandmarker wrapper.
 * Processes webcam frames strictly on-device without uploading video.
 */
export class HandTracker {
  private landmarker: HandLandmarker | null = null;
  private video: HTMLVideoElement | null = null;
  private stream: MediaStream | null = null;
  private lastVideoTime = -1;
  private lastDetectMs = 0;
  private active = false;
  private loading = false;
  private targetHands: HandLandmark[][] = [];
  private smoothedHands: HandLandmark[][] = [];

  public async start(videoEl: HTMLVideoElement): Promise<void> {
    if (this.active || this.loading) return;
    this.loading = true;
    this.video = videoEl;

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Webcam API unavailable in this browser.');
      }

      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      this.video.srcObject = this.stream;
      await this.video.play();

      if (!this.landmarker) {
        let vision: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>> | null = null;
        let lastErr: unknown = null;
        for (const wasmUrl of MEDIAPIPE_WASM_URLS) {
          try {
            vision = await FilesetResolver.forVisionTasks(wasmUrl);
            break;
          } catch (e) {
            lastErr = e;
          }
        }
        if (!vision) {
          throw lastErr instanceof Error ? lastErr : new Error('Failed to load MediaPipe WASM.');
        }

        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.65,
          minHandPresenceConfidence: 0.65,
          minTrackingConfidence: 0.6,
        });
      }

      this.active = true;
      this.lastDetectMs = 0;
    } catch (err) {
      this.stop();
      throw err instanceof Error ? err : new Error('Failed to start hand tracking.');
    } finally {
      this.loading = false;
    }
  }

  public isActive(): boolean {
    return this.active;
  }

  public detectFrame(timestampMs: number): HandTrackingFrame | null {
    if (!this.active || !this.landmarker || !this.video) return null;
    if (this.video.readyState < 2) return null;
    if (timestampMs - this.lastDetectMs < DETECT_INTERVAL_MS) return null;
    if (this.video.currentTime === this.lastVideoTime) return null;

    this.lastDetectMs = timestampMs;
    this.lastVideoTime = this.video.currentTime;
    const result = this.landmarker.detectForVideo(this.video, timestampMs);
    const hands: HandLandmark[][] = (result.landmarks ?? []).map((hand) =>
      hand.map((lm) => ({ x: 1 - lm.x, y: lm.y, z: lm.z })),
    );
    this.targetHands = hands;
    if (hands.length === 0) {
      this.smoothedHands = [];
    } else if (this.smoothedHands.length !== hands.length) {
      this.smoothedHands = hands.map((h) => h.map((lm) => ({ ...lm })));
    }
    const detection = classifyHandLandmarks(hands);
    return { hands, detection };
  }

  /** Smoothly interpolates landmarks at 60 FPS between ~22 Hz detections. */
  public getInterpolatedHands(dt: number): HandLandmark[][] {
    if (this.targetHands.length === 0) return [];
    const alpha = 1 - Math.exp(-18 * dt);
    for (let h = 0; h < this.targetHands.length; h++) {
      const target = this.targetHands[h];
      const smooth = this.smoothedHands[h];
      if (!smooth || smooth.length !== target.length) {
        this.smoothedHands[h] = target.map((lm) => ({ ...lm }));
        continue;
      }
      for (let i = 0; i < target.length; i++) {
        smooth[i].x += (target[i].x - smooth[i].x) * alpha;
        smooth[i].y += (target[i].y - smooth[i].y) * alpha;
        smooth[i].z += (target[i].z - smooth[i].z) * alpha;
      }
    }
    return this.smoothedHands;
  }

  public stop(): void {
    this.active = false;
    this.loading = false;
    this.targetHands = [];
    this.smoothedHands = [];
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
    if (this.video) {
      this.video.srcObject = null;
    }
  }

  public dispose(): void {
    this.stop();
    if (this.landmarker) {
      this.landmarker.close();
      this.landmarker = null;
    }
  }
}

/**
 * Draws the glowing neon wireframe 21-landmark hand skeleton onto the PiP canvas
 * matching the futuristic reference HUD style.
 */
export function drawNeonHandSkeleton(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  hands: HandLandmark[][],
  accentColor: string,
  secondaryColor = '#38e8ff',
): void {
  ctx.clearRect(0, 0, width, height);

  // Perspective holographic wireframe floor grid matching reference Image 2
  ctx.save();
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.16)';
  ctx.lineWidth = 1;
  const rows = 5;
  for (let i = 1; i <= rows; i++) {
    const t = i / rows;
    const y = height * 0.54 + t * t * height * 0.46;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  const cols = 8;
  for (let i = -cols; i <= cols; i++) {
    const topX = width * 0.5 + i * 14;
    const botX = width * 0.5 + i * 44;
    ctx.beginPath();
    ctx.moveTo(topX, height * 0.56);
    ctx.lineTo(botX, height);
    ctx.stroke();
  }
  ctx.restore();

  if (!hands || hands.length === 0) return;

  for (let h = 0; h < hands.length; h++) {
    const lm = hands[h];
    if (lm.length < 21) continue;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const grad = ctx.createLinearGradient(0, height * 0.2, width, height * 0.85);
    grad.addColorStop(0, h === 0 ? secondaryColor : accentColor);
    grad.addColorStop(0.55, h === 0 ? accentColor : '#e879f9');
    grad.addColorStop(1, '#e879f9');

    // Outer neon bloom stroke
    ctx.strokeStyle = grad;
    ctx.shadowColor = h === 0 ? accentColor : secondaryColor;
    ctx.shadowBlur = 14;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.moveTo(lm[a].x * width, lm[a].y * height);
      ctx.lineTo(lm[b].x * width, lm[b].y * height);
    }
    ctx.stroke();

    // Inner bright hollow bone core
    ctx.strokeStyle = 'rgba(240, 252, 255, 0.92)';
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Joint ring sockets & bright fingertip sparks
    for (let i = 0; i < 21; i++) {
      const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
      const x = lm[i].x * width;
      const y = lm[i].y * height;
      ctx.beginPath();
      ctx.fillStyle = isTip ? '#ffffff' : '#0b1224';
      ctx.strokeStyle = isTip ? '#ffffff' : i > 12 ? '#e879f9' : secondaryColor;
      ctx.lineWidth = 1.4;
      ctx.shadowColor = i > 12 ? accentColor : secondaryColor;
      ctx.shadowBlur = isTip ? 10 : 6;
      ctx.arc(x, y, isTip ? 3.4 : 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}
