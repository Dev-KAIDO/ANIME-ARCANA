import type {
  ComboRank,
  GestureId,
  SpellDefinition,
  SpellId,
} from '../types/game';

/**
 * Full 12-Move Modular Anime Spell Registry (Phase 2).
 * Set A (keys 1-6 on page 0): Kon, Crimson Domain, Void Purple, Cleave, Spiral Wind, Lightning Blade.
 * Set B (keys 1-6 on page 1): Azure Wave, Spirit Bomb, Great Fireball, Shadow Clones, Shadow Hounds, Aegis Armor.
 */
const REGISTRY: SpellDefinition[] = [
  // ── SET A (Page 0) ───────────────────────────────────────────
  {
    id: 'kon_fox',
    setIndex: 0,
    slotKey: '1',
    name: 'Kon — Spirit Fox Bite',
    shortName: 'Kon Fox',
    gestureId: 'fox_sign',
    gestureName: 'Fox Sign',
    gestureHint: 'Index & pinky straight up, middle & ring touching thumb',
    role: 'Dark portal · Colossal spectral fox chomp',
    color: '#ff6b6b',
    glowColor: 'rgba(255, 107, 107, 0.62)',
    accentHex: 0xff4d6d,
    secondaryHex: 0x67e8f9,
    auraCost: 30,
    cooldown: 5.5,
    chargeDuration: 0.24,
    castMode: 'instant',
    triggersThirdPerson: false,
    hitstop: 0.028,
    cameraShake: 0.85,
    damage: 145,
    blastRadius: 12.5,
  },
  {
    id: 'crimson_domain',
    setIndex: 0,
    slotKey: '2',
    name: 'Crimson Domain',
    shortName: 'Domain',
    gestureId: 'crossed_fingers',
    gestureName: 'Crossed Fingers',
    gestureHint: 'Cross index & middle fingers, tuck ring & pinky',
    role: 'Sky-darkening dome · Rapid slashing arcs',
    color: '#ff2952',
    glowColor: 'rgba(255, 41, 82, 0.62)',
    accentHex: 0xff1e42,
    secondaryHex: 0x2b0510,
    auraCost: 36,
    cooldown: 7.5,
    chargeDuration: 0.28,
    castMode: 'instant',
    triggersThirdPerson: true,
    hitstop: 0.028,
    cameraShake: 0.72,
    damage: 115,
    blastRadius: 24,
  },
  {
    id: 'void_purple',
    setIndex: 0,
    slotKey: '3',
    name: 'Void Purple',
    shortName: 'Void',
    gestureId: 'pinched_fingers',
    gestureName: 'Pinched Fingers',
    gestureHint: 'Pinch thumb tip to index & middle fingertips',
    role: 'Gravity orb · Pulls debris then vaporizes',
    color: '#b469ff',
    glowColor: 'rgba(180, 105, 255, 0.65)',
    accentHex: 0xa855f7,
    secondaryHex: 0x38bdf8,
    auraCost: 28,
    cooldown: 4.5,
    chargeDuration: 0.38,
    castMode: 'charge_release',
    triggersThirdPerson: true,
    hitstop: 0.028,
    cameraShake: 0.76,
    damage: 140,
    blastRadius: 12.0,
  },
  {
    id: 'dimensional_cleave',
    setIndex: 0,
    slotKey: '4',
    name: 'Dimensional Cleave',
    shortName: 'Cleave',
    gestureId: 'two_finger_swipe',
    gestureName: 'Two-Finger Swipe',
    gestureHint: 'Raise index & middle together, swipe diagonally',
    role: 'Razor slash wave · Splits stone pillars',
    color: '#e2e8f0',
    glowColor: 'rgba(226, 232, 240, 0.58)',
    accentHex: 0xf8fafc,
    secondaryHex: 0x38bdf8,
    auraCost: 18,
    cooldown: 2.4,
    chargeDuration: 0.16,
    castMode: 'instant',
    triggersThirdPerson: false,
    hitstop: 0.028,
    cameraShake: 0.48,
    damage: 95,
    blastRadius: 9.0,
  },
  {
    id: 'spiral_wind',
    setIndex: 0,
    slotKey: '5',
    name: 'Spiral Wind Orb',
    shortName: 'Spiral',
    gestureId: 'open_palm',
    gestureName: 'Open Palm',
    gestureHint: 'Cupped open palm upward with fingers gently curved',
    role: 'Spinning wind vortex · Radial knockback',
    color: '#5ec8ff',
    glowColor: 'rgba(94, 200, 255, 0.6)',
    accentHex: 0x38bdf8,
    secondaryHex: 0xe0f2fe,
    auraCost: 16,
    cooldown: 2.2,
    chargeDuration: 0.22,
    castMode: 'charge_release',
    triggersThirdPerson: false,
    hitstop: 0.028,
    cameraShake: 0.44,
    damage: 85,
    blastRadius: 9.0,
  },
  {
    id: 'lightning_blade',
    setIndex: 0,
    slotKey: '6',
    name: 'Lightning Blade',
    shortName: 'Chidori',
    gestureId: 'claw_hand',
    gestureName: 'Clawed Fingers',
    gestureHint: 'Spread and curl all five fingers like a crackling claw',
    role: 'Piercing storm dash · High-voltage burst',
    color: '#38e8ff',
    glowColor: 'rgba(56, 232, 255, 0.64)',
    accentHex: 0x06b6d4,
    secondaryHex: 0xe0f7ff,
    auraCost: 22,
    cooldown: 3.4,
    chargeDuration: 0.18,
    castMode: 'instant',
    triggersThirdPerson: false,
    hitstop: 0.028,
    cameraShake: 0.56,
    damage: 110,
    blastRadius: 7.5,
  },

  // ── SET B (Page 1) ───────────────────────────────────────────
  {
    id: 'azure_wave',
    setIndex: 1,
    slotKey: '1',
    name: 'Azure Energy Wave',
    shortName: 'Wave',
    gestureId: 'cupped_palms',
    gestureName: 'Two Cupped Palms',
    gestureHint: 'Hold both cupped palms facing each other near chest',
    role: 'Sustained cyan beam · Heavy ground scorch',
    color: '#22d3ee',
    glowColor: 'rgba(34, 211, 238, 0.64)',
    accentHex: 0x22d3ee,
    secondaryHex: 0xffffff,
    auraCost: 26,
    cooldown: 4.2,
    chargeDuration: 0.3,
    castMode: 'sustained',
    triggersThirdPerson: false,
    hitstop: 0.028,
    cameraShake: 0.6,
    damage: 105,
    blastRadius: 7.0,
  },
  {
    id: 'spirit_bomb',
    setIndex: 1,
    slotKey: '2',
    name: 'Zenith Spirit Bomb',
    shortName: 'Zenith',
    gestureId: 'hands_raised',
    gestureName: 'Hands Raised High',
    gestureHint: 'Raise both palms high above head, then lower to drop',
    role: 'Solar energy orb · Massive crater blast',
    color: '#fbbf24',
    glowColor: 'rgba(251, 191, 36, 0.62)',
    accentHex: 0xfbbf24,
    secondaryHex: 0x67e8f9,
    auraCost: 42,
    cooldown: 9.0,
    chargeDuration: 0.44,
    castMode: 'charge_release',
    triggersThirdPerson: true,
    hitstop: 0.028,
    cameraShake: 0.92,
    damage: 180,
    blastRadius: 17.5,
  },
  {
    id: 'great_fireball',
    setIndex: 1,
    slotKey: '3',
    name: 'Great Fireball',
    shortName: 'Fireball',
    gestureId: 'tiger_seal',
    gestureName: 'Two-Finger Seal',
    gestureHint: 'Press index & middle together at chest, thrust outward',
    role: 'Blazing sphere · Ember trail explosion',
    color: '#fb923c',
    glowColor: 'rgba(251, 146, 60, 0.64)',
    accentHex: 0xf97316,
    secondaryHex: 0xfef08a,
    auraCost: 22,
    cooldown: 3.6,
    chargeDuration: 0.24,
    castMode: 'charge_release',
    triggersThirdPerson: false,
    hitstop: 0.028,
    cameraShake: 0.58,
    damage: 115,
    blastRadius: 10.5,
  },
  {
    id: 'shadow_clones',
    setIndex: 1,
    slotKey: '4',
    name: 'Shadow Clone Mirage',
    shortName: 'Clones',
    gestureId: 'cross_plus_hands',
    gestureName: 'Crossed Hands (+)',
    gestureHint: 'Cross index & middle fingers of both hands in a +',
    role: 'Smoke burst · 2 spectral clones for 12s',
    color: '#94a3b8',
    glowColor: 'rgba(148, 163, 184, 0.55)',
    accentHex: 0xcbd5e1,
    secondaryHex: 0x38bdf8,
    auraCost: 24,
    cooldown: 8.0,
    chargeDuration: 0.18,
    castMode: 'instant',
    triggersThirdPerson: true,
    hitstop: 0.024,
    cameraShake: 0.25,
    damage: 40,
    blastRadius: 6.0,
  },
  {
    id: 'shadow_hounds',
    setIndex: 1,
    slotKey: '5',
    name: 'Shadow Hounds',
    shortName: 'Hounds',
    gestureId: 'hound_seal',
    gestureName: 'Cupped Thumbs Up',
    gestureHint: 'Cup both hands together with thumbs raised upright',
    role: 'Ink portal · 2 fast homing shadow wolves',
    color: '#818cf8',
    glowColor: 'rgba(129, 140, 248, 0.58)',
    accentHex: 0x6366f1,
    secondaryHex: 0x1e1b4b,
    auraCost: 24,
    cooldown: 5.0,
    chargeDuration: 0.22,
    castMode: 'instant',
    triggersThirdPerson: false,
    hitstop: 0.028,
    cameraShake: 0.38,
    damage: 90,
    blastRadius: 7.5,
  },
  {
    id: 'aegis_armor',
    setIndex: 1,
    slotKey: '6',
    name: 'Aegis Energy Armor',
    shortName: 'Aegis',
    gestureId: 'closed_fist',
    gestureName: 'Closed Fist',
    gestureHint: 'Clench a firm fist or cross forearms in an X guard',
    role: 'Ribbed barrier · Shields & reflects strikes',
    color: '#a78bfa',
    glowColor: 'rgba(167, 139, 250, 0.62)',
    accentHex: 0x8b5cf6,
    secondaryHex: 0x38bdf8,
    auraCost: 20,
    cooldown: 7.0,
    chargeDuration: 0.16,
    castMode: 'instant',
    triggersThirdPerson: true,
    hitstop: 0.024,
    cameraShake: 0.32,
    damage: 55,
    blastRadius: 8.5,
  },
];

