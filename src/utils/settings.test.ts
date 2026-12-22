import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp01, DEFAULT_SETTINGS, sanitizeSettings } from './settings';

test('clamp01 clamps bounds and handles NaN safely', () => {
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(1.8), 1);
  assert.equal(clamp01(0.42), 0.42);
  assert.equal(clamp01(Number.NaN), 0);
});

test('sanitizeSettings merges partial input and enforces valid ranges', () => {
  assert.deepEqual(sanitizeSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(
    sanitizeSettings({ sfxVolume: 2.5, musicVolume: -1, musicEnabled: false, voiceCallouts: true }),
    { sfxVolume: 1, musicVolume: 0, musicEnabled: false, voiceCallouts: true },
  );
});
