import * as THREE from 'three';
import type { PlatformCollider, QualityLevel, UpdraftZone } from '../types/game';
import { createPaintedStoneTextures } from '../engine/DestructionSystem';
import { WORLD_CONFIGS, type ArcanaWorld, type WorldEnvironmentConfig } from './types';

function createWaterfallMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1,0)), f.x),
          mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x),
          f.y
        );
      }
      void main() {
        float flow = vUv.y * 5.0 + uTime * 2.8;
        float n1 = noise(vec2(vUv.x * 10.0, flow));
        float n2 = noise(vec2(vUv.x * 22.0, flow * 1.9));
        float streaks = smoothstep(0.32, 0.85, n1 * 0.65 + n2 * 0.45);
        float edge = sin(vUv.x * 3.14159265);
        float botFade = smoothstep(0.0, 0.25, vUv.y);
        float topFoam = smoothstep(0.84, 1.0, vUv.y);
        vec3 waterCol = mix(vec3(0.36, 0.72, 0.94), vec3(0.96, 0.99, 1.0), streaks * 0.8 + topFoam * 0.7);
        float alpha = edge * botFade * (0.48 + streaks * 0.45 + topFoam * 0.3);
        gl_FragColor = vec4(waterCol, alpha);
      }
    `,
  });
}

function createCloudSeaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uDomain: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 pos = position;
        pos.y += sin(pos.x * 0.08 + uTime * 0.25) * 1.4 + cos(pos.z * 0.08 + uTime * 0.2) * 1.2;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uDomain;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1,0)), f.x),
          mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x),
          f.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0; float a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.02; a *= 0.5; }
        return v;
      }
      void main() {
        vec2 uv = vUv * 7.5 + vec2(uTime * 0.015, uTime * 0.008);
        float c = fbm(uv);
        vec3 shadow = vec3(0.66, 0.72, 0.82);
        vec3 lit = vec3(1.0, 0.94, 0.82);
        vec3 col = mix(shadow, lit, smoothstep(0.28, 0.78, c));
        col = mix(col, vec3(0.18, 0.03, 0.06), uDomain * 0.88);
        float distFade = 1.0 - smoothstep(0.32, 0.5, length(vUv - 0.5));
        gl_FragColor = vec4(col, distFade * (0.68 + c * 0.3));
      }
    `,
  });
}

function createSakuraPetalTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  ctx.translate(32, 32);
  ctx.rotate(-0.35);
  const grad = ctx.createRadialGradient(-4, -4, 3, 0, 0, 26);
  grad.addColorStop(0, '#fff1f5');
  grad.addColorStop(0.55, '#fda4af');
  grad.addColorStop(1, 'rgba(244, 114, 182, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.bezierCurveTo(18, -14, 18, 12, 0, 22);
  ctx.bezierCurveTo(-18, 12, -18, -14, 0, -24);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCourtyardTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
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

  ctx.fillStyle = '#a89f8d';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, size, size);

  const tiles = 8;
  const ts = size / tiles;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const shade = ((x * 7 + y * 13) % 5) * 6;
      const r = 178 + shade;
      const g = 166 + shade;
      const b = 144 + shade;
      const offset = (y % 2) * (ts * 0.5);
      const px = (x * ts + offset) % size;
      const drawTile = (dx: number) => {
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(dx + 3, y * ts + 3, ts - 6, ts - 6);
        bctx.fillStyle = '#b4b4b4';
        bctx.fillRect(dx + 4, y * ts + 4, ts - 8, ts - 8);
        // Subtle sunlit warm highlight grain
        ctx.fillStyle = 'rgba(255,244,218,0.12)';
        ctx.fillRect(dx + 5, y * ts + 5, ts - 10, 6);
        ctx.fillStyle = 'rgba(65,58,48,0.14)';
        ctx.fillRect(dx + 5, (y + 1) * ts - 11, ts - 10, 6);
      };
      drawTile(px);
      if (px + ts > size) drawTile(px - size);
    }
  }

  // Mossy crevice flecks
  for (let i = 0; i < 480; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(82,118,68,0.22)' : 'rgba(90,80,68,0.16)';
    ctx.fillRect(Math.random() * size, Math.random() * size, 2 + Math.random() * 4, 2 + Math.random() * 3);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 9);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(9, 9);

  return { map, bumpMap };
}

