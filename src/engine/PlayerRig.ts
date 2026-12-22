import * as THREE from 'three';
import type { HandLandmark, SpellId } from '../types/game';
import { getSpellById } from '../spells/SpellRegistry';
import { computeHandPoseTransform } from '../gestures/HandTracker';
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
  ctx.fillStyle = '#151a28';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const weave = (x + y) % 4 === 0 ? 11 : -7;
      ctx.fillStyle = `rgb(${21 + weave}, ${26 + weave}, ${40 + weave})`;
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

function makeWristRuneArcTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  ctx.translate(size / 2, size / 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.setLineDash([28, 12, 8, 12]);
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 92, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, -94);
    ctx.lineTo(0, -110);
    ctx.stroke();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNaturalSkinTexture(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#edd0bc');
  grad.addColorStop(0.45, '#e2b296');
  grad.addColorStop(1, '#cf9478');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle rosy subsurface warmth over knuckles & dorsal arch
  for (let i = 0; i < 5; i++) {
    const cx = 38 + i * 44;
    const rg = ctx.createRadialGradient(cx, 54, 4, cx, 54, 38);
    rg.addColorStop(0, 'rgba(216, 114, 98, 0.28)');
    rg.addColorStop(1, 'rgba(216, 114, 98, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, size, size);
  }

  // Soft anatomical extensor tendons running toward knuckles
  ctx.strokeStyle = 'rgba(246, 224, 208, 0.22)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(52 + i * 46, 36);
    ctx.quadraticCurveTo(60 + i * 44, 130, 56 + i * 40, 232);
    ctx.stroke();
  }

  // Subtle shadow creases between metacarpals
  ctx.strokeStyle = 'rgba(130, 74, 54, 0.16)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(74 + i * 46, 34);
    ctx.quadraticCurveTo(80 + i * 44, 128, 76 + i * 40, 220);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const bc = document.createElement('canvas');
  bc.width = 128;
  bc.height = 128;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 700; i++) {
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
    bumpScale: 0.0035,
    color: 0xeccbb6,
    roughness: 0.58,
    metalness: 0.0,
    envMapIntensity: 0.28,
    sheen: 0.22,
    sheenColor: new THREE.Color(0xe69578),
    sheenRoughness: 0.78,
    clearcoat: 0.02,
    clearcoatRoughness: 0.88,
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
  tipGlow: THREE.Sprite;
  curl: number;
  curlVel: number;
  spread: number;
}

interface HandRig {
  root: THREE.Group;
  wristArc: THREE.Mesh;
  fingers: FingerRig[];
}

/**
 * Builds a sleek, tapered anatomical palm silhouette via beveled ExtrudeGeometry
 * (eliminating the puffy sphere palm completely) with normalized planar UVs.
 */
function createSculptedPalmGeometry(side: -1 | 1): THREE.BufferGeometry {
  const s = new THREE.Shape();
  // In shape XY space: X = across knuckles (-thumbside -> +pinkyside), Y = wrist (0) -> knuckles (+0.088)
  const wThumb = -side * 0.042;
  const wPinky = side * 0.039;
  const kThumb = -side * 0.048;
  const kIndex = -side * 0.035;
  const kPinky = side * 0.040;

  s.moveTo(wThumb * 0.64, -0.008);
  // Subtle rounded wrist base
  s.quadraticCurveTo(0, -0.015, wPinky * 0.66, -0.006);
  // Tapered hypothenar pinky edge rising cleanly to pinky knuckle
  s.bezierCurveTo(
    wPinky * 0.98, 0.022,
    kPinky * 1.04, 0.056,
    kPinky * 0.96, 0.078,
  );
  // Sloping anatomical knuckle arc (pinky -> ring -> middle -> index)
  s.quadraticCurveTo(side * 0.016, 0.095, kIndex * 0.35, 0.095);
  s.quadraticCurveTo(kIndex * 0.92, 0.094, kIndex, 0.084);
  // Smooth curved thumb-web notch descending to thenar pad
  s.bezierCurveTo(
    kThumb * 1.06, 0.058,
    kThumb * 1.12, 0.028,
    wThumb * 0.92, 0.012,
  );
  s.quadraticCurveTo(wThumb * 0.72, 0.0, wThumb * 0.64, -0.008);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.010,
    bevelEnabled: true,
    bevelThickness: 0.0068,
    bevelSize: 0.0052,
    bevelSegments: 5,
    curveSegments: 16,
  });

  // Rotate flat so shape +Y runs forward (-Z) away from wrist, extrusion thickness sits along Y
  geo.center();
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.002, -0.044);

  // Normalize planar UVs across the sculpted palm so the natural skin texture maps cleanly
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (uv) {
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const pz = pos.getZ(i);
      uv.setXY(i, THREE.MathUtils.clamp((px + 0.056) / 0.112, 0, 1), THREE.MathUtils.clamp((pz + 0.10) / 0.115, 0, 1));
    }
    uv.needsUpdate = true;
  }
  geo.computeVertexNormals();
  return geo;
}

