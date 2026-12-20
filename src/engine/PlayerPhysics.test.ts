import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARENA_RADIUS,
  createInitialPlayerState,
  stepPlayerPhysics,
} from './PlayerPhysics';

const emptyInput = {
  forward: 0,
  right: 0,
  jumpJustPressed: false,
  jumpHeld: false,
  dashJustPressed: false,
};

test('jump and double jump work cleanly with gravity', () => {
  const state = createInitialPlayerState();
  const startY = state.y;

  const ev1 = stepPlayerPhysics(state, { ...emptyInput, jumpJustPressed: true, jumpHeld: true }, [], 0.016);
  assert.equal(ev1.jumped, true);
  assert.ok(state.vy > 0);
  assert.equal(state.grounded, false);

  // Advance airborne briefly then double jump
  stepPlayerPhysics(state, { ...emptyInput, jumpHeld: true }, [], 0.04);
  const ev2 = stepPlayerPhysics(state, { ...emptyInput, jumpJustPressed: true, jumpHeld: true }, [], 0.016);
  assert.equal(ev2.doubleJumped, true);
  assert.ok(state.y > startY);

  // Third jump rejected while airborne
  const ev3 = stepPlayerPhysics(state, { ...emptyInput, jumpJustPressed: true, jumpHeld: true }, [], 0.016);
  assert.equal(ev3.jumped, false);
  assert.equal(ev3.doubleJumped, false);
});

test('dash applies high horizontal burst and respects cooldown', () => {
  const state = createInitialPlayerState();
  const ev1 = stepPlayerPhysics(state, { ...emptyInput, forward: 1, dashJustPressed: true }, [], 0.016);
  assert.equal(ev1.dashed, true);
  assert.ok(Math.hypot(state.vx, state.vz) > 20);

  const ev2 = stepPlayerPhysics(state, { ...emptyInput, forward: 1, dashJustPressed: true }, [], 0.016);
  assert.equal(ev2.dashed, false);
});

test('arena perimeter clamps player within ARENA_RADIUS', () => {
  const state = createInitialPlayerState();
  state.x = ARENA_RADIUS + 20;
  state.z = 0;
  stepPlayerPhysics(state, emptyInput, [], 0.016);
  assert.ok(Math.hypot(state.x, state.z) <= ARENA_RADIUS + 0.001);
});

test('solid pillar collision prevents passing through intact pillar', () => {
  const state = createInitialPlayerState();
  state.x = 0;
  state.z = 0;
  const pillar = { id: 'p1', x: 0.4, z: 0, radius: 1.5, height: 10, intact: true };
  stepPlayerPhysics(state, emptyInput, [pillar], 0.016);
  assert.ok(Math.hypot(state.x - pillar.x, state.z - pillar.z) >= pillar.radius + 0.54);
});

test('rooftop platform collider catches descending player on topY', () => {
  const state = createInitialPlayerState();
  state.x = 0;
  state.z = 0;
  state.y = 5.2;
  state.vy = -4;
  state.grounded = false;
  const platform = { id: 'roof', minX: -3, maxX: 3, minZ: -3, maxZ: 3, topY: 5.0 };
  const ev = stepPlayerPhysics(state, emptyInput, [], 0.05, undefined, [platform], []);
  assert.equal(ev.landed, true);
  assert.equal(state.grounded, true);
  assert.equal(state.y, 5.0);
});

test('updraft zone launches player upward and refreshes jumps', () => {
  const state = createInitialPlayerState();
  state.x = 0;
  state.z = 0;
  state.y = 1.0;
  state.vy = -2;
  state.grounded = false;
  state.jumpsRemaining = 0;
  const updraft = { id: 'u1', x: 0, z: 0, baseY: 0, radius: 4, height: 18, boostVy: 18 };
  const ev = stepPlayerPhysics(state, emptyInput, [], 0.016, undefined, [], [updraft]);
  assert.equal(ev.updrafted, true);
  assert.ok(state.vy > 0);
  assert.equal(state.jumpsRemaining, 2);

  // Subsequent ticks reach strong updraft climb velocity smoothly
  stepPlayerPhysics(state, emptyInput, [], 0.016, undefined, [], [updraft]);
  stepPlayerPhysics(state, emptyInput, [], 0.016, undefined, [], [updraft]);
  assert.ok(state.vy >= 14);
});

