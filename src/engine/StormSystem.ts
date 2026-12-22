import * as THREE from 'three';
import type { WorldId } from '../types/game';

export interface StormAtmosphereMod {
  intensity: number;
  lightningFlash: number;
  fogDensityMult: number;
  sunDimMult: number;
  hemiDimMult: number;
  windStrength: number;
  stormTintHex: number;
}

interface BoltSlot {
  line: THREE.Line;
  mat: THREE.LineBasicMaterial;
  coreLine: THREE.Line;
  coreMat: THREE.LineBasicMaterial;
  life: number;
  maxLife: number;
}

const PARTICLE_COUNT = 320;
const BOLT_SEGMENTS = 12;
const BOLT_POOL_SIZE = 3;

const WORLD_STORM_THEME: Record<WorldId, { tint: number; rain: number; ember: number }> = {
  meadow: { tint: 0x3b495c, rain: 0xdbeafe, ember: 0xfcd34d },
  shibuya: { tint: 0x1a1330, rain: 0x7dd3fc, ember: 0xf472b6 },
  celestial: { tint: 0x1f223d, rain: 0xe2e8f0, ember: 0xfbbf24 },
};

/**
 * Dynamic storm weather system escalating smoothly with arena destruction %.
 * Spawns wind-driven rain/ember streaks and distant 3D sky lightning bolts
 * while keeping lighting glare-free and eye-comfortable.
 */
export class StormSystem {
  public readonly root = new THREE.Group();
  private worldId: WorldId = 'meadow';
  private intensity = 0;
  private boltCooldown = 4.5;
  private flashValue = 0;

  private readonly particlesGeo: THREE.BufferGeometry;
  private readonly particlesMat: THREE.PointsMaterial;
  private readonly particles: THREE.Points;
  private readonly positions: Float32Array;
  private readonly speeds: Float32Array;

