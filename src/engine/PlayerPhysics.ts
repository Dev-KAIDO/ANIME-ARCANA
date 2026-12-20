import type { PillarCollider } from '../types/game';

export const ARENA_RADIUS = 56;
export const PLAYER_EYE_HEIGHT = 1.65;
export const PLAYER_RADIUS = 0.55;
export const GRAVITY = 26;
export const JUMP_VELOCITY = 10.6;
export const DOUBLE_JUMP_VELOCITY = 9.8;
export const MOVE_SPEED = 10.5;
export const DASH_SPEED = 26.0;
export const DASH_DURATION = 0.22;
export const DASH_COOLDOWN = 0.95;
export const COYOTE_TIME = 0.11;
export const JUMP_BUFFER_TIME = 0.12;

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  grounded: boolean;
  jumpsRemaining: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirZ: number;
  isWallRunning: boolean;
  wallNormalX: number;
  wallNormalZ: number;
  distanceTraveled: number;
  landImpulse: number;
}

export interface PlayerInput {
  forward: number; // -1..1
  right: number;   // -1..1
  jumpJustPressed: boolean;
  jumpHeld: boolean;
  dashJustPressed: boolean;
}

/**
 * Shared procedural terrain height function for Emerald Meadow Ruins.
 * Keeps player, grass, lake, pillars, and debris perfectly grounded.
 */
export function getMeadowGroundHeight(x: number, z: number): number {
  const distFromCenter = Math.hypot(x, z);
  // Central shrine meadow is flat for crisp footing and clean combat framing
  const centerFlat = Math.max(0, Math.min(1, (distFromCenter - 18) / 28));
  const rollingHills =
    (Math.sin(x * 0.045) * Math.cos(z * 0.045) * 3.1 +
      Math.sin(x * 0.09 + 1.1) * Math.cos(z * 0.075 - 0.5) * 1.4) *
    centerFlat;

  // Scenic shallow lake basin in the far north-forward vista (z around -34)
  const lakeDx = x / 22;
  const lakeDz = (z + 36) / 14;
  const lakeDist = Math.hypot(lakeDx, lakeDz);
  const lakeCarve = lakeDist < 1.2 ? -Math.max(0, 1 - lakeDist / 1.2) * 1.75 : 0;

  // Gentle outer rolling meadow hills so the sky dome, clouds, and distant blue-green mountains remain wide open
  const rimStart = 48;
  const rimRise =
    distFromCenter > rimStart
      ? Math.min(6.2, Math.pow((distFromCenter - rimStart) / 36, 1.35) * 5.2)
      : 0;

  // Keep the far north lake vista open toward the sunlit horizon & floating islands
  const vistaOpen = z < -18 ? Math.max(0.2, 1 - Math.abs(x < 0 ? -x : x) / 38) : 0;
  const finalRim = rimRise * (1 - vistaOpen * 0.78);

  return Math.max(-1.45, rollingHills + lakeCarve + finalRim);
}

export const LAKE_WATER_LEVEL = -0.32;

export function createInitialPlayerState(): PlayerState {
  return {
    x: 0,
    y: getMeadowGroundHeight(0, 16),
    z: 16,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0.04,
    grounded: true,
    jumpsRemaining: 2,
    coyoteTimer: COYOTE_TIME,
    jumpBufferTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirZ: -1,
    isWallRunning: false,
    wallNormalX: 0,
    wallNormalZ: 0,
    distanceTraveled: 0,
    landImpulse: 0,
  };
}

