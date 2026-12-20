import type { BossId, WorldId } from '../types/game';

export interface BossSpec {
  id: BossId;
  worldId: WorldId;
  stageNumber: 1 | 2 | 3;
  name: string;
  title: string;
  maxHp: number;
  accentHex: number;
  accentColor: string;
  secondaryHex: number;
  bodyHeight: number;
  bodyRadius: number;
  weakPointOffsetY: number;
  weakPointRadius: number;
  spawnPos: [number, number, number];
  moveSpeed: number;
  attackCooldownP1: number;
  attackCooldownP2: number;
  projectileSpeed: number;
  projectileDamage: number;
}

export const BOSS_SPECS: Record<WorldId, BossSpec> = {
  meadow: {
    id: 'stone_colossus',
    worldId: 'meadow',
    stageNumber: 1,
    name: 'Stone Colossus',
    title: 'Guardian of the Ancient Ruins',
    maxHp: 1150,
    accentHex: 0x38bdf8,
    accentColor: '#38bdf8',
    secondaryHex: 0xf59e0b,
    bodyHeight: 8.6,
    bodyRadius: 3.1,
    weakPointOffsetY: 5.1,
    weakPointRadius: 1.55,
    spawnPos: [0, 0, -14],
    moveSpeed: 3.4,
    attackCooldownP1: 2.8,
    attackCooldownP2: 1.85,
    projectileSpeed: 22,
    projectileDamage: 14,
  },
  shibuya: {
    id: 'cursed_sovereign',
    worldId: 'shibuya',
    stageNumber: 2,
    name: 'Cursed Sovereign',
    title: 'Monarch of Twilight Crossing',
    maxHp: 1550,
    accentHex: 0xf43f5e,
    accentColor: '#f43f5e',
    secondaryHex: 0xa855f7,
    bodyHeight: 7.4,
    bodyRadius: 2.5,
    weakPointOffsetY: 4.8,
    weakPointRadius: 1.35,
    spawnPos: [0, 1.4, -18],
    moveSpeed: 6.4,
    attackCooldownP1: 2.35,
    attackCooldownP2: 1.45,
    projectileSpeed: 30,
    projectileDamage: 16,
  },
  celestial: {
    id: 'sky_calamity',
    worldId: 'celestial',
    stageNumber: 3,
    name: 'Sky Calamity',
    title: 'Seraph of the Floating Peaks',
    maxHp: 1950,
    accentHex: 0xfbbf24,
    accentColor: '#fbbf24',
    secondaryHex: 0x38e8ff,
    bodyHeight: 8.2,
    bodyRadius: 2.9,
    weakPointOffsetY: 5.0,
    weakPointRadius: 1.5,
    spawnPos: [0, 5.2, -19],
    moveSpeed: 5.8,
    attackCooldownP1: 2.15,
    attackCooldownP2: 1.3,
    projectileSpeed: 33,
    projectileDamage: 18,
  },
};

export function getBossSpecForWorld(worldId: WorldId): BossSpec {
  return BOSS_SPECS[worldId];
}

export function getNextStageWorld(worldId: WorldId): WorldId | null {
  if (worldId === 'meadow') return 'shibuya';
  if (worldId === 'shibuya') return 'celestial';
  return null;
}

export function shouldEnterPhase2(
  hp: number,
  maxHp: number,
  alreadyPhase2: boolean,
): boolean {
  if (alreadyPhase2 || maxHp <= 0) return false;
  return hp > 0 && hp / maxHp <= 0.5;
}

export function computeHitDamage(
  baseDamage: number,
  isWeakPoint: boolean,
  isPhase2: boolean,
): { amount: number; isCrit: boolean } {
  const safeBase = Math.max(0, baseDamage);
  const weakMul = isWeakPoint ? 1.6 : 1.0;
  const armorMul = isPhase2 ? 0.92 : 1.0;
  const amount = Math.max(1, Math.round(safeBase * weakMul * armorMul));
  return { amount, isCrit: isWeakPoint };
}

export type PlayerHitOutcome = 'parry' | 'blocked' | 'hit';

export function evaluatePlayerHit(
  aegisActive: boolean,
  invulnActive: boolean,
): PlayerHitOutcome {
  if (aegisActive) return 'parry';
  if (invulnActive) return 'blocked';
  return 'hit';
}
