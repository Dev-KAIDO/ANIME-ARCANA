import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPreviewHandPose,
  classifyHandLandmarks,
  GESTURE_STABILITY_MS,
  GestureStabilizer,
} from './GestureClassifier';
import { getAllSpells } from '../spells/SpellRegistry';

test('preview hand poses produce valid normalized landmarks for all 12 spells', () => {
  const spells = getAllSpells();
  assert.equal(spells.length, 12);
  for (const spell of spells) {
    const hands = buildPreviewHandPose(spell.id, 0);
    assert.ok(hands.length === 1 || hands.length === 2, `expected 1-2 hands for ${spell.id}`);
    for (const hand of hands) {
      assert.equal(hand.length, 21, `expected 21 landmarks for ${spell.id}`);
    }
  }
});

test('classifies core starter poses accurately with high confidence', () => {
  const cases = [
    ['crossed_fingers', 'crimson_domain'],
    ['pinched_fingers', 'void_purple'],
    ['cupped_palms', 'azure_wave'],
    ['open_palm', 'spiral_wind'],
  ] as const;

  for (const [expectedGesture, spellId] of cases) {
    const hands = buildPreviewHandPose(spellId, 0);
    const res = classifyHandLandmarks(hands);
    assert.equal(res.gesture, expectedGesture, `mismatch for ${spellId}`);
    assert.equal(res.spellId, spellId);
    assert.ok(res.confidence >= 0.85, `low confidence for ${spellId}: ${res.confidence}`);
  }
});

test('classifies kon_fox, closed_fist, and two-hand poses', () => {
  const kon = classifyHandLandmarks(buildPreviewHandPose('kon_fox', 0));
  assert.equal(kon.gesture, 'fox_sign');
  assert.equal(kon.spellId, 'kon_fox');

  const aegis = classifyHandLandmarks(buildPreviewHandPose('aegis_armor', 0));
  assert.equal(aegis.gesture, 'closed_fist');
  assert.equal(aegis.spellId, 'aegis_armor');

  const bomb = classifyHandLandmarks(buildPreviewHandPose('spirit_bomb', 0));
  assert.equal(bomb.gesture, 'hands_raised');
  assert.equal(bomb.handCount, 2);
});

test('stabilizer enforces 180ms debounce and confidence threshold', () => {
  const stab = new GestureStabilizer();
  const valid = classifyHandLandmarks(buildPreviewHandPose('spiral_wind', 0));

  const s1 = stab.update(valid, 80);
  assert.equal(s1.justConfirmed, false);
  assert.ok(s1.stabilityProgress < 1);

  const s2 = stab.update(valid, GESTURE_STABILITY_MS);
  assert.equal(s2.justConfirmed, true);
  assert.equal(s2.confirmedSpellId, 'spiral_wind');

  const s3 = stab.update(valid, 60);
  assert.equal(s3.justConfirmed, false);

  const low = { ...valid, confidence: 0.4 };
  const s4 = stab.update(low, 60);
  assert.equal(s4.confirmed, 'none');
  assert.equal(s4.stabilityProgress, 0);
});
