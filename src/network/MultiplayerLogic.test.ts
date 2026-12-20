import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInviteUrl,
  buildPeerId,
  computeDuelRoundOutcome,
  computeSpellPvpDamage,
  generateRoomCode,
  interpolateTransform,
  sanitizeRoomCode,
  shouldAcceptMessageSeq,
} from './multiplayerLogic';

test('generateRoomCode returns 6 unambiguous uppercase alphanumeric chars', () => {
  const code = generateRoomCode(() => 0.25);
  assert.equal(code.length, 6);
  assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
});

test('sanitizeRoomCode & buildPeerId normalize room input cleanly', () => {
  assert.equal(sanitizeRoomCode('ab-12!cd99'), 'AB12CD');
  assert.equal(buildPeerId('AB12CD'), 'anime-arcana-v1-ab12cd');
});

test('buildInviteUrl embeds room, mode, and world parameters', () => {
  const url = buildInviteUrl('https://example.com', '/', 'ZX98KP', 'coop', 'shibuya');
  assert.equal(url, 'https://example.com/?room=ZX98KP&mp=coop&world=shibuya');
});

test('computeSpellPvpDamage scales fairly, boosts in domain, and parries on Aegis', () => {
  assert.deepEqual(computeSpellPvpDamage(180, true, false), { damage: 0, parried: true });
  const normal = computeSpellPvpDamage(120, false, false);
  const boosted = computeSpellPvpDamage(120, false, true);
  assert.equal(normal.parried, false);
  assert.ok(normal.damage >= 8 && normal.damage <= 34);
  assert.ok(boosted.damage > normal.damage);
});

test('computeDuelRoundOutcome resolves Best-of-3 wins and match winner', () => {
  const mid = computeDuelRoundOutcome(60, 40, 0, 0);
  assert.equal(mid.roundEnded, false);
  assert.equal(mid.matchWinner, null);

  const r1 = computeDuelRoundOutcome(50, 0, 0, 0);
  assert.equal(r1.roundEnded, true);
  assert.equal(r1.roundWinner, 'me');
  assert.equal(r1.nextMyWins, 1);
  assert.equal(r1.matchWinner, null);

  const r2 = computeDuelRoundOutcome(20, 0, 1, 1);
  assert.equal(r2.roundEnded, true);
  assert.equal(r2.matchWinner, 'me');
});

test('interpolateTransform wraps angles smoothly and rejects stale seq numbers', () => {
  const out = interpolateTransform(
    { x: 0, y: 0, z: 0, yaw: Math.PI - 0.1 },
    { x: 10, y: 2, z: -4, yaw: -Math.PI + 0.1 },
    0.5,
  );
  assert.equal(out.x, 5);
  assert.equal(out.y, 1);
  assert.equal(out.z, -2);
  assert.ok(Math.abs(Math.abs(out.yaw) - Math.PI) < 0.05);
  assert.equal(shouldAcceptMessageSeq(10, 11), true);
  assert.equal(shouldAcceptMessageSeq(10, 10), false);
  assert.equal(shouldAcceptMessageSeq(10, 7), false);
});