export function stepPlayerPhysics(
  state: PlayerState,
  input: PlayerInput,
  pillars: PillarCollider[],
  dt: number,
  groundFn: (x: number, z: number) => number = getMeadowGroundHeight,
): { jumped: boolean; doubleJumped: boolean; dashed: boolean; landed: boolean } {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  let jumped = false;
  let doubleJumped = false;
  let dashed = false;
  let landed = false;

  // Decay timers
  state.dashCooldown = Math.max(0, state.dashCooldown - clampedDt);
  state.landImpulse = Math.max(0, state.landImpulse - clampedDt * 5);

  if (state.grounded) {
    state.coyoteTimer = COYOTE_TIME;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - clampedDt);
  }

  if (input.jumpJustPressed) {
    state.jumpBufferTimer = JUMP_BUFFER_TIME;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - clampedDt);
  }

  // Forward/right basis from yaw (yaw=0 looks down -Z)
  const sinY = Math.sin(state.yaw);
  const cosY = Math.cos(state.yaw);
  const fwdX = -sinY;
  const fwdZ = -cosY;
  const rightX = cosY;
  const rightZ = -sinY;

  let wishX = fwdX * input.forward + rightX * input.right;
  let wishZ = fwdZ * input.forward + rightZ * input.right;
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen > 0.001) {
    wishX /= wishLen;
    wishZ /= wishLen;
  }

  // Dash initiation
  if (input.dashJustPressed && state.dashCooldown <= 0) {
    state.dashTimer = DASH_DURATION;
    state.dashCooldown = DASH_COOLDOWN;
    state.dashDirX = wishLen > 0.01 ? wishX : fwdX;
    state.dashDirZ = wishLen > 0.01 ? wishZ : fwdZ;
    state.vy = Math.max(state.vy, 1.8);
    dashed = true;
  }

  if (state.dashTimer > 0) {
    state.dashTimer = Math.max(0, state.dashTimer - clampedDt);
    state.vx = state.dashDirX * DASH_SPEED;
    state.vz = state.dashDirZ * DASH_SPEED;
  } else {
    const accel = state.grounded ? 16 : 7.5;
    const blend = 1 - Math.exp(-accel * clampedDt);
    const targetVx = wishX * MOVE_SPEED;
    const targetVz = wishZ * MOVE_SPEED;
    state.vx += (targetVx - state.vx) * blend;
    state.vz += (targetVz - state.vz) * blend;
  }

  // Jump / Double Jump / Wall-Run kick
  if (state.jumpBufferTimer > 0) {
    if (state.coyoteTimer > 0) {
      state.vy = JUMP_VELOCITY;
      state.grounded = false;
      state.coyoteTimer = 0;
      state.jumpsRemaining = 1;
      state.jumpBufferTimer = 0;
      jumped = true;
    } else if (state.isWallRunning) {
      state.vy = DOUBLE_JUMP_VELOCITY;
      state.vx += state.wallNormalX * 9.0;
      state.vz += state.wallNormalZ * 9.0;
      state.isWallRunning = false;
      state.jumpsRemaining = 1;
      state.jumpBufferTimer = 0;
      doubleJumped = true;
    } else if (state.jumpsRemaining > 0) {
      state.vy = DOUBLE_JUMP_VELOCITY;
      state.jumpsRemaining -= 1;
      state.jumpBufferTimer = 0;
      doubleJumped = true;
    }
  }

  // Variable jump height cut when releasing jump early
  if (!input.jumpHeld && state.vy > 4.2 && !state.grounded) {
    state.vy *= 0.88;
  }

  // Wall-run check near intact stone pillars while airborne and moving fast
  state.isWallRunning = false;
  const horizSpeed = Math.hypot(state.vx, state.vz);
  if (!state.grounded && horizSpeed > 5.0 && state.y > 0.6) {
    for (let i = 0; i < pillars.length; i++) {
      const p = pillars[i];
      if (!p.intact) continue;
      if (state.y > p.height + 1.0) continue;
      const dx = state.x - p.x;
      const dz = state.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > p.radius + 0.1 && d < p.radius + PLAYER_RADIUS + 0.85) {
        state.isWallRunning = true;
        state.wallNormalX = dx / d;
        state.wallNormalZ = dz / d;
        break;
      }
    }
  }

  const gravityScale = state.isWallRunning ? 0.22 : state.dashTimer > 0 ? 0.15 : 1.0;
  state.vy -= GRAVITY * gravityScale * clampedDt;
  if (state.isWallRunning && state.vy < -1.4) {
    state.vy = -1.4;
  }

  // Integrate position
  const prevX = state.x;
  const prevZ = state.z;
  state.x += state.vx * clampedDt;
  state.y += state.vy * clampedDt;
  state.z += state.vz * clampedDt;

  // Pillar solid collision resolution
  for (let i = 0; i < pillars.length; i++) {
    const p = pillars[i];
    if (!p.intact) continue;
    if (state.y > p.height) continue;
    const dx = state.x - p.x;
    const dz = state.z - p.z;
    const minDist = p.radius + PLAYER_RADIUS;
    const d = Math.hypot(dx, dz);
    if (d < minDist) {
      if (d < 0.0001) {
        state.x = p.x + minDist;
      } else {
        const push = (minDist - d) / d;
        state.x += dx * push;
        state.z += dz * push;
      }
    }
  }

  // Arena soft circular perimeter
  const r = Math.hypot(state.x, state.z);
  if (r > ARENA_RADIUS) {
    const s = ARENA_RADIUS / r;
    state.x *= s;
    state.z *= s;
  }

  // Ground collision & landing impulse (don't let player sink deep underwater)
  const rawGround = groundFn(state.x, state.z);
  const floorY = Math.max(LAKE_WATER_LEVEL - 0.12, rawGround);
  const wasGrounded = state.grounded;
  if (state.y <= floorY) {
    if (!wasGrounded && state.vy < -3.5) {
      landed = true;
      state.landImpulse = Math.min(1, Math.abs(state.vy) / 14);
    }
    state.y = floorY;
    state.vy = 0;
    state.grounded = true;
    state.jumpsRemaining = 2;
    state.isWallRunning = false;
  } else {
    state.grounded = false;
  }

  if (state.grounded) {
    state.distanceTraveled += Math.hypot(state.x - prevX, state.z - prevZ);
  }

  return { jumped, doubleJumped, dashed, landed };
}
