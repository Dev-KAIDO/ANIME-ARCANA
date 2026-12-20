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
    fogColor: 0xc9e2ea,
    fogDensity: 0.0062,
    domainFogColor: 0x160308,
    sunColor: 0xffe8ba,
    sunIntensity: 1.8,
    sunPosition: [38, 42, -32],
    hemiSky: 0x8ecae6,
    hemiGround: 0x3b6e2f,
    hemiIntensity: 0.78,
    exposure: 0.94,
    spawnPos: [0, 0, 16],
  },
  shibuya: {
    id: 'shibuya',
    name: 'Twilight Shibuya City',
    shortName: 'Shibuya',
    accentColor: '#f472b6',
    fogColor: 0x2c223c,
    fogDensity: 0.0062,
    domainFogColor: 0x120207,
    sunColor: 0xffa67a,
    sunIntensity: 1.45,
    sunPosition: [18, 26, -68],
    hemiSky: 0x6b4e8d,
    hemiGround: 0x1f1d2e,
    hemiIntensity: 0.72,
    exposure: 0.96,
    spawnPos: [0, 0, 18],
  },
  celestial: {
    id: 'celestial',
    name: 'Celestial Mountain Peaks',
    shortName: 'Peaks',
    accentColor: '#fbbf24',
    fogColor: 0xe6c89e,
    fogDensity: 0.0038,
    domainFogColor: 0x180309,
    sunColor: 0xffdfa0,
    sunIntensity: 1.85,
    sunPosition: [44, 38, -46],
    hemiSky: 0x7cb6f5,
    hemiGround: 0x8a684a,
    hemiIntensity: 0.74,
    exposure: 0.86,
    spawnPos: [0, 0, 17],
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
