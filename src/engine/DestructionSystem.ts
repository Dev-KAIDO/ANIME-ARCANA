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
  private groundFn: (x: number, z: number) => number = getMeadowGroundHeight;
  private readonly pillars: DestructiblePillar[] = [];
  private readonly colliders: PillarCollider[] = [];
  private readonly debris: DebrisPiece[] = [];
  private readonly debrisMesh: THREE.InstancedMesh;
  private debrisCursor = 0;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(maxAnisotropy: number, castShadow: boolean) {
    const stoneTex = createPaintedStoneTextures();
    stoneTex.map.anisotropy = maxAnisotropy;
    stoneTex.bumpMap.anisotropy = maxAnisotropy;
    stoneTex.roughnessMap.anisotropy = maxAnisotropy;
    stoneTex.runeMap.anisotropy = maxAnisotropy;
    const shadowTex = createContactShadowTexture();
    this.disposables.push(
      stoneTex.map, stoneTex.bumpMap, stoneTex.roughnessMap, stoneTex.runeMap, shadowTex,
    );

    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex.map,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.22,
      roughnessMap: stoneTex.roughnessMap,
      roughness: 0.9,
      metalness: 0.04,
      color: 0xffffff,
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex.map,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.24,
      roughnessMap: stoneTex.roughnessMap,
      roughness: 0.94,
      metalness: 0.05,
      color: 0x8f8a7c,
    });
    const mossMat = new THREE.MeshStandardMaterial({
      color: 0x427034,
      roughness: 0.96,
      metalness: 0.0,
    });
    const mossBrightMat = new THREE.MeshStandardMaterial({
      color: 0x628e42,
      roughness: 0.92,
      metalness: 0.0,
    });
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    const shadowGeo = new THREE.PlaneGeometry(6.8, 6.8);
    shadowGeo.rotateX(-Math.PI / 2);
    const sharedBoulderGeo = new THREE.DodecahedronGeometry(0.5, 1);
    const sharedMossGeo = new THREE.DodecahedronGeometry(0.65, 1);

    this.disposables.push(
      stoneMat, darkStoneMat, mossMat, mossBrightMat, shadowMat,
      shadowGeo, sharedBoulderGeo, sharedMossGeo,
    );

    for (const spec of PILLAR_PLACEMENTS) {
      const groundY = getMeadowGroundHeight(spec.x, spec.z);
      const group = new THREE.Group();
      group.position.set(spec.x, groundY, spec.z);
      group.rotation.set(spec.tilt * 0.4, spec.rotation, spec.tilt);

      const contact = new THREE.Mesh(shadowGeo, shadowMat);
      contact.position.y = 0.04;
      group.add(contact);

      // 1) Wide stepped stone plinth (realistic PBR, zero black outline)
      const base1Geo = new THREE.BoxGeometry(spec.radius * 2.55, 0.72, spec.radius * 2.45);
      const base1 = new THREE.Mesh(base1Geo, darkStoneMat);
      base1.position.y = 0.34;
      base1.castShadow = castShadow;
      base1.receiveShadow = true;
      group.add(base1);

      const base2Geo = new THREE.BoxGeometry(spec.radius * 2.05, 0.62, spec.radius * 2.0);
      const base2 = new THREE.Mesh(base2Geo, stoneMat);
      base2.position.y = 0.98;
      base2.rotation.y = 0.04;
      base2.castShadow = castShadow;
      base2.receiveShadow = true;
      group.add(base2);
      this.disposables.push(base1Geo, base2Geo);

      // 2) Stacked carved ashlar blocks
      const shaftH = spec.height - 2.35;
      const tiers = 4;
      const tierH = shaftH / tiers;
      for (let t = 0; t < tiers; t++) {
        const taper = 1 - t * 0.045;
        const w = spec.radius * 1.62 * taper;
        const d = spec.radius * 1.54 * taper;
        const bGeo = new THREE.BoxGeometry(w, tierH - 0.08, d);
        const block = new THREE.Mesh(bGeo, t % 2 === 0 ? stoneMat : darkStoneMat);
        block.position.set(
          Math.sin(t * 2.1 + spec.x) * 0.08,
          1.3 + tierH * (t + 0.5),
          Math.cos(t * 1.7 + spec.z) * 0.05,
        );
        block.rotation.y = (t % 2 === 0 ? 1 : -1) * 0.03;
        block.castShadow = castShadow;
        block.receiveShadow = true;
        group.add(block);
        this.disposables.push(bGeo);

        if (t === 1 || t === 2) {
          const rGeo = new THREE.BoxGeometry(0.26, tierH - 0.16, d + 0.14);
          const rib = new THREE.Mesh(rGeo, darkStoneMat);
          rib.position.set((t === 1 ? -1 : 1) * (w * 0.44), block.position.y, block.position.z);
          rib.receiveShadow = true;
          group.add(rib);
          this.disposables.push(rGeo);
        }
      }

      // 3) Subtle glowing carved rune monolith panel inset on front & back faces
      const runeMat = new THREE.MeshStandardMaterial({
        map: stoneTex.runeMap,
        emissiveMap: stoneTex.runeMap,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.95,
        roughness: 0.4,
        metalness: 0.2,
      });
      const runeGeo = new THREE.BoxGeometry(spec.radius * 0.58, shaftH * 0.72, 0.14);
      for (const side of [-1, 1]) {
        const panel = new THREE.Mesh(runeGeo, runeMat);
        panel.position.set(0, 1.35 + shaftH * 0.48, side * (spec.radius * 0.72));
        group.add(panel);
      }
      this.disposables.push(runeMat, runeGeo);

      // 4) Carved overhanging capital & weathered crown stone
      const capGeo = new THREE.BoxGeometry(spec.radius * 2.15, 0.58, spec.radius * 2.05);
      const capital = new THREE.Mesh(capGeo, stoneMat);
      capital.position.y = 1.3 + shaftH + 0.28;
      capital.castShadow = castShadow;
      capital.receiveShadow = true;
      group.add(capital);
      this.disposables.push(capGeo);

      const crown = new THREE.Mesh(sharedBoulderGeo, darkStoneMat);
      crown.scale.set(spec.radius * 1.15, spec.radius * 0.62, spec.radius * 0.9);
      crown.position.set(0.28, 1.3 + shaftH + 0.8, -0.15);
      crown.rotation.set(0.25, 0.7, 0.12);
      crown.castShadow = castShadow;
      group.add(crown);

      // 5) Grounded moss patches & fallen boulders
      const mossCap = new THREE.Mesh(sharedMossGeo, mossBrightMat);
      mossCap.scale.set(spec.radius * 0.95, 0.22, spec.radius * 0.8);
      mossCap.position.set(-spec.radius * 0.36, 1.3 + shaftH + 0.58, spec.radius * 0.36);
      group.add(mossCap);

      for (let b = 0; b < 3; b++) {
        const ba = b * 2.2 + spec.rotation;
        const boulder = new THREE.Mesh(sharedBoulderGeo, b % 2 === 0 ? stoneMat : darkStoneMat);
        boulder.scale.set(1.15 + b * 0.2, 0.65 + b * 0.1, 0.95 + b * 0.15);
        boulder.position.set(
          Math.cos(ba) * (spec.radius * 1.38),
          0.26,
          Math.sin(ba) * (spec.radius * 1.28),
        );
        boulder.rotation.set(b * 0.4, ba, b * 0.25);
        boulder.receiveShadow = true;
        group.add(boulder);
      }

      const mossBase = new THREE.Mesh(sharedMossGeo, mossMat);
      mossBase.scale.set(spec.radius * 0.85, 0.24, spec.radius * 0.7);
      mossBase.position.set(spec.radius * 0.72, 0.7, spec.radius * 0.62);
      group.add(mossBase);

      this.root.add(group);

      const collider: PillarCollider = {
        id: spec.id,
        x: spec.x,
        z: spec.z,
        radius: spec.radius,
        height: spec.height,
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
        baseX: spec.x,
        baseY: groundY,
        baseZ: spec.z,
        baseTilt: spec.tilt,
      });
    }

    // Pooled InstancedMesh debris chunks
    const debrisGeo = new THREE.DodecahedronGeometry(0.42, 0);
    const debrisMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.04,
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
      const tone = 0.56 + (i % 5) * 0.07;
      _color.setRGB(tone, tone * 0.96, tone * 0.86);
      if (i % 8 === 0) _color.setHex(0x4c7838);
      this.debrisMesh.setColorAt(i, _color);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
    this.root.add(this.debrisMesh);
    this.disposables.push(debrisGeo, debrisMat);
  }

  public getColliders(): PillarCollider[] {
    return this.colliders;
  }

  public getStatus(): { intact: number; total: number } {
    let intact = 0;
    for (const p of this.pillars) if (p.collider.intact) intact++;
    return { intact, total: this.pillars.length };
  }

  public setGroundFn(fn: (x: number, z: number) => number): void {
    this.groundFn = fn;
    this.resetAll();
  }

  public resetAll(): void {
    for (const p of this.pillars) {
      p.collider.intact = true;
      p.hp = p.maxHp;
      p.hitFlash = 0;
      p.shakeTimer = 0;
      p.baseY = this.groundFn(p.baseX, p.baseZ);
      p.group.visible = true;
      p.group.position.set(p.baseX, p.baseY, p.baseZ);
      p.group.rotation.z = p.baseTilt;
      p.runeMat.emissive.setHex(0x38bdf8);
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
    for (const p of this.pillars) {
      if (!p.collider.intact) continue;
      if (p.hitFlash > 0) {
        p.hitFlash = Math.max(0, p.hitFlash - dt);
      } else {
        p.runeMat.emissive.lerp(_color.setHex(0x38bdf8), Math.min(1, dt * 4));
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
    for (const d of this.disposables) d.dispose();
  }
}
