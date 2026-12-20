import * as THREE from 'three';
import type { HandLandmark, SpellId } from '../types/game';
import { getSpellById } from '../spells/SpellRegistry';
import type { LoadedModelRig } from './AssetLoader';

function makeGlowSpriteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,255,255,0.92)');
  grad.addColorStop(0.24, 'rgba(255,255,255,0.48)');
  grad.addColorStop(0.62, 'rgba(255,255,255,0.08)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFabricTexture(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#181e2c';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const weave = ((x + y) % 4 === 0) ? 10 : -8;
      ctx.fillStyle = `rgb(${24 + weave}, ${30 + weave}, ${44 + weave})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.colorSpace = THREE.SRGBColorSpace;

  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      bctx.fillStyle = (x + y) % 4 === 0 ? '#a8a8a8' : '#646464';
      bctx.fillRect(x, y, 2, 2);
    }
  }
  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  return { map, bumpMap };
}

function createNaturalSkinTexture(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#eac0a6');
  grad.addColorStop(0.45, '#dfa889');
  grad.addColorStop(1, '#c88c6e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle rosy warmth across knuckles and fingertips
  for (let i = 0; i < 6; i++) {
    const cx = 36 + i * 38;
    const rg = ctx.createRadialGradient(cx, 64, 4, cx, 64, 42);
    rg.addColorStop(0, 'rgba(218, 118, 102, 0.28)');
    rg.addColorStop(1, 'rgba(218, 118, 102, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, size, size);
  }

  // Soft natural crease shading / tendon variation
  ctx.strokeStyle = 'rgba(138, 82, 62, 0.14)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(46 + i * 48, 45);
    ctx.quadraticCurveTo(54 + i * 48, 130, 48 + i * 48, 235);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;

  const bc = document.createElement('canvas');
  bc.width = 128;
  bc.height = 128;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 600; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 128;
    bctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    bctx.fillRect(x, y, 2, 2);
  }
  const bumpMap = new THREE.CanvasTexture(bc);
  return { map, bumpMap };
}

function makeSkinMat(): THREE.MeshPhysicalMaterial {
  const tex = createNaturalSkinTexture();
  return new THREE.MeshPhysicalMaterial({
    map: tex.map,
    bumpMap: tex.bumpMap,
    bumpScale: 0.004,
    color: 0xeac4ae,
    roughness: 0.62,
    metalness: 0.0,
    envMapIntensity: 0.24,
    sheen: 0.18,
    sheenColor: new THREE.Color(0xe6987b),
    sheenRoughness: 0.82,
    clearcoat: 0.01,
    clearcoatRoughness: 0.9,
  });
}

function dist2(a: HandLandmark, b: HandLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function computeFingerCurlFromLandmarks(lm: HandLandmark[], mcp: number, pip: number, tip: number): number {
  const palm = Math.max(0.05, dist2(lm[0], lm[9]));
  const openRatio = dist2(lm[0], lm[tip]) / palm;
  const mcpRatio = dist2(lm[0], lm[mcp]) / palm;
  const pipRatio = dist2(lm[0], lm[pip]) / palm;
  const ext = THREE.MathUtils.clamp((openRatio - mcpRatio * 0.95) / Math.max(0.2, pipRatio * 0.75), 0, 1.4);
  return THREE.MathUtils.clamp(1.35 - ext, 0.04, 1.48);
}

interface FingerRig {
  base: THREE.Group;
  mid: THREE.Group;
  tip: THREE.Group;
  curl: number;
  curlVel: number;
  spread: number;
}

interface HandRig {
  root: THREE.Group;
  fingers: FingerRig[];
}

function buildSculptedHand(
  side: -1 | 1,
  skinMat: THREE.Material,
  nailMat: THREE.Material,
  sleeveMat: THREE.Material,
  trimMat: THREE.Material,
  metalMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>,
): HandRig {
  const root = new THREE.Group();

  // Tailored dark coat forearm sleeve tapering cleanly into a slim wrist
  const sleeveGeo = new THREE.CylinderGeometry(0.036, 0.056, 0.44, 18);
  const sleeve = new THREE.Mesh(sleeveGeo, sleeveMat);
  sleeve.rotation.x = Math.PI * 0.47;
  sleeve.scale.set(1.06, 1.0, 0.78);
  sleeve.position.set(0, -0.026, 0.248);
  root.add(sleeve);

  // Sleek fitted coat cuff + hairline metallic edge (replaces thick floating bracelets)
  const cuffGeo = new THREE.CylinderGeometry(0.0375, 0.039, 0.042, 18);
  const cuff = new THREE.Mesh(cuffGeo, sleeveMat);
  cuff.rotation.x = Math.PI * 0.48;
  cuff.scale.set(1.08, 1.0, 0.76);
  cuff.position.set(0, -0.004, 0.046);
  root.add(cuff);

  const claspGeo = new THREE.TorusGeometry(0.0385, 0.0018, 6, 24);
  const clasp = new THREE.Mesh(claspGeo, metalMat);
  clasp.position.set(0, -0.003, 0.028);
  clasp.scale.set(1.08, 0.76, 1.0);
  root.add(clasp);

  const runeBandGeo = new THREE.TorusGeometry(0.0395, 0.0014, 6, 24);
  const runeBand = new THREE.Mesh(runeBandGeo, trimMat);
  runeBand.position.set(0, -0.004, 0.056);
  runeBand.scale.set(1.08, 0.76, 1.0);
  root.add(runeBand);

  // Slim anatomically tapered wrist
  const wristGeo = new THREE.CapsuleGeometry(0.026, 0.034, 8, 16);
  const wrist = new THREE.Mesh(wristGeo, skinMat);
  wrist.rotation.x = Math.PI * 0.48;
  wrist.scale.set(1.14, 1.0, 0.56);
  wrist.position.set(0, -0.003, 0.015);
  root.add(wrist);

  // Slim sculpted palm (40% thinner depth — graceful silhouette, zero puffiness)
  const palmCoreGeo = new THREE.SphereGeometry(0.056, 20, 16);
  const palmCore = new THREE.Mesh(palmCoreGeo, skinMat);
  palmCore.scale.set(0.8, 0.21, 1.12);
  palmCore.position.set(0, 0.003, -0.038);
  root.add(palmCore);

  // Subtle metacarpal knuckle ridge
  const archGeo = new THREE.CapsuleGeometry(0.0115, 0.056, 8, 14);
  const arch = new THREE.Mesh(archGeo, skinMat);
  arch.rotation.z = Math.PI / 2;
  arch.scale.set(1.0, 0.85, 0.82);
  arch.position.set(side * 0.003, 0.005, -0.088);
  root.add(arch);

  // Restrained thenar pad (thumb base)
  const thenarGeo = new THREE.SphereGeometry(0.021, 14, 12);
  const thenar = new THREE.Mesh(thenarGeo, skinMat);
  thenar.scale.set(0.84, 0.48, 1.32);
  thenar.position.set(-side * 0.031, -0.003, -0.024);
  root.add(thenar);

  // Sleek hypothenar outer ridge
  const hypoGeo = new THREE.SphereGeometry(0.016, 12, 10);
  const hypo = new THREE.Mesh(hypoGeo, skinMat);
  hypo.scale.set(0.68, 0.46, 1.5);
  hypo.position.set(side * 0.034, -0.002, -0.04);
  root.add(hypo);

  disposables.push(
    sleeveGeo, cuffGeo, claspGeo, runeBandGeo,
    wristGeo, palmCoreGeo, archGeo, thenarGeo, hypoGeo,
  );

  // 5 slender fingers with realistic 1.0 : 0.72 : 0.55 phalanx ratios
  const specs = [
    // Thumb (lower, naturally opposed outward)
    { x: -side * 0.042, y: -0.005, z: -0.018, l1: 0.040, l2: 0.031, l3: 0.023, r: 0.0094, yaw: side * 0.68 },
    // Index (1.0 : 0.72 : 0.55)
    { x: -side * 0.029, y: 0.005, z: -0.089, l1: 0.048, l2: 0.035, l3: 0.026, r: 0.0080, yaw: side * 0.08 },
    // Middle (1.0 : 0.72 : 0.55)
    { x: -side * 0.008, y: 0.007, z: -0.095, l1: 0.054, l2: 0.039, l3: 0.030, r: 0.0083, yaw: 0.0 },
    // Ring (1.0 : 0.72 : 0.55)
    { x: side * 0.013, y: 0.005, z: -0.090, l1: 0.049, l2: 0.035, l3: 0.027, r: 0.0079, yaw: -side * 0.06 },
    // Pinky (1.0 : 0.72 : 0.55)
    { x: side * 0.032, y: 0.002, z: -0.079, l1: 0.038, l2: 0.027, l3: 0.021, r: 0.0068, yaw: -side * 0.13 },
  ];

  const fingers: FingerRig[] = specs.map((sp) => {
    const base = new THREE.Group();
    base.position.set(sp.x, sp.y, sp.z);
    base.rotation.y = sp.yaw;

    const kn1Geo = new THREE.SphereGeometry(sp.r * 0.98, 12, 10);
    const kn1 = new THREE.Mesh(kn1Geo, skinMat);
    kn1.scale.set(0.95, 0.88, 1.05);
    base.add(kn1);

    // Tapered proximal phalanx (wider at knuckle, slimmer at PIP joint)
    const s1Geo = new THREE.CylinderGeometry(sp.r * 0.82, sp.r * 0.96, sp.l1, 14);
    const s1 = new THREE.Mesh(s1Geo, skinMat);
    s1.rotation.x = -Math.PI / 2;
    s1.scale.set(0.95, 1.0, 0.86);
    s1.position.z = -sp.l1 * 0.5;
    base.add(s1);

    const mid = new THREE.Group();
    mid.position.z = -sp.l1;

    const kn2Geo = new THREE.SphereGeometry(sp.r * 0.84, 10, 10);
    const kn2 = new THREE.Mesh(kn2Geo, skinMat);
    kn2.scale.set(0.94, 0.86, 1.0);
    mid.add(kn2);

    // Tapered middle phalanx
    const s2Geo = new THREE.CylinderGeometry(sp.r * 0.72, sp.r * 0.83, sp.l2, 14);
    const s2 = new THREE.Mesh(s2Geo, skinMat);
    s2.rotation.x = -Math.PI / 2;
    s2.scale.set(0.94, 1.0, 0.86);
    s2.position.z = -sp.l2 * 0.5;
    mid.add(s2);

    const tip = new THREE.Group();
    tip.position.z = -sp.l2;

    const kn3Geo = new THREE.SphereGeometry(sp.r * 0.72, 10, 8);
    tip.add(new THREE.Mesh(kn3Geo, skinMat));

    // Tapered distal phalanx + soft rounded fingertip pad
    const s3Geo = new THREE.CylinderGeometry(sp.r * 0.52, sp.r * 0.72, sp.l3, 12);
    const s3 = new THREE.Mesh(s3Geo, skinMat);
    s3.rotation.x = -Math.PI / 2;
    s3.scale.set(0.92, 1.0, 0.82);
    s3.position.z = -sp.l3 * 0.5;
    tip.add(s3);

    const padGeo = new THREE.SphereGeometry(sp.r * 0.54, 10, 8);
    const pad = new THREE.Mesh(padGeo, skinMat);
    pad.scale.set(0.92, 0.78, 1.12);
    pad.position.z = -sp.l3;
    tip.add(pad);

    const nailGeo = new THREE.SphereGeometry(sp.r * 0.44, 8, 8);
    const nail = new THREE.Mesh(nailGeo, nailMat);
    nail.scale.set(0.84, 0.24, 1.4);
    nail.position.set(0, sp.r * 0.48, -sp.l3 * 0.84);
    tip.add(nail);

    mid.add(tip);
    base.add(mid);
    root.add(base);
    disposables.push(kn1Geo, s1Geo, kn2Geo, s2Geo, kn3Geo, s3Geo, padGeo, nailGeo);

    return { base, mid, tip, curl: 0.2, curlVel: 0, spread: 0 };
  });

  return { root, fingers };
}

function getTargetFingerCurls(spellId: SpellId): [number, number, number, number, number] {
  switch (spellId) {
    case 'kon_fox':            return [0.68, 0.04, 1.34, 1.36, 0.06];
    case 'crimson_domain':     return [0.62, 0.08, 0.1, 1.44, 1.48];
    case 'void_purple':        return [0.82, 0.88, 0.74, 0.26, 0.22];
    case 'dimensional_cleave': return [0.58, 0.04, 0.06, 1.38, 1.42];
    case 'spiral_wind':        return [0.22, 0.28, 0.26, 0.28, 0.3];
    case 'lightning_blade':    return [0.42, 0.52, 0.58, 0.54, 0.48];
    case 'azure_wave':         return [0.24, 0.26, 0.24, 0.26, 0.28];
    case 'spirit_bomb':        return [0.16, 0.14, 0.14, 0.16, 0.18];
    case 'great_fireball':     return [0.52, 0.08, 0.08, 1.36, 1.38];
    case 'shadow_clones':      return [0.62, 0.06, 0.06, 1.4, 1.42];
    case 'shadow_hounds':      return [0.12, 1.12, 1.18, 1.15, 1.08];
    case 'aegis_armor':        return [0.98, 1.45, 1.48, 1.48, 1.46];
  }
}

/**
 * Manages:
 * 1) Sculpted anatomical PBR 3D First-Person hands with spring-interpolated 12 hand-sign poses
 *    (plus live MediaPipe finger-curl tracking when webcam is active).
 * 2) Sleek, properly proportioned dark-cloaked 3rd-person fighter with articulated limbs & flowing cloth panels.
 */
export class PlayerRig {
  public readonly fpHandsGroup = new THREE.Group();
  public readonly tpCharacterGroup = new THREE.Group();

  private readonly leftHand: HandRig;
  private readonly rightHand: HandRig;
  private readonly handCoreOrb: THREE.Mesh;
  private readonly handCoreHalo: THREE.Sprite;
  private readonly handEnergyRing: THREE.Mesh;
  private readonly auraLight: THREE.PointLight;
  private readonly handRimLight: THREE.DirectionalLight;

  private readonly capePanels: THREE.Mesh[] = [];
  private readonly ribbons: THREE.Mesh[] = [];
  private readonly leftArm: THREE.Group;
  private readonly rightArm: THREE.Group;
  private readonly leftLeg: THREE.Group;
  private readonly rightLeg: THREE.Group;
  private readonly tpAuraRing: THREE.Mesh;
  private readonly trimMat: THREE.MeshStandardMaterial;
  private glbHands: LoadedModelRig | null = null;
  private glbFighter: LoadedModelRig | null = null;
  private readonly fallbackTpParts: THREE.Object3D[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(castShadow: boolean) {
    const fabricTex = makeFabricTexture();
    const skinMat = makeSkinMat();
    const nailMat = new THREE.MeshStandardMaterial({
      color: 0xeacdc0,
      roughness: 0.32,
      metalness: 0.04,
    });
    const sleeveMat = new THREE.MeshStandardMaterial({
      map: fabricTex.map,
      bumpMap: fabricTex.bumpMap,
      bumpScale: 0.015,
      color: 0x20263a,
      roughness: 0.82,
      metalness: 0.08,
    });
    const cloakMat = new THREE.MeshStandardMaterial({
      map: fabricTex.map,
      bumpMap: fabricTex.bumpMap,
      bumpScale: 0.02,
      color: 0x261f3d,
      roughness: 0.78,
      metalness: 0.14,
    });
    const armorMetalMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.32,
      metalness: 0.82,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x3b2820,
      roughness: 0.76,
      metalness: 0.08,
    });
    this.trimMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.9,
      roughness: 0.28,
      metalness: 0.45,
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x111520,
      roughness: 0.42,
      metalness: 0.28,
    });
    const glowTex = makeGlowSpriteTexture();

    this.disposables.push(
      fabricTex.map, fabricTex.bumpMap, skinMat, nailMat,
      sleeveMat, cloakMat, armorMetalMat, leatherMat,
      this.trimMat, bootMat, glowTex,
    );

    // Subtle cool anime rim light dedicated to sculpted hand readability
    this.handRimLight = new THREE.DirectionalLight(0xa5d8ff, 0.55);
    this.handRimLight.position.set(-1.5, 2.0, -1.2);
    this.fpHandsGroup.add(this.handRimLight);

    // 1) First-Person Sculpted Realistic Hands
    this.leftHand = buildSculptedHand(-1, skinMat, nailMat, sleeveMat, this.trimMat, armorMetalMat, this.disposables);
    this.rightHand = buildSculptedHand(1, skinMat, nailMat, sleeveMat, this.trimMat, armorMetalMat, this.disposables);
    this.fpHandsGroup.add(this.leftHand.root, this.rightHand.root);
    this.leftHand.root.position.set(-0.34, -0.34, -0.58);
    this.rightHand.root.position.set(0.24, -0.22, -0.52);

    // Restrained non-blinding energy core orb + soft halo (tuned to avoid white bloom clipping)
    const orbGeo = new THREE.SphereGeometry(0.062, 18, 18);
    const orbMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.handCoreOrb = new THREE.Mesh(orbGeo, orbMat);
    this.fpHandsGroup.add(this.handCoreOrb);

    const haloMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.handCoreHalo = new THREE.Sprite(haloMat);
    this.handCoreHalo.scale.setScalar(0.32);
    this.fpHandsGroup.add(this.handCoreHalo);

    const hRingGeo = new THREE.TorusGeometry(0.115, 0.0045, 8, 36);
    const hRingMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.handEnergyRing = new THREE.Mesh(hRingGeo, hRingMat);
    this.fpHandsGroup.add(this.handEnergyRing);

    // Subtle forward-offset hand point light (kept ahead of lens to prevent overexposure)
    this.auraLight = new THREE.PointLight(0x38bdf8, 0, 7);
    this.auraLight.position.set(0.16, -0.1, -0.96);
    this.fpHandsGroup.add(this.auraLight);
    this.disposables.push(orbGeo, orbMat, haloMat, hRingGeo, hRingMat);

    // 2) Third-Person Sleek Cloaked Fighter (no primitive cones or heavy black outlines)
    const pelvisGeo = new THREE.CylinderGeometry(0.16, 0.14, 0.18, 12);
    const pelvis = new THREE.Mesh(pelvisGeo, bootMat);
    pelvis.position.y = 0.88;
    this.tpCharacterGroup.add(pelvis);

    const torsoGeo = new THREE.CapsuleGeometry(0.18, 0.34, 8, 16);
    const torso = new THREE.Mesh(torsoGeo, cloakMat);
    torso.scale.set(1.16, 1.0, 0.72);
    torso.position.y = 1.2;
    torso.castShadow = castShadow;
    this.tpCharacterGroup.add(torso);

    // Structured shoulder pauldrons
    const pauldronGeo = new THREE.SphereGeometry(0.125, 14, 12);
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(pauldronGeo, sleeveMat);
      p.scale.set(1.2, 0.78, 1.05);
      p.position.set(sx * 0.25, 1.4, 0);
      p.castShadow = castShadow;
      this.tpCharacterGroup.add(p);

      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 8, 18), armorMetalMat);
      trim.position.set(sx * 0.25, 1.38, 0);
      trim.rotation.set(Math.PI / 2, sx * 0.35, 0);
      this.tpCharacterGroup.add(trim);
    }

    // Back glowing rune crest
    const sigil = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), this.trimMat);
    sigil.scale.set(0.9, 1.5, 0.26);
    sigil.position.set(0, 1.28, 0.155);
    this.tpCharacterGroup.add(sigil);

    // Fitted leather waist belt + buckle + pouch
    const beltGeo = new THREE.TorusGeometry(0.195, 0.026, 8, 20);
    const belt = new THREE.Mesh(beltGeo, leatherMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.96;
    belt.scale.set(1.06, 0.84, 1);
    this.tpCharacterGroup.add(belt);

    const pouch = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.06, 6, 10), leatherMat);
    pouch.position.set(0.22, 0.9, 0.05);
    this.tpCharacterGroup.add(pouch);

    // Head, neck & sculpted tailored dark cowl/hood
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.078, 0.14, 12), skinMat);
    neck.position.y = 1.49;
    this.tpCharacterGroup.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 16), skinMat);
    head.scale.set(0.92, 1.06, 0.96);
    head.position.y = 1.65;
    this.tpCharacterGroup.add(head);

    const cowl = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.7),
      cloakMat,
    );
    cowl.scale.set(1.02, 1.08, 1.12);
    cowl.rotation.x = 0.24;
    cowl.position.set(0, 1.66, 0.025);
    cowl.castShadow = castShadow;
    this.tpCharacterGroup.add(cowl);

    // Articulated arms
    const buildArm = (sx: -1 | 1): THREE.Group => {
      const arm = new THREE.Group();
      arm.position.set(sx * 0.27, 1.38, 0);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.24, 6, 12), sleeveMat);
      upper.position.y = -0.15;
      upper.castShadow = castShadow;
      arm.add(upper);
      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.22, 6, 12), sleeveMat);
      forearm.position.set(0, -0.39, -0.05);
      forearm.rotation.x = 0.34;
      arm.add(forearm);
      const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.05, 0.14, 12), armorMetalMat);
      bracer.position.set(0, -0.4, -0.055);
      bracer.rotation.x = 0.34;
      arm.add(bracer);
      const fist = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), skinMat);
      fist.position.set(0, -0.52, -0.1);
      arm.add(fist);
      return arm;
    };
    this.leftArm = buildArm(-1);
    this.rightArm = buildArm(1);
    this.tpCharacterGroup.add(this.leftArm, this.rightArm);

    // Articulated legs & armored boots
    const buildLeg = (sx: -1 | 1): THREE.Group => {
      const leg = new THREE.Group();
      leg.position.set(sx * 0.11, 0.84, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.3, 6, 12), cloakMat);
      thigh.position.y = -0.2;
      thigh.castShadow = castShadow;
      leg.add(thigh);
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.32, 6, 12), bootMat);
      shin.position.y = -0.56;
      shin.castShadow = castShadow;
      leg.add(shin);
      const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.11, 6, 10), bootMat);
      boot.rotation.x = Math.PI / 2;
      boot.position.set(0, -0.78, -0.05);
      leg.add(boot);
      return leg;
    };
    this.leftLeg = buildLeg(-1);
    this.rightLeg = buildLeg(1);
    this.tpCharacterGroup.add(this.leftLeg, this.rightLeg);

    // Sleek layered tapered cloth coat panels flowing behind fighter
    const panelGeo = new THREE.PlaneGeometry(0.24, 0.88, 2, 4);
    panelGeo.translate(0, -0.44, 0);
    const panelMat = new THREE.MeshStandardMaterial({
      map: fabricTex.map,
      bumpMap: fabricTex.bumpMap,
      color: 0x2a2244,
      roughness: 0.78,
      metalness: 0.12,
      side: THREE.DoubleSide,
    });
    for (let i = -1; i <= 1; i++) {
      const panel = new THREE.Mesh(panelGeo, panelMat);
      panel.position.set(i * 0.13, 1.0, 0.155);
      panel.rotation.x = 0.22;
      this.tpCharacterGroup.add(panel);
      this.capePanels.push(panel);
    }

    // Twin sleek flowing energy ribbons
    const ribbonGeo = new THREE.PlaneGeometry(0.055, 0.82, 1, 3);
    ribbonGeo.translate(0, -0.41, 0);
    for (const side of [-1, 1]) {
      const ribbon = new THREE.Mesh(ribbonGeo, this.trimMat);
      ribbon.position.set(side * 0.22, 1.38, 0.16);
      ribbon.rotation.z = side * -0.15;
      this.tpCharacterGroup.add(ribbon);
      this.ribbons.push(ribbon);
    }

    // Ground energy sigil ring
    const ringGeo = new THREE.RingGeometry(0.7, 0.84, 42);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.tpAuraRing = new THREE.Mesh(ringGeo, ringMat);
    this.tpAuraRing.position.y = 0.04;
    this.tpCharacterGroup.add(this.tpAuraRing);

    this.disposables.push(
      pelvisGeo, torsoGeo, pauldronGeo, beltGeo, panelGeo, panelMat, ribbonGeo, ringGeo, ringMat,
    );
    // Keep reference to fallback TP body children so player_fighter.glb can swap them cleanly
    for (const child of this.tpCharacterGroup.children) {
      if (child !== this.tpAuraRing) this.fallbackTpParts.push(child);
    }
  }

  /**
   * Swaps in a real rigged `/models/fps_hands.glb` model once loaded by AssetLoader.
   * Procedural finger bone overrides still mirror all 12 anime signs & live MediaPipe landmarks.
   */
  public attachGlbHands(rig: LoadedModelRig): void {
    if (this.glbHands) {
      this.fpHandsGroup.remove(this.glbHands.scene);
    }
    this.glbHands = rig;
    this.leftHand.root.visible = false;
    this.rightHand.root.visible = false;
    rig.scene.position.set(0, -0.32, -0.5);
    this.fpHandsGroup.add(rig.scene);
  }

  /**
   * Swaps in a real rigged `/models/player_fighter.glb` model for 3rd-person view.
   */
  public attachGlbFighter(rig: LoadedModelRig): void {
    if (this.glbFighter) {
      this.tpCharacterGroup.remove(this.glbFighter.scene);
    }
    this.glbFighter = rig;
    for (const obj of this.fallbackTpParts) obj.visible = false;
    this.tpCharacterGroup.add(rig.scene);
  }

  public update(
    dt: number,
    elapsed: number,
    spellId: SpellId,
    chargeProgress: number,
    isCasting: boolean,
    horizSpeed: number,
    bobAmount: number,
    isWallRunning: boolean,
    liveHands?: HandLandmark[][] | null,
  ): void {
    const spell = getSpellById(spellId);
    const damp = 1 - Math.exp(-12 * dt);

    // Subtle rim light color shifts with active spell for grounded cinematic cohesion
    this.handRimLight.color.setHex(spell.accentHex).lerp(new THREE.Color(0xc8e4ff), 0.55);

    this.trimMat.emissive.setHex(spell.accentHex);
    this.trimMat.emissiveIntensity = 0.72 + chargeProgress * 1.1 + (isCasting ? 0.85 : 0);

    // Restrained non-clipping orb/halo levels
    const orbMat = this.handCoreOrb.material as THREE.MeshBasicMaterial;
    orbMat.color.setHex(spell.accentHex);
    const coreVis = Math.min(1, chargeProgress * 0.95 + (isCasting ? 0.5 : 0.14));
    orbMat.opacity = coreVis * 0.52;
    this.handCoreOrb.scale.setScalar(0.55 + chargeProgress * 0.75 + (isCasting ? 0.25 : 0));

    const haloMat = this.handCoreHalo.material as THREE.SpriteMaterial;
    haloMat.color.setHex(spell.accentHex);
    haloMat.opacity = coreVis * 0.34;
    this.handCoreHalo.scale.setScalar(0.28 + chargeProgress * 0.42 + (isCasting ? 0.22 : 0));

    const hRingMat = this.handEnergyRing.material as THREE.MeshBasicMaterial;
    hRingMat.color.setHex(spell.secondaryHex);
    const ringVis = chargeProgress * 0.55 + (isCasting ? 0.35 : 0.0);
    hRingMat.opacity = Math.min(0.55, ringVis);
    this.handEnergyRing.visible = ringVis > 0.02;
    this.handEnergyRing.rotation.z = elapsed * 2.6;
    this.handEnergyRing.rotation.x = Math.sin(elapsed * 2.0) * 0.45;
    this.handEnergyRing.scale.setScalar(0.52 + chargeProgress * 0.55);

    this.auraLight.color.setHex(spell.accentHex);
    this.auraLight.intensity = coreVis * 1.85;

    const swayX = Math.sin(elapsed * 1.9) * 0.006 + Math.cos(bobAmount * 0.9) * 0.008;
    const swayY = Math.cos(elapsed * 1.9) * 0.008 + Math.abs(Math.sin(bobAmount * 0.9)) * 0.011;
    const castRaise = chargeProgress * 0.11 + (isCasting ? 0.08 : 0);
    const thrustZ = isCasting ? -0.12 : -chargeProgress * 0.04;

    const isTwoHanded =
      spellId === 'azure_wave' ||
      spellId === 'shadow_hounds' ||
      spellId === 'spirit_bomb' ||
      spellId === 'shadow_clones';
    this.leftHand.root.visible = !this.glbHands && isTwoHanded;
    this.rightHand.root.visible = !this.glbHands;

    let lx = -0.32; let ly = -0.32; let lz = -0.56;
    let rx = 0.25; let ry = -0.22; let rz = -0.49;

    if (isTwoHanded) {
      lx = -0.14 - (1 - chargeProgress) * 0.055;
      ly = spellId === 'spirit_bomb' ? -0.12 + castRaise * 0.55 : -0.18 + castRaise * 0.28;
      lz = -0.56 + thrustZ;
      rx = 0.14 + (1 - chargeProgress) * 0.055;
      ry = ly;
      rz = -0.56 + thrustZ;
    } else if (spellId === 'kon_fox' || spellId === 'crimson_domain') {
      rx = 0.24; ry = -0.21 + castRaise * 0.42; rz = -0.47 + thrustZ;
    } else {
      rx = 0.25; ry = -0.22 + castRaise * 0.38; rz = -0.51 + thrustZ;
    }

    this.leftHand.root.position.x = THREE.MathUtils.lerp(this.leftHand.root.position.x, lx + swayX, damp);
    this.leftHand.root.position.y = THREE.MathUtils.lerp(this.leftHand.root.position.y, ly + swayY, damp);
    this.leftHand.root.position.z = THREE.MathUtils.lerp(this.leftHand.root.position.z, lz, damp);

    this.rightHand.root.position.x = THREE.MathUtils.lerp(this.rightHand.root.position.x, rx - swayX, damp);
    this.rightHand.root.position.y = THREE.MathUtils.lerp(this.rightHand.root.position.y, ry + swayY, damp);
    this.rightHand.root.position.z = THREE.MathUtils.lerp(this.rightHand.root.position.z, rz, damp);

    // Natural elevated 3/4 lower-right FPS framing showing all 5 slender fingers cleanly
    this.rightHand.root.rotation.x = THREE.MathUtils.lerp(
      this.rightHand.root.rotation.x,
      spellId === 'kon_fox' || spellId === 'crimson_domain' ? 0.78
        : spellId === 'spiral_wind' ? -0.12
          : spellId === 'aegis_armor' ? 0.56
            : 0.48,
      damp,
    );
    this.rightHand.root.rotation.y = THREE.MathUtils.lerp(
      this.rightHand.root.rotation.y,
      isTwoHanded ? -0.42 : -0.52,
      damp,
    );
    this.rightHand.root.rotation.z = THREE.MathUtils.lerp(
      this.rightHand.root.rotation.z,
      spellId === 'azure_wave' ? 0.88 : spellId === 'void_purple' ? 0.34 : 0.22,
      damp,
    );
    this.leftHand.root.rotation.x = THREE.MathUtils.lerp(this.leftHand.root.rotation.x, 0.44, damp);
    this.leftHand.root.rotation.y = THREE.MathUtils.lerp(this.leftHand.root.rotation.y, 0.38, damp);
    this.leftHand.root.rotation.z = THREE.MathUtils.lerp(
      this.leftHand.root.rotation.z,
      spellId === 'azure_wave' ? -0.92 : -0.18,
      damp,
    );

    // Spring-damped anatomical finger poses (or live MediaPipe curls when webcam is active!)
    const targetCurls = getTargetFingerCurls(spellId);
    const livePrimary = liveHands && liveHands.length > 0 && liveHands[0].length >= 21 ? liveHands[0] : null;
    const liveSecondary = liveHands && liveHands.length > 1 && liveHands[1].length >= 21 ? liveHands[1] : null;

    const springFingerHand = (hand: HandRig, lm: HandLandmark[] | null) => {
      const stiffness = 190;
      const damping = 22;
      for (let i = 0; i < 5; i++) {
        let goal = targetCurls[i];
        if (lm) {
          if (i === 0) goal = computeFingerCurlFromLandmarks(lm, 2, 3, 4);
          else if (i === 1) goal = computeFingerCurlFromLandmarks(lm, 5, 6, 8);
          else if (i === 2) goal = computeFingerCurlFromLandmarks(lm, 9, 10, 12);
          else if (i === 3) goal = computeFingerCurlFromLandmarks(lm, 13, 14, 16);
          else goal = computeFingerCurlFromLandmarks(lm, 17, 18, 20);
        }
        const f = hand.fingers[i];
        const force = (goal - f.curl) * stiffness - f.curlVel * damping;
        f.curlVel += force * Math.min(dt, 0.04);
        f.curl = THREE.MathUtils.clamp(f.curl + f.curlVel * Math.min(dt, 0.04), -0.1, 1.55);

        if (i === 0) {
          // Thumb articulates smoothly inward across palm rather than bending straight back
          f.base.rotation.x = -f.curl * 0.22;
          f.mid.rotation.x = -f.curl * 0.28;
          f.tip.rotation.x = -f.curl * 0.24;
          const thumbSpread = -0.35 * f.curl;
          f.spread = THREE.MathUtils.lerp(f.spread, thumbSpread, damp);
          f.base.rotation.z = f.spread;
        } else {
          f.base.rotation.x = -f.curl * 0.56;
          f.mid.rotation.x = -f.curl * 0.68;
          f.tip.rotation.x = -f.curl * 0.52;

          let targetSpread = 0;
          if (spellId === 'crimson_domain' && i === 1) targetSpread = -0.22;
          else if (spellId === 'crimson_domain' && i === 2) targetSpread = 0.2;
          else if (spellId === 'kon_fox' && i === 4) targetSpread = -0.18;
          else if (spellId === 'lightning_blade') targetSpread = (i - 2) * 0.1;
          f.spread = THREE.MathUtils.lerp(f.spread, targetSpread, damp);
          f.base.rotation.z = f.spread;
        }
      }
    };

    springFingerHand(this.rightHand, livePrimary);
    if (isTwoHanded) springFingerHand(this.leftHand, liveSecondary ?? livePrimary);

    // Drive GLB hands AnimationMixer + bone overrides when a real fps_hands.glb is attached
    if (this.glbHands) {
      this.glbHands.update(dt);
      if (this.glbHands.bones.hasAnyBone) {
        const applyBones = (side: 'left' | 'right', lm: HandLandmark[] | null) => {
          const chains = this.glbHands!.bones[side];
          for (let i = 0; i < 5; i++) {
            const chain = chains[i];
            let goal = targetCurls[i];
            if (lm) {
              if (i === 0) goal = computeFingerCurlFromLandmarks(lm, 2, 3, 4);
              else if (i === 1) goal = computeFingerCurlFromLandmarks(lm, 5, 6, 8);
              else if (i === 2) goal = computeFingerCurlFromLandmarks(lm, 9, 10, 12);
              else if (i === 3) goal = computeFingerCurlFromLandmarks(lm, 13, 14, 16);
              else goal = computeFingerCurlFromLandmarks(lm, 17, 18, 20);
            }
            if (chain.proximal) chain.proximal.rotation.x = THREE.MathUtils.lerp(chain.proximal.rotation.x, goal * 0.56, damp);
            if (chain.intermediate) chain.intermediate.rotation.x = THREE.MathUtils.lerp(chain.intermediate.rotation.x, goal * 0.68, damp);
            if (chain.distal) chain.distal.rotation.x = THREE.MathUtils.lerp(chain.distal.rotation.x, goal * 0.52, damp);
          }
        };
        applyBones('right', livePrimary);
        if (isTwoHanded) applyBones('left', liveSecondary ?? livePrimary);
      }
    }

    if (this.glbFighter) {
      this.glbFighter.update(dt);
      if (isCasting || chargeProgress > 0.25) {
        this.glbFighter.playAnimation(['cast', 'attack', 'spell'], true, 0.16);
      } else if (horizSpeed > 0.8) {
        this.glbFighter.playAnimation(['run', 'walk', 'move'], true, 0.18);
      } else {
        this.glbFighter.playAnimation(['idle', 'stand'], true, 0.22);
      }
    }

    // Anchor energy orb cleanly forward of active palm(s)
    if (spellId === 'azure_wave' || spellId === 'spirit_bomb') {
      this.handCoreOrb.position.set(0, -0.16 + castRaise * 0.3, -0.68 + thrustZ);
    } else {
      this.handCoreOrb.position.set(
        this.rightHand.root.position.x - 0.08,
        this.rightHand.root.position.y + 0.12,
        this.rightHand.root.position.z - 0.14,
      );
    }
    this.handCoreHalo.position.copy(this.handCoreOrb.position);
    this.handEnergyRing.position.copy(this.handCoreOrb.position);

    // Third-person stride, arm cast raise & cloth physics
    const moveFactor = Math.min(1, horizSpeed / 7.5);
    const stride = Math.sin(bobAmount * 1.45) * 0.55 * moveFactor;
    this.leftLeg.rotation.x = stride;
    this.rightLeg.rotation.x = -stride;
    this.leftArm.rotation.x = -stride * 0.55 - chargeProgress * 0.65;
    this.rightArm.rotation.x = stride * 0.45 - chargeProgress * 1.15 - (isCasting ? 0.35 : 0);

    const flow = Math.min(0.82, 0.18 + horizSpeed * 0.045);
    for (let i = 0; i < this.capePanels.length; i++) {
      this.capePanels[i].rotation.x = flow + Math.sin(elapsed * 5.0 + i * 1.2) * (0.05 + horizSpeed * 0.012);
    }
    for (let i = 0; i < this.ribbons.length; i++) {
      const side = i === 0 ? -1 : 1;
      this.ribbons[i].rotation.x = flow * 1.25 + Math.cos(elapsed * 5.6 + i) * 0.14;
      this.ribbons[i].rotation.z = side * -(0.18 + Math.sin(elapsed * 3.4 + i) * 0.08);
    }
    this.tpCharacterGroup.rotation.z = THREE.MathUtils.lerp(
      this.tpCharacterGroup.rotation.z,
      isWallRunning ? 0.22 : 0,
      damp,
    );
    const ringMat = this.tpAuraRing.material as THREE.MeshBasicMaterial;
    ringMat.color.setHex(spell.accentHex);
    ringMat.opacity = 0.26 + chargeProgress * 0.34 + (isCasting ? 0.22 : 0);
    this.tpAuraRing.rotation.z += dt * (1.2 + chargeProgress * 4);
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
