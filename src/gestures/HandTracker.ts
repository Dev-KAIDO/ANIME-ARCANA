import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { GestureDetectionResult, HandLandmark } from '../types/game';
import { classifyHandLandmarks, HAND_CONNECTIONS } from './GestureClassifier';

export interface HandTrackingFrame {
  hands: HandLandmark[][];
  detection: GestureDetectionResult;
}

export interface HandPoseTransform {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  pitch: number;
  yaw: number;
  roll: number;
  openness: number;
}

/**
 * Pure 1:1 pose estimator converting normalized 21-point hand landmarks
 * (wrist = 0, index MCP = 5, middle MCP = 9, pinky MCP = 17) into smooth
 * clamped arm/wrist position offsets and palm orientation Euler angles.
 */
export function computeHandPoseTransform(lm: HandLandmark[]): HandPoseTransform {
  if (lm.length < 21) {
    return { offsetX: 0, offsetY: 0, offsetZ: 0, pitch: 0, yaw: 0, roll: 0, openness: 0.5 };
  }
  const wrist = lm[0];
  const indexMcp = lm[5];
  const middleMcp = lm[9];
  const pinkyMcp = lm[17];

  // Center-relative normalized wrist offsets mapped gently into FPS camera space
  const offsetX = Math.max(-0.22, Math.min(0.22, (wrist.x - 0.58) * 0.62));
  const offsetY = Math.max(-0.18, Math.min(0.22, (0.72 - wrist.y) * 0.56));
  const palmSpan = Math.max(0.06, Math.hypot(middleMcp.x - wrist.x, middleMcp.y - wrist.y));
  const offsetZ = Math.max(-0.14, Math.min(0.14, (0.22 - palmSpan) * 0.65));

  // Hand roll from wrist->middle knuckle vector
  const vx = middleMcp.x - wrist.x;
  const vy = wrist.y - middleMcp.y;
  const roll = Math.max(-1.15, Math.min(1.15, -Math.atan2(vx, Math.max(0.02, vy))));

  // Palm pitch from apparent vertical tilt
  const depthTilt = (middleMcp.z - wrist.z) * 4.5;
  const pitch = Math.max(-0.95, Math.min(0.95, depthTilt + (vy - palmSpan * 0.72) * 1.4));

  // Palm yaw from pinky-to-index lateral spread & depth difference
  const dzSide = (indexMcp.z - pinkyMcp.z) * 5.2;
  const yaw = Math.max(-1.1, Math.min(1.1, dzSide));

  // Average fingertip extension normalized by palm size
  const tipIds = [4, 8, 12, 16, 20];
  let sumExt = 0;
  for (const id of tipIds) {
    sumExt += Math.hypot(lm[id].x - wrist.x, lm[id].y - wrist.y) / palmSpan;
  }
  const openness = Math.max(0, Math.min(1, (sumExt / tipIds.length - 0.85) / 1.05));

  return { offsetX, offsetY, offsetZ, pitch, yaw, roll, openness };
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

  // Soft anime radial aura & delicate arcane arc ring (replaces harsh sci-fi grid)
  ctx.save();
  const cx = width * 0.5;
  const cy = height * 0.56;
  const bgGlow = ctx.createRadialGradient(cx, cy, 4, cx, cy, width * 0.48);
  bgGlow.addColorStop(0, `${accentColor}28`);
  bgGlow.addColorStop(0.55, `${secondaryColor}12`);
  bgGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.min(width, height) * 0.36, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([4, 6]);
  ctx.strokeStyle = `${secondaryColor}44`;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.min(width, height) * 0.41, -Math.PI * 0.85, -Math.PI * 0.15);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  if (!hands || hands.length === 0) return;

  for (let h = 0; h < hands.length; h++) {
    const lm = hands[h];
    if (lm.length < 21) continue;

    // Auto-fit hands whose fingertips extend near/above the top edge (e.g. Hands Raised High)
    let minY = 1;
    let maxY = 0;
    for (let i = 0; i < 21; i++) {
      if (lm[i].y < minY) minY = lm[i].y;
      if (lm[i].y > maxY) maxY = lm[i].y;
    }
    const shiftY = minY < 0.12 ? 0.14 - minY : maxY > 0.9 ? 0.88 - maxY : 0;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const grad = ctx.createLinearGradient(0, height * 0.18, width, height * 0.84);
    grad.addColorStop(0, h === 0 ? secondaryColor : accentColor);
    grad.addColorStop(0.6, accentColor);
    grad.addColorStop(1, '#ffffff');

    // Soft layered anime energy glow along hand contours
    ctx.strokeStyle = grad;
    ctx.shadowColor = h === 0 ? accentColor : secondaryColor;
    ctx.shadowBlur = 11;
    ctx.globalAlpha = 0.86;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.moveTo(lm[a].x * width, (lm[a].y + shiftY) * height);
      ctx.lineTo(lm[b].x * width, (lm[b].y + shiftY) * height);
    }
    ctx.stroke();

    // Crisp luminous bone core
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.95;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Delicate joint rings & refined fingertip sparkles
    for (let i = 0; i < 21; i++) {
      const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
      const x = lm[i].x * width;
      const y = (lm[i].y + shiftY) * height;
      ctx.beginPath();
      ctx.fillStyle = isTip ? '#fffdf8' : 'rgba(15, 23, 42, 0.72)';
      ctx.strokeStyle = isTip ? accentColor : secondaryColor;
      ctx.lineWidth = isTip ? 1.2 : 1.0;
      ctx.shadowColor = isTip ? accentColor : secondaryColor;
      ctx.shadowBlur = isTip ? 8 : 3;
      ctx.arc(x, y, isTip ? 2.7 : 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}