  private readonly bolts: BoltSlot[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor() {
    // 1. Wind-driven storm rain/ash/ember streak field centered around the player
    this.positions = new Float32Array(PARTICLE_COUNT * 3);
    this.speeds = new Float32Array(PARTICLE_COUNT);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.positions[i * 3] = (Math.random() - 0.5) * 90;
      this.positions[i * 3 + 1] = Math.random() * 34;
      this.positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
      this.speeds[i] = 0.72 + Math.random() * 0.85;
    }

    this.particlesGeo = new THREE.BufferGeometry();
    this.particlesGeo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.particlesMat = new THREE.PointsMaterial({
      color: WORLD_STORM_THEME.meadow.rain,
      size: 0.24,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.particles = new THREE.Points(this.particlesGeo, this.particlesMat);
    this.particles.frustumCulled = false;
    this.root.add(this.particles);
    this.disposables.push(this.particlesGeo, this.particlesMat);

    // 2. Reusable 3D sky lightning bolt pool (outer glow + crisp white core)
    for (let i = 0; i < BOLT_POOL_SIZE; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BOLT_SEGMENTS * 3), 3));
      const mat = new THREE.LineBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      line.frustumCulled = false;

      const coreGeo = new THREE.BufferGeometry();
      coreGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BOLT_SEGMENTS * 3), 3));
      const coreMat = new THREE.LineBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const coreLine = new THREE.Line(coreGeo, coreMat);
      coreLine.visible = false;
      coreLine.frustumCulled = false;

      this.root.add(line, coreLine);
      this.bolts.push({ line, mat, coreLine, coreMat, life: 0, maxLife: 0.28 });
      this.disposables.push(geo, mat, coreGeo, coreMat);
    }
  }

  public setWorld(worldId: WorldId): void {
    this.worldId = worldId;
    this.reset();
  }

  public reset(): void {
    this.intensity = 0;
    this.flashValue = 0;
    this.boltCooldown = 4.5;
    this.particlesMat.opacity = 0;
    for (const b of this.bolts) {
      b.life = 0;
      b.line.visible = false;
      b.coreLine.visible = false;
    }
  }

  public triggerBolt(anchorX: number, anchorZ: number, onThunder?: (intensity: number) => void): void {
    const slot = this.bolts.find((b) => b.life <= 0) ?? this.bolts[0];
    const angle = Math.random() * Math.PI * 2;
    const dist = 42 + Math.random() * 34;
    let bx = anchorX + Math.cos(angle) * dist;
    let bz = anchorZ + Math.sin(angle) * dist;
    const topY = 58 + Math.random() * 14;
    const attr = slot.line.geometry.getAttribute('position') as THREE.BufferAttribute;
    const coreAttr = slot.coreLine.geometry.getAttribute('position') as THREE.BufferAttribute;

    for (let s = 0; s < BOLT_SEGMENTS; s++) {
      const frac = s / (BOLT_SEGMENTS - 1);
      const y = THREE.MathUtils.lerp(topY, 0, frac);
      const jitter = s === 0 || s === BOLT_SEGMENTS - 1 ? 0 : 4.2 * (1 - Math.abs(frac - 0.5));
      bx += (Math.random() - 0.5) * jitter;
      bz += (Math.random() - 0.5) * jitter;
      attr.setXYZ(s, bx, y, bz);
      coreAttr.setXYZ(s, bx + 0.08, y, bz + 0.08);
    }
    attr.needsUpdate = true;
    coreAttr.needsUpdate = true;

    const theme = WORLD_STORM_THEME[this.worldId];
    slot.mat.color.setHex(this.worldId === 'shibuya' ? 0xf472b6 : theme.rain);
    slot.maxLife = 0.24 + Math.random() * 0.14;
    slot.life = slot.maxLife;
    slot.line.visible = true;
    slot.coreLine.visible = true;
    this.flashValue = Math.min(0.68, 0.28 + this.intensity * 0.36);
    if (onThunder) onThunder(Math.max(0.35, this.intensity));
  }

  public update(
    dt: number,
    destructionPct: number,
    playerX: number,
    playerZ: number,
    onThunder?: (intensity: number) => void,
  ): StormAtmosphereMod {
    const targetIntensity = Math.max(0, Math.min(1, (destructionPct - 12) / 88));
    this.intensity = THREE.MathUtils.lerp(this.intensity, targetIntensity, Math.min(1, dt * 1.4));

    const theme = WORLD_STORM_THEME[this.worldId];
    const windSpeed = 3.5 + this.intensity * 19.0;
    const fallSpeed = 6.5 + this.intensity * 18.0;

    // Move storm particles around player with escalating wind slant
    this.particles.position.set(playerX, 0, playerZ);
    this.particlesMat.opacity = Math.min(0.62, this.intensity * 0.62);
    this.particlesMat.size = 0.22 + this.intensity * 0.18;
    this.particlesMat.color.setHex(this.intensity > 0.68 ? theme.ember : theme.rain);

    if (this.intensity > 0.03) {
      const posAttr = this.particlesGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const sp = this.speeds[i];
        let x = this.positions[i * 3] + windSpeed * sp * dt;
        let y = this.positions[i * 3 + 1] - fallSpeed * sp * dt;
        let z = this.positions[i * 3 + 2] + windSpeed * 0.28 * sp * dt;
        if (y < 0) y += 34;
        if (x > 45) x -= 90;
        if (z > 45) z -= 90;
        this.positions[i * 3] = x;
        this.positions[i * 3 + 1] = y;
        this.positions[i * 3 + 2] = z;
      }
      posAttr.needsUpdate = true;
    }

    // Distant procedural lightning bolts trigger once destruction >= 28%
    if (this.intensity >= 0.18) {
      this.boltCooldown -= dt;
      if (this.boltCooldown <= 0) {
        this.triggerBolt(playerX, playerZ, onThunder);
        const minWait = THREE.MathUtils.lerp(5.8, 1.5, this.intensity);
        const randSpan = THREE.MathUtils.lerp(4.0, 1.6, this.intensity);
        this.boltCooldown = minWait + Math.random() * randSpan;
      }
    }

    // Fade active bolts cleanly
    for (const b of this.bolts) {
      if (b.life > 0) {
        b.life = Math.max(0, b.life - dt);
        const frac = b.life / b.maxLife;
        const flicker = Math.sin(frac * Math.PI * 5) > -0.25 ? 1 : 0.35;
        b.mat.opacity = frac * 0.85 * flicker;
        b.coreMat.opacity = frac * 0.95 * flicker;
        if (b.life <= 0) {
          b.line.visible = false;
          b.coreLine.visible = false;
        }
      }
    }

    // Decay soft sky lightning flash (eye-comfortable peak)
    this.flashValue = Math.max(0, this.flashValue - dt * 2.2);

    return {
      intensity: this.intensity,
      lightningFlash: this.flashValue,
      fogDensityMult: 1 + this.intensity * 0.42,
      sunDimMult: 1 - this.intensity * 0.42,
      hemiDimMult: 1 - this.intensity * 0.28,
      windStrength: this.intensity,
      stormTintHex: theme.tint,
    };
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
