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
    fogColor: 0xc2e2f6,
    fogDensity: 0.0074,
    domainFogColor: 0x160308,
    sunColor: 0xffe4ae,
    sunIntensity: 1.78,
    sunPosition: [44, 38, -26],
    hemiSky: 0x8fc9ff,
    hemiGround: 0x4f8936,
    hemiIntensity: 0.92,
    exposure: 1.0,
    spawnPos: [0, 0, 22],
  },
  shibuya: {
    id: 'shibuya',
    name: 'Twilight Shibuya City',
    shortName: 'Shibuya',
    accentColor: '#f472b6',
    fogColor: 0x3b264d,
    fogDensity: 0.0082,
    domainFogColor: 0x120207,
    sunColor: 0xff9b75,
    sunIntensity: 1.24,
    sunPosition: [26, 32, -64],
    hemiSky: 0x7c5ca8,
    hemiGround: 0x201933,
    hemiIntensity: 0.78,
    exposure: 0.96,
    spawnPos: [0, 0, 22],
  },
  celestial: {
    id: 'celestial',
    name: 'Celestial Mountain Peaks',
    shortName: 'Peaks',
    accentColor: '#fbbf24',
    fogColor: 0xdbc5ae,
    fogDensity: 0.0068,
    domainFogColor: 0x180309,
    sunColor: 0xffd79e,
    sunIntensity: 1.48,
    sunPosition: [52, 38, -40],
    hemiSky: 0x7eb0e8,
    hemiGround: 0x7a5c42,
    hemiIntensity: 0.76,
    exposure: 0.94,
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
