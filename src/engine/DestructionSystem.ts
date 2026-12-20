import * as THREE from 'three';
import type { PillarCollider } from '../types/game';
import { getMeadowGroundHeight } from './PlayerPhysics';

interface PillarPlacement {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  rotation: number;
  tilt: number;
}

const PILLAR_PLACEMENTS: PillarPlacement[] = [
  { id: 'pillar_nw', x: -14.0, z: -8.5, radius: 1.35, height: 8.8, rotation: 0.32, tilt: 0.04 },
  { id: 'pillar_n1', x: -6.2, z: -15.5, radius: 1.48, height: 11.2, rotation: -0.18, tilt: -0.025 },
  { id: 'pillar_n2', x: 6.4, z: -15.8, radius: 1.44, height: 10.6, rotation: 0.42, tilt: 0.03 },
  { id: 'pillar_ne', x: 14.5, z: -8.0, radius: 1.36, height: 8.6, rotation: -0.36, tilt: -0.045 },
  { id: 'pillar_w', x: -11.5, z: 4.5, radius: 1.28, height: 7.5, rotation: 0.14, tilt: -0.03 },
  { id: 'pillar_e', x: 12.0, z: 4.2, radius: 1.28, height: 7.8, rotation: -0.2, tilt: 0.035 },
];

interface DestructiblePillar {
  collider: PillarCollider;
  group: THREE.Group;
  runeMat: THREE.MeshStandardMaterial;
  hp: number;
  maxHp: number;
  hitFlash: number;
  shakeTimer: number;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseTilt: number;
}

interface DebrisPiece {
  active: boolean;
  px: number; py: number; pz: number;
  vx: number; vy: number; vz: number;
  rx: number; ry: number; rz: number;
  vrx: number; vry: number; vrz: number;
  scale: number;
  life: number;
  maxLife: number;
}

const MAX_DEBRIS = 320;
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * Generates semi-stylized realistic weathered limestone/granite PBR textures
 * (albedo + roughnessMap + bumpMap + subtle recessed arcane rune emissive map).
 * Zero thick cartoon black outlines.
 */
