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
  tiers: THREE.Object3D[]; // bottom -> top sliceable sections!
  detachedTiers: number;
  rubbleStump: THREE.Object3D | null;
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

interface DustPlume {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  baseScale: number;
}

interface SlashScar {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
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

interface CraterDecal {
  group: THREE.Group;
  decalMat: THREE.MeshBasicMaterial;
  emberMat: THREE.MeshBasicMaterial;
  age: number;
  fadeStart: number;
  maxAge: number;
}

interface FallingTier {
  obj: THREE.Object3D;
  vx: number;
  vy: number;
  vz: number;
  vrx: number;
  vrz: number;
  radius: number;
  accentHex: number;
  age: number;
}

const MAX_DEBRIS = 720;
const MAX_CRATERS = 32;
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function createCraterDecalTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Blackened scorched blast bowl with soft feathered outer dust lip
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.48);
  grad.addColorStop(0.0, 'rgba(8, 7, 10, 0.96)');
  grad.addColorStop(0.28, 'rgba(20, 18, 22, 0.88)');
  grad.addColorStop(0.56, 'rgba(42, 38, 36, 0.56)');
  grad.addColorStop(0.78, 'rgba(72, 66, 58, 0.22)');
  grad.addColorStop(1.0, 'rgba(72, 66, 58, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric depression rim shading
  ctx.strokeStyle = 'rgba(110, 100, 88, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.26, 0, Math.PI * 2);
  ctx.stroke();

  // 14 jagged branching earthquake fissure cracks radiating outward
  for (let i = 0; i < 14; i++) {
    let angle = (i / 14) * Math.PI * 2 + (Math.sin(i * 19.7) * 0.14);
    let px = cx + Math.cos(angle) * 14;
    let py = cy + Math.sin(angle) * 14;
    const steps = 4 + (i % 3);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(6, 5, 8, 0.92)' : 'rgba(18, 16, 18, 0.78)';
    ctx.lineWidth = 2.6 + (i % 2) * 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let s = 0; s < steps; s++) {
      angle += Math.sin(i * 7.3 + s * 4.1) * 0.38;
      const stepLen = 14 + ((i + s) % 3) * 7;
      px += Math.cos(angle) * stepLen;
      py += Math.sin(angle) * stepLen;
      ctx.lineTo(px, py);
      if (s === 2 && i % 3 === 0) {
        // Side fracture fork
        const branchA = angle + (i % 2 === 0 ? 0.65 : -0.65);
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(branchA) * 20, py + Math.sin(branchA) * 20);
        ctx.moveTo(px, py);
      }
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlassCurtainTexture(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const ec = document.createElement('canvas');
  ec.width = w;
  ec.height = h;
  const ectx = ec.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#1e3a5f');
  g.addColorStop(0.5, '#132843');
  g.addColorStop(1, '#0e1d30');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  const cols = 6;
  const rows = 4;
  const cw = w / cols;
  const rh = h / rows;
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, r * rh, w, 7);
    for (let col = 0; col < cols; col++) {
      const seed = Math.sin((r * 17 + col * 11) * 43.1) * 0.5 + 0.5;
      const px = col * cw + 3;
      const py = r * rh + 8;
      const pw = cw - 6;
      const ph = rh - 10;
      if (seed > 0.68) {
        const colHex = seed > 0.85 ? '#7dd3fc' : '#fcd38d';
        ctx.fillStyle = colHex;
        ctx.globalAlpha = 0.72;
        ctx.fillRect(px, py, pw, ph);
        ctx.globalAlpha = 1;
        ectx.fillStyle = colHex;
        ectx.globalAlpha = 0.42;
        ectx.fillRect(px + 1, py + 1, pw - 2, ph - 2);
        ectx.globalAlpha = 1;
      } else {
        // Subtle diagonal dusk reflection sheen on reflective architectural glass
        ctx.fillStyle = seed > 0.35 ? '#264b73' : '#183454';
        ctx.fillRect(px, py, pw, ph);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.14)';
        ctx.beginPath();
        ctx.moveTo(px, py + ph);
        ctx.lineTo(px + pw * 0.65, py);
        ctx.lineTo(px + pw, py);
        ctx.lineTo(px + pw * 0.35, py + ph);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(col * cw, r * rh, 3, rh);
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const emissiveMap = new THREE.CanvasTexture(ec);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  return { map, emissiveMap };
}

function createSmokePlumeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(225, 218, 206, 0.78)');
  grad.addColorStop(0.45, 'rgba(176, 168, 156, 0.44)');
  grad.addColorStop(0.78, 'rgba(118, 112, 102, 0.14)');
  grad.addColorStop(1, 'rgba(90, 84, 76, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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
  private readonly dustPlumes: DustPlume[] = [];
  private readonly slashScars: SlashScar[] = [];
  private readonly craters: CraterDecal[] = [];
  private readonly fallingTiers: FallingTier[] = [];
  private smokeTimer = 0;
  private smokeCursor = 0;
  private windmillSails: THREE.Object3D | null = null;
  private watchtowerBanner: THREE.Object3D | null = null;
  private smokeTex: THREE.Texture;
  private smokeTexExternal: THREE.Texture | null = null;
  private readonly craterTex: THREE.CanvasTexture;
  private readonly craterGeo: THREE.PlaneGeometry;
  private readonly craterRingGeo: THREE.RingGeometry;
  private readonly slashGeo: THREE.PlaneGeometry;
  private readonly craterRimMat: THREE.MeshStandardMaterial;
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
    this.smokeTex = createSmokePlumeTexture();
    const smokeLoader = new THREE.TextureLoader();
    const baseUrl = import.meta.env.BASE_URL || '/';
    smokeLoader.load(
      `${baseUrl}assets/vfx/smoke_puff.png`,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        this.smokeTexExternal = tex;
        this.smokeTex = tex;
      },
      undefined,
      () => {
        // Fallback CanvasTexture stays active
      },
    );
    this.craterTex = createCraterDecalTexture();
    this.craterGeo = new THREE.PlaneGeometry(1, 1);
    this.craterGeo.rotateX(-Math.PI / 2);
    this.craterRingGeo = new THREE.RingGeometry(0.37, 0.43, 32);
    this.craterRingGeo.rotateX(-Math.PI / 2);
    this.craterRimMat = new THREE.MeshStandardMaterial({
      color: 0x45403e,
      roughness: 0.96,
      metalness: 0.04,
    });
    this.slashGeo = new THREE.PlaneGeometry(5.6, 0.36);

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
      this.smokeTex,
      this.craterTex,
      this.craterGeo,
      this.craterRingGeo,
      this.craterRimMat,
      this.slashGeo,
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
    this.windmillSails = null;
    this.watchtowerBanner = null;
    for (const dp of this.dustPlumes) {
      this.root.remove(dp.sprite);
      dp.mat.dispose();
    }
    this.dustPlumes.length = 0;
    for (const sc of this.slashScars) {
      this.root.remove(sc.mesh);
      sc.mat.dispose();
    }
    this.slashScars.length = 0;
    for (const ft of this.fallingTiers) {
      this.root.remove(ft.obj);
    }
    this.fallingTiers.length = 0;
    this.clearCraters();
    for (const d of this.biomeDisposables) d.dispose();
    this.biomeDisposables.length = 0;
  }

  private clearCraters(): void {
    for (const cr of this.craters) {
      this.root.remove(cr.group);
      cr.decalMat.dispose();
      cr.emberMat.dispose();
    }
    this.craters.length = 0;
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
      bumpScale: 0.16,
      roughnessMap: this.stoneTex.roughnessMap,
      roughness: 0.86,
      metalness: 0.04,
      color: 0xeae1cf,
    }));
    const darkStoneMat = this.track(new THREE.MeshStandardMaterial({
      map: this.stoneTex.map,
      bumpMap: this.stoneTex.bumpMap,
      bumpScale: 0.18,
      roughnessMap: this.stoneTex.roughnessMap,
      roughness: 0.9,
      metalness: 0.05,
      color: 0xbcb39f,
    }));
    const mossMat = this.track(new THREE.MeshStandardMaterial({
      color: 0x4b8736,
      roughness: 0.94,
      metalness: 0.0,
    }));
    const mossBrightMat = this.track(new THREE.MeshStandardMaterial({
      color: 0x76b84a,
      roughness: 0.88,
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
      base2.rotation.y = 0.02;
      base2.castShadow = this.castShadow;
      base2.receiveShadow = true;
      group.add(base2);

      const shaftH = spec.height - 2.35;
      const tiers = 4;
      const tierH = shaftH / tiers;
      for (let t = 0; t < tiers; t++) {
        const taper = 1 - t * 0.04;
        const w = spec.radius * 1.56 * taper;
        const d = spec.radius * 1.48 * taper;
        const bGeo = this.track(new THREE.BoxGeometry(w, tierH - 0.05, d));
        const block = new THREE.Mesh(bGeo, stoneMat);
        block.position.set(
          Math.sin(t * 2.1 + spec.x) * 0.04,
          1.3 + tierH * (t + 0.5),
          Math.cos(t * 1.7 + spec.z) * 0.03,
        );
        block.castShadow = this.castShadow;
        block.receiveShadow = true;
        group.add(block);
        // Subtle recessed mortar ring seam
        const seamGeo = this.track(new THREE.BoxGeometry(w + 0.14, 0.12, d + 0.14));
        const seam = new THREE.Mesh(seamGeo, darkStoneMat);
        seam.position.set(block.position.x, 1.3 + tierH * t, block.position.z);
        group.add(seam);
      }

      const runeMat = this.track(new THREE.MeshStandardMaterial({
        map: this.stoneTex.runeMap,
        emissiveMap: this.stoneTex.runeMap,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.92,
        roughness: 0.35,
        metalness: 0.25,
      }));
      const runeGeo = this.track(new THREE.BoxGeometry(spec.radius * 0.42, shaftH * 0.72, 0.12));
      for (const side of [-1, 1]) {
        const panel = new THREE.Mesh(runeGeo, runeMat);
        panel.position.set(0, 1.35 + shaftH * 0.48, side * (spec.radius * 0.70));
        group.add(panel);
      }

      const capGeo = this.track(new THREE.BoxGeometry(spec.radius * 2.28, 0.54, spec.radius * 2.18));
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

    // Shared Genshin/Ghibli architectural materials (warm stucco, oak timber, terracotta & azure slate roofs)
    const plasterMat = this.track(new THREE.MeshStandardMaterial({ color: 0xf1e7d3, roughness: 0.88 }));
    const timberMat = this.track(new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.9 }));
    const shingleMat = this.track(new THREE.MeshStandardMaterial({ color: 0xb64b33, roughness: 0.78, metalness: 0.04 }));
    const roofTrimMat = this.track(new THREE.MeshStandardMaterial({ color: 0x7d3221, roughness: 0.82 }));
    const slateRoofMat = this.track(new THREE.MeshStandardMaterial({ color: 0x2f4d6a, roughness: 0.72, metalness: 0.16 }));
    const goldMetalMat = this.track(new THREE.MeshStandardMaterial({ color: 0xe5b84b, roughness: 0.32, metalness: 0.78 }));
    const shutterMat = this.track(new THREE.MeshStandardMaterial({ color: 0x3b6e5c, roughness: 0.82 }));
    const warmWindowMat = this.track(new THREE.MeshBasicMaterial({ color: 0xfff0b3 }));
    const flowerPinkMat = this.track(new THREE.MeshBasicMaterial({ color: 0xf9a8d4 }));
    const flowerGoldMat = this.track(new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    const foliageBoxMat = this.track(new THREE.MeshStandardMaterial({ color: 0x4b8e36, roughness: 0.9 }));
    const bannerMat = this.track(new THREE.MeshStandardMaterial({ color: 0xc92a37, roughness: 0.76, side: THREE.DoubleSide }));
    const sailClothMat = this.track(new THREE.MeshStandardMaterial({ color: 0xf5ebd6, roughness: 0.86, side: THREE.DoubleSide }));

    // Helper: fractured rubble mound left behind when a building collapses
    const makeRubbleStump = (x: number, gy: number, z: number, radius: number) => {
      const st = new THREE.Group();
      st.position.set(x, gy, z);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.35;
        const m = new THREE.Mesh(this.sharedBoulderGeo, i % 2 === 0 ? stoneMat : darkStoneMat);
        m.scale.set(radius * 0.62, 0.42 + (i % 2) * 0.24, radius * 0.56);
        m.position.set(Math.cos(a) * radius * 0.42, 0.18, Math.sin(a) * radius * 0.42);
        m.rotation.set(i * 0.4, i * 1.3, 0.2);
        st.add(m);
      }
      st.visible = false;
      this.propsGroup.add(st);
      return st;
    };

    // 7) DESTRUCTIBLE Mondstadt-Style Stone Watchtower (4 sliceable tiers + corbels, dormer & golden finial)
    {
      const wx = -32; const wz = -34;
      const wy = this.groundFn(wx, wz) - 0.3;
      const g = new THREE.Group();
      g.position.set(wx, wy, wz);
      const t0 = new THREE.Group();
      const plinth = new THREE.Mesh(this.track(new THREE.CylinderGeometry(4.35, 4.9, 1.8, 12)), darkStoneMat);
      plinth.position.y = 0.9;
      const base = new THREE.Mesh(this.track(new THREE.CylinderGeometry(3.8, 4.25, 4.2, 12)), stoneMat);
      base.position.y = 3.8; base.castShadow = this.castShadow; base.receiveShadow = true;
      const archDoor = new THREE.Mesh(this.track(new THREE.BoxGeometry(1.4, 2.5, 0.6)), timberMat);
      archDoor.position.set(2.8, 1.9, 2.4); archDoor.rotation.y = 0.85;
      t0.add(plinth, base, archDoor);

      const t1 = new THREE.Group();
      const mid = new THREE.Mesh(this.track(new THREE.CylinderGeometry(3.4, 3.8, 8.6, 12)), plasterMat);
      mid.position.y = 9.9; mid.castShadow = this.castShadow;
      const stoneBand = new THREE.Mesh(this.track(new THREE.CylinderGeometry(3.65, 3.65, 0.52, 12)), darkStoneMat);
      stoneBand.position.y = 6.2;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.55;
        const winFrame = new THREE.Mesh(this.track(new THREE.BoxGeometry(1.15, 2.0, 0.36)), timberMat);
        winFrame.position.set(Math.sin(a) * 3.45, 10.2, Math.cos(a) * 3.45);
        winFrame.rotation.y = a;
        const winGlow = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.76, 1.55, 0.4)), warmWindowMat);
        winGlow.position.copy(winFrame.position); winGlow.rotation.y = a;
        t1.add(winFrame, winGlow);
      }
      t1.add(mid, stoneBand);

      const t2 = new THREE.Group();
      const gallery = new THREE.Mesh(this.track(new THREE.CylinderGeometry(4.25, 3.95, 2.4, 12)), timberMat);
      gallery.position.y = 14.8;
      const galleryTrim = new THREE.Mesh(this.track(new THREE.CylinderGeometry(4.45, 4.45, 0.32, 12)), plasterMat);
      galleryTrim.position.y = 15.9;
      const corbelGeo = this.track(new THREE.BoxGeometry(0.45, 1.25, 0.65));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const corbel = new THREE.Mesh(corbelGeo, darkStoneMat);
        corbel.position.set(Math.sin(a) * 3.75, 13.45, Math.cos(a) * 3.75);
        corbel.rotation.set(-0.35, a, 0);
        t2.add(corbel);
      }
      t2.add(gallery, galleryTrim);

      const t3 = new THREE.Group();
      const roof = new THREE.Mesh(this.track(new THREE.ConeGeometry(5.15, 5.8, 12)), slateRoofMat);
      roof.position.y = 18.8; roof.castShadow = this.castShadow;
      const roofRing = new THREE.Mesh(this.track(new THREE.TorusGeometry(4.85, 0.2, 8, 24)), timberMat);
      roofRing.rotation.x = Math.PI / 2; roofRing.position.y = 16.0;
      const finial = new THREE.Mesh(this.track(new THREE.OctahedronGeometry(0.38, 0)), goldMetalMat);
      finial.position.y = 21.85;
      const pole = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 6)), goldMetalMat);
      pole.position.y = 22.8;
      const penShape = new THREE.Shape();
      penShape.moveTo(0, 0.68); penShape.lineTo(3.4, 0.36); penShape.lineTo(2.55, 0);
      penShape.lineTo(3.4, -0.36); penShape.lineTo(0, -0.68); penShape.closePath();
      const banner = new THREE.Mesh(this.track(new THREE.ShapeGeometry(penShape)), bannerMat);
      banner.position.set(0, 24.1, 0);
      this.watchtowerBanner = banner;
      t3.add(roof, roofRing, finial, pole, banner);
      g.add(t0, t1, t2, t3);
      const wtGlow = this.track(new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xf59e0b, emissiveIntensity: 0.45 }));
      this.registerProp('meadow_watchtower', wx, wy, wz, 4.2, 21.5, 0, g, wtGlow, 220, [t0, t1, t2, t3], makeRubbleStump(wx, wy, wz, 4.2));
    }

    // Helper: DESTRUCTIBLE Ghibli / Mondstadt Half-Timbered Cottage (gabled overhanging terracotta roof, shutters & flower boxes!)
    const buildCottage = (id: string, cx: number, cz: number, rotY: number) => {
      const cy = this.groundFn(cx, cz) - 0.2;
      const g = new THREE.Group();
      g.position.set(cx, cy, cz);
      g.rotation.y = rotY;

      // Tier 0: Stone foundation plinth + cream stucco walls + framed arched oak doorway + step
      const t0 = new THREE.Group();
      const plinth = new THREE.Mesh(this.track(new THREE.BoxGeometry(8.4, 1.25, 6.4)), darkStoneMat);
      plinth.position.y = 0.62;
      const step = new THREE.Mesh(this.track(new THREE.BoxGeometry(2.2, 0.45, 1.1)), stoneMat);
      step.position.set(0, 0.22, 3.35);
      const body = new THREE.Mesh(this.track(new THREE.BoxGeometry(7.6, 4.2, 5.6)), plasterMat);
      body.position.y = 3.2; body.castShadow = this.castShadow; body.receiveShadow = true;
      const doorFrame = new THREE.Mesh(this.track(new THREE.BoxGeometry(1.72, 2.58, 0.3)), stoneMat);
      doorFrame.position.set(0, 2.35, 2.8);
      const door = new THREE.Mesh(this.track(new THREE.BoxGeometry(1.32, 2.32, 0.28)), timberMat);
      door.position.set(0, 2.25, 2.84);
      const porchAwning = new THREE.Mesh(this.track(new THREE.BoxGeometry(2.3, 0.22, 1.25)), shingleMat);
      porchAwning.position.set(0, 3.65, 3.25); porchAwning.rotation.x = 0.35;
      t0.add(plinth, step, body, doorFrame, door, porchAwning);

      // Tier 1: Exposed half-timber beams, diagonal braces, mullioned glowing windows, shutters & flower boxes
      const t1 = new THREE.Group();
      const beamTop = new THREE.Mesh(this.track(new THREE.BoxGeometry(7.92, 0.34, 5.92)), timberMat);
      beamTop.position.y = 5.18;
      const beamMid = new THREE.Mesh(this.track(new THREE.BoxGeometry(7.86, 0.24, 5.86)), timberMat);
      beamMid.position.y = 3.05;
      const postGeo = this.track(new THREE.BoxGeometry(0.34, 4.35, 0.34));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const cp = new THREE.Mesh(postGeo, timberMat);
        cp.position.set(sx * 3.76, 3.15, sz * 2.76);
        t1.add(cp);
      }
      // Subtle diagonal oak corner braces
      const braceGeo = this.track(new THREE.BoxGeometry(0.2, 2.2, 0.2));
      for (const sx of [-1, 1]) {
        const brace = new THREE.Mesh(braceGeo, timberMat);
        brace.position.set(sx * 3.15, 4.1, 2.82);
        brace.rotation.z = sx * 0.58;
        t1.add(brace);
      }
      const winFrameGeo = this.track(new THREE.BoxGeometry(1.4, 1.4, 0.22));
      const winPaneGeo = this.track(new THREE.BoxGeometry(1.06, 1.06, 0.24));
      const mullionVGeo = this.track(new THREE.BoxGeometry(0.08, 1.12, 0.28));
      const mullionHGeo = this.track(new THREE.BoxGeometry(1.12, 0.08, 0.28));
      const shutterGeo = this.track(new THREE.BoxGeometry(0.34, 1.24, 0.14));
      const boxGeo = this.track(new THREE.BoxGeometry(1.38, 0.32, 0.42));
      const blossomSmall = this.track(new THREE.SphereGeometry(0.14, 6, 5));
      for (const wx of [-2.05, 2.05]) {
        const wf = new THREE.Mesh(winFrameGeo, timberMat); wf.position.set(wx, 3.55, 2.84);
        const wp = new THREE.Mesh(winPaneGeo, warmWindowMat); wp.position.set(wx, 3.55, 2.86);
        const mv = new THREE.Mesh(mullionVGeo, timberMat); mv.position.set(wx, 3.55, 2.88);
        const mh = new THREE.Mesh(mullionHGeo, timberMat); mh.position.set(wx, 3.55, 2.88);
        const shL = new THREE.Mesh(shutterGeo, shutterMat); shL.position.set(wx - 0.85, 3.55, 2.88);
        const shR = new THREE.Mesh(shutterGeo, shutterMat); shR.position.set(wx + 0.85, 3.55, 2.88);
        const fBox = new THREE.Mesh(boxGeo, timberMat); fBox.position.set(wx, 2.75, 2.98);
        const fMoss = new THREE.Mesh(this.track(new THREE.BoxGeometry(1.22, 0.2, 0.3)), foliageBoxMat);
        fMoss.position.set(wx, 2.92, 2.98);
        t1.add(wf, wp, mv, mh, shL, shR, fBox, fMoss);
        for (let b = -1; b <= 1; b++) {
          const fl = new THREE.Mesh(blossomSmall, b === 0 ? flowerGoldMat : flowerPinkMat);
          fl.position.set(wx + b * 0.34, 3.06, 3.04);
          t1.add(fl);
        }
      }
      t1.add(beamTop, beamMid);

      // Tier 2: Crisp overhanging Ghibli gabled terracotta shingle roof + ridge beam + stone chimney
      const t2 = new THREE.Group();
      const roofShape = new THREE.Shape();
      roofShape.moveTo(-4.85, 0);
      roofShape.lineTo(0, 3.45);
      roofShape.lineTo(4.85, 0);
      roofShape.lineTo(4.25, -0.35);
      roofShape.lineTo(0, 2.65);
      roofShape.lineTo(-4.25, -0.35);
      roofShape.closePath();
      const roofGeo = this.track(new THREE.ExtrudeGeometry(roofShape, {
        depth: 7.1,
        bevelEnabled: true,
        bevelThickness: 0.14,
        bevelSize: 0.12,
        bevelSegments: 2,
      }));
      roofGeo.translate(0, 0, -3.55);
      const roof = new THREE.Mesh(roofGeo, shingleMat);
      roof.position.y = 5.25;
      roof.castShadow = this.castShadow;
      const gableWallGeo = this.track(new THREE.ConeGeometry(4.2, 2.85, 4));
      gableWallGeo.rotateY(Math.PI / 4);
      const gableFill = new THREE.Mesh(gableWallGeo, plasterMat);
      gableFill.scale.set(1.26, 1.0, 0.96);
      gableFill.position.y = 6.55;
      const ridge = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.42, 0.42, 7.55)), roofTrimMat);
      ridge.position.y = 8.7;
      const chim = new THREE.Mesh(this.track(new THREE.BoxGeometry(1.05, 3.8, 1.05)), darkStoneMat);
      chim.position.set(2.35, 7.1, -1.1);
      const chimCap = new THREE.Mesh(this.track(new THREE.BoxGeometry(1.38, 0.34, 1.38)), roofTrimMat);
      chimCap.position.set(2.35, 9.05, -1.1);
      t2.add(gableFill, roof, ridge, chim, chimCap);

      g.add(t0, t1, t2);
      const cGlow = this.track(new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xf59e0b, emissiveIntensity: 0.45 }));
      this.registerProp(id, cx, cy, cz, 4.0, 8.2, 0, g, cGlow, 175, [t0, t1, t2], makeRubbleStump(cx, cy, cz, 3.8));
    };
    buildCottage('meadow_cottage_east', 27, -28, -0.68);
    buildCottage('meadow_cottage_west', -29, -8, 0.85);

    // 8) DESTRUCTIBLE Rotating Windmill (whitewashed stucco, stone buttresses, arched door & crisp lattice sails)
    {
      const mx = -2; const mz = -58;
      const my = Math.max(-0.42, this.groundFn(mx, mz) - 0.3);
      const g = new THREE.Group();
      g.position.set(mx, my, mz);
      g.rotation.y = 0.16;
      const t0 = new THREE.Group();
      const wmBase = new THREE.Mesh(this.track(new THREE.CylinderGeometry(3.85, 4.5, 3.2, 10)), stoneMat);
      wmBase.position.y = 1.6;
      const wmLow = new THREE.Mesh(this.track(new THREE.CylinderGeometry(3.0, 3.85, 6.8, 10)), plasterMat);
      wmLow.position.y = 6.4; wmLow.castShadow = this.castShadow;
      const wmDoor = new THREE.Mesh(this.track(new THREE.BoxGeometry(1.4, 2.35, 0.5)), timberMat);
      wmDoor.position.set(0, 1.4, 4.0);
      const wmBelt = new THREE.Mesh(this.track(new THREE.TorusGeometry(3.4, 0.22, 8, 22)), timberMat);
      wmBelt.rotation.x = Math.PI / 2; wmBelt.position.y = 6.2;
      t0.add(wmBase, wmLow, wmDoor, wmBelt);

      const t1 = new THREE.Group();
      const wmTop = new THREE.Mesh(this.track(new THREE.CylinderGeometry(2.35, 3.0, 6.2, 10)), plasterMat);
      wmTop.position.y = 11.4;
      const wmWin = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.95, 1.25, 0.4)), warmWindowMat);
      wmWin.position.set(0, 9.6, 3.1);
      const hub = new THREE.Group();
      hub.position.set(0, 12.2, 3.05);
      const boss = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.65, 0.65, 0.85, 10)), timberMat);
      boss.rotation.x = Math.PI / 2;
      hub.add(boss);
      const sparGeo = this.track(new THREE.BoxGeometry(0.32, 16.4, 0.26));
      const clothGeo = this.track(new THREE.BoxGeometry(1.62, 6.4, 0.08));
      const slatGeo = this.track(new THREE.BoxGeometry(1.74, 0.12, 0.14));
      for (let i = 0; i < 2; i++) {
        const spar = new THREE.Mesh(sparGeo, timberMat);
        spar.rotation.z = (i * Math.PI) / 2;
        hub.add(spar);
      }
      for (let i = 0; i < 4; i++) {
        const sp = new THREE.Group(); sp.rotation.z = (i * Math.PI) / 2;
        const cl = new THREE.Mesh(clothGeo, sailClothMat);
        cl.position.set(0.9, 4.7, 0.08); cl.rotation.y = 0.18;
        sp.add(cl);
        for (let s = 0; s < 6; s++) {
          const sl = new THREE.Mesh(slatGeo, timberMat);
          sl.position.set(0.9, 1.85 + s * 1.15, 0.13); sl.rotation.y = 0.18;
          sp.add(sl);
        }
        hub.add(sp);
      }
      this.windmillSails = hub;
      t1.add(wmTop, wmWin, hub);

      const t2 = new THREE.Group();
      const cap = new THREE.Mesh(this.track(new THREE.ConeGeometry(3.45, 3.8, 10)), shingleMat);
      cap.position.y = 15.8;
      const capTrim = new THREE.Mesh(this.track(new THREE.TorusGeometry(2.95, 0.2, 8, 20)), roofTrimMat);
      capTrim.rotation.x = Math.PI / 2; capTrim.position.y = 14.15;
      const capFin = new THREE.Mesh(this.track(new THREE.OctahedronGeometry(0.32, 0)), goldMetalMat);
      capFin.position.y = 17.85;
      t2.add(cap, capTrim, capFin);
      g.add(t0, t1, t2);
      const wmGlow = this.track(new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xf59e0b, emissiveIntensity: 0.45 }));
      this.registerProp('meadow_windmill', mx, my, mz, 4.0, 17.2, 0, g, wmGlow, 220, [t0, t1, t2], makeRubbleStump(mx, my, mz, 3.9));
    }

    // 9) Outer Open-World Ruin Monoliths (makes the expanded meadow richly destructible!)
    const outerSpots: Array<[string, number, number]> = [
      ['meadow_monolith_1', -42, 8],
      ['meadow_monolith_2', 40, 6],
      ['meadow_monolith_3', -16, -40],
      ['meadow_monolith_4', 18, -46],
    ];
    for (const [id, ox, oz] of outerSpots) {
      const oy = this.groundFn(ox, oz);
      const g = new THREE.Group();
      g.position.set(ox, oy, oz);
      const mRune = this.track(new THREE.MeshStandardMaterial({
        map: this.stoneTex.runeMap, emissiveMap: this.stoneTex.runeMap,
        emissive: 0x38bdf8, emissiveIntensity: 0.72, roughness: 0.45,
      }));
      const t0 = new THREE.Mesh(this.track(new THREE.BoxGeometry(2.8, 3.4, 2.8)), darkStoneMat);
      t0.position.y = 1.7;
      const t1 = new THREE.Mesh(this.track(new THREE.BoxGeometry(2.2, 3.8, 2.2)), stoneMat);
      t1.position.y = 5.3;
      const t2 = new THREE.Mesh(this.track(new THREE.ConeGeometry(1.6, 2.4, 4)), mRune);
      t2.rotation.y = Math.PI / 4; t2.position.y = 8.4;
      g.add(t0, t1, t2);
      this.registerProp(id, ox, oy, oz, 1.8, 9.6, 0, g, mRune, 110, [t0, t1, t2], makeRubbleStump(ox, oy, oz, 1.9));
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

      // Aerodynamic sloped sedan profile (beveled ExtrudeGeometry — NO stacked boxes!)
      const carShape = new THREE.Shape();
      carShape.moveTo(-2.22, 0.26);
      carShape.lineTo(-2.22, 0.68);
      carShape.quadraticCurveTo(-2.12, 0.86, -1.78, 0.88);
      carShape.lineTo(-1.12, 0.94); // trunk deck
      carShape.quadraticCurveTo(-0.78, 1.38, -0.32, 1.44); // sloped fastback rear glass
      carShape.lineTo(0.45, 1.44); // arched roof crown
      carShape.quadraticCurveTo(0.98, 1.38, 1.24, 0.92); // raked front windshield
      carShape.quadraticCurveTo(1.88, 0.84, 2.22, 0.66); // sculpted hood nose
      carShape.lineTo(2.24, 0.28);
      carShape.closePath();

      const bodyGeo = this.track(new THREE.ExtrudeGeometry(carShape, {
        depth: 1.72,
        bevelEnabled: true,
        bevelThickness: 0.12,
        bevelSize: 0.08,
        bevelSegments: 3,
      }));
      bodyGeo.translate(0, 0, -0.86);
      bodyGeo.rotateY(Math.PI / 2);
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.castShadow = this.castShadow;
      body.receiveShadow = true;

      // Dark tinted wraparound cabin greenhouse glazing
      const glassShape = new THREE.Shape();
      glassShape.moveTo(-1.02, 0.96);
      glassShape.quadraticCurveTo(-0.68, 1.34, -0.28, 1.37);
      glassShape.lineTo(0.44, 1.37);
      glassShape.quadraticCurveTo(0.9, 1.32, 1.15, 0.96);
      glassShape.closePath();
      const glassGeo = this.track(new THREE.ExtrudeGeometry(glassShape, {
        depth: 1.82,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.03,
        bevelSegments: 2,
      }));
      glassGeo.translate(0, 0, -0.91);
      glassGeo.rotateY(Math.PI / 2);
      const greenhouse = new THREE.Mesh(glassGeo, carGlassMat);

      // Tires + metallic alloy wheel rims
      const wheelGeo = this.track(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 14));
      wheelGeo.rotateZ(Math.PI / 2);
      const rimGeo = this.track(new THREE.CylinderGeometry(0.21, 0.21, 0.3, 10));
      rimGeo.rotateZ(Math.PI / 2);
      const rimMat = this.track(new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.24,
        metalness: 0.88,
      }));
      for (const sx of [-0.96, 0.96]) {
        for (const sz of [-1.34, 1.34]) {
          const w = new THREE.Mesh(wheelGeo, wheelMat);
          w.position.set(sx, 0.36, sz);
          const r = new THREE.Mesh(rimGeo, rimMat);
          r.position.set(sx, 0.36, sz);
          group.add(w, r);
        }
      }

      // Sleek LED headlight & full-width rear taillight bars
      const lampGeo = this.track(new THREE.BoxGeometry(0.48, 0.11, 0.1));
      const tailBarGeo = this.track(new THREE.BoxGeometry(1.56, 0.09, 0.1));
      for (const sx of [-0.62, 0.62]) {
        const hl = new THREE.Mesh(lampGeo, headlightMat);
        hl.position.set(sx, 0.66, 2.26);
        group.add(hl);
      }
      const tlBar = new THREE.Mesh(tailBarGeo, taillightMat);
      tlBar.position.set(0, 0.72, -2.26);

      const stripGeo = this.track(new THREE.BoxGeometry(1.5, 0.06, 2.4));
      const underGlow = new THREE.Mesh(stripGeo, glowMat);
      underGlow.position.set(0, 0.18, 0);
      group.add(body, greenhouse, tlBar, underGlow);

      this.registerProp(id, x, groundY, z, 2.0, 1.85, 0, group, glowMat);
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

    // 6 grounded urban props + 2 corner destructible multi-story buildings + 2 skybridge pylons + outer sedans/lamps
    buildSedan('shibuya_car_w', -10.2, 2.5, 0.28, 0x1e293b);
    buildSedan('shibuya_car_e', 10.6, -4.5, -2.78, 0x7f1d1d);
    buildSedan('shibuya_car_nw', -16.5, -22.5, 0.08, 0x0f172a);
    buildSedan('shibuya_car_ne', 16.5, -24.5, Math.PI - 0.12, 0x1e3a8a);
    buildGlassKiosk('shibuya_kiosk_nw', -13.5, -13.5, 0.25, 0x38e8ff);
    buildGlassKiosk('shibuya_kiosk_ne', 13.5, -13.5, -0.25, 0xf472b6);
    buildGlassKiosk('shibuya_kiosk_sw', -21.0, 12.0, 0.35, 0x38bdf8);
    buildBarrierLamp('shibuya_lamp_w', -7.8, -8.8, 0.1, 0x38e8ff);
    buildBarrierLamp('shibuya_lamp_e', 7.8, 7.2, -0.15, 0xfb923c);
    buildBarrierLamp('shibuya_lamp_n', -8.0, -34.0, 0.05, 0xf472b6);

    // Realistic reflective architectural Glass Curtain-Wall Skyscrapers (sliceable floor-by-floor!)
    const glassCurtainTex = createGlassCurtainTexture();
    glassCurtainTex.map.anisotropy = this.maxAnisotropy;
    this.track(glassCurtainTex.map);
    this.track(glassCurtainTex.emissiveMap);

    const glassWallMat = this.track(new THREE.MeshStandardMaterial({
      map: glassCurtainTex.map,
      emissiveMap: glassCurtainTex.emissiveMap,
      emissive: new THREE.Color(0xdbeafe),
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.68,
      envMapIntensity: 0.45,
    }));
    const glassTrimMat = this.track(new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.45,
      metalness: 0.72,
    }));

    const buildGlassSkyscraper = (
      id: string,
      bx: number,
      bz: number,
      width: number,
      depth: number,
      storyCount: number,
      neonHex: number,
    ) => {
      const gy = this.groundFn(bx, bz);
      const g = new THREE.Group();
      g.position.set(bx, gy, bz);
      const glow = this.track(new THREE.MeshStandardMaterial({
        color: neonHex,
        emissive: neonHex,
        emissiveIntensity: 0.78,
        roughness: 0.25,
      }));
      const tiers: THREE.Object3D[] = [];
      const storyH = 4.4;
      for (let t = 0; t < storyCount; t++) {
        const shrink = t * 0.22;
        const sw = width - shrink;
        const sd = depth - shrink;
        const yBase = t * storyH;
        const tg = new THREE.Group();

        // Glass curtain-wall story core
        const floor = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(sw, storyH - 0.18, sd)),
          glassWallMat,
        );
        floor.position.y = yBase + (storyH - 0.18) * 0.5;
        floor.castShadow = this.castShadow;
        floor.receiveShadow = true;

        // Dark architectural steel floor slab spandrel ledge
        const ledge = new THREE.Mesh(
          this.track(new THREE.BoxGeometry(sw + 0.34, 0.36, sd + 0.34)),
          glassTrimMat,
        );
        ledge.position.y = yBase + storyH - 0.16;

        // Vertical glowing neon corner blades (clean cyberpunk Tokyo read)
        const bladeGeo = this.track(new THREE.BoxGeometry(0.18, storyH - 0.4, 0.18));
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const blade = new THREE.Mesh(bladeGeo, glow);
            blade.position.set(sx * (sw * 0.5 + 0.04), yBase + storyH * 0.5, sz * (sd * 0.5 + 0.04));
            tg.add(blade);
          }
        }

        tg.add(floor, ledge);

        // Top story penthouse crown + AC unit + red aviation mast
        if (t === storyCount - 1) {
          const pent = new THREE.Mesh(
            this.track(new THREE.BoxGeometry(sw * 0.58, 2.2, sd * 0.56)),
            concreteMat,
          );
          pent.position.y = yBase + storyH + 1.1;
          const spire = new THREE.Mesh(
            this.track(new THREE.CylinderGeometry(0.08, 0.22, 5.2, 6)),
            glassTrimMat,
          );
          spire.position.set(sw * 0.16, yBase + storyH + 4.4, 0);
          tg.add(pent, spire);
        }

        g.add(tg);
        tiers.push(tg);
      }

      const st = new THREE.Group();
      st.position.set(bx, gy, bz);
      const rubble = new THREE.Mesh(this.sharedBoulderGeo, concreteMat);
      rubble.scale.set(width * 0.85, 1.05, depth * 0.85);
      rubble.position.y = 0.42;
      const glassShard = new THREE.Mesh(this.track(new THREE.BoxGeometry(width * 0.52, 0.35, depth * 0.48)), glassWallMat);
      glassShard.rotation.set(0.22, 0.5, -0.18);
      glassShard.position.set(0.8, 0.82, -0.6);
      st.add(rubble, glassShard);
      st.visible = false;
      this.propsGroup.add(st);

      const totalH = storyCount * storyH + 2.2;
      this.registerProp(id, bx, gy, bz, Math.max(width, depth) * 0.55, totalH, 0, g, glow, 210, tiers, st);
    };

    // 6 towering glass skyscrapers flanking the open Shibuya boulevard + 2 crosswalk glass pavilions!
    buildGlassSkyscraper('shibuya_glass_w1', -26.5, -6, 9.4, 8.6, 5, 0x38e8ff);
    buildGlassSkyscraper('shibuya_glass_e1', 26.5, -6, 9.4, 8.6, 5, 0xf472b6);
    buildGlassSkyscraper('shibuya_glass_w2', -27.5, -30, 10.2, 9.0, 6, 0x38bdf8);
    buildGlassSkyscraper('shibuya_glass_e2', 27.5, -30, 10.2, 9.0, 6, 0xfb923c);
    buildGlassSkyscraper('shibuya_glass_sw', -26.0, 18, 8.8, 8.0, 4, 0xa855f7);
    buildGlassSkyscraper('shibuya_glass_se', 26.0, 18, 8.8, 8.0, 4, 0x38e8ff);
    buildGlassKiosk('shibuya_pavilion_w', -21.5, -2.5, 1.57, 0x7dd3fc);
    buildGlassKiosk('shibuya_pavilion_e', 21.5, -2.5, -1.57, 0xf472b6);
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

      const postGeo = this.track(new THREE.CylinderGeometry(0.26, 0.36, 6.2, 12));
      const footGeo = this.track(new THREE.CylinderGeometry(0.42, 0.5, 0.9, 10));
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(postGeo, vermilionMat);
        p.position.set(s * 2.15, 3.1, 0);
        p.castShadow = this.castShadow;
        const f = new THREE.Mesh(footGeo, darkSlateMat);
        f.position.set(s * 2.15, 0.45, 0);
        group.add(p, f);
      }
      // Curved upturned kasagi lintel + dark slate cap
      const kShape = new THREE.Shape();
      kShape.moveTo(-4.1, 0.34);
      kShape.quadraticCurveTo(0, -0.26, 4.1, 0.34);
      kShape.lineTo(3.92, -0.18);
      kShape.quadraticCurveTo(0, -0.72, -3.92, -0.18);
      kShape.closePath();
      const kasagiGeo = this.track(new THREE.ExtrudeGeometry(kShape, { depth: 0.72, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2 }));
      kasagiGeo.translate(0, 0, -0.36);
      const kasagi = new THREE.Mesh(kasagiGeo, vermilionMat);
      kasagi.position.y = 6.45;

      const cShape = new THREE.Shape();
      cShape.moveTo(-4.38, 0.52);
      cShape.quadraticCurveTo(0, -0.08, 4.38, 0.52);
      cShape.lineTo(4.25, 0.28);
      cShape.quadraticCurveTo(0, -0.3, -4.25, 0.28);
      cShape.closePath();
      const capGeo = this.track(new THREE.ExtrudeGeometry(cShape, { depth: 0.92, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 }));
      capGeo.translate(0, 0, -0.46);
      const cap = new THREE.Mesh(capGeo, darkSlateMat);
      cap.position.y = 6.62;

      const nukiGeo = this.track(new THREE.BoxGeometry(5.6, 0.34, 0.44));
      const nuki = new THREE.Mesh(nukiGeo, vermilionMat);
      nuki.position.y = 4.65;

      const plaqueGeo = this.track(new THREE.BoxGeometry(0.76, 1.05, 0.18));
      const plaque = new THREE.Mesh(plaqueGeo, glowMat);
      plaque.position.set(0, 5.4, 0.08);

      group.add(kasagi, cap, nuki, plaque);
      this.registerProp(id, x, groundY, z, 2.2, 6.8, 0, group, glowMat);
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
    buildToriiProp('celestial_torii_sw', -24.0, 10.0, 0.92);
    buildToriiProp('celestial_torii_se', 24.0, 10.0, -0.92);
    buildLanternProp('celestial_lantern_sw', -14.8, 2.5);
    buildLanternProp('celestial_lantern_se', 14.8, 2.5);
    buildLanternProp('celestial_lantern_nw', -18.0, -24.0);
    buildLanternProp('celestial_lantern_ne', 18.0, -24.0);
    buildObeliskProp('celestial_obelisk_nw', -7.2, -14.8);
    buildObeliskProp('celestial_obelisk_ne', 7.2, -14.8);
    buildObeliskProp('celestial_obelisk_w', -32.0, -10.0);
    buildObeliskProp('celestial_obelisk_e', 32.0, -10.0);

    // 2 Multi-Tier Destructible Pagoda Pavilions (sliceable roofs & golden finials!)
    const buildPagodaProp = (id: string, px: number, pz: number) => {
      const gy = this.groundFn(px, pz);
      const g = new THREE.Group();
      g.position.set(px, gy, pz);
      const glow = this.track(new THREE.MeshStandardMaterial({
        color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.72, roughness: 0.3, metalness: 0.8,
      }));
      const tiers: THREE.Object3D[] = [];
      for (let t = 0; t < 3; t++) {
        const w = 5.4 - t * 1.1;
        const yB = t * 3.2;
        const tg = new THREE.Group();
        const body = new THREE.Mesh(this.track(new THREE.BoxGeometry(w, 2.7, w)), vermilionMat);
        body.position.y = yB + 1.35; body.castShadow = this.castShadow;
        const roof = new THREE.Mesh(this.track(new THREE.ConeGeometry(w * 0.98, 1.55, 4)), darkSlateMat);
        roof.rotation.y = Math.PI / 4; roof.position.y = yB + 3.1;
        tg.add(body, roof);
        if (t === 2) {
          const spire = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.08, 0.22, 2.8, 8)), glow);
          spire.position.y = yB + 4.9;
          tg.add(spire);
        }
        g.add(tg);
        tiers.push(tg);
      }
      const st = new THREE.Group();
      st.position.set(px, gy, pz);
      const rubble = new THREE.Mesh(this.sharedBoulderGeo, stoneMat);
      rubble.scale.set(3.8, 0.75, 3.8); rubble.position.y = 0.28;
      st.add(rubble); st.visible = false;
      this.propsGroup.add(st);
      this.registerProp(id, px, gy, pz, 3.0, 12.8, 0, g, glow, 220, tiers, st);
    };
    buildPagodaProp('celestial_pagoda_w', -28, -24);
    buildPagodaProp('celestial_pagoda_e', 28, -24);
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
    maxHp = 100,
    tiers: THREE.Object3D[] = [],
    rubbleStump: THREE.Object3D | null = null,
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
      tiers,
      detachedTiers: 0,
      rubbleStump,
      runeMat,
      hp: maxHp,
      maxHp,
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

  public getStatus(): { intact: number; total: number; destructionPct: number } {
    let intact = 0;
    let totalMax = 0;
    let lost = 0;
    for (const p of this.pillars) {
      if (p.collider.intact) intact++;
      totalMax += p.maxHp;
      lost += Math.max(0, p.maxHp - Math.max(0, p.hp));
    }
    const destructionPct = totalMax > 0 ? Math.min(100, Math.round((lost / totalMax) * 100)) : 0;
    return { intact, total: this.pillars.length, destructionPct };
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
        p.detachedTiers = p.tiers.length;
        for (const tier of p.tiers) tier.visible = false;
        p.group.visible = false;
        if (p.rubbleStump) p.rubbleStump.visible = true;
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
        p.detachedTiers = 0;
        for (const tier of p.tiers) tier.visible = true;
        if (p.rubbleStump) p.rubbleStump.visible = false;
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
      p.detachedTiers = 0;
      p.hitFlash = 0;
      p.shakeTimer = 0;
      p.baseY = this.groundFn(p.baseX, p.baseZ);
      p.group.visible = true;
      p.group.position.set(p.baseX, p.baseY, p.baseZ);
      p.group.rotation.z = p.baseTilt;
      for (const tier of p.tiers) {
        tier.visible = true;
      }
      if (p.rubbleStump) p.rubbleStump.visible = false;
      p.runeMat.emissive.setHex(defaultGlowHex);
      p.runeMat.emissiveIntensity = 0.78;
    }
    for (const dp of this.dustPlumes) {
      this.root.remove(dp.sprite);
      dp.mat.dispose();
    }
    this.dustPlumes.length = 0;
    for (const sc of this.slashScars) {
      this.root.remove(sc.mesh);
      sc.mat.dispose();
    }
    this.slashScars.length = 0;
    for (const ft of this.fallingTiers) {
      this.root.remove(ft.obj);
    }
    this.fallingTiers.length = 0;
    this.clearCraters();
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

    // Carve an anime-scale fractured impact crater into the earth when heavy blasts hit near ground!
    if (damage >= 28 && radius >= 3.2) {
      const groundAtOrigin = this.groundFn(origin.x, origin.z);
      if (origin.y - groundAtOrigin <= 10.5) {
        this.spawnCrater(origin.x, origin.z, Math.min(12.5, Math.max(4.0, radius * 1.08)), accentHex);
      }
    }

    for (const p of this.pillars) {
      if (!p.collider.intact) continue;
      const dx = p.baseX - origin.x;
      const dz = p.baseZ - origin.z;
      const dy = p.baseY + p.collider.height * 0.45 - origin.y;
      const dist = Math.hypot(dx, dy * 0.45, dz);
      if (dist > radius + p.collider.radius) continue;

      const falloff = Math.max(0.45, 1 - dist / (radius + p.collider.radius + 1.5));
      p.hp = Math.max(0, p.hp - damage * 1.25 * falloff);
      p.hitFlash = 0.22;
      p.shakeTimer = 0.3;
      p.runeMat.emissive.setHex(accentHex);
      p.runeMat.emissiveIntensity = 1.9;
      hits++;

      // Diagonal anime cut-slash scar flash right across the hit structure!
      this.spawnSlashScar(p.baseX, p.baseY + p.collider.height * 0.52, p.baseZ, accentHex);
      // Billowing painted dust/smoke plume on impact!
      this.spawnDustBurst(p.baseX, p.baseY + p.collider.height * 0.35, p.baseZ, 2, p.collider.radius * 0.9);

      this.spawnDebrisBurst(
        p.baseX,
        p.baseY + p.collider.height * 0.5,
        p.baseZ,
        p.collider.radius,
        p.collider.height * 0.5,
        20,
        dx,
        dz,
        15,
      );

      // Progressive multi-tier slicing! Shear off upper roofs/stories top-down as HP drops
      if (p.tiers.length > 1) {
        const hpRatio = p.hp / p.maxHp;
        const expectedLost = Math.min(p.tiers.length, Math.floor((1 - hpRatio) * p.tiers.length));
        while (p.detachedTiers < expectedLost && p.detachedTiers < p.tiers.length - 1) {
          const topIdx = p.tiers.length - 1 - p.detachedTiers;
          const slicedTier = p.tiers[topIdx];
          if (slicedTier.visible) {
            this.spawnFallingTier(slicedTier, dx, dz, p.collider.radius, accentHex);
            slicedTier.visible = false;
          }
          p.detachedTiers++;
          const sliceY = p.baseY + (p.collider.height * (topIdx + 0.5)) / p.tiers.length;
          this.spawnDebrisBurst(p.baseX, sliceY, p.baseZ, p.collider.radius * 1.2, 2.4, 26, dx, dz, 18);
          this.spawnDustBurst(p.baseX, sliceY, p.baseZ, 4, p.collider.radius * 1.25);
        }
      }

      if (p.hp <= 0) {
        p.collider.intact = false;
        p.group.visible = false;
        if (p.rubbleStump) p.rubbleStump.visible = true;
        shattered++;
        this.spawnDebrisBurst(
          p.baseX,
          p.baseY + p.collider.height * 0.48,
          p.baseZ,
          p.collider.radius * 1.3,
          p.collider.height * 0.62,
          60,
          dx,
          dz,
          22,
        );
        this.spawnDustBurst(p.baseX, p.baseY + 2.4, p.baseZ, 8, p.collider.radius * 1.6);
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
      d.scale = 0.28 + Math.random() * 0.56;
      d.life = 0;
      d.maxLife = 7.5 + Math.random() * 4;
    }
  }

  private spawnDustBurst(cx: number, cy: number, cz: number, count: number, scale: number): void {
    if (this.dustPlumes.length > 76) return;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.smokeTex,
        color: this.currentWorld === 'shibuya' ? 0x64748b : 0xbcb3a3,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        rotation: Math.random() * Math.PI * 2,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(
        cx + (Math.random() - 0.5) * scale * 1.4,
        cy + (Math.random() - 0.3) * 1.8,
        cz + (Math.random() - 0.5) * scale * 1.4,
      );
      const baseScale = Math.max(2.6, scale * (1.25 + Math.random() * 1.1));
      sprite.scale.setScalar(baseScale * 0.4);
      this.root.add(sprite);
      this.dustPlumes.push({
        sprite,
        mat,
        vx: (Math.random() - 0.5) * 4.2,
        vy: 2.2 + Math.random() * 3.8,
        vz: (Math.random() - 0.5) * 4.2,
        age: 0,
        maxAge: 1.4 + Math.random() * 0.9,
        baseScale,
      });
    }
  }

  private spawnRuinSmokeWisp(cx: number, cy: number, cz: number, radius: number): void {
    if (this.dustPlumes.length > 72) return;
    const mat = new THREE.SpriteMaterial({
      map: this.smokeTex,
      color: this.currentWorld === 'shibuya' ? 0x334155 : 0x4b4640,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(
      cx + (Math.random() - 0.5) * radius * 1.1,
      cy + 0.8 + Math.random() * 1.1,
      cz + (Math.random() - 0.5) * radius * 1.1,
    );
    const baseScale = Math.max(2.4, radius * (0.95 + Math.random() * 0.65));
    sprite.scale.setScalar(baseScale * 0.45);
    this.root.add(sprite);
    this.dustPlumes.push({
      sprite,
      mat,
      vx: (Math.random() - 0.5) * 0.9,
      vy: 1.45 + Math.random() * 1.35,
      vz: (Math.random() - 0.5) * 0.9,
      age: 0,
      maxAge: 3.1 + Math.random() * 1.6,
      baseScale,
    });
  }

  private spawnSlashScar(cx: number, cy: number, cz: number, colorHex: number): void {
    if (this.slashScars.length > 16) return;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.slashGeo, mat);
    mesh.position.set(cx, cy, cz);
    mesh.rotation.set(0, Math.random() * Math.PI, (Math.random() - 0.5) * 1.1);
    this.root.add(mesh);
    this.slashScars.push({ mesh, mat, age: 0, duration: 0.34 });
  }

  public update(dt: number, elapsed: number): void {
    if (this.windmillSails) {
      this.windmillSails.rotation.z = -elapsed * 0.45;
    }
    if (this.watchtowerBanner) {
      this.watchtowerBanner.rotation.y = Math.sin(elapsed * 2.5) * 0.24;
    }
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

    // Simulate real physics tilting & crashing sliced tower/building blocks!
    for (let i = this.fallingTiers.length - 1; i >= 0; i--) {
      const ft = this.fallingTiers[i];
      ft.age += dt;
      ft.vy -= 21 * dt;
      ft.obj.position.x += ft.vx * dt;
      ft.obj.position.y += ft.vy * dt;
      ft.obj.position.z += ft.vz * dt;
      ft.obj.rotation.x += ft.vrx * dt;
      ft.obj.rotation.z += ft.vrz * dt;
      const floorY = this.groundFn(ft.obj.position.x, ft.obj.position.z) + 0.8;
      if (ft.obj.position.y <= floorY || ft.age >= 3.2) {
        const sx = ft.obj.position.x;
        const sy = Math.max(floorY, ft.obj.position.y);
        const sz = ft.obj.position.z;
        this.root.remove(ft.obj);
        this.fallingTiers.splice(i, 1);
        this.spawnDebrisBurst(sx, sy + 0.8, sz, ft.radius * 1.25, 2.0, 42, ft.vx, ft.vz, 19);
        this.spawnDustBurst(sx, sy + 0.9, sz, 6, ft.radius * 1.45);
        this.spawnCrater(sx, sz, Math.min(8.5, Math.max(3.6, ft.radius * 1.8)), ft.accentHex);
      }
    }

    // Slow rising dark smoke wisps from destroyed ruins
    this.smokeTimer += dt;
    if (this.smokeTimer >= 0.42 && this.pillars.length > 0) {
      this.smokeTimer = 0;
      let spawned = 0;
      for (let k = 0; k < this.pillars.length && spawned < 2; k++) {
        const idx = (this.smokeCursor + k) % this.pillars.length;
        const p = this.pillars[idx];
        if (!p.collider.intact) {
          this.spawnRuinSmokeWisp(p.baseX, p.baseY, p.baseZ, p.collider.radius);
          spawned++;
          this.smokeCursor = (idx + 1) % this.pillars.length;
        }
      }
    }

    // Update billowing painted dust/smoke plumes
    for (let i = this.dustPlumes.length - 1; i >= 0; i--) {
      const dp = this.dustPlumes[i];
      dp.age += dt;
      const t = Math.min(1, dp.age / dp.maxAge);
      dp.sprite.position.x += dp.vx * dt;
      dp.sprite.position.y += dp.vy * dt;
      dp.sprite.position.z += dp.vz * dt;
      dp.sprite.scale.setScalar(dp.baseScale * (0.45 + t * 1.35));
      dp.mat.opacity = (1 - t) * 0.65;
      if (t >= 1) {
        this.root.remove(dp.sprite);
        dp.mat.dispose();
        this.dustPlumes.splice(i, 1);
      }
    }

    // Update diagonal slash cut scars
    for (let i = this.slashScars.length - 1; i >= 0; i--) {
      const sc = this.slashScars[i];
      sc.age += dt;
      const t = Math.min(1, sc.age / sc.duration);
      sc.mesh.scale.set(1 + t * 1.6, Math.max(0.08, 1 - t * 0.9), 1);
      sc.mat.opacity = (1 - t) * 0.95;
      if (t >= 1) {
        this.root.remove(sc.mesh);
        sc.mat.dispose();
        this.slashScars.splice(i, 1);
      }
    }

    // Cool down glowing crater fissures and gently fade the oldest craters
    for (let i = this.craters.length - 1; i >= 0; i--) {
      const cr = this.craters[i];
      cr.age += dt;
      if (cr.age < 4.5) {
        cr.emberMat.opacity = Math.max(0, (1 - cr.age / 4.5) * 0.46);
      } else {
        cr.emberMat.opacity = 0;
      }
      if (cr.age >= cr.maxAge) {
        this.root.remove(cr.group);
        cr.decalMat.dispose();
        cr.emberMat.dispose();
        this.craters.splice(i, 1);
      } else if (cr.age > cr.fadeStart) {
        const s = Math.max(0.01, 1 - (cr.age - cr.fadeStart) / (cr.maxAge - cr.fadeStart));
        cr.group.scale.y = s;
      }
    }
  }

  private spawnCrater(x: number, z: number, diameter: number, accentHex: number): void {
    // Recycle oldest crater cleanly once pool reaches MAX_CRATERS
    if (this.craters.length >= MAX_CRATERS) {
      const oldest = this.craters.shift();
      if (oldest) {
        this.root.remove(oldest.group);
        oldest.decalMat.dispose();
        oldest.emberMat.dispose();
      }
    }
    const gy = this.groundFn(x, z);
    const group = new THREE.Group();
    group.position.set(x, gy + 0.03, z);

    // 1. Radiating scorched earth fissure decal
    const decalMat = new THREE.MeshBasicMaterial({
      map: this.craterTex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const decal = new THREE.Mesh(this.craterGeo, decalMat);
    decal.scale.set(diameter * 1.45, 1, diameter * 1.45);
    decal.rotation.y = Math.random() * Math.PI * 2;
    group.add(decal);

    // 2. Cooling glowing molten ember fracture line around the blast lip
    const emberMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const emberRing = new THREE.Mesh(this.craterRingGeo, emberMat);
    emberRing.scale.setScalar(diameter * 0.92);
    emberRing.position.y = 0.025;
    group.add(emberRing);

    // 3. Raised 3D ring of jagged upturned earth/asphalt slabs buckled outward around the crater rim!
    const rimCount = Math.min(14, Math.max(9, Math.round(diameter * 1.4)));
    const rimRadius = diameter * 0.46;
    for (let i = 0; i < rimCount; i++) {
      const a = (i / rimCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
      const chunk = new THREE.Mesh(this.sharedBoulderGeo, this.craterRimMat);
      const sx = 0.48 + Math.random() * 0.44;
      const sy = 0.08 + Math.random() * 0.09;
      const sz = 0.34 + Math.random() * 0.36;
      chunk.scale.set(sx * (diameter * 0.14), sy * (diameter * 0.13), sz * (diameter * 0.14));
      chunk.position.set(Math.cos(a) * rimRadius, sy * (diameter * 0.02), Math.sin(a) * rimRadius);
      chunk.rotation.set(Math.sin(a) * 0.42, a + Math.random() * 0.4, Math.cos(a) * 0.42);
      chunk.castShadow = this.castShadow;
      chunk.receiveShadow = true;
      group.add(chunk);
    }

    this.root.add(group);
    this.craters.push({ group, decalMat, emberMat, age: 0, fadeStart: 36, maxAge: 42 });

    // Kick up dramatic vertical dust plume & flying soil/asphalt debris geyser!
    this.spawnDustBurst(x, gy + 0.6, z, 4, diameter * 0.42);
    this.spawnDebrisBurst(x, gy + 0.4, z, diameter * 0.32, 0.8, 16, 0, 1, 15);
  }

  private spawnFallingTier(
    tier: THREE.Object3D,
    dirX: number,
    dirZ: number,
    radius: number,
    accentHex: number,
  ): void {
    if (this.fallingTiers.length >= 10) return;
    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;
    const clone = tier.clone(true);
    const wp = new THREE.Vector3();
    const wq = new THREE.Quaternion();
    const ws = new THREE.Vector3();
    tier.getWorldPosition(wp);
    tier.getWorldQuaternion(wq);
    tier.getWorldScale(ws);
    clone.position.copy(wp);
    clone.quaternion.copy(wq);
    clone.scale.copy(ws);
    clone.visible = true;
    this.root.add(clone);
    this.fallingTiers.push({
      obj: clone,
      vx: nx * (3.6 + Math.random() * 2.4) + (Math.random() - 0.5) * 1.4,
      vy: 2.2 + Math.random() * 1.8,
      vz: nz * (3.6 + Math.random() * 2.4) + (Math.random() - 0.5) * 1.4,
      vrx: nz * (1.25 + Math.random() * 0.55),
      vrz: -nx * (1.25 + Math.random() * 0.55),
      radius,
      accentHex,
      age: 0,
    });
  }

  public dispose(): void {
    this.clearBiomeProps();
    this.smokeTexExternal?.dispose();
    for (const d of this.disposables) d.dispose();
  }
}
