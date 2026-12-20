import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canCastSpell,
  computeComboRank,
  createInitialCooldowns,
  getAllSpells,
  getSpellByGesture,
  getSpellById,
  getSpellByPageAndKey,
  getSpellsForPage,
  tickCooldowns,
} from './SpellRegistry';

test('registry exposes 12 spells split evenly into Set A and Set B with unique gestures', () => {
  const spells = getAllSpells();
  assert.equal(spells.length, 12);
  const setA = getSpellsForPage(0);
  const setB = getSpellsForPage(1);
  assert.equal(setA.length, 6);
  assert.equal(setB.length, 6);

  const gestures = new Set(spells.map((s) => s.gestureId));
  assert.equal(gestures.size, 12);
  const keysA = new Set(setA.map((s) => s.slotKey));
  const keysB = new Set(setB.map((s) => s.slotKey));
  assert.equal(keysA.size, 6);
  assert.equal(keysB.size, 6);
});

test('lookup helpers resolve by id, page+key, and gesture', () => {
  assert.equal(getSpellByPageAndKey(0, '1')?.id, 'kon_fox');
  assert.equal(getSpellByPageAndKey(0, '2')?.id, 'crimson_domain');
  assert.equal(getSpellByPageAndKey(0, '3')?.id, 'void_purple');
  assert.equal(getSpellByPageAndKey(1, '1')?.id, 'azure_wave');
  assert.equal(getSpellByPageAndKey(1, '2')?.id, 'spirit_bomb');
  assert.equal(getSpellByPageAndKey(1, '6')?.id, 'aegis_armor');
  assert.equal(getSpellByGesture('fox_sign')?.id, 'kon_fox');
  assert.equal(getSpellByGesture('crossed_fingers')?.id, 'crimson_domain');
  assert.equal(getSpellById('void_purple').name, 'Void Purple');
});

test('cooldown and aura checks gate casting properly', () => {
  const cds = createInitialCooldowns();
  assert.equal(canCastSpell('kon_fox', 100, cds), true);
  assert.equal(canCastSpell('kon_fox', 10, cds), false);

  cds.kon_fox = 2.0;
  assert.equal(canCastSpell('kon_fox', 100, cds), false);
  const ticked = tickCooldowns(cds, 2.5);
  assert.equal(ticked.kon_fox, 0);
  assert.equal(canCastSpell('kon_fox', 100, ticked), true);
});

test('combo ranks scale D -> C -> B -> A -> S -> SS', () => {
  assert.equal(computeComboRank(0), 'D');
  assert.equal(computeComboRank(2), 'C');
  assert.equal(computeComboRank(4), 'B');
  assert.equal(computeComboRank(6), 'A');
  assert.equal(computeComboRank(9), 'S');
  assert.equal(computeComboRank(12), 'SS');
});
