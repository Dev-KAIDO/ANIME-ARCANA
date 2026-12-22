import type * as THREE from 'three';
import type { PlatformCollider, QualityLevel, UpdraftZone, WorldId } from '../types/game';

export interface WorldEnvironmentConfig {
  id: WorldId;
  name: string;
  shortName: string;
  accentColor: string;
  fogColor: number;
  fogDensity: number;
  domainFogColor: number;
  sunColor: number;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  exposure: number;
  spawnPos: [number, number, number];
}

export const WORLD_CONFIGS: Record<WorldId, WorldEnvironmentConfig> = {
  meadow: {
    id: 'meadow',
    name: 'Emerald Meadow Ruins',
    shortName: 'Meadow',
    accentColor: '#38bdf8',
    fogColor: 0xbae3f5,
    fogDensity: 0.0029,
    domainFogColor: 0x160308,
    sunColor: 0xfff0cc,
    sunIntensity: 1.62,
    sunPosition: [46, 44, -24],
    hemiSky: 0x8ad8ff,
    hemiGround: 0x5d9d3c,
    hemiIntensity: 0.84,
    exposure: 0.94,
    spawnPos: [0, 0, 22],
  },
  shibuya: {
    id: 'shibuya',
    name: 'Twilight Shibuya City',
    shortName: 'Shibuya',
    accentColor: '#f472b6',
    fogColor: 0x2a1f3d,
    fogDensity: 0.0038,
    domainFogColor: 0x120207,
    sunColor: 0xffa67a,
    sunIntensity: 1.05,
    sunPosition: [26, 34, -64],
    hemiSky: 0x6b4c93,
    hemiGround: 0x1d1930,
    hemiIntensity: 0.68,
    exposure: 0.9,
    spawnPos: [0, 0, 22],
  },
  celestial: {
    id: 'celestial',
    name: 'Celestial Mountain Peaks',
    shortName: 'Peaks',
    accentColor: '#fbbf24',
    fogColor: 0xd6b992,
    fogDensity: 0.0028,
    domainFogColor: 0x180309,
    sunColor: 0xffd596,
    sunIntensity: 1.38,
    sunPosition: [52, 40, -40],
    hemiSky: 0x6ea4e0,
    hemiGround: 0x7a593c,
    hemiIntensity: 0.64,
    exposure: 0.84,
    spawnPos: [0, 0, 22],
  },
};

export const WORLD_ORDER: WorldId[] = ['meadow', 'shibuya', 'celestial'];

export interface ArcanaWorld {
  readonly root: THREE.Group;
  readonly config: WorldEnvironmentConfig;
  getGroundHeight(x: number, z: number): number;
  getPlatforms?(): PlatformCollider[];
  getUpdrafts?(): UpdraftZone[];
  setQuality(quality: QualityLevel): void;
  update(elapsed: number, domainDarkness: number): void;
  dispose(): void;
}
