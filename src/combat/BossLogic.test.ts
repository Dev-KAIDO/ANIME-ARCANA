import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOSS_SPECS,
  computeHitDamage,
  evaluatePlayerHit,
  getBossSpecForWorld,
  getNextStageWorld,
  shouldEnterPhase2,
} from './bossSpecs';

test('all 3 campaign stages define distinct bosses matching their world', () => {
  assert.equal(getBossSpecForWorld('meadow').id, 'stone_colossus');
  assert.equal(getBossSpecForWorld('shibuya').id, 'cursed_sovereign');
  assert.equal(getBossSpecForWorld('celestial').id, 'sky_calamity');
  assert.ok(BOSS_SPECS.celestial.maxHp > BOSS_SPECS.shibuya.maxHp);
  assert.ok(BOSS_SPECS.shibuya.maxHp > BOSS_SPECS.meadow.maxHp);
});

test('shouldEnterPhase2 triggers once at or below 50% HP while alive', () => {
  assert.equal(shouldEnterPhase2(600, 1000, false), false);
  assert.equal(shouldEnterPhase2(500, 1000, false), true);
  assert.equal(shouldEnterPhase2(300, 1000, true), false);
  assert.equal(shouldEnterPhase2(0, 1000, false), false);
});

test('computeHitDamage applies weak-point crit multiplier cleanly', () => {
  const normal = computeHitDamage(100, false, false);
  const crit = computeHitDamage(100, true, false);
  assert.equal(normal.isCrit, false);
  assert.equal(normal.amount, 100);
  assert.equal(crit.isCrit, true);
  assert.equal(crit.amount, 160);
});

test('evaluatePlayerHit prioritizes Aegis parry over invulnerability and hit', () => {
  assert.equal(evaluatePlayerHit(true, false), 'parry');
  assert.equal(evaluatePlayerHit(true, true), 'parry');
  assert.equal(evaluatePlayerHit(false, true), 'blocked');
  assert.equal(evaluatePlayerHit(false, false), 'hit');
});

test('stage progression cycles Meadow -> Shibuya -> Celestial -> null', () => {
  assert.equal(getNextStageWorld('meadow'), 'shibuya');
  assert.equal(getNextStageWorld('shibuya'), 'celestial');
  assert.equal(getNextStageWorld('celestial'), null);
});