export function createPaintedStoneTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  runeMap: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;

  const rc = document.createElement('canvas');
  rc.width = size;
  rc.height = size;
  const rctx = rc.getContext('2d')!;

  // Base warm weathered limestone gradient
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#c0b8a6');
  bg.addColorStop(0.5, '#a8a08e');
  bg.addColorStop(1, '#8c8676');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#d8d8d8';
  rctx.fillRect(0, 0, size, size);

  // Subtle carved ashlar stone courses with natural mortar depth
  const courses = 8;
  const courseH = size / courses;
  for (let row = 0; row < courses; row++) {
    const y = row * courseH;
    const cols = row % 2 === 0 ? 3 : 4;
    const blockW = size / cols;
    const offset = row % 2 === 0 ? 0 : -blockW * 0.35;

    for (let col = -1; col <= cols; col++) {
      const x = col * blockW + offset;
      const shade = 152 + Math.floor(((row * 19 + col * 31) % 34));
      ctx.fillStyle = `rgb(${shade + 10}, ${shade + 4}, ${shade - 10})`;
      ctx.fillRect(x + 2, y + 2, blockW - 4, courseH - 4);

      // Soft warm bevel highlight on top/left
      ctx.fillStyle = 'rgba(255, 248, 232, 0.16)';
      ctx.fillRect(x + 3, y + 3, blockW - 8, 5);
      ctx.fillRect(x + 3, y + 3, 4, courseH - 10);

      // Soft shadowed mortar recess
      ctx.fillStyle = 'rgba(58, 56, 48, 0.36)';
      ctx.fillRect(x + 1, y + courseH - 4, blockW - 2, 4);
      ctx.fillRect(x + blockW - 4, y + 1, 4, courseH - 2);

      // Bump mortar indentation
      bctx.fillStyle = '#383838';
      bctx.fillRect(x, y, blockW, 3);
      bctx.fillRect(x, y, 3, courseH);
      bctx.fillStyle = '#b4b4b4';
      bctx.fillRect(x + 4, y + 4, blockW - 8, 4);

      // Roughness variation per stone block
      const rv = 185 + ((row * 13 + col * 23) % 55);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(x + 2, y + 2, blockW - 4, courseH - 4);
    }
  }

  // Natural granite grain speckles for realistic tactile micro-detail
  for (let i = 0; i < 3200; i++) {
    const gx = Math.random() * size;
    const gy = Math.random() * size;
    const gs = 1 + Math.random() * 2.5;
    const bright = Math.random() > 0.5;
    ctx.fillStyle = bright ? 'rgba(245, 240, 226, 0.14)' : 'rgba(65, 62, 54, 0.16)';
    ctx.fillRect(gx, gy, gs, gs);
    bctx.fillStyle = bright ? 'rgba(220,220,220,0.22)' : 'rgba(70,70,70,0.22)';
    bctx.fillRect(gx, gy, gs, gs);
  }

  // Soft organic weathering cracks
  ctx.strokeStyle = 'rgba(52, 50, 42, 0.38)';
  bctx.strokeStyle = 'rgba(30, 30, 30, 0.65)';
  for (let i = 0; i < 12; i++) {
    let cx = (i * 97 + 40) % size;
    let cy = (i * 67) % size;
    const w = 1.2 + (i % 3) * 0.5;
    ctx.lineWidth = w;
    bctx.lineWidth = w + 0.6;
    ctx.beginPath();
    bctx.beginPath();
    ctx.moveTo(cx, cy);
    bctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += Math.sin(i * 3.1 + s * 2.2) * 26;
      cy += 18 + (s % 2) * 14;
      ctx.lineTo(cx, cy);
      bctx.lineTo(cx, cy);
    }
    ctx.stroke();
    bctx.stroke();
  }

  // Organic damp moss staining near top & crevices
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * size;
    const y = i < 40 ? Math.random() * 140 : Math.random() * size;
    const rx = 8 + Math.random() * 24;
    const ry = 4 + Math.random() * 12;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(66, 102, 46, 0.34)' : 'rgba(92, 132, 58, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (Math.random() - 0.5) * 0.5, 0, Math.PI * 2);
    ctx.fill();
    rctx.fillStyle = 'rgba(245, 245, 245, 0.45)';
    rctx.beginPath();
    rctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    rctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  // Glowing carved rune strip canvas
  const runeCanvas = document.createElement('canvas');
  runeCanvas.width = 128;
  runeCanvas.height = 512;
  const rnctx = runeCanvas.getContext('2d')!;
  rnctx.fillStyle = '#202b36';
  rnctx.fillRect(0, 0, 128, 512);
  rnctx.strokeStyle = '#7dd3fc';
  rnctx.lineWidth = 5;
  rnctx.lineCap = 'round';
  rnctx.lineJoin = 'round';
  for (let g = 0; g < 6; g++) {
    const gy = 38 + g * 80;
    rnctx.beginPath();
    if (g % 3 === 0) {
      rnctx.moveTo(64, gy - 22);
      rnctx.lineTo(90, gy);
      rnctx.lineTo(64, gy + 22);
      rnctx.lineTo(38, gy);
      rnctx.closePath();
      rnctx.moveTo(64, gy - 10);
      rnctx.lineTo(64, gy + 10);
    } else if (g % 3 === 1) {
      rnctx.moveTo(42, gy - 20);
      rnctx.lineTo(86, gy - 20);
      rnctx.moveTo(64, gy - 20);
      rnctx.lineTo(64, gy + 22);
      rnctx.moveTo(44, gy + 12);
      rnctx.lineTo(84, gy - 6);
    } else {
      rnctx.arc(64, gy, 17, 0, Math.PI * 2);
      rnctx.moveTo(46, gy);
      rnctx.lineTo(82, gy);
    }
    rnctx.stroke();
  }
  const runeMap = new THREE.CanvasTexture(runeCanvas);
  runeMap.colorSpace = THREE.SRGBColorSpace;

  return { map, bumpMap, roughnessMap, runeMap };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(12, 22, 16, 0.56)');
  grad.addColorStop(0.55, 'rgba(12, 22, 16, 0.22)');
  grad.addColorStop(1, 'rgba(12, 22, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class DestructionSystem {
  public readonly root = new THREE.Group();
  private readonly propsGroup = new THREE.Group();
  private groundFn: (x: number, z: number) => number = getMeadowGroundHeight;
  private currentWorld: 'meadow' | 'shibuya' | 'celestial' = 'meadow';
  private readonly maxAnisotropy: number;
  private readonly castShadow: boolean;
  private readonly pillars: DestructiblePillar[] = [];
  private readonly colliders: PillarCollider[] = [];
  private readonly debris: DebrisPiece[] = [];
  private readonly debrisMesh: THREE.InstancedMesh;
  private debrisCursor = 0;
  private readonly stoneTex: ReturnType<typeof createPaintedStoneTextures>;
  private readonly shadowTex: THREE.CanvasTexture;
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly shadowGeo: THREE.PlaneGeometry;
  private readonly sharedBoulderGeo: THREE.DodecahedronGeometry;
  private readonly sharedMossGeo: THREE.DodecahedronGeometry;
  private readonly biomeDisposables: Array<{ dispose: () => void }> = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(maxAnisotropy: number, castShadow: boolean) {
    this.maxAnisotropy = maxAnisotropy;
    this.castShadow = castShadow;
    this.root.add(this.propsGroup);

    this.stoneTex = createPaintedStoneTextures();
    this.stoneTex.map.anisotropy = maxAnisotropy;
    this.stoneTex.bumpMap.anisotropy = maxAnisotropy;
    this.stoneTex.roughnessMap.anisotropy = maxAnisotropy;
    this.stoneTex.runeMap.anisotropy = maxAnisotropy;
    this.shadowTex = createContactShadowTexture();
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    this.shadowGeo = new THREE.PlaneGeometry(6.8, 6.8);
    this.shadowGeo.rotateX(-Math.PI / 2);
    this.sharedBoulderGeo = new THREE.DodecahedronGeometry(0.5, 1);
    this.sharedMossGeo = new THREE.DodecahedronGeometry(0.65, 1);

    this.disposables.push(
      this.stoneTex.map,
      this.stoneTex.bumpMap,
      this.stoneTex.roughnessMap,
      this.stoneTex.runeMap,
      this.shadowTex,
      this.shadowMat,
      this.shadowGeo,
      this.sharedBoulderGeo,
      this.sharedMossGeo,
    );

    // Pooled InstancedMesh debris chunks (1 draw call for all 3 biomes!)
    const debrisGeo = new THREE.DodecahedronGeometry(0.42, 0);
    const debrisMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.14,
    });
    this.debrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, MAX_DEBRIS);
    this.debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.debrisMesh.castShadow = castShadow;
    this.debrisMesh.receiveShadow = true;
    this.debrisMesh.frustumCulled = false;

    for (let i = 0; i < MAX_DEBRIS; i++) {
      this.debris.push({
        active: false,
        px: 0, py: -100, pz: 0,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        vrx: 0, vry: 0, vrz: 0,
        scale: 0,
        life: 0,
        maxLife: 1,
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    this.root.add(this.debrisMesh);
    this.disposables.push(debrisGeo, debrisMat);

    this.setWorld('meadow', getMeadowGroundHeight);
  }

  private clearBiomeProps(): void {
    while (this.propsGroup.children.length > 0) {
      this.propsGroup.remove(this.propsGroup.children[0]);
    }
    this.pillars.length = 0;
    this.colliders.length = 0;
    for (const d of this.biomeDisposables) d.dispose();
    this.biomeDisposables.length = 0;
  }

  private applyDebrisPalette(worldId: 'meadow' | 'shibuya' | 'celestial'): void {
    for (let i = 0; i < MAX_DEBRIS; i++) {
      if (worldId === 'shibuya') {
        if (i % 4 === 0) _color.setHex(0x38e8ff); // glass shard glow
        else if (i % 4 === 1) _color.setHex(0xf472b6); // neon signage shard
        else if (i % 4 === 2) _color.setHex(0x334155); // twisted steel / car trim
        else _color.setHex(0x64748b); // concrete barrier chunk
      } else if (worldId === 'celestial') {
        if (i % 4 === 0) _color.setHex(0xb91c1c); // vermilion torii splinter
        else if (i % 4 === 1) _color.setHex(0xfbbf24); // gold temple plaque
        else if (i % 4 === 2) _color.setHex(0x8c8273); // carved lantern granite
        else _color.setHex(0x5b3a24); // aged shrine cedar wood
      } else {
        const tone = 0.56 + (i % 5) * 0.07;
        _color.setRGB(tone, tone * 0.96, tone * 0.86);
        if (i % 8 === 0) _color.setHex(0x4c7838);
      }
      this.debrisMesh.setColorAt(i, _color);
    }
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
  }

  private track<T extends { dispose: () => void }>(item: T): T {
    this.biomeDisposables.push(item);
    return item;
  }

  public setWorld(
    worldId: 'meadow' | 'shibuya' | 'celestial',
    groundFn: (x: number, z: number) => number,
  ): void {
    this.groundFn = groundFn;
    this.currentWorld = worldId;
    this.clearBiomeProps();
    this.applyDebrisPalette(worldId);

    if (worldId === 'shibuya') {
      this.buildShibuyaProps();
    } else if (worldId === 'celestial') {
      this.buildCelestialProps();
    } else {
      this.buildMeadowPillars();
    }

    this.resetAll();
  }

  private buildMeadowPillars(): void {
    const stoneMat = this.track(new THREE.MeshStandardMaterial({
      map: this.stoneTex.map,
      bumpMap: this.stoneTex.bumpMap,
      bumpScale: 0.22,
      roughnessMap: this.stoneTex.roughnessMap,
      roughness: 0.9,
      metalness: 0.04,
      color: 0xffffff,
    }));
    const darkStoneMat = this.track(new THREE.MeshStandardMaterial({
      map: this.stoneTex.map,
      bumpMap: this.stoneTex.bumpMap,
      bumpScale: 0.24,
      roughnessMap: this.stoneTex.roughnessMap,
      roughness: 0.94,
      metalness: 0.05,
      color: 0x8f8a7c,
    }));
    const mossMat = this.track(new THREE.MeshStandardMaterial({
      color: 0x427034,
      roughness: 0.96,
      metalness: 0.0,
    }));
    const mossBrightMat = this.track(new THREE.MeshStandardMaterial({
      color: 0x628e42,
      roughness: 0.92,
      metalness: 0.0,
    }));

    for (const spec of PILLAR_PLACEMENTS) {
      const groundY = this.groundFn(spec.x, spec.z);
      const group = new THREE.Group();
      group.position.set(spec.x, groundY, spec.z);
      group.rotation.set(spec.tilt * 0.4, spec.rotation, spec.tilt);

      const contact = new THREE.Mesh(this.shadowGeo, this.shadowMat);
      contact.position.y = 0.04;
      group.add(contact);

      const base1Geo = this.track(new THREE.BoxGeometry(spec.radius * 2.55, 0.72, spec.radius * 2.45));
      const base1 = new THREE.Mesh(base1Geo, darkStoneMat);
      base1.position.y = 0.34;
      base1.castShadow = this.castShadow;
      base1.receiveShadow = true;
      group.add(base1);

      const base2Geo = this.track(new THREE.BoxGeometry(spec.radius * 2.05, 0.62, spec.radius * 2.0));
      const base2 = new THREE.Mesh(base2Geo, stoneMat);
      base2.position.y = 0.98;
      base2.rotation.y = 0.04;
      base2.castShadow = this.castShadow;
      base2.receiveShadow = true;
      group.add(base2);

      const shaftH = spec.height - 2.35;
      const tiers = 4;
      const tierH = shaftH / tiers;
      for (let t = 0; t < tiers; t++) {
        const taper = 1 - t * 0.045;
        const w = spec.radius * 1.62 * taper;
        const d = spec.radius * 1.54 * taper;
        const bGeo = this.track(new THREE.BoxGeometry(w, tierH - 0.08, d));
        const block = new THREE.Mesh(bGeo, t % 2 === 0 ? stoneMat : darkStoneMat);
        block.position.set(
          Math.sin(t * 2.1 + spec.x) * 0.08,
          1.3 + tierH * (t + 0.5),
          Math.cos(t * 1.7 + spec.z) * 0.05,
        );
        block.rotation.y = (t % 2 === 0 ? 1 : -1) * 0.03;
        block.castShadow = this.castShadow;
        block.receiveShadow = true;
        group.add(block);
      }

      const runeMat = this.track(new THREE.MeshStandardMaterial({
        map: this.stoneTex.runeMap,
        emissiveMap: this.stoneTex.runeMap,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.95,
        roughness: 0.4,
        metalness: 0.2,
      }));
      const runeGeo = this.track(new THREE.BoxGeometry(spec.radius * 0.58, shaftH * 0.72, 0.14));
      for (const side of [-1, 1]) {
        const panel = new THREE.Mesh(runeGeo, runeMat);
        panel.position.set(0, 1.35 + shaftH * 0.48, side * (spec.radius * 0.72));
        group.add(panel);
      }

      const capGeo = this.track(new THREE.BoxGeometry(spec.radius * 2.15, 0.58, spec.radius * 2.05));
      const capital = new THREE.Mesh(capGeo, stoneMat);
      capital.position.y = 1.3 + shaftH + 0.28;
      capital.castShadow = this.castShadow;
      capital.receiveShadow = true;
      group.add(capital);

      const crown = new THREE.Mesh(this.sharedBoulderGeo, darkStoneMat);
      crown.scale.set(spec.radius * 1.15, spec.radius * 0.62, spec.radius * 0.9);
      crown.position.set(0.28, 1.3 + shaftH + 0.8, -0.15);
      crown.castShadow = this.castShadow;
      group.add(crown);

      const mossCap = new THREE.Mesh(this.sharedMossGeo, mossBrightMat);
      mossCap.scale.set(spec.radius * 0.95, 0.22, spec.radius * 0.8);
      mossCap.position.set(-spec.radius * 0.36, 1.3 + shaftH + 0.58, spec.radius * 0.36);
      group.add(mossCap);

      const mossBase = new THREE.Mesh(this.sharedMossGeo, mossMat);
      mossBase.scale.set(spec.radius * 0.85, 0.24, spec.radius * 0.7);
      mossBase.position.set(spec.radius * 0.72, 0.7, spec.radius * 0.62);
      group.add(mossBase);

      this.registerProp(spec.id, spec.x, groundY, spec.z, spec.radius, spec.height, spec.tilt, group, runeMat);
    }
  }

  private buildShibuyaProps(): void {
    const steelMat = this.track(new THREE.MeshStandardMaterial({
      color: 0x1e2433,
      roughness: 0.38,
      metalness: 0.82,
    }));
    const concreteMat = this.track(new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.86,
      metalness: 0.1,
    }));
    const carGlassMat = this.track(new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.08,
      metalness: 0.92,
      envMapIntensity: 1.4,
    }));
    const wheelMat = this.track(new THREE.MeshStandardMaterial({
      color: 0x0b0e14,
      roughness: 0.85,
      metalness: 0.12,
    }));
    const headlightMat = this.track(new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
    const taillightMat = this.track(new THREE.MeshBasicMaterial({ color: 0xf43f5e }));

    const buildSedan = (id: string, x: number, z: number, rot: number, bodyHex: number) => {
      const groundY = this.groundFn(x, z);
      const group = new THREE.Group();
      group.position.set(x, groundY, z);
      group.rotation.y = rot;

      const bodyMat = this.track(new THREE.MeshStandardMaterial({
        color: bodyHex,
        roughness: 0.26,
        metalness: 0.78,
        envMapIntensity: 1.3,
      }));
      const glowMat = this.track(new THREE.MeshStandardMaterial({
        color: 0xf472b6,
        emissive: 0xf472b6,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      }));

      const chassisGeo = this.track(new THREE.BoxGeometry(2.05, 0.72, 4.45));
      const chassis = new THREE.Mesh(chassisGeo, bodyMat);
      chassis.position.y = 0.68;
      chassis.castShadow = this.castShadow;
      chassis.receiveShadow = true;

      const cabinGeo = this.track(new THREE.BoxGeometry(1.78, 0.62, 2.25));
      const cabin = new THREE.Mesh(cabinGeo, carGlassMat);
      cabin.position.set(0, 1.32, -0.15);
      cabin.castShadow = this.castShadow;

      const roofGeo = this.track(new THREE.BoxGeometry(1.72, 0.12, 1.95));
      const roof = new THREE.Mesh(roofGeo, bodyMat);
      roof.position.set(0, 1.66, -0.15);

      const wheelGeo = this.track(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 12));
      wheelGeo.rotateZ(Math.PI / 2);
      for (const sx of [-0.96, 0.96]) {
        for (const sz of [-1.35, 1.35]) {
          const w = new THREE.Mesh(wheelGeo, wheelMat);
          w.position.set(sx, 0.36, sz);
          group.add(w);
        }
      }

      const lampGeo = this.track(new THREE.BoxGeometry(0.45, 0.16, 0.12));
      for (const sx of [-0.65, 0.65]) {
        const hl = new THREE.Mesh(lampGeo, headlightMat);
        hl.position.set(sx, 0.72, 2.24);
        const tl = new THREE.Mesh(lampGeo, taillightMat);
        tl.position.set(sx, 0.74, -2.24);
        group.add(hl, tl);
      }

      const stripGeo = this.track(new THREE.BoxGeometry(1.6, 0.08, 0.14));
      const underGlow = new THREE.Mesh(stripGeo, glowMat);
      underGlow.position.set(0, 0.28, 0);
      group.add(chassis, cabin, roof, underGlow);

      this.registerProp(id, x, groundY, z, 2.0, 2.0, 0, group, glowMat);
    };

    const buildGlassKiosk = (id: string, x: number, z: number, rot: number, neonHex: number) => {
      const groundY = this.groundFn(x, z);
      const group = new THREE.Group();
      group.position.set(x, groundY, z);
      group.rotation.y = rot;

      const glassMat = this.track(new THREE.MeshStandardMaterial({
        color: neonHex,
        emissive: neonHex,
        emissiveIntensity: 0.75,
        transparent: true,
        opacity: 0.68,
        roughness: 0.08,
        metalness: 0.65,
      }));

      const baseGeo = this.track(new THREE.BoxGeometry(3.8, 0.55, 2.2));
      const base = new THREE.Mesh(baseGeo, concreteMat);
      base.position.y = 0.275;
      base.receiveShadow = true;

      const paneGeo = this.track(new THREE.BoxGeometry(3.5, 3.2, 1.9));
      const pane = new THREE.Mesh(paneGeo, glassMat);
      pane.position.y = 2.15;

      const roofGeo = this.track(new THREE.BoxGeometry(4.2, 0.42, 2.6));
      const roof = new THREE.Mesh(roofGeo, steelMat);
      roof.position.y = 3.92;
      roof.castShadow = this.castShadow;

      const signGeo = this.track(new THREE.BoxGeometry(3.6, 0.36, 0.22));
      const sign = new THREE.Mesh(signGeo, glassMat);
      sign.position.set(0, 4.35, 1.0);

      const postGeo = this.track(new THREE.BoxGeometry(0.18, 3.8, 0.18));
      for (const sx of [-1.75, 1.75]) {
        for (const sz of [-0.95, 0.95]) {
          const p = new THREE.Mesh(postGeo, steelMat);
          p.position.set(sx, 2.1, sz);
          group.add(p);
        }
      }
      group.add(base, pane, roof, sign);

      this.registerProp(id, x, groundY, z, 2.1, 4.6, 0, group, glassMat);
    };

    const buildBarrierLamp = (id: string, x: number, z: number, rot: number, neonHex: number) => {
      const groundY = this.groundFn(x, z);
      const group = new THREE.Group();
      group.position.set(x, groundY, z);
      group.rotation.y = rot;

      const neonMat = this.track(new THREE.MeshStandardMaterial({
        color: neonHex,
        emissive: neonHex,
        emissiveIntensity: 1.35,
        roughness: 0.2,
      }));

      // Concrete Jersey Barrier + Tall Neon Streetlamp
      const barGeo = this.track(new THREE.BoxGeometry(3.2, 1.05, 0.72));
      const bar = new THREE.Mesh(barGeo, concreteMat);
      bar.position.y = 0.525;
      bar.castShadow = this.castShadow;
      bar.receiveShadow = true;

      const hazardGeo = this.track(new THREE.BoxGeometry(3.26, 0.18, 0.78));
      const hazard = new THREE.Mesh(hazardGeo, neonMat);
      hazard.position.y = 0.95;

      const poleGeo = this.track(new THREE.CylinderGeometry(0.12, 0.16, 6.8, 8));
      const pole = new THREE.Mesh(poleGeo, steelMat);
      pole.position.set(0, 3.9, 0);

      const armGeo = this.track(new THREE.BoxGeometry(1.9, 0.14, 0.14));
      const arm = new THREE.Mesh(armGeo, steelMat);
      arm.position.set(0.85, 7.2, 0);

      const tubeGeo = this.track(new THREE.BoxGeometry(1.15, 0.18, 0.34));
      const lamp = new THREE.Mesh(tubeGeo, neonMat);
      lamp.position.set(1.3, 7.05, 0);

      group.add(bar, hazard, pole, arm, lamp);
      this.registerProp(id, x, groundY, z, 1.65, 7.2, 0, group, neonMat);
    };

    // 6 grounded urban props flanking the wet Shibuya Scramble intersection
    buildSedan('shibuya_car_w', -10.2, 2.5, 0.28, 0x1e293b);
    buildSedan('shibuya_car_e', 10.6, -4.5, -2.78, 0x7f1d1d);
    buildGlassKiosk('shibuya_kiosk_nw', -13.5, -13.5, 0.25, 0x38e8ff);
    buildGlassKiosk('shibuya_kiosk_ne', 13.5, -13.5, -0.25, 0xf472b6);
    buildBarrierLamp('shibuya_lamp_w', -7.8, -8.8, 0.1, 0x38e8ff);
    buildBarrierLamp('shibuya_lamp_e', 7.8, 7.2, -0.15, 0xfb923c);
    void this.maxAnisotropy;
  }

  private buildCelestialProps(): void {
    const vermilionMat = this.track(new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.42,
      metalness: 0.16,
    }));
    const darkSlateMat = this.track(new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.48,
      metalness: 0.3,
    }));
    const stoneMat = this.track(new THREE.MeshStandardMaterial({
      map: this.stoneTex.map,
      bumpMap: this.stoneTex.bumpMap,
      bumpScale: 0.22,
      color: 0xc2b9a5,
      roughness: 0.88,
      metalness: 0.04,
    }));

    const buildToriiProp = (id: string, x: number, z: number, rot: number) => {
      const groundY = this.groundFn(x, z);
      const group = new THREE.Group();
      group.position.set(x, groundY, z);
      group.rotation.y = rot;

      const glowMat = this.track(new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.9,
        roughness: 0.32,
        metalness: 0.82,
      }));

      const postGeo = this.track(new THREE.CylinderGeometry(0.26, 0.34, 6.2, 10));
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(postGeo, vermilionMat);
        p.position.set(s * 2.15, 3.1, 0);
        p.castShadow = this.castShadow;
        group.add(p);
      }
      const kasagiGeo = this.track(new THREE.BoxGeometry(7.2, 0.52, 0.72));
      const kasagi = new THREE.Mesh(kasagiGeo, vermilionMat);
      kasagi.position.y = 6.1;

      const capGeo = this.track(new THREE.BoxGeometry(7.8, 0.22, 0.92));
      const cap = new THREE.Mesh(capGeo, darkSlateMat);
      cap.position.y = 6.42;

      const nukiGeo = this.track(new THREE.BoxGeometry(5.6, 0.34, 0.44));
      const nuki = new THREE.Mesh(nukiGeo, vermilionMat);
      nuki.position.y = 4.65;

      const plaqueGeo = this.track(new THREE.BoxGeometry(0.76, 1.05, 0.18));
      const plaque = new THREE.Mesh(plaqueGeo, glowMat);
      plaque.position.set(0, 5.4, 0.08);

      group.add(kasagi, cap, nuki, plaque);
      this.registerProp(id, x, groundY, z, 2.2, 6.6, 0, group, glowMat);
    };

    const buildLanternProp = (id: string, x: number, z: number) => {
      const groundY = this.groundFn(x, z);
      const group = new THREE.Group();
      group.position.set(x, groundY, z);

      const fireMat = this.track(new THREE.MeshStandardMaterial({
        color: 0xffd178,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.4,
        roughness: 0.25,
      }));

      const baseGeo = this.track(new THREE.BoxGeometry(2.1, 0.75, 2.1));
      const base = new THREE.Mesh(baseGeo, stoneMat);
      base.position.y = 0.375;
      base.castShadow = this.castShadow;

      const shaftGeo = this.track(new THREE.CylinderGeometry(0.42, 0.56, 2.8, 6));
      const shaft = new THREE.Mesh(shaftGeo, stoneMat);
      shaft.position.y = 2.15;

      const fireGeo = this.track(new THREE.BoxGeometry(0.92, 0.9, 0.92));
      const fire = new THREE.Mesh(fireGeo, fireMat);
      fire.position.y = 4.0;

      const roofGeo = this.track(new THREE.ConeGeometry(1.48, 0.92, 4));
      const roof = new THREE.Mesh(roofGeo, darkSlateMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 4.88;

      group.add(base, shaft, fire, roof);
      this.registerProp(id, x, groundY, z, 1.35, 5.4, 0, group, fireMat);
    };

    const buildObeliskProp = (id: string, x: number, z: number) => {
      const groundY = this.groundFn(x, z);
      const group = new THREE.Group();
      group.position.set(x, groundY, z);

      const runeMat = this.track(new THREE.MeshStandardMaterial({
        map: this.stoneTex.runeMap,
        emissiveMap: this.stoneTex.runeMap,
        emissive: 0xfbbf24,
        emissiveIntensity: 1.25,
        roughness: 0.35,
        metalness: 0.3,
      }));

      const plinthGeo = this.track(new THREE.CylinderGeometry(1.4, 1.75, 0.9, 6));
      const plinth = new THREE.Mesh(plinthGeo, stoneMat);
      plinth.position.y = 0.45;

      const spireGeo = this.track(new THREE.CylinderGeometry(0.42, 1.05, 6.2, 6));
      const spire = new THREE.Mesh(spireGeo, stoneMat);
      spire.position.y = 4.0;
      spire.castShadow = this.castShadow;

      const bandGeo = this.track(new THREE.TorusGeometry(0.95, 0.1, 8, 24));
      const band = new THREE.Mesh(bandGeo, runeMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 3.0;

      const tipGeo = this.track(new THREE.OctahedronGeometry(0.65, 0));
      const tip = new THREE.Mesh(tipGeo, runeMat);
      tip.position.y = 7.72;

      group.add(plinth, spire, band, tip);
      this.registerProp(id, x, groundY, z, 1.45, 8.6, 0, group, runeMat);
    };

    buildToriiProp('celestial_torii_w', -12.5, -9.5, 0.55);
    buildToriiProp('celestial_torii_e', 12.5, -9.5, -0.55);
    buildLanternProp('celestial_lantern_sw', -14.8, 2.5);
    buildLanternProp('celestial_lantern_se', 14.8, 2.5);
    buildObeliskProp('celestial_obelisk_nw', -7.2, -14.8);
    buildObeliskProp('celestial_obelisk_ne', 7.2, -14.8);
  }

  private registerProp(
    id: string,
    x: number,
    groundY: number,
    z: number,
    radius: number,
    height: number,
    baseTilt: number,
    group: THREE.Group,
    runeMat: THREE.MeshStandardMaterial,
  ): void {
    this.propsGroup.add(group);
    const collider: PillarCollider = {
      id,
      x,
      z,
      radius,
      height,
      intact: true,
    };
    this.colliders.push(collider);
    this.pillars.push({
      collider,
      group,
      runeMat,
      hp: 100,
      maxHp: 100,
      hitFlash: 0,
      shakeTimer: 0,
      baseX: x,
      baseY: groundY,
      baseZ: z,
      baseTilt,
    });
  }

  public getColliders(): PillarCollider[] {
    return this.colliders;
  }

  public getStatus(): { intact: number; total: number } {
    let intact = 0;
    for (const p of this.pillars) if (p.collider.intact) intact++;
    return { intact, total: this.pillars.length };
  }

  public getDestroyedIds(): string[] {
    const out: string[] = [];
    for (const p of this.pillars) {
      if (!p.collider.intact) out.push(p.collider.id);
    }
    return out;
  }

  public applyDestroyedIds(ids: string[]): { newlyShattered: number; restored: number } {
    const target = new Set(ids);
    let newlyShattered = 0;
    let restored = 0;
    const defaultGlowHex =
      this.currentWorld === 'shibuya'
        ? 0xf472b6
        : this.currentWorld === 'celestial'
          ? 0xfbbf24
          : 0x38bdf8;
    for (const p of this.pillars) {
      const shouldBeDestroyed = target.has(p.collider.id);
      if (shouldBeDestroyed && p.collider.intact) {
        p.collider.intact = false;
        p.hp = 0;
        p.group.visible = false;
        newlyShattered++;
        this.spawnDebrisBurst(
          p.baseX,
          p.baseY + p.collider.height * 0.48,
          p.baseZ,
          p.collider.radius * 1.15,
          p.collider.height * 0.55,
          28,
          0,
          1,
          16,
        );
      } else if (!shouldBeDestroyed && !p.collider.intact) {
        p.collider.intact = true;
        p.hp = p.maxHp;
        p.hitFlash = 0;
        p.shakeTimer = 0;
        p.group.visible = true;
        p.group.position.set(p.baseX, p.baseY, p.baseZ);
        p.group.rotation.z = p.baseTilt;
        p.runeMat.emissive.setHex(defaultGlowHex);
        p.runeMat.emissiveIntensity = 0.95;
        restored++;
      }
    }
    return { newlyShattered, restored };
  }

  public setGroundFn(fn: (x: number, z: number) => number): void {
    this.groundFn = fn;
    this.resetAll();
  }

  public resetAll(): void {
    const defaultGlowHex =
      this.currentWorld === 'shibuya'
        ? 0xf472b6
        : this.currentWorld === 'celestial'
          ? 0xfbbf24
          : 0x38bdf8;
    for (const p of this.pillars) {
      p.collider.intact = true;
      p.hp = p.maxHp;
      p.hitFlash = 0;
      p.shakeTimer = 0;
      p.baseY = this.groundFn(p.baseX, p.baseZ);
      p.group.visible = true;
      p.group.position.set(p.baseX, p.baseY, p.baseZ);
      p.group.rotation.z = p.baseTilt;
      p.runeMat.emissive.setHex(defaultGlowHex);
      p.runeMat.emissiveIntensity = 0.95;
    }
    for (let i = 0; i < MAX_DEBRIS; i++) {
      this.debris[i].active = false;
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
  }

  public applyExplosion(
    origin: THREE.Vector3,
    radius: number,
    damage: number,
    accentHex: number,
  ): { hits: number; shattered: number } {
    let hits = 0;
    let shattered = 0;

    for (const p of this.pillars) {
      if (!p.collider.intact) continue;
      const dx = p.baseX - origin.x;
      const dz = p.baseZ - origin.z;
      const dy = p.baseY + p.collider.height * 0.45 - origin.y;
      const dist = Math.hypot(dx, dy * 0.45, dz);
      if (dist > radius + p.collider.radius) continue;

      const falloff = Math.max(0.35, 1 - dist / (radius + p.collider.radius + 1));
      p.hp -= damage * falloff;
      p.hitFlash = 0.22;
      p.shakeTimer = 0.28;
      p.runeMat.emissive.setHex(accentHex);
      p.runeMat.emissiveIntensity = 2.4;
      hits++;

      this.spawnDebrisBurst(
        p.baseX,
        p.baseY + p.collider.height * 0.5,
        p.baseZ,
        p.collider.radius,
        p.collider.height * 0.5,
        9,
        dx,
        dz,
        13,
      );

      if (p.hp <= 0) {
        p.collider.intact = false;
        p.group.visible = false;
        shattered++;
        this.spawnDebrisBurst(
          p.baseX,
          p.baseY + p.collider.height * 0.48,
          p.baseZ,
          p.collider.radius * 1.15,
          p.collider.height * 0.55,
          36,
          dx,
          dz,
          18,
        );
      }
    }

    for (let i = 0; i < MAX_DEBRIS; i++) {
      const d = this.debris[i];
      if (!d.active) continue;
      const dx = d.px - origin.x;
      const dy = d.py - origin.y;
      const dz = d.pz - origin.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < radius + 3 && dist > 0.01) {
        const push = (1 - dist / (radius + 3)) * 18;
        d.vx += (dx / dist) * push;
        d.vy += Math.max(4, (dy / dist) * push + 6);
        d.vz += (dz / dist) * push;
      }
    }

    return { hits, shattered };
  }

  public applyGravityPull(center: THREE.Vector3, radius: number, strength: number, dt: number): void {
    for (let i = 0; i < MAX_DEBRIS; i++) {
      const d = this.debris[i];
      if (!d.active) continue;
      const dx = center.x - d.px;
      const dy = center.y - d.py;
      const dz = center.z - d.pz;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < radius && dist > 0.5) {
        const f = strength * (1 - dist / radius) * dt;
        d.vx += (dx / dist) * f;
        d.vy += (dy / dist) * f + 6 * dt;
        d.vz += (dz / dist) * f;
      }
    }
  }

  private spawnDebrisBurst(
    cx: number, cy: number, cz: number,
    spreadR: number, spreadH: number,
    count: number, dirX: number, dirZ: number, speed: number,
  ): void {
    const dirLen = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / dirLen;
    const nz = dirZ / dirLen;
    for (let i = 0; i < count; i++) {
      const d = this.debris[this.debrisCursor];
      this.debrisCursor = (this.debrisCursor + 1) % MAX_DEBRIS;
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * spreadR;
      d.active = true;
      d.px = cx + Math.cos(angle) * r;
      d.py = cy + (Math.random() - 0.5) * spreadH * 1.4;
      d.pz = cz + Math.sin(angle) * r;
      d.vx = nx * (speed * 0.45) + (Math.random() - 0.5) * speed;
      d.vy = 3.5 + Math.random() * speed * 0.72;
      d.vz = nz * (speed * 0.45) + (Math.random() - 0.5) * speed;
      d.rx = Math.random() * Math.PI;
      d.ry = Math.random() * Math.PI;
      d.rz = Math.random() * Math.PI;
      d.vrx = (Math.random() - 0.5) * 9;
      d.vry = (Math.random() - 0.5) * 9;
      d.vrz = (Math.random() - 0.5) * 9;
      d.scale = 0.45 + Math.random() * 0.95;
      d.life = 0;
      d.maxLife = 7.5 + Math.random() * 4;
    }
  }

  public update(dt: number, elapsed: number): void {
    const defaultGlowHex =
      this.currentWorld === 'shibuya'
        ? 0xf472b6
        : this.currentWorld === 'celestial'
          ? 0xfbbf24
          : 0x38bdf8;
    for (const p of this.pillars) {
      if (!p.collider.intact) continue;
      if (p.hitFlash > 0) {
        p.hitFlash = Math.max(0, p.hitFlash - dt);
      } else {
        p.runeMat.emissive.lerp(_color.setHex(defaultGlowHex), Math.min(1, dt * 4));
        p.runeMat.emissiveIntensity = 0.78 + Math.sin(elapsed * 2.2 + p.baseX) * 0.24;
      }
      if (p.shakeTimer > 0) {
        p.shakeTimer = Math.max(0, p.shakeTimer - dt);
        const s = p.shakeTimer * 0.48;
        p.group.position.set(
          p.baseX + (Math.random() - 0.5) * s,
          p.baseY,
          p.baseZ + (Math.random() - 0.5) * s,
        );
      } else {
        p.group.position.set(p.baseX, p.baseY, p.baseZ);
      }
    }

    let anyChanged = false;
    for (let i = 0; i < MAX_DEBRIS; i++) {
      const d = this.debris[i];
      if (!d.active) continue;
      anyChanged = true;
      d.life += dt;
      if (d.life >= d.maxLife) {
        d.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.debrisMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      d.vy -= 24 * dt;
      d.px += d.vx * dt;
      d.py += d.vy * dt;
      d.pz += d.vz * dt;
      d.rx += d.vrx * dt;
      d.ry += d.vry * dt;
      d.rz += d.vrz * dt;

      const floorY = this.groundFn(d.px, d.pz) + d.scale * 0.28;
      if (d.py < floorY) {
        d.py = floorY;
        if (Math.abs(d.vy) > 1.2) {
          d.vy = -d.vy * 0.36;
          d.vx *= 0.72; d.vz *= 0.72;
          d.vrx *= 0.65; d.vry *= 0.65; d.vrz *= 0.65;
        } else {
          d.vy = 0;
          d.vx *= 0.85; d.vz *= 0.85;
          d.vrx *= 0.8; d.vry *= 0.8; d.vrz *= 0.8;
        }
      }
      const fade = d.life > d.maxLife - 1.5 ? (d.maxLife - d.life) / 1.5 : 1;
      _dummy.position.set(d.px, d.py, d.pz);
      _dummy.rotation.set(d.rx, d.ry, d.rz);
      _dummy.scale.setScalar(d.scale * fade);
      _dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, _dummy.matrix);
    }

    if (anyChanged) this.debrisMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.clearBiomeProps();
    for (const d of this.disposables) d.dispose();
  }
}