function buildCraggyIsland(
  r: number,
  h: number,
  cliffMat: THREE.Material,
  mossMat: THREE.Material,
  seed: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const grp = new THREE.Group();
  const baseGeo = new THREE.DodecahedronGeometry(1.0, 2);
  // Subtle organic FBM-like crag displacement so karst spires look rugged & natural
  const bPos = baseGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bPos.count; i++) {
    const vx = bPos.getX(i);
    const vy = bPos.getY(i);
    const vz = bPos.getZ(i);
    const n = 1 + 0.16 * Math.sin(vx * 3.1 + seed) * Math.cos(vy * 4.2 - seed) + 0.08 * Math.sin(vz * 5.7 + vy * 2.1);
    bPos.setXYZ(i, vx * n, vy * n, vz * n);
  }
  baseGeo.computeVertexNormals();
  disposables.push(baseGeo);

  // Sculpted jagged karst layers (NO upside-down ice-cream cone!)
  const layers: Array<[number, number, number, number, number, number]> = [
    [0, -h * 0.14, 0, r * 1.15, h * 0.24, r * 0.98],
    [-r * 0.28, -h * 0.28, r * 0.12, r * 0.78, h * 0.34, r * 0.72],
    [r * 0.3, -h * 0.25, -r * 0.18, r * 0.68, h * 0.3, r * 0.66],
    [0, -h * 0.48, 0, r * 0.56, h * 0.4, r * 0.52],
    [-r * 0.12, -h * 0.74, r * 0.08, r * 0.34, h * 0.36, r * 0.32],
    [r * 0.15, -h * 0.62, -r * 0.14, r * 0.28, h * 0.28, r * 0.25],
  ];
  layers.forEach(([lx, ly, lz, sx, sy, sz], i) => {
    const m = new THREE.Mesh(baseGeo, cliffMat);
    m.position.set(lx, ly, lz);
    m.scale.set(sx, sy, sz);
    m.rotation.set(seed * 0.4 + i * 0.5, seed * 0.9 + i * 1.2, i * 0.22);
    grp.add(m);
  });

  // Lush moss & grass cap crown
  const cap = new THREE.Mesh(baseGeo, mossMat);
  cap.position.y = 0.25;
  cap.scale.set(r * 1.16, 1.35, r * 1.0);
  grp.add(cap);
  return grp;
}