const BY_ID = new Map<SpellId, SpellDefinition>(REGISTRY.map((s) => [s.id, s]));
const BY_GESTURE = new Map<GestureId, SpellDefinition>(
  REGISTRY.map((s) => [s.gestureId, s]),
);

export function getAllSpells(): readonly SpellDefinition[] {
  return REGISTRY;
}

export function getSpellsForPage(page: 0 | 1): SpellDefinition[] {
  return REGISTRY.filter((s) => s.setIndex === page);
}

export function getSpellById(id: SpellId): SpellDefinition {
  return BY_ID.get(id) ?? REGISTRY[0];
}

export function getSpellByPageAndKey(page: 0 | 1, key: string): SpellDefinition | undefined {
  return REGISTRY.find((s) => s.setIndex === page && s.slotKey === key);
}

export function getSpellByKey(key: string): SpellDefinition | undefined {
  return getSpellByPageAndKey(0, key);
}

export function getSpellByGesture(gesture: GestureId): SpellDefinition | undefined {
  return BY_GESTURE.get(gesture);
}

export function canCastSpell(
  spellId: SpellId,
  aura: number,
  cooldowns: Record<SpellId, number>,
): boolean {
  const spell = getSpellById(spellId);
  return cooldowns[spellId] <= 0.001 && aura >= spell.auraCost;
}

export function createInitialCooldowns(): Record<SpellId, number> {
  return {
    kon_fox: 0,
    crimson_domain: 0,
    void_purple: 0,
    dimensional_cleave: 0,
    spiral_wind: 0,
    lightning_blade: 0,
    azure_wave: 0,
    spirit_bomb: 0,
    great_fireball: 0,
    shadow_clones: 0,
    shadow_hounds: 0,
    aegis_armor: 0,
  };
}

export function tickCooldowns(
  cooldowns: Record<SpellId, number>,
  dt: number,
): Record<SpellId, number> {
  const next = { ...cooldowns };
  for (const key of Object.keys(next) as SpellId[]) {
    next[key] = Math.max(0, next[key] - dt);
  }
  return next;
}

export function computeComboRank(comboCount: number): ComboRank {
  if (comboCount >= 12) return 'SS';
  if (comboCount >= 9) return 'S';
  if (comboCount >= 6) return 'A';
  if (comboCount >= 4) return 'B';
  if (comboCount >= 2) return 'C';
  return 'D';
}
