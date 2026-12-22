import type {
  GestureDetectionResult,
  GestureId,
  HandLandmark,
  SpellId,
} from '../types/game';
import { getSpellByGesture } from '../spells/SpellRegistry';

export const HAND_CONNECTIONS: ReadonlyArray<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [0, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [0, 13], [13, 14], [14, 15], [15, 16],// Ring
  [0, 17], [17, 18], [18, 19], [19, 20],// Pinky
  [5, 9], [9, 13], [13, 17],            // Palm arch
];

export const GESTURE_STABILITY_MS = 85;
export const GESTURE_CONFIDENCE_THRESHOLD = 0.85;

const NO_GESTURE: GestureDetectionResult = {
  gesture: 'none',
  spellId: null,
  confidence: 0,
  label: 'Ready',
  handCount: 0,
};

function dist2D(a: HandLandmark, b: HandLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function getPalmScale(lm: HandLandmark[]): number {
  const wristToMiddle = dist2D(lm[0], lm[9]);
  const palmWidth = dist2D(lm[5], lm[17]);
  return Math.max(0.05, (wristToMiddle + palmWidth) * 0.5);
}

function isFingerExtended(lm: HandLandmark[], tip: number, pip: number, mcp: number): boolean {
  const wrist = lm[0];
  return dist2D(wrist, lm[tip]) > dist2D(wrist, lm[pip]) * 1.04 &&
    dist2D(wrist, lm[tip]) > dist2D(wrist, lm[mcp]) * 1.18;
}

function isFingerCurled(lm: HandLandmark[], tip: number, pip: number, mcp: number): boolean {
  const wrist = lm[0];
  return dist2D(wrist, lm[tip]) < dist2D(wrist, lm[pip]) * 1.06 ||
    dist2D(wrist, lm[tip]) < dist2D(wrist, lm[mcp]) * 1.21;
}

/**
 * Classifies 1 or 2 MediaPipe 21-landmark hands into all 12 Phase 2 anime gestures.
 */
export function classifyHandLandmarks(hands: HandLandmark[][]): GestureDetectionResult {
  if (!hands || hands.length === 0) return NO_GESTURE;

  // ── Two-Handed Seals ────────────────────────────────────────────
  if (hands.length >= 2 && hands[0].length >= 21 && hands[1].length >= 21) {
    const a = hands[0];
    const b = hands[1];
    const scale = (getPalmScale(a) + getPalmScale(b)) * 0.5;
    const avgY = (a[0].y + b[0].y) * 0.5;
    const wristDist = dist2D(a[0], b[0]) / scale;

    const aIdx = isFingerExtended(a, 8, 6, 5);
    const aMid = isFingerExtended(a, 12, 10, 9);
    const aRing = isFingerExtended(a, 16, 14, 13);
    const aPinky = isFingerExtended(a, 20, 18, 17);
    const bIdx = isFingerExtended(b, 8, 6, 5);
    const bMid = isFingerExtended(b, 12, 10, 9);
    const bRing = isFingerExtended(b, 16, 14, 13);
    const bPinky = isFingerExtended(b, 20, 18, 17);

    // 1) Zenith Spirit Bomb: Both hands raised high in top 25% of frame
    if (avgY < 0.32 && aIdx && aMid && bIdx && bMid) {
      return {
        gesture: 'hands_raised',
        spellId: getSpellByGesture('hands_raised')?.id ?? 'spirit_bomb',
        confidence: 0.94,
        label: 'Hands High · Zenith Spirit Bomb',
        handCount: 2,
      };
    }

    // 2) Shadow Clone Mirage: Both hands two fingers extended crossed in +
    if (
      aIdx && aMid && !aRing && !aPinky &&
      bIdx && bMid && !bRing && !bPinky &&
      wristDist < 2.2
    ) {
      return {
        gesture: 'cross_plus_hands',
        spellId: getSpellByGesture('cross_plus_hands')?.id ?? 'shadow_clones',
        confidence: 0.92,
        label: 'Cross (+) · Shadow Clones',
        handCount: 2,
      };
    }

    // 3) Shadow Hounds: Two cupped hands close with thumbs pointing up
    const thumbsUp = a[4].y < a[2].y - scale * 0.25 && b[4].y < b[2].y - scale * 0.25;
    if (thumbsUp && !aIdx && !bIdx && wristDist < 2.5) {
      return {
        gesture: 'hound_seal',
        spellId: getSpellByGesture('hound_seal')?.id ?? 'shadow_hounds',
        confidence: 0.91,
        label: 'Hound Seal · Shadow Hounds',
        handCount: 2,
      };
    }

    // 4) Azure Energy Wave: Two cupped palms facing each other
    const centerDist = dist2D(
      { x: (a[0].x + a[9].x) * 0.5, y: (a[0].y + a[9].y) * 0.5, z: 0 },
      { x: (b[0].x + b[9].x) * 0.5, y: (b[0].y + b[9].y) * 0.5, z: 0 },
    ) / scale;
    if (aIdx && aMid && aRing && bIdx && bMid && bRing && centerDist >= 0.65 && centerDist <= 3.0) {
      const conf = Math.min(0.98, 0.88 + Math.max(0, 1 - Math.abs(centerDist - 1.5) / 1.5) * 0.1);
      return {
        gesture: 'cupped_palms',
        spellId: getSpellByGesture('cupped_palms')?.id ?? 'azure_wave',
        confidence: conf,
        label: 'Cupped Palms · Azure Wave',
        handCount: 2,
      };
    }
  }

  // ── Single-Hand Seals ───────────────────────────────────────────
  const lm = hands[0];
  if (!lm || lm.length < 21) return NO_GESTURE;

  const scale = getPalmScale(lm);
  const indexExt = isFingerExtended(lm, 8, 6, 5);
  const middleExt = isFingerExtended(lm, 12, 10, 9);
  const ringExt = isFingerExtended(lm, 16, 14, 13);
  const pinkyExt = isFingerExtended(lm, 20, 18, 17);
  const ringCurled = isFingerCurled(lm, 16, 14, 13);
  const pinkyCurled = isFingerCurled(lm, 20, 18, 17);
  const middleCurled = isFingerCurled(lm, 12, 10, 9);
  const indexCurled = isFingerCurled(lm, 8, 6, 5);

  // 5) Kon — Spirit Fox Bite: Index & pinky UP, middle & ring pinched to thumb
  const midThumbGap = dist2D(lm[12], lm[4]) / scale;
  const ringThumbGap = dist2D(lm[16], lm[4]) / scale;
  if (indexExt && pinkyExt && middleCurled && ringCurled && (midThumbGap < 0.72 || ringThumbGap < 0.78)) {
    const conf = Math.min(0.98, 0.88 + Math.max(0, 0.72 - Math.min(midThumbGap, ringThumbGap)) * 0.2);
    return {
      gesture: 'fox_sign',
      spellId: getSpellByGesture('fox_sign')?.id ?? 'kon_fox',
      confidence: conf,
      label: 'Fox Sign · Kon!',
      handCount: hands.length,
    };
  }

  // 6) Crossed Fingers (Crimson Domain) vs Dimensional Cleave / Tiger Seal
  if (indexExt && middleExt && ringCurled && pinkyCurled) {
    const tipGap = dist2D(lm[8], lm[12]) / scale;
    const pipGap = dist2D(lm[6], lm[10]) / scale;
    const isCrossed =
      (lm[8].x - lm[12].x) * (lm[5].x - lm[9].x) <= 0.0005 ||
      tipGap < Math.min(0.36, pipGap * 1.05);

    if (isCrossed && tipGap < 0.56) {
      const conf = Math.min(0.97, 0.86 + Math.max(0, 0.45 - tipGap) * 0.25);
      return {
        gesture: 'crossed_fingers',
        spellId: getSpellByGesture('crossed_fingers')?.id ?? 'crimson_domain',
        confidence: conf,
        label: 'Crossed Fingers · Crimson Domain',
        handCount: hands.length,
      };
    }
    if (tipGap >= 0.36 && tipGap < 0.75) {
      return {
        gesture: 'two_finger_swipe',
        spellId: getSpellByGesture('two_finger_swipe')?.id ?? 'dimensional_cleave',
        confidence: 0.9,
        label: 'Two-Finger Seal · Cleave',
        handCount: hands.length,
      };
    }
    return {
      gesture: 'tiger_seal',
      spellId: getSpellByGesture('tiger_seal')?.id ?? 'great_fireball',
      confidence: 0.89,
      label: 'Tiger Seal · Fireball',
      handCount: hands.length,
    };
  }

  // 7) Closed Fist (Aegis Energy Armor)
  if (indexCurled && middleCurled && ringCurled && pinkyCurled) {
    return {
      gesture: 'closed_fist',
      spellId: getSpellByGesture('closed_fist')?.id ?? 'aegis_armor',
      confidence: 0.93,
      label: 'Closed Fist · Aegis Armor',
      handCount: hands.length,
    };
  }

  // 8) Pinched Fingers (Void Purple — generous tolerance for tilted/sideways hands)
  const pinchMin = Math.min(dist2D(lm[4], lm[8]), dist2D(lm[4], lm[12])) / scale;
  if (pinchMin < 0.44) {
    const conf = Math.min(0.98, 0.86 + Math.max(0, 0.44 - pinchMin) * 0.3);
    return {
      gesture: 'pinched_fingers',
      spellId: getSpellByGesture('pinched_fingers')?.id ?? 'void_purple',
      confidence: conf,
      label: 'Pinch · Void Purple',
      handCount: hands.length,
    };
  }

  // 9) Open Palm (Spiral Wind Orb) vs Claw Hand (Lightning Blade)
  if (indexExt && middleExt && ringExt && pinkyExt) {
    const fingerSpread =
      (dist2D(lm[8], lm[12]) + dist2D(lm[12], lm[16]) + dist2D(lm[16], lm[20])) / (3 * scale);
    if (fingerSpread > 0.62) {
      return {
        gesture: 'claw_hand',
        spellId: getSpellByGesture('claw_hand')?.id ?? 'lightning_blade',
        confidence: 0.9,
        label: 'Claw Hand · Lightning Blade',
        handCount: hands.length,
      };
    }
    return {
      gesture: 'open_palm',
      spellId: getSpellByGesture('open_palm')?.id ?? 'spiral_wind',
      confidence: 0.92,
      label: 'Open Palm · Spiral Wind',
      handCount: hands.length,
    };
  }

  return {
    gesture: 'none',
    spellId: null,
    confidence: 0,
    label: 'Hand Detected',
    handCount: hands.length,
  };
}

export class GestureStabilizer {
  private candidateGesture: GestureId = 'none';
  private candidateSpellId: SpellId | null = null;
  private heldMs = 0;
  private confirmedGesture: GestureId = 'none';

  public update(
    detection: GestureDetectionResult,
    dtMs: number,
  ): {
    confirmed: GestureId;
    confirmedSpellId: SpellId | null;
    justConfirmed: boolean;
    stabilityProgress: number;
  } {
    if (detection.gesture === 'none' || detection.confidence < GESTURE_CONFIDENCE_THRESHOLD) {
      this.candidateGesture = 'none';
      this.candidateSpellId = null;
      this.heldMs = 0;
      this.confirmedGesture = 'none';
      return { confirmed: 'none', confirmedSpellId: null, justConfirmed: false, stabilityProgress: 0 };
    }

    if (detection.gesture !== this.candidateGesture) {
      this.candidateGesture = detection.gesture;
      this.candidateSpellId = detection.spellId;
      this.heldMs = dtMs;
      this.confirmedGesture = 'none';
    } else {
      this.heldMs = Math.min(GESTURE_STABILITY_MS, this.heldMs + dtMs);
    }

    const progress = this.heldMs / GESTURE_STABILITY_MS;
    if (this.heldMs >= GESTURE_STABILITY_MS) {
      const justConfirmed = this.confirmedGesture !== this.candidateGesture;
      this.confirmedGesture = this.candidateGesture;
      return {
        confirmed: this.confirmedGesture,
        confirmedSpellId: this.candidateSpellId,
        justConfirmed,
        stabilityProgress: 1,
      };
    }

    return { confirmed: 'none', confirmedSpellId: null, justConfirmed: false, stabilityProgress: progress };
  }

  public reset(): void {
    this.candidateGesture = 'none';
    this.candidateSpellId = null;
    this.heldMs = 0;
    this.confirmedGesture = 'none';
  }
}

/**
 * Generates a natural relaxed resting open-hand wireframe with subtle organic breathing
 * sway so the player hand does not spawn locked in a casting sign.
 */
export function buildRelaxedHandPose(time: number): HandLandmark[][] {
  const breathe = Math.sin(time * 1.9) * 0.011;
  const sway = Math.cos(time * 1.15) * 0.008;
  const p = (x: number, y: number): HandLandmark => ({
    x: 0.52 + x + sway,
    y: 0.59 + y + breathe,
    z: 0,
  });
  return [[
    p(0.0, 0.24),
    p(-0.075, 0.175), p(-0.135, 0.105), p(-0.17, 0.03), p(-0.185, -0.04),
    p(-0.055, 0.02), p(-0.068, -0.08), p(-0.072, -0.155), p(-0.068, -0.215),
    p(-0.005, 0.005), p(-0.008, -0.095), p(-0.006, -0.175), p(0.004, -0.24),
    p(0.048, 0.025), p(0.056, -0.07), p(0.064, -0.145), p(0.07, -0.205),
    p(0.102, 0.06), p(0.118, -0.02), p(0.132, -0.08), p(0.142, -0.13),
  ]];
}

/**
 * Generates crisp animated 21-landmark preview poses for all 12 spells
 * so the bottom-right neon wireframe PiP box matches the selected spell.
 */
export function buildPreviewHandPose(spellId: SpellId, time: number): HandLandmark[][] {
  const breathe = Math.sin(time * 2.4) * 0.012;
  const micro = Math.cos(time * 3.1) * 0.006;

  const baseHand = (cx: number, cy: number, flip = 1): HandLandmark[] => {
    const p = (x: number, y: number): HandLandmark => ({
      x: cx + x * flip,
      y: cy + y + breathe,
      z: 0,
    });
    return [
      p(0.0, 0.24), p(-0.08, 0.17), p(-0.14, 0.09), p(-0.18, 0.01), p(-0.2, -0.07),
      p(-0.06, 0.01), p(-0.07, -0.1), p(-0.08, -0.19), p(-0.08, -0.27),
      p(-0.01, -0.01), p(-0.01, -0.12), p(-0.01, -0.22), p(-0.01, -0.31),
      p(0.05, 0.01), p(0.06, -0.1), p(0.07, -0.19), p(0.07, -0.26),
      p(0.11, 0.05), p(0.13, -0.04), p(0.15, -0.11), p(0.16, -0.17),
    ];
  };

  if (spellId === 'kon_fox') {
    const h = baseHand(0.54, 0.57, 1);
    // Index & pinky straight up like fox ears; middle & ring pinched to thumb like snout
    h[4] = { x: 0.43, y: 0.44 + breathe, z: 0 };
    h[3] = { x: 0.44, y: 0.52 + breathe, z: 0 };
    h[10] = { x: 0.5, y: 0.4 + breathe, z: 0 };
    h[11] = { x: 0.46, y: 0.41 + breathe, z: 0 };
    h[12] = { x: 0.435, y: 0.445 + breathe, z: 0 };
    h[14] = { x: 0.54, y: 0.42 + breathe, z: 0 };
    h[15] = { x: 0.49, y: 0.43 + breathe, z: 0 };
    h[16] = { x: 0.44, y: 0.45 + breathe, z: 0 };
    // Point ears up tall
    h[8] = { x: 0.47, y: 0.22 + breathe, z: 0 };
    h[7] = { x: 0.475, y: 0.31 + breathe, z: 0 };
    h[20] = { x: 0.67, y: 0.29 + breathe, z: 0 };
    h[19] = { x: 0.66, y: 0.37 + breathe, z: 0 };
    return [h];
  }

  if (spellId === 'crimson_domain') {
    const h = baseHand(0.52, 0.56, 1);
    h[7] = { x: 0.485, y: 0.37 + breathe, z: 0 };
    h[8] = { x: 0.505, y: 0.28 + breathe, z: 0 };
    h[11] = { x: 0.505, y: 0.35 + breathe, z: 0 };
    h[12] = { x: 0.475, y: 0.26 + breathe, z: 0 };
    h[14] = { x: 0.57, y: 0.5 + breathe, z: 0 };
    h[15] = { x: 0.55, y: 0.57 + breathe, z: 0 };
    h[16] = { x: 0.53, y: 0.62 + breathe, z: 0 };
    h[18] = { x: 0.62, y: 0.55 + breathe, z: 0 };
    h[19] = { x: 0.59, y: 0.61 + breathe, z: 0 };
    h[20] = { x: 0.56, y: 0.65 + breathe, z: 0 };
    return [h];
  }

  if (spellId === 'void_purple') {
    const h = baseHand(0.55, 0.57, 1);
    const pinchX = 0.43 + micro;
    const pinchY = 0.43 + breathe;
    h[2] = { x: 0.44, y: 0.59 + breathe, z: 0 };
    h[3] = { x: 0.41, y: 0.51 + breathe, z: 0 };
    h[4] = { x: pinchX, y: pinchY, z: 0 };
    h[6] = { x: 0.47, y: 0.41 + breathe, z: 0 };
    h[7] = { x: 0.44, y: 0.4 + breathe, z: 0 };
    h[8] = { x: pinchX, y: pinchY - 0.01, z: 0 };
    h[10] = { x: 0.52, y: 0.34 + breathe, z: 0 };
    h[11] = { x: 0.47, y: 0.31 + breathe, z: 0 };
    h[12] = { x: 0.45, y: 0.37 + breathe, z: 0 };
    return [h];
  }

  if (spellId === 'dimensional_cleave' || spellId === 'great_fireball') {
    const h = baseHand(0.52, 0.58, 1);
    const spread = spellId === 'dimensional_cleave' ? 0.04 : 0.01;
    h[8] = { x: 0.46 - spread, y: 0.25 + breathe, z: 0 };
    h[12] = { x: 0.51 + spread, y: 0.24 + breathe, z: 0 };
    h[14] = { x: 0.56, y: 0.52 + breathe, z: 0 };
    h[15] = { x: 0.55, y: 0.58 + breathe, z: 0 };
    h[16] = { x: 0.53, y: 0.63 + breathe, z: 0 };
    h[18] = { x: 0.61, y: 0.56 + breathe, z: 0 };
    h[19] = { x: 0.59, y: 0.62 + breathe, z: 0 };
    h[20] = { x: 0.56, y: 0.66 + breathe, z: 0 };
    return [h];
  }

  if (spellId === 'lightning_blade') {
    const h = baseHand(0.5, 0.58, 1);
    h[8].x -= 0.09;
    h[12].x -= 0.03;
    h[16].x += 0.05;
    h[20].x += 0.11;
    return [h];
  }

  if (spellId === 'azure_wave') {
    const left = baseHand(0.32, 0.58, 1);
    const right = baseHand(0.68, 0.58, -1);
    left[8].x += 0.08; left[12].x += 0.07; left[16].x += 0.05; left[20].x += 0.04;
    right[8].x -= 0.08; right[12].x -= 0.07; right[16].x -= 0.05; right[20].x -= 0.04;
    return [left, right];
  }

  if (spellId === 'spirit_bomb') {
    const left = baseHand(0.32, 0.04, 1);
    const right = baseHand(0.68, 0.04, -1);
    return [left, right];
  }

  if (spellId === 'shadow_clones') {
    const left = baseHand(0.45, 0.56, 1);
    const right = baseHand(0.56, 0.56, -1);
    // Tuck ring/pinky
    for (const h of [left, right]) {
      h[16].y += 0.25; h[15].y += 0.16;
      h[20].y += 0.22; h[19].y += 0.14;
    }
    return [left, right];
  }

  if (spellId === 'shadow_hounds') {
    const left = baseHand(0.38, 0.58, 1);
    const right = baseHand(0.62, 0.58, -1);
    left[4].y = 0.3 + breathe; left[8].y += 0.22; left[12].y += 0.24; left[16].y += 0.24; left[20].y += 0.22;
    right[4].y = 0.3 + breathe; right[8].y += 0.22; right[12].y += 0.24; right[16].y += 0.24; right[20].y += 0.22;
    return [left, right];
  }

  if (spellId === 'aegis_armor') {
    const h = baseHand(0.5, 0.62, 1);
    for (const idx of [8, 12, 16, 20]) h[idx].y = 0.56 + breathe;
    for (const idx of [7, 11, 15, 19]) h[idx].y = 0.52 + breathe;
    for (const idx of [6, 10, 14, 18]) h[idx].y = 0.49 + breathe;
    h[4] = { x: 0.45, y: 0.54 + breathe, z: 0 };
    return [h];
  }

  // spiral_wind
  const open = baseHand(0.5, 0.58, 1);
  open[4].y += 0.02 + micro;
  open[8].x -= 0.025;
  open[20].x += 0.025;
  return [open];
}