export class CelestialPeaksWorld implements ArcanaWorld {
  public readonly root = new THREE.Group();
  public readonly config: WorldEnvironmentConfig = WORLD_CONFIGS.celestial;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly cloudSeaMat: THREE.ShaderMaterial;
  private readonly waterfallMats: THREE.ShaderMaterial[] = [];
  private readonly floatingIslands: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  private readonly updrafts: UpdraftZone[] = [];
  private readonly updraftRings: THREE.Mesh[] = [];
  private readonly platforms: PlatformCollider[] = [];
  private readonly petalPoints: THREE.Points;
  private readonly petalBase: Float32Array;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(maxAnisotropy: number, castShadow: boolean, quality: QualityLevel) {
    // 1. Golden-Hour Celestial Sky Dome
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uDomain: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uDomain;
        varying vec3 vDir;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1,0)), f.x),
            mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x),
            f.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0; float a = 0.5;
          for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.02; a *= 0.5; }
          return v;
        }
        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y * 0.85 + 0.12, 0.0, 1.0);
          vec3 zenith = vec3(0.11, 0.28, 0.56);
          vec3 mid = vec3(0.36, 0.55, 0.72);
          vec3 horizon = vec3(0.84, 0.62, 0.38);
          vec3 col = mix(horizon, mid, smoothstep(0.0, 0.34, h));
          col = mix(col, zenith, smoothstep(0.28, 0.84, h));

          // Painterly sunlit cumulus clouds with warm under-shadows
          if (d.y > -0.05) {
            vec2 uv = d.xz / (abs(d.y) + 0.24) * 1.35 + vec2(uTime * 0.005, 0.0);
            float cl = smoothstep(0.4, 0.76, fbm(uv));
            float shade = fbm(uv + vec2(0.18, 0.12));
            vec3 cloudCol = mix(vec3(0.58, 0.54, 0.52), vec3(0.88, 0.78, 0.66), smoothstep(0.35, 0.78, shade));
            col = mix(col, cloudCol, cl * 0.68 * smoothstep(-0.04, 0.22, d.y));
          }

          // Warm restrained golden sun disc (no blinding white flare)
          vec3 sunDir = normalize(vec3(0.55, 0.38, -0.76));
          float sun = dot(d, sunDir);
          col += vec3(0.95, 0.68, 0.36) * pow(max(sun, 0.0), 18.0) * 0.26;
          col += vec3(1.0, 0.88, 0.66) * smoothstep(0.9975, 0.9994, sun) * 0.42;

          // Crimson Domain pitch-dark red void shift
          vec3 domainCol = mix(vec3(0.28, 0.015, 0.05), vec3(0.015, 0.002, 0.008), smoothstep(0.0, 0.65, h));
          col = mix(col, domainCol, uDomain);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(220, 28, 18), this.skyMat);
    this.root.add(sky);
    this.disposables.push(sky.geometry, this.skyMat);

    // 2. Materials (weathered stone, vermilion lacquer, dark slate roof, sakura blossom, wood, iron)
    const stoneTex = createPaintedStoneTextures();
    stoneTex.map.anisotropy = maxAnisotropy;
    stoneTex.bumpMap.anisotropy = maxAnisotropy;
    this.disposables.push(stoneTex.map, stoneTex.bumpMap, stoneTex.roughnessMap, stoneTex.runeMap);

    const courtyard = createCourtyardTextures(maxAnisotropy);
    this.disposables.push(courtyard.map, courtyard.bumpMap);

    const cliffMat = new THREE.MeshStandardMaterial({
      map: stoneTex.map,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.22,
      color: 0x7b7162,
      roughness: 0.92,
      metalness: 0.04,
    });
    const plateauMat = new THREE.MeshStandardMaterial({
      map: courtyard.map,
      bumpMap: courtyard.bumpMap,
      bumpScale: 0.14,
      color: 0xd4cbb8,
      roughness: 0.84,
      metalness: 0.05,
    });
    const vermilionMat = new THREE.MeshStandardMaterial({
      color: 0xb2221c,
      roughness: 0.46,
      metalness: 0.14,
    });
    const roofTileMat = new THREE.MeshStandardMaterial({
      color: 0x22333b,
      roughness: 0.48,
      metalness: 0.28,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd9a036,
      roughness: 0.34,
      metalness: 0.85,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x4f3220,
      roughness: 0.88,
      metalness: 0.04,
    });
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffd178 });
    const sakuraMat = new THREE.MeshStandardMaterial({
      color: 0xf093b0,
      roughness: 0.82,
      metalness: 0.02,
    });
    const pineMat = new THREE.MeshStandardMaterial({
      color: 0x2f5a38,
      roughness: 0.86,
      metalness: 0.02,
    });
    const chainMat = new THREE.MeshStandardMaterial({
      color: 0x1e222b,
      roughness: 0.42,
      metalness: 0.88,
    });
    this.disposables.push(
      cliffMat, plateauMat, vermilionMat, roofTileMat, goldMat,
      woodMat, lanternMat, sakuraMat, pineMat, chainMat,
    );

    // 3. Main Carved Flagstone Sanctuary Plateau Arena (y = 0 flat playable circle)
    const platGeo = new THREE.CylinderGeometry(42, 34, 18, 32);
    const plat = new THREE.Mesh(platGeo, [cliffMat, plateauMat, cliffMat]);
    plat.position.y = -9;
    plat.receiveShadow = true;
    this.root.add(plat);
    this.disposables.push(platGeo);

    // Decorative inlaid ceremonial rings on courtyard stone floor
    const ringGeo = new THREE.RingGeometry(15.2, 16.0, 56);
    const ringMesh = new THREE.Mesh(ringGeo, goldMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.02;
    this.root.add(ringMesh);
    const innerRingGeo = new THREE.RingGeometry(7.2, 7.65, 48);
    const innerRing = new THREE.Mesh(innerRingGeo, roofTileMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.022;
    this.root.add(innerRing);
    this.disposables.push(ringGeo, innerRingGeo);

    // Billowing Golden Cloud Sea + lower mist bank drifting beneath the sanctuary peaks
    this.cloudSeaMat = createCloudSeaMaterial();
    const cloudGeo = new THREE.PlaneGeometry(240, 240, 28, 28);
    const cloudSea = new THREE.Mesh(cloudGeo, this.cloudSeaMat);
    cloudSea.rotation.x = -Math.PI / 2;
    cloudSea.position.y = -11;
    const lowMist = new THREE.Mesh(cloudGeo, this.cloudSeaMat);
    lowMist.rotation.x = -Math.PI / 2;
    lowMist.position.y = -18;
    lowMist.scale.setScalar(1.3);
    this.root.add(cloudSea, lowMist);
    this.disposables.push(cloudGeo, this.cloudSeaMat);

    // Sculpted distant karst mountain ridge ring framing the golden cloud sea (zero geometric cones!)
    const ridgeGeo = new THREE.RingGeometry(82, 168, 84, 5);
    ridgeGeo.rotateX(-Math.PI / 2);
    const rPos = ridgeGeo.attributes.position as THREE.BufferAttribute;
    const rCol = new Float32Array(rPos.count * 3);
    const tmpC = new THREE.Color();
    for (let i = 0; i < rPos.count; i++) {
      const rx = rPos.getX(i);
      const rz = rPos.getZ(i);
      const dist = Math.hypot(rx, rz);
      const ang = Math.atan2(rz, rx);
      const t = THREE.MathUtils.clamp((dist - 82) / 86, 0, 1);
      const n1 = Math.sin(ang * 6 + 0.8) * 0.5 + 0.5;
      const n2 = Math.sin(ang * 11 - 1.4) * 0.5 + 0.5;
      const n3 = Math.cos(ang * 19 + 2.1) * 0.5 + 0.5;
      const h = Math.sin(t * Math.PI) * (Math.pow(n1 * 0.5 + n2 * 0.3 + n3 * 0.2, 1.4) * 48 + 14) - 20;
      rPos.setY(i, h);
      const hNorm = THREE.MathUtils.clamp((h + 20) / 60, 0, 1);
      tmpC.setRGB(0.36 + hNorm * 0.42, 0.38 + hNorm * 0.32, 0.44 + hNorm * 0.24);
      rCol[i * 3] = tmpC.r;
      rCol[i * 3 + 1] = tmpC.g;
      rCol[i * 3 + 2] = tmpC.b;
    }
    ridgeGeo.setAttribute('color', new THREE.BufferAttribute(rCol, 3));
    ridgeGeo.computeVertexNormals();
    const ridgeMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const ridgeMesh = new THREE.Mesh(ridgeGeo, ridgeMat);
    this.root.add(ridgeMesh);
    this.disposables.push(ridgeGeo, ridgeMat);

    // Glowing Updraft Wind Rings + Elevated Walkable Sky-Terrace Platforms for aerial boss combat!
    const updraftSpots: Array<[string, number, number]> = [
      ['updraft_w', -18.5, -2.5],
      ['updraft_e', 18.5, -2.5],
      ['updraft_n', 0, -24.5],
    ];
    const windRingGeo = new THREE.TorusGeometry(2.15, 0.085, 10, 32);
    windRingGeo.rotateX(Math.PI / 2);
    const windRingMat = new THREE.MeshBasicMaterial({
      color: 0x38e8ff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const goldWindMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(windRingGeo, windRingMat, goldWindMat);

    updraftSpots.forEach(([id, ux, uz]) => {
      this.updrafts.push({
        id,
        x: ux,
        z: uz,
        baseY: 0,
        radius: 3.3,
        height: 16,
        boostVy: 16.5,
      });
      for (let k = 0; k < 3; k++) {
        const ring = new THREE.Mesh(windRingGeo, k % 2 === 0 ? windRingMat : goldWindMat);
        ring.position.set(ux, 0.8 + k * 2.8, uz);
        ring.userData = { baseY: 0.8, offset: k * 2.8, maxH: 10.5 };
        this.root.add(ring);
        this.updraftRings.push(ring);
      }
    });

    const terraceSpecs: Array<[string, number, number, number, number, number]> = [
      ['terrace_w', -22, -13, 8, 7.2, 8],
      ['terrace_e', 22, -13, 8, 7.2, 8],
      ['terrace_n', 0, -31, 10, 9.8, 7],
    ];
    for (const [id, tx, tz, tw, ty, td] of terraceSpecs) {
      const tGeo = new THREE.BoxGeometry(tw, 1.2, td);
      const tMesh = new THREE.Mesh(tGeo, plateauMat);
      tMesh.position.set(tx, ty - 0.6, tz);
      tMesh.receiveShadow = true;
      tMesh.castShadow = castShadow;
      const trimGeo = new THREE.BoxGeometry(tw + 0.3, 0.25, td + 0.3);
      const trim = new THREE.Mesh(trimGeo, goldMat);
      trim.position.set(tx, ty - 0.12, tz);
      this.root.add(tMesh, trim);
      this.disposables.push(tGeo, trimGeo);
      this.platforms.push({
        id,
        minX: tx - tw * 0.5,
        maxX: tx + tw * 0.5,
        minZ: tz - td * 0.5,
        maxZ: tz + td * 0.5,
        topY: ty,
        bottomY: ty - 1.2,
        wallRunnable: false,
      });
    }

    // Helper: Build iconic Vermilion Torii Gate with authentic curved upturned kasagi lintel
    const buildTorii = (scale = 1): THREE.Group => {
      const g = new THREE.Group();
      const postGeo = new THREE.CylinderGeometry(0.32, 0.42, 8.2, 12);
      const footingGeo = new THREE.CylinderGeometry(0.52, 0.62, 1.15, 12);
      const lowerBeamGeo = new THREE.BoxGeometry(8.6, 0.44, 0.56);

      // Swept curved kasagi beam profile (upturned Japanese shrine ends)
      const kShape = new THREE.Shape();
      kShape.moveTo(-5.8, 0.45);
      kShape.quadraticCurveTo(0, -0.35, 5.8, 0.45);
      kShape.lineTo(5.6, -0.25);
      kShape.quadraticCurveTo(0, -0.92, -5.6, -0.25);
      kShape.closePath();
      const kasagiGeo = new THREE.ExtrudeGeometry(kShape, { depth: 0.92, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2 });
      kasagiGeo.translate(0, 0, -0.46);

      const cShape = new THREE.Shape();
      cShape.moveTo(-6.2, 0.66);
      cShape.quadraticCurveTo(0, -0.14, 6.2, 0.66);
      cShape.lineTo(6.05, 0.36);
      cShape.quadraticCurveTo(0, -0.42, -6.05, 0.36);
      cShape.closePath();
      const capGeo = new THREE.ExtrudeGeometry(cShape, { depth: 1.16, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2 });
      capGeo.translate(0, 0, -0.58);

      this.disposables.push(postGeo, footingGeo, lowerBeamGeo, kasagiGeo, capGeo);

      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, vermilionMat);
        post.position.set(s * 3.1, 4.1, 0);
        post.castShadow = castShadow;
        const foot = new THREE.Mesh(footingGeo, roofTileMat);
        foot.position.set(s * 3.1, 0.56, 0);
        g.add(post, foot);
      }
      const kasagi = new THREE.Mesh(kasagiGeo, vermilionMat);
      kasagi.position.y = 8.42;
      const cap = new THREE.Mesh(capGeo, roofTileMat);
      cap.position.y = 8.58;
      const nuki = new THREE.Mesh(lowerBeamGeo, vermilionMat);
      nuki.position.y = 6.25;
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.38, 0.22), goldMat);
      plaque.position.set(0, 7.15, 0.12);
      g.add(kasagi, cap, nuki, plaque);
      this.disposables.push(plaque.geometry);
      g.scale.setScalar(scale);
      return g;
    };

    // Helper: Build multi-tiered Anime Pagoda Pavilion
    const buildPagoda = (tiers: number, scale = 1): THREE.Group => {
      const g = new THREE.Group();
      for (let t = 0; t < tiers; t++) {
        const w = 5.6 - t * 0.95;
        const h = 2.6 - t * 0.22;
        const yBase = t * 2.95;
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), vermilionMat);
        body.position.y = yBase + h * 0.5;
        body.castShadow = castShadow;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.96, 1.65, 4), roofTileMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = yBase + h + 0.55;
        roof.castShadow = castShadow;
        this.disposables.push(body.geometry, roof.geometry);
        g.add(body, roof);

        // Glowing warm corner lanterns
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const lan = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), lanternMat);
            lan.position.set(sx * w * 0.65, yBase + h - 0.15, sz * w * 0.65);
            g.add(lan);
            this.disposables.push(lan.geometry);
          }
        }
      }
      // Golden Spire Finial
      const spireY = tiers * 2.95 + 1.4;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.22, 3.2, 8), goldMat);
      spire.position.y = spireY;
      g.add(spire);
      this.disposables.push(spire.geometry);
      g.scale.setScalar(scale);
      return g;
    };

    // Helper: Build Sakura Blossom or Pine Tree
    const buildTree = (isSakura: boolean, scale = 1): THREE.Group => {
      const g = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.45, 3.4, 8), woodMat);
      trunk.position.y = 1.7;
      trunk.rotation.z = 0.08;
      g.add(trunk);
      this.disposables.push(trunk.geometry);
      const leafMat = isSakura ? sakuraMat : pineMat;
      const puffs: Array<[number, number, number, number]> = [
        [0, 3.6, 0, 1.9],
        [-1.3, 3.2, 0.5, 1.4],
        [1.4, 3.3, -0.4, 1.5],
        [0.3, 4.4, -0.3, 1.25],
      ];
      for (const [px, py, pz, r] of puffs) {
        const s = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), leafMat);
        s.scale.set(1.15, 0.72, 1.15);
        s.position.set(px, py, pz);
        g.add(s);
        this.disposables.push(s.geometry);
      }
      g.scale.setScalar(scale);
      return g;
    };

    // Grand entrance Torii gate framing the horizon behind the arena center + stone lanterns
    const mainTorii = buildTorii(1.25);
    mainTorii.position.set(0, 0, -24);
    this.root.add(mainTorii);

    const buildStoneLantern = (x: number, z: number) => {
      const lg = new THREE.Group();
      lg.position.set(x, 0, z);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 1.1), cliffMat);
      base.position.y = 0.22;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 1.7, 6), cliffMat);
      shaft.position.y = 1.25;
      const fire = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.52, 0.55), lanternMat);
      fire.position.y = 2.3;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.86, 0.55, 4), roofTileMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 2.75;
      lg.add(base, shaft, fire, roof);
      this.disposables.push(base.geometry, shaft.geometry, fire.geometry, roof.geometry);
      this.root.add(lg);
    };
    buildStoneLantern(-7.2, -20.5);
    buildStoneLantern(7.2, -20.5);
    buildStoneLantern(-8.5, 4.5);
    buildStoneLantern(8.5, 4.5);

    // Flanking arena Sakura trees
    const treePlacements: Array<[number, number, number, boolean]> = [
      [-19, 0, -18, true],
      [20, 0, -17, true],
      [-26, 0, 8, false],
      [25, 0, 11, true],
      [-14, 0, 26, true],
      [17, 0, 24, false],
    ];
    for (const [tx, ty, tz, isSakura] of treePlacements) {
      const tr = buildTree(isSakura, 1.15 + Math.random() * 0.25);
      tr.position.set(tx, ty, tz);
      this.root.add(tr);
    }

    // 4. Sculpted Karst Mountain Spires & Floating Sanctuary Islands with Pagodas + Waterfalls
    const islandSpecs: Array<{
      x: number; y: number; z: number; r: number; h: number; pagoda: boolean; torii: boolean; waterfall: boolean;
    }> = [
      { x: -34, y: 12, z: -48, r: 10.5, h: 24, pagoda: true, torii: true, waterfall: true },
      { x: 2, y: 18, z: -64, r: 12.5, h: 30, pagoda: true, torii: false, waterfall: true },
      { x: 38, y: 11, z: -42, r: 9.8, h: 26, pagoda: true, torii: true, waterfall: true },
      { x: -50, y: 8, z: -12, r: 12, h: 36, pagoda: false, torii: false, waterfall: false },
      { x: 52, y: 14, z: -10, r: 11.5, h: 38, pagoda: false, torii: false, waterfall: true },
    ];

    islandSpecs.forEach((sp, i) => {
      const grp = buildCraggyIsland(sp.r, sp.h, cliffMat, pineMat, i + 1.5, this.disposables);
      grp.position.set(sp.x, sp.y, sp.z);

      if (sp.pagoda) {
        const pg = buildPagoda(i === 1 ? 3 : 2, i === 1 ? 1.25 : 0.95);
        pg.position.y = 0.85;
        grp.add(pg);
      }
      if (sp.torii) {
        const tg = buildTorii(0.68);
        tg.position.set(0, 0.85, sp.r * 0.65);
        grp.add(tg);
      }
      const sakura = buildTree(true, 1.05);
      sakura.position.set(-sp.r * 0.45, 0.8, 2);
      grp.add(sakura);

      // Animated cascading GLSL waterfall plunging straight into cloud sea
      if (sp.waterfall) {
        const wfMat = createWaterfallMaterial();
        this.waterfallMats.push(wfMat);
        this.disposables.push(wfMat);
        const wfGeo = new THREE.PlaneGeometry(3.8, sp.h + 18);
        const wf = new THREE.Mesh(wfGeo, wfMat);
        wf.position.set(sp.r * 0.25, -(sp.h + 18) * 0.5 + 0.5, sp.r * 0.72);
        grp.add(wf);
        this.disposables.push(wfGeo);
      }

      this.root.add(grp);
      this.floatingIslands.push({ group: grp, baseY: sp.y, phase: i * 1.3 });
    });

    // Hanging Suspension Iron Chains bridging the floating sanctuaries
    const bridgePairs: Array<[THREE.Vector3, THREE.Vector3]> = [
      [new THREE.Vector3(-26, 12, -48), new THREE.Vector3(-8, 17, -60)],
      [new THREE.Vector3(12, 17, -60), new THREE.Vector3(31, 11, -43)],
    ];
    for (const [a, b] of bridgePairs) {
      const mid = a.clone().lerp(b, 0.5);
      mid.y -= 3.8;
      const curve = new THREE.CatmullRomCurve3([a, mid, b]);
      const chainGeo = new THREE.TubeGeometry(curve, 18, 0.24, 6, false);
      this.root.add(new THREE.Mesh(chainGeo, chainMat));
      this.disposables.push(chainGeo);
    }

    // 5. Drifting Soft Painted Sakura Petals (no square pixel sprites!)
    const petalTex = createSakuraPetalTexture();
    const petalCount = quality === 'low' ? 140 : 320;
    const petalPos = new Float32Array(petalCount * 3);
    this.petalBase = new Float32Array(petalCount * 3);
    for (let i = 0; i < petalCount; i++) {
      const px = (Math.random() - 0.5) * 68;
      const py = 1 + Math.random() * 20;
      const pz = (Math.random() - 0.5) * 68;
      petalPos[i * 3] = px;
      petalPos[i * 3 + 1] = py;
      petalPos[i * 3 + 2] = pz;
      this.petalBase[i * 3] = px;
      this.petalBase[i * 3 + 1] = py;
      this.petalBase[i * 3 + 2] = pz;
    }
    const petalGeo = new THREE.BufferGeometry();
    petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
    const petalMat = new THREE.PointsMaterial({
      map: petalTex,
      color: 0xffd1dc,
      size: 0.72,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      alphaTest: 0.05,
    });
    this.petalPoints = new THREE.Points(petalGeo, petalMat);
    this.root.add(this.petalPoints);
    this.disposables.push(petalGeo, petalMat, petalTex);
  }

  public getGroundHeight(_x: number, _z: number): number {
    return 0;
  }

  public getPlatforms(): PlatformCollider[] {
    return this.platforms;
  }

  public getUpdrafts(): UpdraftZone[] {
    return this.updrafts;
  }

  public setQuality(quality: QualityLevel): void {
    this.petalPoints.visible = quality !== 'low';
  }

  public update(elapsed: number, domainDarkness: number): void {
    this.skyMat.uniforms.uTime.value = elapsed;
    this.skyMat.uniforms.uDomain.value = domainDarkness;
    this.cloudSeaMat.uniforms.uTime.value = elapsed;
    this.cloudSeaMat.uniforms.uDomain.value = domainDarkness;
    for (const m of this.waterfallMats) m.uniforms.uTime.value = elapsed;

    for (const isl of this.floatingIslands) {
      isl.group.position.y = isl.baseY + Math.sin(elapsed * 0.55 + isl.phase) * 0.9;
    }

    for (let i = 0; i < this.updraftRings.length; i++) {
      const r = this.updraftRings[i];
      const { baseY, offset, maxH } = r.userData as { baseY: number; offset: number; maxH: number };
      const cycle = ((elapsed * 4.2 + offset) % maxH) / maxH;
      r.position.y = baseY + cycle * maxH;
      const sc = 0.72 + Math.sin(cycle * Math.PI) * 0.45;
      r.scale.set(sc, sc, sc);
      r.rotation.z = elapsed * 2.2 + i;
    }

    const posAttr = this.petalPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < posAttr.count; i++) {
      const bx = this.petalBase[i * 3];
      const by = this.petalBase[i * 3 + 1];
      const bz = this.petalBase[i * 3 + 2];
      const y = (by - elapsed * 1.45) % 20;
      arr[i * 3] = bx + Math.sin(elapsed * 1.2 + i) * 1.8;
      arr[i * 3 + 1] = y < 0.5 ? y + 20 : y;
      arr[i * 3 + 2] = bz + Math.cos(elapsed * 0.9 + i) * 1.2;
    }
    posAttr.needsUpdate = true;
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