function buildSculptedHand(
  side: -1 | 1,
  skinMat: THREE.Material,
  nailMat: THREE.Material,
  sleeveMat: THREE.Material,
  shirtCuffMat: THREE.Material,
  trimMat: THREE.Material,
  metalMat: THREE.Material,
  wristArcMat: THREE.MeshBasicMaterial,
  glowTex: THREE.Texture,
  disposables: Array<{ dispose: () => void }>,
): HandRig {
  const root = new THREE.Group();

  // Tailored dark anime coat forearm sleeve entering naturally from the bottom corner
  const sleeveGeo = new THREE.CylinderGeometry(0.036, 0.058, 0.46, 20);
  const sleeve = new THREE.Mesh(sleeveGeo, sleeveMat);
  sleeve.rotation.x = Math.PI * 0.47;
  sleeve.scale.set(1.06, 1.0, 0.72);
  sleeve.position.set(0, -0.025, 0.258);
  root.add(sleeve);

  // Layered dark jacket cuff + crisp white inner shirt cuff trim
  const cuffGeo = new THREE.CylinderGeometry(0.037, 0.039, 0.044, 20);
  const cuff = new THREE.Mesh(cuffGeo, sleeveMat);
  cuff.rotation.x = Math.PI * 0.48;
  cuff.scale.set(1.08, 1.0, 0.72);
  cuff.position.set(0, -0.004, 0.050);
  root.add(cuff);

  const shirtGeo = new THREE.CylinderGeometry(0.0335, 0.0345, 0.020, 18);
  const shirt = new THREE.Mesh(shirtGeo, shirtCuffMat);
  shirt.rotation.x = Math.PI * 0.48;
  shirt.scale.set(1.08, 1.0, 0.68);
  shirt.position.set(0, -0.002, 0.024);
  root.add(shirt);

  const claspGeo = new THREE.TorusGeometry(0.0378, 0.0017, 6, 26);
  const clasp = new THREE.Mesh(claspGeo, metalMat);
  clasp.position.set(0, -0.003, 0.032);
  clasp.scale.set(1.08, 0.72, 1.0);
  root.add(clasp);

  const runeBandGeo = new THREE.TorusGeometry(0.0392, 0.0015, 6, 26);
  const runeBand = new THREE.Mesh(runeBandGeo, trimMat);
  runeBand.position.set(0, -0.004, 0.058);
  runeBand.scale.set(1.08, 0.72, 1.0);
  root.add(runeBand);

  // Delicate rotating magic rune arc orbiting the wrist during spell charge
  const wristArcGeo = new THREE.PlaneGeometry(0.165, 0.165);
  const wristArc = new THREE.Mesh(wristArcGeo, wristArcMat);
  wristArc.position.set(0, -0.002, 0.038);
  root.add(wristArc);

  // Smooth tapered wrist tucked seamlessly inside the white shirt cuff
  const wristGeo = new THREE.CylinderGeometry(0.024, 0.026, 0.052, 16);
  const wrist = new THREE.Mesh(wristGeo, skinMat);
  wrist.rotation.x = Math.PI * 0.49;
  wrist.scale.set(1.16, 1.0, 0.56);
  wrist.position.set(0, -0.002, 0.012);
  root.add(wrist);

  // Low-profile beveled ExtrudeGeometry anatomical palm (NO sphere!)
  const palmGeo = createSculptedPalmGeometry(side);
  const palm = new THREE.Mesh(palmGeo, skinMat);
  palm.scale.set(0.88, 0.96, 1.0);
  root.add(palm);

  // Subtle dorsal extensor tendon ridges fanning toward each finger knuckle
  const tendonGeo = new THREE.CapsuleGeometry(0.0032, 0.056, 4, 8);
  const tendonOffsets = [-0.024, -0.007, 0.011, 0.027];
  for (let i = 0; i < 4; i++) {
    const tMesh = new THREE.Mesh(tendonGeo, skinMat);
    tMesh.rotation.x = Math.PI / 2;
    tMesh.rotation.z = side * (i - 1.4) * -0.07;
    tMesh.scale.set(1.0, 1.0, 0.55);
    tMesh.position.set(side * tendonOffsets[i], 0.0105, -0.052);
    root.add(tMesh);
  }

  // Sleek low-profile thenar thumb-base muscle blend (blended into palm edge, not bulbous)
  const thenarGeo = new THREE.CapsuleGeometry(0.0105, 0.026, 6, 12);
  const thenar = new THREE.Mesh(thenarGeo, skinMat);
  thenar.rotation.set(Math.PI / 2, 0, side * 0.42);
  thenar.scale.set(0.95, 1.0, 0.58);
  thenar.position.set(-side * 0.032, -0.002, -0.025);
  root.add(thenar);

  disposables.push(
    sleeveGeo, cuffGeo, shirtGeo, claspGeo, runeBandGeo,
    wristArcGeo, wristGeo, palmGeo, tendonGeo, thenarGeo,
  );

  // 5 well-proportioned fingers (1.0 : 0.72 : 0.55 phalanx ratios) matching palm width cleanly
  const specs = [
    // Thumb (lower, naturally opposed along the curved thumb-web notch)
    { x: -side * 0.039, y: -0.004, z: -0.020, l1: 0.038, l2: 0.029, l3: 0.022, r: 0.0098, yaw: side * 0.62 },
    // Index
    { x: -side * 0.027, y: 0.004, z: -0.090, l1: 0.048, l2: 0.035, l3: 0.026, r: 0.0088, yaw: side * 0.05 },
    // Middle
    { x: -side * 0.008, y: 0.006, z: -0.095, l1: 0.054, l2: 0.039, l3: 0.030, r: 0.0091, yaw: 0.0 },
    // Ring
    { x: side * 0.011, y: 0.004, z: -0.090, l1: 0.049, l2: 0.035, l3: 0.027, r: 0.0086, yaw: -side * 0.04 },
    // Pinky
    { x: side * 0.028, y: 0.001, z: -0.080, l1: 0.038, l2: 0.027, l3: 0.021, r: 0.0076, yaw: -side * 0.09 },
  ];

  const fingers: FingerRig[] = specs.map((sp) => {
    const base = new THREE.Group();
    base.position.set(sp.x, sp.y, sp.z);
    base.rotation.y = sp.yaw;

    const kn1Geo = new THREE.SphereGeometry(sp.r * 0.94, 12, 10);
    const kn1 = new THREE.Mesh(kn1Geo, skinMat);
    kn1.scale.set(0.94, 0.80, 1.02);
    base.add(kn1);

    const s1Geo = new THREE.CylinderGeometry(sp.r * 0.80, sp.r * 0.94, sp.l1, 14);
    const s1 = new THREE.Mesh(s1Geo, skinMat);
    s1.rotation.x = -Math.PI / 2;
    s1.scale.set(0.94, 1.0, 0.82);
    s1.position.z = -sp.l1 * 0.5;
    base.add(s1);

    const mid = new THREE.Group();
    mid.position.z = -sp.l1;

    const kn2Geo = new THREE.SphereGeometry(sp.r * 0.81, 10, 10);
    const kn2 = new THREE.Mesh(kn2Geo, skinMat);
    kn2.scale.set(0.93, 0.80, 1.0);
    mid.add(kn2);

    const s2Geo = new THREE.CylinderGeometry(sp.r * 0.70, sp.r * 0.81, sp.l2, 14);
    const s2 = new THREE.Mesh(s2Geo, skinMat);
    s2.rotation.x = -Math.PI / 2;
    s2.scale.set(0.93, 1.0, 0.82);
    s2.position.z = -sp.l2 * 0.5;
    mid.add(s2);

    const tip = new THREE.Group();
    tip.position.z = -sp.l2;

    const kn3Geo = new THREE.SphereGeometry(sp.r * 0.70, 10, 8);
    tip.add(new THREE.Mesh(kn3Geo, skinMat));

    const s3Geo = new THREE.CylinderGeometry(sp.r * 0.52, sp.r * 0.70, sp.l3, 12);
    const s3 = new THREE.Mesh(s3Geo, skinMat);
    s3.rotation.x = -Math.PI / 2;
    s3.scale.set(0.92, 1.0, 0.78);
    s3.position.z = -sp.l3 * 0.5;
    tip.add(s3);

    const padGeo = new THREE.SphereGeometry(sp.r * 0.54, 10, 8);
    const pad = new THREE.Mesh(padGeo, skinMat);
    pad.scale.set(0.92, 0.74, 1.16);
    pad.position.z = -sp.l3;
    tip.add(pad);

    // Sleek almond-shaped fingernail seated on the dorsal tip
    const nailGeo = new THREE.SphereGeometry(sp.r * 0.44, 10, 8);
    const nail = new THREE.Mesh(nailGeo, nailMat);
    nail.scale.set(0.84, 0.22, 1.48);
    nail.position.set(0, sp.r * 0.44, -sp.l3 * 0.82);
    tip.add(nail);

    // Subtle fingertip spell-charge spark sprite (clamped low so bloom never clips)
    const tipGlowMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const tipGlow = new THREE.Sprite(tipGlowMat);
    tipGlow.position.set(0, 0, -sp.l3 - 0.008);
    tipGlow.scale.setScalar(0.042);
    tip.add(tipGlow);

    mid.add(tip);
    base.add(mid);
    root.add(base);
    disposables.push(kn1Geo, s1Geo, kn2Geo, s2Geo, kn3Geo, s3Geo, padGeo, nailGeo, tipGlowMat);

    return { base, mid, tip, tipGlow, curl: 0.2, curlVel: 0, spread: 0 };
  });

  return { root, wristArc, fingers };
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
 * 1) Sculpted beveled-ExtrudeGeometry anatomical PBR 3D First-Person hands with spring-interpolated
 *    12 hand-sign poses, fingertip charge sparks, orbiting wrist rune arcs, AND live 1:1 MediaPipe
 *    wrist/palm/finger mirroring (plus hot-swap support for real rigged `/models/fps_hands.glb`).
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
  private readonly wristArcMat: THREE.MeshBasicMaterial;

  private readonly capePanels: THREE.Mesh[] = [];
  private readonly ribbons: THREE.Mesh[] = [];
  private readonly scarfTails: THREE.Mesh[] = [];
  private readonly scarfTrailMats: THREE.MeshBasicMaterial[] = [];
  private readonly tpBody: THREE.Group;
  private readonly tpTorso: THREE.Group;
  private readonly tpHead: THREE.Group;
  private readonly leftArm: THREE.Group;
  private readonly leftElbow: THREE.Group;
  private readonly rightArm: THREE.Group;
  private readonly rightElbow: THREE.Group;
  private readonly leftLeg: THREE.Group;
  private readonly leftKnee: THREE.Group;
  private readonly rightLeg: THREE.Group;
  private readonly rightKnee: THREE.Group;
  private readonly tpAuraRing: THREE.Mesh;
  private readonly trimMat: THREE.MeshStandardMaterial;
  private glbHands: LoadedModelRig | null = null;
  private glbFighter: LoadedModelRig | null = null;
  private poseBlend = 0;
  private readonly fallbackTpParts: THREE.Object3D[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(castShadow: boolean) {
    const fabricTex = makeFabricTexture();
    const skinMat = makeSkinMat();
    const nailMat = new THREE.MeshPhysicalMaterial({
      color: 0xf1d6cb,
      roughness: 0.24,
      metalness: 0.02,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
    });
    const sleeveMat = new THREE.MeshStandardMaterial({
      map: fabricTex.map,
      bumpMap: fabricTex.bumpMap,
      bumpScale: 0.015,
      color: 0x1c2234,
      roughness: 0.84,
      metalness: 0.06,
    });
    const shirtCuffMat = new THREE.MeshStandardMaterial({
      color: 0xe6e8f0,
      roughness: 0.72,
      metalness: 0.02,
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
      roughness: 0.30,
      metalness: 0.84,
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
    const wristArcTex = makeWristRuneArcTexture();
    this.wristArcMat = new THREE.MeshBasicMaterial({
      map: wristArcTex,
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.disposables.push(
      fabricTex.map, fabricTex.bumpMap, skinMat, nailMat,
      sleeveMat, shirtCuffMat, cloakMat, armorMetalMat, leatherMat,
      this.trimMat, bootMat, glowTex, wristArcTex, this.wristArcMat,
    );

    // Subtle cool anime rim light dedicated to sculpted hand readability
    this.handRimLight = new THREE.DirectionalLight(0xa5d8ff, 0.58);
    this.handRimLight.position.set(-1.5, 2.0, -1.2);
    this.fpHandsGroup.add(this.handRimLight);

    // 1) First-Person Sculpted Realistic Hands
    this.leftHand = buildSculptedHand(
      -1, skinMat, nailMat, sleeveMat, shirtCuffMat, this.trimMat, armorMetalMat, this.wristArcMat, glowTex, this.disposables,
    );
    this.rightHand = buildSculptedHand(
      1, skinMat, nailMat, sleeveMat, shirtCuffMat, this.trimMat, armorMetalMat, this.wristArcMat, glowTex, this.disposables,
    );
    this.fpHandsGroup.add(this.leftHand.root, this.rightHand.root);
    this.leftHand.root.position.set(-0.34, -0.34, -0.58);
    this.rightHand.root.position.set(0.24, -0.22, -0.52);

    // Restrained non-blinding energy core orb + soft halo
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

    // Forward-offset clamped hand spell-charge light
    this.auraLight = new THREE.PointLight(0x38bdf8, 0, 6.5);
    this.auraLight.position.set(0.16, -0.1, -0.96);
    this.fpHandsGroup.add(this.auraLight);
    this.disposables.push(orbGeo, orbMat, haloMat, hRingGeo, hRingMat);

    // 2) Third-Person Sleek Articulated Anime Fighter (2-segment elbows/knees, layered hair, coat tails & scarf!)
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x10131e,
      roughness: 0.56,
      metalness: 0.22,
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
    const scarfMat = new THREE.MeshStandardMaterial({
      color: 0x8b1d35,
      roughness: 0.85,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    this.disposables.push(hairMat, eyeMat, scarfMat);

    this.tpBody = new THREE.Group();
    this.tpBody.position.y = 0.92;
    this.tpCharacterGroup.add(this.tpBody);

    // Sculpted waist/hip pelvis
    const pelvisGeo = new THREE.CylinderGeometry(0.145, 0.132, 0.18, 14);
    const pelvis = new THREE.Mesh(pelvisGeo, bootMat);
    pelvis.scale.set(1.12, 1.0, 0.78);
    pelvis.position.y = 0;
    this.tpBody.add(pelvis);

    const beltGeo = new THREE.TorusGeometry(0.168, 0.022, 8, 22);
    const belt = new THREE.Mesh(beltGeo, leatherMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.08;
    belt.scale.set(1.06, 0.82, 1);
    this.tpBody.add(belt);

    const buckleGeo = new THREE.BoxGeometry(0.068, 0.044, 0.025);
    const buckle = new THREE.Mesh(buckleGeo, armorMetalMat);
    buckle.position.set(0, 0.08, -0.14);
    this.tpBody.add(buckle);

    const pouchGeo = new THREE.CapsuleGeometry(0.038, 0.05, 6, 10);
    const pouch = new THREE.Mesh(pouchGeo, leatherMat);
    pouch.position.set(0.18, 0.02, 0.04);
    this.tpBody.add(pouch);

    // Waist-hinged athletic tapered torso
    this.tpTorso = new THREE.Group();
    this.tpTorso.position.y = 0.09;
    this.tpBody.add(this.tpTorso);

    // Tapered athletic chest + ribcage silhouette (broader shoulders -> narrow waist)
    const waistGeo = new THREE.CylinderGeometry(0.175, 0.132, 0.28, 14);
    const waist = new THREE.Mesh(waistGeo, cloakMat);
    waist.scale.set(1.06, 1.0, 0.68);
    waist.position.y = 0.14;
    waist.castShadow = castShadow;
    this.tpTorso.add(waist);

    const chestGeo = new THREE.CylinderGeometry(0.225, 0.175, 0.30, 14);
    const chest = new THREE.Mesh(chestGeo, cloakMat);
    chest.scale.set(1.08, 1.0, 0.7);
    chest.position.y = 0.40;
    chest.castShadow = castShadow;
    this.tpTorso.add(chest);

    // Structured high anime collar wrapping neck + glowing lapel trim
    const collarGeo = new THREE.CylinderGeometry(0.135, 0.125, 0.14, 14, 1, true, Math.PI * 0.22, Math.PI * 1.56);
    const collarMat = new THREE.MeshStandardMaterial({
      color: 0x1e2438,
      roughness: 0.72,
      metalness: 0.12,
      side: THREE.DoubleSide,
    });
    const collar = new THREE.Mesh(collarGeo, collarMat);
    collar.position.set(0, 0.56, 0.01);
    this.tpTorso.add(collar);

    const lapelGeo = new THREE.BoxGeometry(0.026, 0.36, 0.024);
    for (const sx of [-1, 1]) {
      const lapel = new THREE.Mesh(lapelGeo, this.trimMat);
      lapel.position.set(sx * 0.08, 0.38, -0.145);
      lapel.rotation.z = sx * -0.18;
      this.tpTorso.add(lapel);
    }

    // Subtle metallic spine crest with thin glowing core
    const sigilGeo = new THREE.OctahedronGeometry(0.042, 0);
    const sigil = new THREE.Mesh(sigilGeo, this.trimMat);
    sigil.scale.set(0.68, 1.55, 0.22);
    sigil.position.set(0, 0.36, 0.152);
    this.tpTorso.add(sigil);

    // Diagonal combat harness sash
    const sashGeo = new THREE.TorusGeometry(0.205, 0.018, 6, 20);
    const sash = new THREE.Mesh(sashGeo, leatherMat);
    sash.position.set(0, 0.30, 0);
    sash.rotation.set(0.18, 0.2, 0.72);
    sash.scale.set(1.04, 1.18, 0.72);
    this.tpTorso.add(sash);

    // Tailored athletic shoulder pauldrons angled gently down
    const pauldronGeo = new THREE.SphereGeometry(0.095, 14, 12);
    const pauldronTrimGeo = new THREE.TorusGeometry(0.082, 0.009, 8, 18);
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(pauldronGeo, sleeveMat);
      p.scale.set(1.02, 0.68, 0.94);
      p.position.set(sx * 0.228, 0.485, 0);
      p.rotation.z = sx * -0.22;
      p.castShadow = castShadow;
      this.tpTorso.add(p);

      const trim = new THREE.Mesh(pauldronTrimGeo, armorMetalMat);
      trim.position.set(sx * 0.232, 0.46, 0);
      trim.rotation.set(Math.PI / 2, sx * 0.38, 0);
      this.tpTorso.add(trim);
    }

    // Crimped crimson neck scarf + twin flowing scarf tails!
    const scarfRingGeo = new THREE.TorusGeometry(0.112, 0.036, 8, 18);
    const scarfRing = new THREE.Mesh(scarfRingGeo, scarfMat);
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.set(0, 0.545, 0);
    this.tpTorso.add(scarfRing);

    const scarfTailGeo = new THREE.PlaneGeometry(0.072, 0.82, 2, 4);
    scarfTailGeo.translate(0, -0.41, 0);
    const trailGeo = new THREE.PlaneGeometry(0.056, 0.92, 1, 2);
    trailGeo.translate(0, -0.84, 0.01);
    for (const sx of [-1, 1]) {
      const tail = new THREE.Mesh(scarfTailGeo, scarfMat);
      tail.position.set(sx * 0.048, 0.535, 0.145);
      tail.rotation.z = sx * 0.14;
      const trailMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const trail = new THREE.Mesh(trailGeo, trailMat);
      tail.add(trail);
      this.scarfTrailMats.push(trailMat);
      this.disposables.push(trailMat);
      this.tpTorso.add(tail);
      this.scarfTails.push(tail);
    }
    this.disposables.push(trailGeo);

    // Articulated Head + neck + sculpted jawline + layered swept anime hair + glowing eyes!
    this.tpHead = new THREE.Group();
    this.tpHead.position.y = 0.58;
    this.tpTorso.add(this.tpHead);

    const neckGeo = new THREE.CylinderGeometry(0.056, 0.068, 0.12, 12);
    const neck = new THREE.Mesh(neckGeo, skinMat);
    neck.position.y = 0.03;
    this.tpHead.add(neck);

    const headGeo = new THREE.SphereGeometry(0.118, 18, 16);
    const head = new THREE.Mesh(headGeo, skinMat);
    head.scale.set(0.88, 1.06, 0.94);
    head.position.y = 0.165;
    head.castShadow = castShadow;
    this.tpHead.add(head);

    // Subtle glowing anime eyes facing -Z (forward direction of character!)
    const eyeGeo = new THREE.BoxGeometry(0.032, 0.015, 0.012);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(sx * 0.042, 0.165, -0.106);
      eye.rotation.z = sx * 0.12;
      this.tpHead.add(eye);
    }

    // Layered swept anime hair silhouette (crown cap + sweeping back & side spikes!)
    const hairCapGeo = new THREE.SphereGeometry(0.132, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65);
    const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
    hairCap.scale.set(0.96, 1.06, 1.05);
    hairCap.rotation.x = 0.28;
    hairCap.position.set(0, 0.185, 0.018);
    hairCap.castShadow = castShadow;
    this.tpHead.add(hairCap);

    const spikeGeo = new THREE.ConeGeometry(0.052, 0.19, 6);
    const spikeConfigs: Array<[number, number, number, number, number, number, number]> = [
      [0, 0.255, 0.08, -0.95, 0, 0, 1.1],
      [-0.075, 0.235, 0.075, -0.82, 0, 0.48, 0.96],
      [0.075, 0.235, 0.075, -0.82, 0, -0.48, 0.96],
      [-0.095, 0.19, 0.03, -0.35, 0, 0.92, 0.84],
      [0.095, 0.19, 0.03, -0.35, 0, -0.92, 0.84],
      [0, 0.19, 0.12, -1.45, 0, 0, 1.15],
      [-0.04, 0.245, -0.095, 0.95, 0, 0.25, 0.72], // swept front bangs
      [0.045, 0.24, -0.095, 0.92, 0, -0.28, 0.68],
    ];
    for (const [sx, sy, sz, rx, ry, rz, sc] of spikeConfigs) {
      const sp = new THREE.Mesh(spikeGeo, hairMat);
      sp.position.set(sx, sy, sz);
      sp.rotation.set(rx, ry, rz);
      sp.scale.setScalar(sc);
      this.tpHead.add(sp);
    }

    // 2-Segment Articulated Arms (shoulder -> upper arm -> elbow hinge -> forearm + bracer + hand!)
    const buildArticulatedArm = (sx: -1 | 1): { arm: THREE.Group; elbow: THREE.Group } => {
      const arm = new THREE.Group();
      arm.position.set(sx * 0.26, 0.47, 0);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.21, 6, 12), sleeveMat);
      upper.position.y = -0.13;
      upper.castShadow = castShadow;
      arm.add(upper);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.265, 0);
      const eJoint = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), sleeveMat);
      elbow.add(eJoint);

      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.043, 0.20, 6, 12), sleeveMat);
      forearm.position.set(0, -0.125, 0);
      forearm.castShadow = castShadow;
      elbow.add(forearm);

      const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.049, 0.044, 0.135, 12), armorMetalMat);
      bracer.position.set(0, -0.145, 0);
      elbow.add(bracer);

      const fist = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), skinMat);
      fist.scale.set(0.88, 1.15, 0.78);
      fist.position.set(0, -0.26, 0);
      elbow.add(fist);

      arm.add(elbow);
      return { arm, elbow };
    };
    const lArm = buildArticulatedArm(-1);
    const rArm = buildArticulatedArm(1);
    this.leftArm = lArm.arm;
    this.leftElbow = lArm.elbow;
    this.rightArm = rArm.arm;
    this.rightElbow = rArm.elbow;
    this.tpTorso.add(this.leftArm, this.rightArm);

    // 2-Segment Articulated Legs (hip -> thigh -> knee hinge + armor guard -> shin -> sculpted boot!)
    const buildArticulatedLeg = (sx: -1 | 1): { leg: THREE.Group; knee: THREE.Group } => {
      const leg = new THREE.Group();
      leg.position.set(sx * 0.105, -0.05, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.30, 6, 12), cloakMat);
      thigh.position.y = -0.20;
      thigh.castShadow = castShadow;
      leg.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.40, 0);
      const kGuard = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.11, 0.09), armorMetalMat);
      kGuard.position.set(0, 0, -0.025);
      knee.add(kGuard);

      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.30, 6, 12), bootMat);
      shin.position.y = -0.20;
      shin.castShadow = castShadow;
      knee.add(shin);

      const bootCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.058, 0.055, 10), armorMetalMat);
      bootCuff.position.y = -0.09;
      knee.add(bootCuff);

      const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.125, 6, 10), bootMat);
      boot.rotation.x = Math.PI / 2;
      boot.scale.set(0.95, 1.0, 0.82);
      boot.position.set(0, -0.40, -0.055);
      knee.add(boot);

      leg.add(knee);
      return { leg, knee };
    };
    const lLeg = buildArticulatedLeg(-1);
    const rLeg = buildArticulatedLeg(1);
    this.leftLeg = lLeg.leg;
    this.leftKnee = lLeg.knee;
    this.rightLeg = rLeg.leg;
    this.rightKnee = rLeg.knee;
    this.tpBody.add(this.leftLeg, this.rightLeg);

    // 5 tapered flowing anime coat tails fanning organically behind the waist
    const panelShape = new THREE.Shape();
    panelShape.moveTo(-0.085, 0);
    panelShape.lineTo(0.085, 0);
    panelShape.lineTo(0.135, -0.78);
    panelShape.lineTo(0.02, -0.86);
    panelShape.lineTo(-0.12, -0.74);
    panelShape.closePath();
    const panelGeo = new THREE.ShapeGeometry(panelShape, 4);
    const panelMat = new THREE.MeshStandardMaterial({
      map: fabricTex.map,
      bumpMap: fabricTex.bumpMap,
      color: 0x241e3c,
      roughness: 0.78,
      metalness: 0.12,
      side: THREE.DoubleSide,
    });
    for (let i = -2; i <= 2; i++) {
      const panel = new THREE.Mesh(panelGeo, panelMat);
      const angle = i * 0.28;
      panel.position.set(Math.sin(angle) * 0.18, 0.06, Math.cos(angle) * 0.145);
      panel.rotation.y = angle;
      panel.rotation.x = -0.22;
      this.tpBody.add(panel);
      this.capePanels.push(panel);
    }

    const ribbonGeo = new THREE.PlaneGeometry(0.016, 0.68, 1, 3);
    ribbonGeo.translate(0, -0.34, 0);
    for (const side of [-1, 1]) {
      const ribbon = new THREE.Mesh(ribbonGeo, scarfMat);
      ribbon.position.set(side * 0.145, 0.45, 0.16);
      ribbon.rotation.z = side * 0.06;
      this.tpTorso.add(ribbon);
      this.ribbons.push(ribbon);
    }

    const ringGeo = new THREE.RingGeometry(0.7, 0.84, 42);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.tpAuraRing = new THREE.Mesh(ringGeo, ringMat);
    this.tpAuraRing.position.y = 0.04;
    this.tpCharacterGroup.add(this.tpAuraRing);

    this.disposables.push(
      pelvisGeo, beltGeo, buckleGeo, pouchGeo, waistGeo, chestGeo, collarGeo, collarMat,
      lapelGeo, sigilGeo, sashGeo, pauldronGeo, pauldronTrimGeo, scarfRingGeo, scarfTailGeo,
      neckGeo, headGeo, eyeGeo, hairCapGeo, spikeGeo, panelGeo, panelMat, ribbonGeo, ringGeo, ringMat,
    );
    for (const child of this.tpCharacterGroup.children) {
      if (child !== this.tpAuraRing) this.fallbackTpParts.push(child);
    }
  }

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
    isHandPosing = true,
    stormWind = 0,
    skyRiseAmount = 0,
  ): void {
    const spell = getSpellById(spellId);
    const damp = 1 - Math.exp(-12 * dt);

    const hasLive = Boolean(liveHands && liveHands.length > 0 && liveHands[0].length >= 21);
    const targetPoseBlend = isHandPosing || chargeProgress > 0.04 || isCasting || hasLive ? 1 : 0;
    this.poseBlend = THREE.MathUtils.lerp(this.poseBlend, targetPoseBlend, 1 - Math.exp(-(targetPoseBlend > this.poseBlend ? 10 : 3.2) * dt));
    const pb = this.poseBlend;

    // Subtle rim light color shifts with active spell
    this.handRimLight.color.setHex(spell.accentHex).lerp(new THREE.Color(0xc8e4ff), 0.55);

    this.trimMat.emissive.setHex(spell.accentHex);
    this.trimMat.emissiveIntensity = 0.25 + pb * 0.45 + chargeProgress * 1.1 + (isCasting ? 0.85 : 0);

    // Delicate wrist rune arc rests gently when idle and blooms during seal/charge/cast
    this.wristArcMat.color.setHex(spell.accentHex);
    const wristArcOpacity = Math.min(0.72, pb * 0.24 + chargeProgress * 0.65 + (isCasting ? 0.45 : 0));
    this.wristArcMat.opacity = wristArcOpacity;
    this.rightHand.wristArc.rotation.z = elapsed * (1.2 + pb * 1.2);
    this.leftHand.wristArc.rotation.z = -elapsed * (1.2 + pb * 1.2);
    this.rightHand.wristArc.scale.setScalar(0.84 + chargeProgress * 0.28);
    this.leftHand.wristArc.scale.setScalar(0.84 + chargeProgress * 0.28);

    // Restrained non-clipping orb/halo levels
    const orbMat = this.handCoreOrb.material as THREE.MeshBasicMaterial;
    orbMat.color.setHex(spell.accentHex);
    const coreVis = Math.min(1, chargeProgress * 0.95 + (isCasting ? 0.5 : pb * 0.14));
    orbMat.opacity = coreVis * 0.48;
    this.handCoreOrb.scale.setScalar(0.45 + chargeProgress * 0.72 + (isCasting ? 0.22 : 0));

    const haloMat = this.handCoreHalo.material as THREE.SpriteMaterial;
    haloMat.color.setHex(spell.accentHex);
    haloMat.opacity = coreVis * 0.30;
    this.handCoreHalo.scale.setScalar(0.28 + chargeProgress * 0.40 + (isCasting ? 0.20 : 0));

    const hRingMat = this.handEnergyRing.material as THREE.MeshBasicMaterial;
    hRingMat.color.setHex(spell.secondaryHex);
    const ringVis = chargeProgress * 0.52 + (isCasting ? 0.32 : 0.0);
    hRingMat.opacity = Math.min(0.52, ringVis);
    this.handEnergyRing.visible = ringVis > 0.02;
    this.handEnergyRing.rotation.z = elapsed * 2.6;
    this.handEnergyRing.rotation.x = Math.sin(elapsed * 2.0) * 0.45;
    this.handEnergyRing.scale.setScalar(0.52 + chargeProgress * 0.55);

    this.auraLight.color.setHex(spell.accentHex);
    this.auraLight.intensity = Math.min(1.65, coreVis * 1.65);

    const swayX = Math.sin(elapsed * 1.9) * 0.006 + Math.cos(bobAmount * 0.9) * 0.008;
    const swayY = Math.cos(elapsed * 1.9) * 0.008 + Math.abs(Math.sin(bobAmount * 0.9)) * 0.011;
    const castRaise = chargeProgress * 0.11 + (isCasting ? 0.08 : 0);
    const thrustZ = isCasting ? -0.12 : -chargeProgress * 0.04;

    const livePrimary = liveHands && liveHands.length > 0 && liveHands[0].length >= 21 ? liveHands[0] : null;
    const liveSecondary = liveHands && liveHands.length > 1 && liveHands[1].length >= 21 ? liveHands[1] : null;
    const livePoseR = livePrimary ? computeHandPoseTransform(livePrimary) : null;
    const livePoseL = liveSecondary ? computeHandPoseTransform(liveSecondary) : null;

    const isTwoHanded =
      pb > 0.15 &&
      (spellId === 'azure_wave' ||
        spellId === 'shadow_hounds' ||
        spellId === 'spirit_bomb' ||
        spellId === 'shadow_clones' ||
        Boolean(liveSecondary));
    this.leftHand.root.visible = !this.glbHands && isTwoHanded;
    this.rightHand.root.visible = !this.glbHands;

    let lx = -0.32; let ly = -0.32; let lz = -0.56;
    let rx = 0.27; let ry = -0.26; let rz = -0.52;

    if (isTwoHanded) {
      lx = -0.14 - (1 - chargeProgress) * 0.055;
      ly = spellId === 'spirit_bomb' ? -0.12 + castRaise * 0.55 : -0.18 + castRaise * 0.28;
      lz = -0.56 + thrustZ;
      rx = 0.14 + (1 - chargeProgress) * 0.055;
      ry = ly;
      rz = -0.56 + thrustZ;
    } else {
      const targetRx = spellId === 'kon_fox' || spellId === 'crimson_domain' ? 0.24 : 0.25;
      const targetRy = (spellId === 'kon_fox' || spellId === 'crimson_domain' ? -0.21 : -0.22) + castRaise * 0.4;
      const targetRz = (spellId === 'kon_fox' || spellId === 'crimson_domain' ? -0.47 : -0.51) + thrustZ;
      // Blend calmly between natural relaxed resting hand corner and raised casting stance
      rx = THREE.MathUtils.lerp(0.27, targetRx, pb);
      ry = THREE.MathUtils.lerp(-0.265 + Math.sin(elapsed * 1.4) * 0.008, targetRy, pb);
      rz = THREE.MathUtils.lerp(-0.525, targetRz, pb);
    }

    // 1:1 live webcam wrist position mirroring (when camera hand tracking is active)
    if (livePoseR) {
      rx += livePoseR.offsetX;
      ry += livePoseR.offsetY;
      rz += livePoseR.offsetZ;
    }
    if (livePoseL) {
      lx += livePoseL.offsetX * 0.85;
      ly += livePoseL.offsetY;
      lz += livePoseL.offsetZ;
    }

    this.leftHand.root.position.x = THREE.MathUtils.lerp(this.leftHand.root.position.x, lx + swayX, damp);
    this.leftHand.root.position.y = THREE.MathUtils.lerp(this.leftHand.root.position.y, ly + swayY, damp);
    this.leftHand.root.position.z = THREE.MathUtils.lerp(this.leftHand.root.position.z, lz, damp);

    this.rightHand.root.position.x = THREE.MathUtils.lerp(this.rightHand.root.position.x, rx - swayX, damp);
    this.rightHand.root.position.y = THREE.MathUtils.lerp(this.rightHand.root.position.y, ry + swayY, damp);
    this.rightHand.root.position.z = THREE.MathUtils.lerp(this.rightHand.root.position.z, rz, damp);

    // Blend smoothly between natural relaxed resting wrist orientation and spell seal pose
    const sealRx = spellId === 'kon_fox' || spellId === 'crimson_domain' ? 0.78
      : spellId === 'spiral_wind' ? -0.12
        : spellId === 'aegis_armor' ? 0.56
          : 0.48;
    const sealRy = isTwoHanded ? -0.42 : -0.52;
    const sealRz = spellId === 'azure_wave' ? 0.88 : spellId === 'void_purple' ? 0.34 : 0.22;
    const idleRx = 0.16 + Math.sin(elapsed * 1.25) * 0.03 + Math.min(0.12, horizSpeed * 0.008);
    const idleRy = -0.42 + Math.cos(elapsed * 0.95) * 0.035;
    const idleRz = 0.08 + Math.sin(elapsed * 1.55) * 0.025;
    const baseRx = THREE.MathUtils.lerp(idleRx, sealRx, pb);
    const baseRy = THREE.MathUtils.lerp(idleRy, sealRy, pb);
    const baseRz = THREE.MathUtils.lerp(idleRz, sealRz, pb);

    this.rightHand.root.rotation.x = THREE.MathUtils.lerp(
      this.rightHand.root.rotation.x,
      baseRx + (livePoseR ? livePoseR.pitch * 0.65 : 0),
      damp,
    );
    this.rightHand.root.rotation.y = THREE.MathUtils.lerp(
      this.rightHand.root.rotation.y,
      baseRy + (livePoseR ? livePoseR.yaw * 0.75 : 0),
      damp,
    );
    this.rightHand.root.rotation.z = THREE.MathUtils.lerp(
      this.rightHand.root.rotation.z,
      baseRz + (livePoseR ? livePoseR.roll * 0.8 : 0),
      damp,
    );
    this.leftHand.root.rotation.x = THREE.MathUtils.lerp(
      this.leftHand.root.rotation.x,
      0.44 + (livePoseL ? livePoseL.pitch * 0.65 : 0),
      damp,
    );
    this.leftHand.root.rotation.y = THREE.MathUtils.lerp(
      this.leftHand.root.rotation.y,
      0.38 + (livePoseL ? livePoseL.yaw * 0.75 : 0),
      damp,
    );
    this.leftHand.root.rotation.z = THREE.MathUtils.lerp(
      this.leftHand.root.rotation.z,
      (spellId === 'azure_wave' ? -0.92 : -0.18) + (livePoseL ? livePoseL.roll * 0.8 : 0),
      damp,
    );

    // Spring-damped anatomical finger curls: smoothly blend natural resting hand -> active spell seal
    const sealCurls = getTargetFingerCurls(spellId);
    const relaxedCurls: [number, number, number, number, number] = [0.36, 0.32, 0.42, 0.52, 0.6];
    const targetCurls: [number, number, number, number, number] = [
      THREE.MathUtils.lerp(relaxedCurls[0] + Math.sin(elapsed * 1.5) * 0.03, sealCurls[0], pb),
      THREE.MathUtils.lerp(relaxedCurls[1] + Math.sin(elapsed * 1.3 + 0.4) * 0.03, sealCurls[1], pb),
      THREE.MathUtils.lerp(relaxedCurls[2] + Math.sin(elapsed * 1.3 + 0.9) * 0.035, sealCurls[2], pb),
      THREE.MathUtils.lerp(relaxedCurls[3] + Math.sin(elapsed * 1.3 + 1.4) * 0.035, sealCurls[3], pb),
      THREE.MathUtils.lerp(relaxedCurls[4] + Math.sin(elapsed * 1.3 + 1.9) * 0.04, sealCurls[4], pb),
    ];
    const dashGlow = horizSpeed > 11 ? Math.min(0.45, (horizSpeed - 11) * 0.04) : 0;
    const tipGlowOpacity = Math.min(0.65, chargeProgress * 0.52 + (isCasting ? 0.34 : pb * 0.12) + dashGlow);

    const springFingerHand = (hand: HandRig, lm: HandLandmark[] | null) => {
      // Fluid organic human spring wave: index leads gracefully, pinky trails softly
      const fingerStiff = [122, 162, 148, 134, 118];
      const fingerDamp = [18.5, 20.5, 19.5, 18.5, 17.5];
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
        const force = (goal - f.curl) * fingerStiff[i] - f.curlVel * fingerDamp[i];
        f.curlVel += force * Math.min(dt, 0.04);
        f.curl = THREE.MathUtils.clamp(f.curl + f.curlVel * Math.min(dt, 0.04), -0.1, 1.55);

        const tgMat = f.tipGlow.material as THREE.SpriteMaterial;
        tgMat.color.setHex(spell.accentHex);
        tgMat.opacity = f.curl < 0.55 ? tipGlowOpacity : tipGlowOpacity * 0.35;

        if (i === 0) {
          f.base.rotation.x = -f.curl * (0.14 + pb * 0.08);
          f.mid.rotation.x = -f.curl * (0.18 + pb * 0.1);
          f.tip.rotation.x = -f.curl * (0.16 + pb * 0.08);
          const thumbSpread = THREE.MathUtils.lerp(0.18, -0.35 * f.curl, pb);
          f.spread = THREE.MathUtils.lerp(f.spread, thumbSpread, damp);
          f.base.rotation.z = f.spread;
        } else {
          f.base.rotation.x = -f.curl * 0.56;
          f.mid.rotation.x = -f.curl * 0.68;
          f.tip.rotation.x = -f.curl * 0.52;

          let targetSpread = 0;
          if (pb > 0.2) {
            if (spellId === 'crimson_domain' && i === 1) targetSpread = -0.22 * pb;
            else if (spellId === 'crimson_domain' && i === 2) targetSpread = 0.2 * pb;
            else if (spellId === 'kon_fox' && i === 4) targetSpread = -0.18 * pb;
            else if (spellId === 'lightning_blade') targetSpread = (i - 2) * 0.1 * pb;
          } else {
            targetSpread = (i - 2.3) * 0.035;
          }
          f.spread = THREE.MathUtils.lerp(f.spread, targetSpread, damp);
          f.base.rotation.z = f.spread;
        }
      }
    };

    springFingerHand(this.rightHand, livePrimary);
    if (isTwoHanded) springFingerHand(this.leftHand, liveSecondary ?? livePrimary);

    // Drive GLB hands AnimationMixer + wrist/finger bone overrides when fps_hands.glb is loaded
    if (this.glbHands) {
      this.glbHands.update(dt);
      if (this.glbHands.bones.hasAnyBone) {
        const applyBones = (
          side: 'left' | 'right',
          lm: HandLandmark[] | null,
          pose: ReturnType<typeof computeHandPoseTransform> | null,
        ) => {
          const wristBone = this.glbHands!.bones.wrists[side];
          if (wristBone && pose) {
            wristBone.rotation.x = THREE.MathUtils.lerp(wristBone.rotation.x, pose.pitch * 0.65, damp);
            wristBone.rotation.y = THREE.MathUtils.lerp(wristBone.rotation.y, pose.yaw * 0.75, damp);
            wristBone.rotation.z = THREE.MathUtils.lerp(wristBone.rotation.z, pose.roll * 0.8, damp);
          }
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
        applyBones('right', livePrimary, livePoseR);
        if (isTwoHanded) applyBones('left', liveSecondary ?? livePrimary, livePoseL ?? livePoseR);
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

    // Third-person realistic articulated locomotion + heroic sky-rise levitation pose!
    const lift = Math.max(0, Math.min(1, skyRiseAmount));
    const moveFactor = Math.min(1, horizSpeed / 9.5) * (1 - lift * 0.85);
    const dashLean = horizSpeed > 16 ? Math.min(0.32, (horizSpeed - 16) * 0.025) : 0;
    const cycle = bobAmount * 1.48;
    const stride = Math.sin(cycle) * 0.62 * moveFactor;
    const breathe = Math.sin(elapsed * 2.1) * 0.015;
    const floatBob = Math.sin(elapsed * 4.2) * 0.06 * lift;

    // Grounded hip bounce + athletic breathing + airborne levitation arc
    this.tpBody.position.y = 0.92 + Math.abs(Math.cos(cycle)) * 0.055 * moveFactor + breathe * (1 - moveFactor) + floatBob;
    this.tpTorso.rotation.x = THREE.MathUtils.lerp(
      this.tpTorso.rotation.x,
      -0.14 * moveFactor - dashLean - (isCasting ? 0.1 : 0) + lift * 0.18,
      damp,
    );
    this.tpTorso.rotation.y = THREE.MathUtils.lerp(
      this.tpTorso.rotation.y,
      Math.sin(cycle) * 0.09 * moveFactor + (chargeProgress * 0.24) + (isCasting ? 0.28 : 0) * (1 - lift * 0.5),
      damp,
    );
    // Head counter-balances torso lean so fighter keeps eyes locked on target/sky
    this.tpHead.rotation.x = -this.tpTorso.rotation.x * 0.68 + lift * 0.12 + Math.sin(elapsed * 1.6) * 0.025;
    this.tpHead.rotation.y = -this.tpTorso.rotation.y * 0.45;

    // Articulated 2-segment legs (graceful tucked/swept aerial stance during sky-rise!)
    this.leftLeg.rotation.x = stride + lift * 0.18;
    this.rightLeg.rotation.x = -stride + lift * 0.36;
    this.leftKnee.rotation.x = Math.max(0.06, -Math.sin(cycle - 0.55) * 0.72 * moveFactor) + 0.08 * (1 - moveFactor) + lift * 0.45;
    this.rightKnee.rotation.x = Math.max(0.06, Math.sin(cycle - 0.55) * 0.72 * moveFactor) + 0.08 * (1 - moveFactor) + lift * 0.24;

    // Articulated 2-segment arms (raised skyward to cup Spirit Bomb or unleash Domain during levitation!)
    const castRaiseArm = chargeProgress * 1.05 + (isCasting ? 0.45 : 0);
    const skyRaiseBoth = spellId === 'spirit_bomb' ? 2.75 * lift : 1.75 * lift;
    const skySpreadZ = spellId === 'spirit_bomb' ? 0.36 * lift : 0.62 * lift;
    this.leftArm.rotation.x = -stride * 0.68 - chargeProgress * 0.48 - skyRaiseBoth + (1 - moveFactor) * Math.sin(elapsed * 1.7) * 0.03;
    this.leftArm.rotation.z = -0.09 - moveFactor * 0.06 - skySpreadZ;
    this.leftElbow.rotation.x = -0.34 - Math.max(0, -stride) * 0.58 - chargeProgress * 0.35 + lift * 0.22;

    this.rightArm.rotation.x = stride * 0.58 - castRaiseArm - skyRaiseBoth - (1 - moveFactor) * Math.sin(elapsed * 1.7) * 0.03;
    this.rightArm.rotation.z = 0.09 + moveFactor * 0.06 + skySpreadZ;
    this.rightElbow.rotation.x = -0.34 - Math.max(0, stride) * 0.55 + (isCasting ? 0.25 : -chargeProgress * 0.22) + lift * 0.22;

    // Layered coat tail & scarf wind physics (negative X rotation sweeps -Y hanging cloth backward along +Z!)
    const gust = Math.max(0, Math.min(1, stormWind + lift * 0.55));
    const flow = Math.min(1.18, 0.14 + horizSpeed * 0.044 + gust * 0.42 + lift * 0.28);
    const flutter = gust * 0.22;
    for (let i = 0; i < this.capePanels.length; i++) {
      this.capePanels[i].rotation.x = -flow + Math.sin(elapsed * (5.2 + gust * 6.0) + i * 1.15) * (0.06 + horizSpeed * 0.012 + flutter);
    }
    const trailTargetOpacity = Math.min(
      0.78,
      (horizSpeed > 8 ? (horizSpeed - 8) * 0.048 : 0) + (isCasting ? 0.24 : 0) + gust * 0.16 + lift * 0.35,
    );
    for (let i = 0; i < this.scarfTails.length; i++) {
      const side = i === 0 ? -1 : 1;
      this.scarfTails[i].rotation.x = -Math.min(1.25, flow * 1.18) + Math.sin(elapsed * (6.4 + gust * 7.5) + i * 1.6) * (0.1 + horizSpeed * 0.014 + flutter * 0.9);
      this.scarfTails[i].rotation.z = side * (0.14 + Math.cos(elapsed * (3.8 + gust * 4.5) + i) * (0.09 + flutter * 0.45));
      if (this.scarfTrailMats[i]) {
        this.scarfTrailMats[i].color.setHex(spell.accentHex);
        this.scarfTrailMats[i].opacity = THREE.MathUtils.lerp(this.scarfTrailMats[i].opacity, trailTargetOpacity, damp);
      }
    }
    for (let i = 0; i < this.ribbons.length; i++) {
      const side = i === 0 ? -1 : 1;
      this.ribbons[i].rotation.x = -Math.min(1.15, flow * 1.08) + Math.cos(elapsed * (5.6 + gust * 6.5) + i) * (0.1 + flutter * 0.8);
      this.ribbons[i].rotation.z = side * -(0.18 + Math.sin(elapsed * (3.4 + gust * 4.2) + i) * 0.08);
    }
    this.tpCharacterGroup.rotation.z = THREE.MathUtils.lerp(
      this.tpCharacterGroup.rotation.z,
      isWallRunning ? 0.22 : 0,
      damp,
    );
    const ringMat = this.tpAuraRing.material as THREE.MeshBasicMaterial;
    ringMat.color.setHex(spell.accentHex);
    ringMat.opacity = 0.24 + chargeProgress * 0.34 + (isCasting ? 0.22 : 0);
    this.tpAuraRing.rotation.z += dt * (1.2 + chargeProgress * 4);
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
