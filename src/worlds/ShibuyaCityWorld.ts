import * as THREE from 'three';
import type { PlatformCollider, QualityLevel } from '../types/game';
import { WORLD_CONFIGS, type ArcanaWorld, type WorldEnvironmentConfig } from './types';

function createSkyscraperTextures(
  baseBg: string,
  litWarm: string,
  litCool: string,
  mullionColor: string,
  seed: number,
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const w = 256;
  const h = 512;

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const ec = document.createElement('canvas');
  ec.width = w;
  ec.height = h;
  const ectx = ec.getContext('2d')!;

  const rc = document.createElement('canvas');
  rc.width = w;
  rc.height = h;
  const rctx = rc.getContext('2d')!;

  ctx.fillStyle = baseBg;
  ctx.fillRect(0, 0, w, h);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#2d2d2d'; // Reflective glass base
  rctx.fillRect(0, 0, w, h);

  const cols = 8;
  const rows = 20;
  const cw = w / cols;
  const rh = h / rows;

  const rand = (n: number) => {
    const x = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  for (let r = 0; r < rows; r++) {
    // Floor slab band
    ctx.fillStyle = mullionColor;
    ctx.fillRect(0, r * rh, w, 5);
    rctx.fillStyle = '#b0b0b0';
    rctx.fillRect(0, r * rh, w, 5);

    for (let col = 0; col < cols; col++) {
      const rv = rand(r * 13 + col * 7);
      const px = col * cw + 3;
      const py = r * rh + 6;
      const pw = cw - 6;
      const ph = rh - 8;

      if (rv > 0.62) {
        const warm = rand(r * 29 + col * 17) > 0.42;
        const glowCol = warm ? litWarm : litCool;
        ctx.fillStyle = glowCol;
        ctx.fillRect(px, py, pw, ph);
        ectx.fillStyle = glowCol;
        ectx.globalAlpha = 0.55 + rand(r * 3 + col) * 0.4;
        ectx.fillRect(px + 1, py + 1, pw - 2, ph - 2);
        ectx.globalAlpha = 1;
        // Venetian blind stripes inside some lit rooms
        if (rv > 0.8) {
          ectx.fillStyle = '#000000';
          ectx.fillRect(px, py, pw, ph * 0.35);
        }
      } else {
        // Subtle dusk sky reflection tint on dark panes
        ctx.fillStyle = rv > 0.32 ? '#2c3450' : '#1b2136';
        ctx.fillRect(px, py, pw, ph);
      }

      // Vertical mullion
      ctx.fillStyle = mullionColor;
      ctx.fillRect(col * cw, r * rh, 3, rh);
      rctx.fillStyle = '#999999';
      rctx.fillRect(col * cw, r * rh, 3, rh);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(ec);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, emissiveMap, roughnessMap };
}

function createWetAsphaltTextures(
  maxAnisotropy: number,
  includeLaneLines = true,
): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const rc = document.createElement('canvas');
  rc.width = size;
  rc.height = size;
  const rctx = rc.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;

  ctx.fillStyle = '#1b1d28';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#8d8d8d';
  rctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Fine asphalt grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const s = 1 + Math.random() * 2;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(65,68,90,0.2)' : 'rgba(10,12,18,0.28)';
    ctx.fillRect(x, y, s, s);
    bctx.fillStyle = i % 2 === 0 ? 'rgba(195,195,195,0.26)' : 'rgba(55,55,55,0.26)';
    bctx.fillRect(x, y, s, s);
  }

  // Glossy rain puddles reflecting twilight neon!
  for (let i = 0; i < 18; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const rx = 24 + Math.random() * 62;
    const ry = 20 + Math.random() * 52;
    const rg = rctx.createRadialGradient(px, py, 6, px, py, rx);
    rg.addColorStop(0, '#0a0a0a');
    rg.addColorStop(0.62, '#1d1d1d');
    rg.addColorStop(1, 'rgba(141,141,141,0)');
    rctx.fillStyle = rg;
    rctx.beginPath();
    rctx.ellipse(px, py, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
    rctx.fill();

    ctx.fillStyle = 'rgba(16, 20, 34, 0.34)';
    ctx.beginPath();
    ctx.ellipse(px, py, rx * 0.85, ry * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (includeLaneLines) {
    // Crisp Japanese road markings (outer lines + thin double-yellow center divider)
    ctx.fillStyle = 'rgba(226, 232, 240, 0.58)';
    ctx.fillRect(14, 0, 5, size);
    ctx.fillRect(size - 19, 0, 5, size);

    ctx.fillStyle = 'rgba(251, 191, 36, 0.68)';
    ctx.fillRect(size * 0.5 - 6, 0, 3, size);
    ctx.fillRect(size * 0.5 + 3, 0, 3, size);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(includeLaneLines ? 1 : 4, includeLaneLines ? 6 : 2);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(includeLaneLines ? 1 : 4, includeLaneLines ? 6 : 2);

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(includeLaneLines ? 1 : 4, includeLaneLines ? 6 : 2);

  return { map, roughnessMap, bumpMap };
}

function createNeonSignTexture(
  bgHex: string,
  accentHex: string,
  glyphs: string[],
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, c.width - 12, c.height - 12);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 12;
  glyphs.forEach((g, idx) => {
    ctx.fillText(g, c.width / 2, 54 + idx * 54);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ShibuyaCityWorld implements ArcanaWorld {
  public readonly root = new THREE.Group();
  public readonly config: WorldEnvironmentConfig = WORLD_CONFIGS.shibuya;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly rainLines: THREE.LineSegments;
  private readonly rainBase: Float32Array;
  private readonly platforms: PlatformCollider[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(maxAnisotropy: number, castShadow: boolean, quality: QualityLevel) {
    // 1. Twilight Sunset Shibuya Sky Dome Shader (deep indigo -> rose dusk -> warm amber horizon)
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
          for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
          return v;
        }
        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 zenith = vec3(0.08, 0.1, 0.24);
          vec3 mid = vec3(0.46, 0.22, 0.36);
          vec3 horizon = vec3(0.96, 0.58, 0.38);
          vec3 col = mix(horizon, mid, smoothstep(0.0, 0.32, h));
          col = mix(col, zenith, smoothstep(0.26, 0.78, h));

          // Dusk clouds lit warmly from beneath
          if (d.y > 0.02) {
            vec2 uv = d.xz / (d.y + 0.24) * 1.45 + vec2(uTime * 0.008, uTime * 0.004);
            float cl = smoothstep(0.42, 0.78, fbm(uv));
            vec3 cloudCol = mix(vec3(0.26, 0.18, 0.32), vec3(1.0, 0.68, 0.52), 1.0 - smoothstep(0.0, 0.5, h));
            col = mix(col, cloudCol, cl * 0.58 * smoothstep(0.02, 0.22, h));
          }

          // Distant dusk glow along northern Shibuya avenue (-Z)
          float sunGlow = pow(max(dot(d, normalize(vec3(0.18, 0.16, -0.97))), 0.0), 12.0);
          col += vec3(1.0, 0.55, 0.32) * sunGlow * 0.62;

          // Subtle stars near upper zenith
          float st = pow(hash(floor(d.xz * 240.0 + d.y * 120.0)), 28.0);
          col += vec3(0.88, 0.92, 1.0) * st * smoothstep(0.38, 0.85, h) * 0.7;

          // Crimson Domain pitch-dark red void takeover
          vec3 domainCol = mix(vec3(0.28, 0.015, 0.05), vec3(0.015, 0.002, 0.008), smoothstep(0.0, 0.6, h));
          col = mix(col, domainCol, uDomain);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(220, 28, 18), this.skyMat);
    this.root.add(sky);
    this.disposables.push(sky.geometry, this.skyMat);

    // 2. Wet Rain-Slicked Asphalt Avenue + Clean Cross Intersection + Zebra Crosswalks
    const asphalt = createWetAsphaltTextures(maxAnisotropy, true);
    const crossAsphalt = createWetAsphaltTextures(maxAnisotropy, false);
    this.disposables.push(
      asphalt.map, asphalt.roughnessMap, asphalt.bumpMap,
      crossAsphalt.map, crossAsphalt.roughnessMap, crossAsphalt.bumpMap,
    );
    const roadMat = new THREE.MeshStandardMaterial({
      map: asphalt.map,
      roughnessMap: asphalt.roughnessMap,
      bumpMap: asphalt.bumpMap,
      bumpScale: 0.045,
      roughness: 0.88,
      metalness: 0.07,
      envMapIntensity: 0.2,
    });
    const crossMat = new THREE.MeshStandardMaterial({
      map: crossAsphalt.map,
      roughnessMap: crossAsphalt.roughnessMap,
      bumpMap: crossAsphalt.bumpMap,
      bumpScale: 0.045,
      roughness: 0.84,
      metalness: 0.08,
      envMapIntensity: 0.22,
    });
    const roadGeo = new THREE.PlaneGeometry(66, 240);
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    this.root.add(road);
    this.disposables.push(roadGeo, roadMat, crossMat);

    // Cross-avenue intersecting road (plain wet puddle asphalt so zero yellow line smear!)
    const crossGeo = new THREE.PlaneGeometry(190, 26);
    const cross = new THREE.Mesh(crossGeo, crossMat);
    cross.rotation.x = -Math.PI / 2;
    cross.position.y = 0.012;
    cross.receiveShadow = true;
    this.root.add(cross);
    this.disposables.push(crossGeo);

    // Subtle glowing neon puddle reflections sweeping along wet Shibuya asphalt
    const reflColors = [0xf472b6, 0x38e8ff, 0xfb923c];
    for (let i = 0; i < 3; i++) {
      const rGeo = new THREE.PlaneGeometry(4.2, 28);
      const rMat = new THREE.MeshBasicMaterial({
        color: reflColors[i],
        transparent: true,
        opacity: 0.055,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const rPlane = new THREE.Mesh(rGeo, rMat);
      rPlane.rotation.x = -Math.PI / 2;
      rPlane.position.set(i === 0 ? -11.5 : i === 1 ? 11.5 : 0, 0.018, -14 + i * 8);
      this.root.add(rPlane);
      this.disposables.push(rGeo, rMat);
    }

    // Outer city base slab
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x161926,
      roughness: 0.84,
      metalness: 0.1,
    });
    const baseGeo = new THREE.PlaneGeometry(320, 320);
    const baseSlab = new THREE.Mesh(baseGeo, baseMat);
    baseSlab.rotation.x = -Math.PI / 2;
    baseSlab.position.y = -0.05;
    baseSlab.receiveShadow = true;
    this.root.add(baseSlab);
    this.disposables.push(baseGeo, baseMat);

    // Shibuya Scramble Zebra Crosswalk Stripes (soft matte off-white so zero glare)
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.72,
      metalness: 0.06,
      envMapIntensity: 0.25,
    });
    const stripeGeo = new THREE.BoxGeometry(0.92, 0.02, 4.8);
    const stripeMesh = new THREE.InstancedMesh(stripeGeo, stripeMat, 36);
    const dummy = new THREE.Object3D();
    let si = 0;
    for (let i = -8; i <= 9; i++) {
      dummy.position.set(i * 1.9, 0.02, -13);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      stripeMesh.setMatrixAt(si++, dummy.matrix);
    }
    for (let i = -8; i <= 9; i++) {
      dummy.position.set(i * 1.9, 0.02, 13);
      dummy.updateMatrix();
      stripeMesh.setMatrixAt(si++, dummy.matrix);
    }
    stripeMesh.instanceMatrix.needsUpdate = true;
    this.root.add(stripeMesh);
    this.disposables.push(stripeGeo, stripeMat);

    // Elevated Concrete Sidewalk Curbs + Tokyo steel pedestrian guardrails & bollards flanking the avenue
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0x3b3f52,
      roughness: 0.74,
      metalness: 0.14,
    });
    const curbGeo = new THREE.BoxGeometry(18, 0.34, 210);
    const guardMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.48,
      metalness: 0.65,
      envMapIntensity: 0.45,
    });
    const railBarGeo = new THREE.BoxGeometry(0.14, 0.1, 16);
    const postGeo = new THREE.CylinderGeometry(0.06, 0.07, 1.05, 6);
    const bollardMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.4,
      roughness: 0.38,
    });
    const bollardGeo = new THREE.CylinderGeometry(0.13, 0.15, 0.92, 8);
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.position.set(side * 28, 0.17, 0);
      curb.receiveShadow = true;
      this.root.add(curb);

      // Steel sidewalk guardrail segments along the north & south approaches
      for (const rz of [-42, -26, 26, 42]) {
        const topBar = new THREE.Mesh(railBarGeo, guardMat);
        topBar.position.set(side * 19.3, 1.12, rz);
        const midBar = new THREE.Mesh(railBarGeo, guardMat);
        midBar.position.set(side * 19.3, 0.74, rz);
        this.root.add(topBar, midBar);
        for (const pz of [-6, -2, 2, 6]) {
          const post = new THREE.Mesh(postGeo, guardMat);
          post.position.set(side * 19.3, 0.68, rz + pz);
          this.root.add(post);
        }
      }

      // Crosswalk edge bollards with warm dusk safety bands
      for (const bz of [-15.8, -10.2, 10.2, 15.8]) {
        const bol = new THREE.Mesh(bollardGeo, guardMat);
        bol.position.set(side * 19.2, 0.62, bz);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.16, 8), bollardMat);
        cap.position.set(side * 19.2, 0.96, bz);
        this.root.add(bol, cap);
        this.disposables.push(cap.geometry);
      }
    }
    this.disposables.push(curbGeo, curbMat, guardMat, railBarGeo, postGeo, bollardMat, bollardGeo);

    // 3. Detailed Multi-Story Glass Curtain-Wall Skyscrapers (background canyon behind destructible front towers!)
    const facadeSets = [
      createSkyscraperTextures('#162338', '#fbbf68', '#67e8f9', '#0d1322', 1, maxAnisotropy),
      createSkyscraperTextures('#1e2236', '#ff9b85', '#7dd3fc', '#10121f', 2, maxAnisotropy),
      createSkyscraperTextures('#142736', '#fde68a', '#93c5fd', '#0c161f', 3, maxAnisotropy),
    ];
    const buildingMats = facadeSets.map((set) => {
      this.disposables.push(set.map, set.emissiveMap, set.roughnessMap);
      const m = new THREE.MeshStandardMaterial({
        map: set.map,
        emissiveMap: set.emissiveMap,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.72,
        roughnessMap: set.roughnessMap,
        roughness: 0.42,
        metalness: 0.56,
        envMapIntensity: 0.42,
      });
      this.disposables.push(m);
      return m;
    });

    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x161925,
      roughness: 0.8,
      metalness: 0.3,
    });
    this.disposables.push(roofMat);

    const signTextures = [
      createNeonSignTexture('#1e0824', '#f472b6', ['東', '京', '幻', '想']),
      createNeonSignTexture('#061a2e', '#38e8ff', ['渋', '谷', '電', '脳']),
      createNeonSignTexture('#291108', '#fb923c', ['火', '炎', '神', '社']),
      createNeonSignTexture('#130b2e', '#a855f7', ['霊', '力', '戦', '記']),
    ];
    const signMats = signTextures.map((t) => {
      this.disposables.push(t);
      const m = new THREE.MeshBasicMaterial({ map: t });
      this.disposables.push(m);
      return m;
    });
    const signGeo = new THREE.BoxGeometry(0.45, 7.6, 2.5);
    const antennaGeo = new THREE.CylinderGeometry(0.08, 0.22, 9.5, 6);
    const acGeo = new THREE.BoxGeometry(3.2, 1.5, 3.2);
    this.disposables.push(signGeo, antennaGeo, acGeo);

    const towerLayout: Array<[number, number, number, number, number, number]> = [
      // Set back along ±44 so our grand destructible glass towers own the foreground boulevard!
      [-45, -46, 16, 62, 20, 0],
      [-44, -18, 15, 48, 18, 1],
      [-46, 10, 17, 66, 20, 2],
      [-45, 38, 16, 52, 19, 0],
      [-46, 66, 18, 46, 20, 1],
      [45, -46, 16, 66, 20, 2],
      [44, -18, 15, 50, 18, 0],
      [46, 10, 17, 58, 20, 1],
      [45, 38, 16, 44, 19, 2],
      [46, 66, 18, 54, 20, 0],
      // Staggered distant Shibuya skyline framing the glowing amber sunset horizon
      [-28, -94, 17, 74, 18, 1],
      [27, -98, 18, 82, 18, 0],
      [-56, -78, 22, 68, 22, 2],
      [56, -76, 22, 62, 22, 1],
      [-12, -124, 16, 48, 16, 2],
      [13, -130, 14, 40, 16, 1],
      [-68, 18, 18, 60, 24, 0],
      [68, 14, 18, 64, 24, 2],
    ];

    const billboardColors = [0xf472b6, 0x38e8ff, 0xfbbf24, 0xa855f7];
    towerLayout.forEach(([x, z, w, h, d, mi], idx) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const bldg = new THREE.Mesh(geo, buildingMats[mi]);
      bldg.position.set(x, h * 0.5, z);
      bldg.castShadow = castShadow && Math.abs(z) < 60;
      bldg.receiveShadow = true;
      this.root.add(bldg);
      this.disposables.push(geo);

      // Rooftop setback crown + AC + glowing aviation beacon mast
      const setbackGeo = new THREE.BoxGeometry(w * 0.65, 3.2, d * 0.65);
      const setback = new THREE.Mesh(setbackGeo, roofMat);
      setback.position.set(x, h + 1.6, z);
      this.root.add(setback);
      this.disposables.push(setbackGeo);

      const cap = new THREE.Mesh(acGeo, roofMat);
      cap.position.set(x, h + 3.6, z);
      this.root.add(cap);
      if (idx % 2 === 0) {
        const ant = new THREE.Mesh(antennaGeo, roofMat);
        ant.position.set(x + (x < 0 ? 2 : -2), h + 7.2, z);
        const beaconGeo = new THREE.SphereGeometry(0.28, 6, 6);
        const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2a55 });
        const beacon = new THREE.Mesh(beaconGeo, beaconMat);
        beacon.position.set(x + (x < 0 ? 2 : -2), h + 11.4, z);
        this.root.add(ant, beacon);
        this.disposables.push(beaconGeo, beaconMat);
      } else {
        // Rooftop cylindrical water tower on trestle legs
        const wtGeo = new THREE.CylinderGeometry(1.45, 1.45, 3.0, 10);
        const wtCapGeo = new THREE.ConeGeometry(1.65, 1.1, 10);
        const wtMesh = new THREE.Mesh(wtGeo, roofMat);
        wtMesh.position.set(x - (x < 0 ? 2.2 : -2.2), h + 4.8, z + 2.5);
        const wtCap = new THREE.Mesh(wtCapGeo, roofMat);
        wtCap.position.set(x - (x < 0 ? 2.2 : -2.2), h + 6.85, z + 2.5);
        this.root.add(wtMesh, wtCap);
        this.disposables.push(wtGeo, wtCapGeo);
      }

      // Wall-runnable facade collider for skyscrapers bordering the playable avenue
      if (Math.abs(x) < 50 && Math.abs(z) < 60) {
        this.platforms.push({
          id: `tower_${idx}`,
          minX: x - w * 0.5,
          maxX: x + w * 0.5,
          minZ: z - d * 0.5,
          maxZ: z + d * 0.5,
          topY: h,
          bottomY: 0,
          wallRunnable: true,
        });
      }

      // Vertical glowing neon sign + layered awning, balcony ledges, fire escape rails
      if (Math.abs(x) < 52 && Math.abs(z) < 55) {
        const faceSign = x < 0 ? 1 : -1;
        const faceX = x + faceSign * (w * 0.5);

        const sign = new THREE.Mesh(signGeo, signMats[idx % signMats.length]);
        sign.position.set(faceX + faceSign * 0.55, 11.5 + (idx % 3) * 5.2, z + 2);
        this.root.add(sign);

        // Glowing horizontal storefront ribbon billboard facing the street
        const bandGeo = new THREE.BoxGeometry(0.22, 1.35, d * 0.68);
        const bandMat = new THREE.MeshBasicMaterial({ color: billboardColors[idx % billboardColors.length] });
        const band = new THREE.Mesh(bandGeo, bandMat);
        band.position.set(faceX + faceSign * 0.14, 5.2 + (idx % 2) * 1.1, z);
        this.root.add(band);
        this.disposables.push(bandGeo, bandMat);

        // Ground-floor recessed storefront awning overhang (real architectural depth!)
        const awningGeo = new THREE.BoxGeometry(2.6, 0.36, d * 0.88);
        const awning = new THREE.Mesh(awningGeo, roofMat);
        awning.position.set(faceX + faceSign * 1.25, 4.1, z);
        this.root.add(awning);
        this.disposables.push(awningGeo);

        // Upper balcony cornice ledges breaking up flat box silhouette
        for (const ly of [11, 20, 29]) {
          if (ly < h - 4) {
            const ledgeGeo = new THREE.BoxGeometry(0.85, 0.32, d * 0.92);
            const ledge = new THREE.Mesh(ledgeGeo, roofMat);
            ledge.position.set(faceX + faceSign * 0.42, ly, z);
            this.root.add(ledge);
            this.disposables.push(ledgeGeo);
          }
        }
      }
    });

    // Climbable Mid-Level Parkour Podium Rooftops + Elevated Shibuya Pedestrian Overpass Deck
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x2a3044,
      roughness: 0.68,
      metalness: 0.35,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.42,
      metalness: 0.78,
    });
    const trimCyanMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff });
    this.disposables.push(deckMat, railMat, trimCyanMat);

    // Elevated pedestrian sky-bridge spanning the avenue at z = -22, y = 5.4 (Double Jump / Dash up!)
    const bridgeGeo = new THREE.BoxGeometry(54, 0.85, 5.2);
    const bridge = new THREE.Mesh(bridgeGeo, deckMat);
    bridge.position.set(0, 5.0, -22);
    bridge.receiveShadow = true;
    bridge.castShadow = castShadow;
    this.root.add(bridge);
    this.disposables.push(bridgeGeo);
    this.platforms.push({
      id: 'shibuya_overpass',
      minX: -27,
      maxX: 27,
      minZ: -24.6,
      maxZ: -19.4,
      topY: 5.45,
      bottomY: 4.55,
      wallRunnable: false,
    });

    const railGeo = new THREE.BoxGeometry(54, 0.95, 0.18);
    const stripGeo = new THREE.BoxGeometry(54, 0.16, 0.24);
    for (const sz of [-2.5, 2.5]) {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(0, 5.88, -22 + sz);
      const glow = new THREE.Mesh(stripGeo, trimCyanMat);
      glow.position.set(0, 4.95, -22 + sz * 1.04);
      this.root.add(rail, glow);
    }
    this.disposables.push(railGeo, stripGeo);

    // Walkable stepped parkour rooftops flanking both sides of the intersection
    const podiums: Array<[string, number, number, number, number, number]> = [
      ['pod_w_low', -19.5, -6, 6.2, 3.2, 10],
      ['pod_w_high', -20.5, -18, 6.5, 6.2, 10],
      ['pod_e_low', 19.5, 6, 6.2, 3.2, 10],
      ['pod_e_high', 20.5, -18, 6.5, 6.2, 10],
    ];
    for (const [id, px, pz, pw, ph, pd] of podiums) {
      const g = new THREE.BoxGeometry(pw, ph, pd);
      const m = new THREE.Mesh(g, deckMat);
      m.position.set(px, ph * 0.5, pz);
      m.receiveShadow = true;
      m.castShadow = castShadow;
      this.root.add(m);
      this.disposables.push(g);
      this.platforms.push({
        id,
        minX: px - pw * 0.5,
        maxX: px + pw * 0.5,
        minZ: pz - pd * 0.5,
        maxZ: pz + pd * 0.5,
        topY: ph,
        bottomY: 0,
        wallRunnable: true,
      });
    }

    // 4. Streetlamps & Overhead Utility Power Lines
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x262a38,
      roughness: 0.45,
      metalness: 0.75,
    });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd2a1 });
    const redLightMat = new THREE.MeshBasicMaterial({ color: 0xff3b5c });
    const poleGeo = new THREE.CylinderGeometry(0.14, 0.2, 8.2, 8);
    const armGeo = new THREE.BoxGeometry(2.8, 0.16, 0.16);
    const bulbGeo = new THREE.SphereGeometry(0.32, 8, 8);
    const wireMat = new THREE.LineBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.65 });
    this.disposables.push(poleMat, bulbMat, redLightMat, poleGeo, armGeo, bulbGeo, wireMat);

    for (let z = -34; z <= 36; z += 14) {
      for (const side of [-1, 1]) {
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(side * 17.4, 4.1, z);
        const arm = new THREE.Mesh(armGeo, poleMat);
        arm.position.set(side * 16.2, 8.1, z);
        const bulb = new THREE.Mesh(bulbGeo, bulbMat);
        bulb.position.set(side * 15.1, 7.95, z);
        this.root.add(pole, arm, bulb);
      }

      // Subtle overhead sagging cable connecting opposing poles
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const x = THREE.MathUtils.lerp(-17.4, 17.4, t);
        const sag = Math.sin(t * Math.PI) * 1.45;
        pts.push(new THREE.Vector3(x, 8.15 - sag, z));
      }
      const wGeo = new THREE.BufferGeometry().setFromPoints(pts);
      this.root.add(new THREE.Line(wGeo, wireMat));
      this.disposables.push(wGeo);
    }

    // Crossing Traffic Light Signal Gantry with 3-lens signal housings
    const gantry = new THREE.Mesh(new THREE.BoxGeometry(26, 0.36, 0.36), poleMat);
    gantry.position.set(0, 7.2, -16);
    const housingGeo = new THREE.BoxGeometry(1.45, 0.62, 0.45);
    const lensGeo = new THREE.SphereGeometry(0.18, 8, 8);
    const amberMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const greenMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    for (const gx of [-4.2, 4.2]) {
      const box = new THREE.Mesh(housingGeo, poleMat);
      box.position.set(gx, 6.9, -15.72);
      const rL = new THREE.Mesh(lensGeo, redLightMat);
      rL.position.set(gx - 0.42, 6.9, -15.46);
      const aL = new THREE.Mesh(lensGeo, amberMat);
      aL.position.set(gx, 6.9, -15.46);
      const gL = new THREE.Mesh(lensGeo, greenMat);
      gL.position.set(gx + 0.42, 6.9, -15.46);
      this.root.add(box, rL, aL, gL);
    }
    this.root.add(gantry);
    this.disposables.push(gantry.geometry, housingGeo, lensGeo, amberMat, greenMat);

    // 5. Crisp Diagonal Twilight Rain Streaks (LineSegments)
    const rainCount = quality === 'low' ? 180 : 420;
    const rainPos = new Float32Array(rainCount * 6);
    this.rainBase = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 62;
      const ry = Math.random() * 28;
      const rz = (Math.random() - 0.5) * 72;
      this.rainBase[i * 3] = rx;
      this.rainBase[i * 3 + 1] = ry;
      this.rainBase[i * 3 + 2] = rz;
      const o = i * 6;
      rainPos[o] = rx;
      rainPos[o + 1] = ry;
      rainPos[o + 2] = rz;
      rainPos[o + 3] = rx + 0.14;
      rainPos[o + 4] = ry - 1.25;
      rainPos[o + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xcfe8ff,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.root.add(this.rainLines);
    this.disposables.push(rainGeo, rainMat);
  }

  public getGroundHeight(_x: number, _z: number): number {
    return 0;
  }

  public getPlatforms(): PlatformCollider[] {
    return this.platforms;
  }

  public setQuality(quality: QualityLevel): void {
    this.rainLines.visible = quality !== 'low';
  }

  public update(elapsed: number, domainDarkness: number): void {
    this.skyMat.uniforms.uTime.value = elapsed;
    this.skyMat.uniforms.uDomain.value = domainDarkness;

    const posAttr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const count = this.rainBase.length / 3;
    for (let i = 0; i < count; i++) {
      const rx = this.rainBase[i * 3];
      const baseY = this.rainBase[i * 3 + 1];
      const rz = this.rainBase[i * 3 + 2];
      let y = (baseY - elapsed * 24.0) % 28;
      if (y < 0) y += 28;
      const o = i * 6;
      arr[o] = rx;
      arr[o + 1] = y;
      arr[o + 2] = rz;
      arr[o + 3] = rx + 0.14;
      arr[o + 4] = y - 1.25;
      arr[o + 5] = rz;
    }
    posAttr.needsUpdate = true;
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
