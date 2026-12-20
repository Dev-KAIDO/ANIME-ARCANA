import * as THREE from 'three';
import type { QualityLevel } from '../types/game';
import { getMeadowGroundHeight, LAKE_WATER_LEVEL } from '../engine/PlayerPhysics';
import { createPaintedStoneTextures } from '../engine/DestructionSystem';
import { WORLD_CONFIGS, type ArcanaWorld, type WorldEnvironmentConfig } from './types';

function createMeadowGroundTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#53883b';
  ctx.fillRect(0, 0, size, size);

  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#787878';
  bctx.fillRect(0, 0, size, size);

  // Rich layered organic grass soil & blade shading
  for (let i = 0; i < 2800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 4 + Math.random() * 18;
    const colors = [
      'rgba(116, 168, 68, 0.25)',
      'rgba(68, 122, 46, 0.24)',
      'rgba(142, 182, 82, 0.16)',
      'rgba(52, 92, 36, 0.24)',
    ];
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.44, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    bctx.fillStyle = i % 2 === 0 ? 'rgba(180,180,180,0.18)' : 'rgba(70,70,70,0.18)';
    bctx.beginPath();
    bctx.ellipse(x, y, r * 0.7, r * 0.35, Math.random() * Math.PI, 0, Math.PI * 2);
    bctx.fill();
  }

  // Subtle wildflower accents
  for (let i = 0; i < 240; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle =
      i % 4 === 0
        ? 'rgba(255, 250, 224, 0.56)'
        : i % 4 === 1
          ? 'rgba(186, 230, 253, 0.48)'
          : i % 4 === 2
            ? 'rgba(253, 220, 148, 0.48)'
            : 'rgba(248, 198, 212, 0.4)';
    ctx.beginPath();
    ctx.arc(x, y, 1.4 + Math.random() * 2.0, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(18, 18);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(18, 18);

  return { map, bumpMap };
}

/**
 * Generates a continuous sculpted mountain ridge ring (BufferGeometry)
 * with realistic peaks, saddles, and atmospheric slope shading — replacing sharp cones!
 */
function buildSculptedRidgeGeometry(
  innerR: number,
  outerR: number,
  radialSegs: number,
  baseHeight: number,
  ampHeight: number,
  seed: number,
): THREE.BufferGeometry {
  const geo = new THREE.RingGeometry(innerR, outerR, radialSegs, 5);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const dist = Math.hypot(x, z);
    const angle = Math.atan2(z, x);
    const t = THREE.MathUtils.clamp((dist - innerR) / Math.max(1, outerR - innerR), 0, 1);

    // Multi-frequency organic alpine ridge profile
    const n1 = Math.sin(angle * 7 + seed) * 0.5 + 0.5;
    const n2 = Math.sin(angle * 13 - seed * 1.7) * 0.5 + 0.5;
    const n3 = Math.cos(angle * 23 + seed * 0.6) * 0.5 + 0.5;
    const ridgeNoise = n1 * 0.5 + n2 * 0.32 + n3 * 0.18;
    const archProfile = Math.sin(t * Math.PI);
    const peakShape = Math.pow(ridgeNoise, 1.35) * ampHeight + baseHeight;
    const y = archProfile * peakShape - 4;
    pos.setY(i, y);

    // Altitude-based slope tinting (emerald base -> alpine slate -> misty snow ridge)
    const hNorm = THREE.MathUtils.clamp(y / (baseHeight + ampHeight * 0.9), 0, 1);
    if (seed > 2) {
      tmpCol.setRGB(0.28 + hNorm * 0.44, 0.42 + hNorm * 0.38, 0.46 + hNorm * 0.36);
    } else {
      tmpCol.setRGB(0.24 + hNorm * 0.24, 0.42 + hNorm * 0.2, 0.34 + hNorm * 0.16);
    }
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export class MeadowRuinsWorld implements ArcanaWorld {
  public readonly root = new THREE.Group();
  public readonly config: WorldEnvironmentConfig = WORLD_CONFIGS.meadow;
  public getGroundHeight(x: number, z: number): number {
    return getMeadowGroundHeight(x, z);
  }
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly waterMat: THREE.ShaderMaterial;
  private readonly grassMat: THREE.ShaderMaterial;
  private grassMesh: THREE.InstancedMesh;
  private readonly godRays: THREE.Mesh[] = [];
  private readonly floatingIslands: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  private readonly floatingRocks: Array<{ mesh: THREE.Mesh; baseY: number; phase: number; rotSpeed: number }> = [];
  private readonly pollenPoints: THREE.Points;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly castShadow: boolean;
  private quality: QualityLevel;

  constructor(maxAnisotropy: number, castShadow: boolean, quality: QualityLevel) {
    this.castShadow = castShadow;
    this.quality = quality;

    const stoneTex = createPaintedStoneTextures();
    stoneTex.map.anisotropy = maxAnisotropy;
    stoneTex.bumpMap.anisotropy = maxAnisotropy;
    stoneTex.roughnessMap.anisotropy = maxAnisotropy;
    this.disposables.push(
      stoneTex.map, stoneTex.bumpMap, stoneTex.roughnessMap, stoneTex.runeMap,
    );

    // 1) Atmospheric Anime Sky Dome with lush clouds & deep Crimson Domain shift
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uDomainDarkness: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.5, 0.36, -0.78).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uDomainDarkness;
        uniform vec3 uSunDir;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.03;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);

          vec3 zenithDay = vec3(0.08, 0.36, 0.62);
          vec3 midDay = vec3(0.28, 0.66, 0.82);
          vec3 horizonDay = vec3(0.88, 0.86, 0.72);

          vec3 skyCol = mix(horizonDay, midDay, smoothstep(0.0, 0.25, h));
          skyCol = mix(skyCol, zenithDay, smoothstep(0.22, 0.82, h));

          float sunDot = max(dot(dir, uSunDir), 0.0);
          skyCol += vec3(1.0, 0.9, 0.64) * pow(sunDot, 12.0) * 0.36;
          skyCol += vec3(1.0, 0.96, 0.84) * smoothstep(0.997, 0.9994, sunDot) * 0.92;

          if (dir.y > 0.02) {
            vec2 cloudUv = dir.xz / (dir.y + 0.14) * 1.25 + vec2(uTime * 0.007, uTime * 0.002);
            float n = fbm(cloudUv * 1.85);
            float cloudMask = smoothstep(0.42, 0.64, n) * smoothstep(0.02, 0.16, dir.y);
            float light = smoothstep(0.36, 0.74, fbm(cloudUv * 1.85 + uSunDir.xz * 0.26));
            vec3 cloudShade = vec3(0.52, 0.65, 0.74);
            vec3 cloudLit = vec3(0.98, 0.94, 0.84);
            vec3 cloudCol = mix(cloudShade, cloudLit, clamp(light * 0.78 + sunDot * 0.3, 0.0, 1.0));
            skyCol = mix(skyCol, cloudCol, cloudMask * 0.9);
          }

          // Pitch-dark Crimson Domain Expansion sky transformation
          vec3 zenithDomain = vec3(0.015, 0.002, 0.008);
          vec3 horizonDomain = vec3(0.26, 0.016, 0.045);
          vec3 domainCol = mix(horizonDomain, zenithDomain, smoothstep(0.0, 0.58, h));
          domainCol += vec3(0.95, 0.1, 0.22) * pow(sunDot, 10.0) * 0.38;
          skyCol = mix(skyCol, domainCol, uDomainDarkness);

          gl_FragColor = vec4(skyCol, 1.0);
        }
      `,
    });
    const skyGeo = new THREE.SphereGeometry(260, 32, 20);
    this.root.add(new THREE.Mesh(skyGeo, this.skyMat));
    this.disposables.push(skyGeo, this.skyMat);

    // 2) Soft Feathered Diagonal Golden Sun God-Rays
    const rayCanvas = document.createElement('canvas');
    rayCanvas.width = 128;
    rayCanvas.height = 256;
    const rCtx = rayCanvas.getContext('2d')!;
    const hGrad = rCtx.createLinearGradient(0, 0, 128, 0);
    hGrad.addColorStop(0, 'rgba(255,244,200,0)');
    hGrad.addColorStop(0.32, 'rgba(255,244,200,0.42)');
    hGrad.addColorStop(0.5, 'rgba(255,248,220,1)');
    hGrad.addColorStop(0.68, 'rgba(255,244,200,0.42)');
    hGrad.addColorStop(1, 'rgba(255,244,200,0)');
    rCtx.fillStyle = hGrad;
    rCtx.fillRect(0, 0, 128, 256);
    rCtx.globalCompositeOperation = 'destination-in';
    const vGrad = rCtx.createLinearGradient(0, 0, 0, 256);
    vGrad.addColorStop(0, 'rgba(255,255,255,0)');
    vGrad.addColorStop(0.24, 'rgba(255,255,255,1)');
    vGrad.addColorStop(0.74, 'rgba(255,255,255,0.58)');
    vGrad.addColorStop(1, 'rgba(255,255,255,0)');
    rCtx.fillStyle = vGrad;
    rCtx.fillRect(0, 0, 128, 256);
    const rayTex = new THREE.CanvasTexture(rayCanvas);
    rayTex.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(rayTex);

    const rayGeo = new THREE.PlaneGeometry(24, 108);
    for (let i = 0; i < 4; i++) {
      const rayMat = new THREE.MeshBasicMaterial({
        map: rayTex,
        color: 0xfff3c4,
        transparent: true,
        opacity: 0.085,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ray = new THREE.Mesh(rayGeo, rayMat);
      ray.position.set(-14 + i * 16, 26, -54 - (i % 2) * 8);
      ray.rotation.z = -0.58;
      this.root.add(ray);
      this.godRays.push(ray);
      this.disposables.push(rayMat);
    }
    this.disposables.push(rayGeo);

    // 3) Undulating Realistic PBR Meadow Terrain
    const terrainGeo = new THREE.PlaneGeometry(220, 220, 88, 88);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);
    const tmpColor = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const y = getMeadowGroundHeight(x, z);
      posAttr.setY(i, y);

      const dist = Math.hypot(x, z);
      if (y < LAKE_WATER_LEVEL + 0.18) {
        tmpColor.setHex(0xa8a586);
      } else if (dist > 44) {
        tmpColor.setHex(0x3a6432);
      } else {
        tmpColor.setHex(y > 1.0 ? 0x72a046 : 0x568b38);
      }
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const groundTex = createMeadowGroundTextures();
    groundTex.map.anisotropy = maxAnisotropy;
    groundTex.bumpMap.anisotropy = maxAnisotropy;
    const terrainMat = new THREE.MeshStandardMaterial({
      map: groundTex.map,
      bumpMap: groundTex.bumpMap,
      bumpScale: 0.14,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
      color: 0xffffff,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    this.root.add(terrain);
    this.disposables.push(terrainGeo, terrainMat, groundTex.map, groundTex.bumpMap);

    // 4) Reflective Semi-Realistic Lake
    const waterGeo = new THREE.CircleGeometry(24, 48);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uDomainDarkness: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uDomainDarkness;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          float ripple = sin(vWorldPos.x * 1.4 + uTime * 2.1) * cos(vWorldPos.z * 1.7 - uTime * 1.4) * 0.5 + 0.5;
          float ripple2 = sin((vWorldPos.x - vWorldPos.z) * 2.3 - uTime * 2.7) * 0.5 + 0.5;
          float r = mix(ripple, ripple2, 0.5);

          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - max(viewDir.y, 0.0), 3.0);

          vec3 deepCol = vec3(0.09, 0.34, 0.5);
          vec3 skyRefl = vec3(0.76, 0.88, 0.92);
          vec3 col = mix(deepCol, skyRefl, fresnel * 0.8 + r * 0.12);
          col += vec3(1.0, 0.95, 0.84) * smoothstep(0.86, 0.98, r) * 0.32;

          vec3 domainWater = vec3(0.14, 0.01, 0.03);
          col = mix(col, domainWater, uDomainDarkness * 0.9);

          gl_FragColor = vec4(col, 0.92);
        }
      `,
    });
    const lake = new THREE.Mesh(waterGeo, this.waterMat);
    lake.position.set(0, LAKE_WATER_LEVEL, -36);
    lake.scale.set(1.05, 1.0, 0.7);
    this.root.add(lake);
    this.disposables.push(waterGeo, this.waterMat);

    // Carved stone sanctuary compass ring at center
    const ringMat = new THREE.MeshStandardMaterial({
      map: stoneTex.map,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.16,
      roughnessMap: stoneTex.roughnessMap,
      roughness: 0.88,
      color: 0xc2baa8,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const centerRingGeo = new THREE.RingGeometry(8.2, 9.6, 56);
    centerRingGeo.rotateX(-Math.PI / 2);
    const centerRing = new THREE.Mesh(centerRingGeo, ringMat);
    centerRing.position.y = getMeadowGroundHeight(0, 0) + 0.04;
    centerRing.receiveShadow = true;
    this.root.add(centerRing);
    this.disposables.push(ringMat, centerRingGeo);

    // 5) Lush Swaying Instanced Grass Tufts
    this.grassMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uDomainDarkness: { value: 0 },
      },
      vertexShader: `
        uniform float uTime;
        varying float vHeight;
        varying vec3 vColor;
        void main() {
          vHeight = uv.y;
          #ifdef USE_INSTANCING_COLOR
            vColor = instanceColor;
          #else
            vColor = vec3(0.38, 0.68, 0.25);
          #endif
          vec3 pos = position;
          vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float sway = sin(uTime * 1.9 + wp.x * 0.24 + wp.z * 0.2) * 0.2 * (vHeight * vHeight);
          pos.x += sway;
          pos.z += sway * 0.45;
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uDomainDarkness;
        varying float vHeight;
        varying vec3 vColor;
        void main() {
          vec3 base = vColor * 0.56;
          vec3 tip = vColor * 1.18 + vec3(0.06, 0.06, 0.01);
          vec3 col = mix(base, tip, vHeight);
          col = mix(col, col * vec3(0.55, 0.16, 0.22), uDomainDarkness * 0.85);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.grassMesh = this.buildGrassInstances(quality);
    this.root.add(this.grassMesh);
    this.disposables.push(this.grassMat);

    // 6) Sculpted atmospheric mountain ridges (replaces sharp geometric cones!)
    this.buildMountainRidges();

    // 7) Floating monolith islands & carved towers (no black cartoon hulls)
    this.buildFloatingIslands(stoneTex);

    // 8) Broken stone arch bridge & lakeside aqueduct ruins
    this.buildLakeBridge(stoneTex);

    // 9) Meadow foreground boulders & realistic stylized trees
    this.buildMeadowProps(stoneTex);

    // 10) Soft radial golden spirit pollen motes
    this.pollenPoints = this.buildPollen();
    this.root.add(this.pollenPoints);
  }

  private buildGrassInstances(quality: QualityLevel): THREE.InstancedMesh {
    const count = quality === 'high' ? 4800 : quality === 'medium' ? 2800 : 1100;
    const bladeGeo = new THREE.PlaneGeometry(0.11, 0.54, 1, 2);
    bladeGeo.translate(0, 0.27, 0);
    const pos = bladeGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > 0.44) pos.setX(i, 0);
    }
    bladeGeo.computeVertexNormals();

    const mesh = new THREE.InstancedMesh(bladeGeo, this.grassMat, count);
    mesh.frustumCulled = false;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let placed = 0;
    let attempts = 0;

    while (placed < count && attempts < count * 4) {
      attempts++;
      const angle = Math.random() * Math.PI * 2;
      const dist = 3.2 + Math.sqrt(Math.random()) * 44;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      const y = getMeadowGroundHeight(x, z);
      if (y < LAKE_WATER_LEVEL + 0.14) continue;

      dummy.position.set(x, y - 0.04, z);
      dummy.rotation.set(0, Math.random() * Math.PI, (Math.random() - 0.5) * 0.2);
      const s = 0.72 + Math.random() * 0.85;
      dummy.scale.set(s, s * (0.72 + Math.random() * 0.62), s);
      dummy.updateMatrix();
      mesh.setMatrixAt(placed, dummy.matrix);

      color.setHSL(0.24 + (Math.random() - 0.5) * 0.04, 0.46 + Math.random() * 0.16, 0.36 + Math.random() * 0.12);
      mesh.setColorAt(placed, color);
      placed++;
    }
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.disposables.push(bladeGeo);
    return mesh;
  }

  public setQuality(quality: QualityLevel): void {
    if (quality === this.quality) return;
    this.quality = quality;
    this.root.remove(this.grassMesh);
    this.grassMesh.geometry.dispose();
    this.grassMesh = this.buildGrassInstances(quality);
    this.root.add(this.grassMesh);
  }

  private buildMountainRidges(): void {
    const midGeo = buildSculptedRidgeGeometry(76, 128, 84, 5, 22, 1.4);
    const farGeo = buildSculptedRidgeGeometry(122, 198, 96, 14, 42, 4.2);

    const midMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const farMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.98,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });

    const midRidge = new THREE.Mesh(midGeo, midMat);
    const farRidge = new THREE.Mesh(farGeo, farMat);
    this.root.add(midRidge, farRidge);
    this.disposables.push(midGeo, farGeo, midMat, farMat);
  }

  private buildFloatingIslands(stoneTex: {
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
    runeMap: THREE.CanvasTexture;
  }): void {
    const rockMat = new THREE.MeshStandardMaterial({
      map: stoneTex.map,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.24,
      roughnessMap: stoneTex.roughnessMap,
      roughness: 0.92,
      color: 0x999282,
    });
    const rockDarkMat = new THREE.MeshStandardMaterial({
      map: stoneTex.map,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.26,
      roughnessMap: stoneTex.roughnessMap,
      roughness: 0.95,
      color: 0x6c675b,
    });
    const towerMat = new THREE.MeshStandardMaterial({
      map: stoneTex.map,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.22,
      roughnessMap: stoneTex.roughnessMap,
      roughness: 0.86,
      color: 0xc2b9a5,
    });
    const runeMat = new THREE.MeshStandardMaterial({
      map: stoneTex.runeMap,
      emissiveMap: stoneTex.runeMap,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.0,
      roughness: 0.35,
    });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x427034, roughness: 0.95 });
    const vineMat = new THREE.MeshStandardMaterial({ color: 0x345d28, roughness: 0.96 });
    const sharedRockGeo = new THREE.DodecahedronGeometry(1.0, 1);
    const sharedBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.disposables.push(
      rockMat, rockDarkMat, towerMat, runeMat, mossMat, vineMat, sharedRockGeo, sharedBoxGeo,
    );

    const specs = [
      { x: -17.5, y: 15.6, z: -45, s: 1.15, phase: 0 },
      { x: 21.5, y: 18.8, z: -51, s: 0.96, phase: 2.1 },
    ];

    for (const sp of specs) {
      const g = new THREE.Group();
      g.position.set(sp.x, sp.y, sp.z);
      g.scale.setScalar(sp.s);

      const rockLayers = [
        { r: 5.5, y: -1.4, x: 0, z: 0, sx: 1.25, sy: 0.65, sz: 1.05, m: rockMat },
        { r: 4.0, y: -3.2, x: -0.6, z: 0.3, sx: 1.1, sy: 0.85, sz: 1.0, m: rockDarkMat },
        { r: 3.1, y: -2.8, x: 1.8, z: -0.5, sx: 0.95, sy: 0.95, sz: 0.85, m: rockMat },
        { r: 2.5, y: -5.4, x: 0.2, z: -0.2, sx: 0.95, sy: 1.1, sz: 0.9, m: rockDarkMat },
        { r: 1.5, y: -7.6, x: -0.2, z: 0.1, sx: 0.8, sy: 1.3, sz: 0.8, m: rockDarkMat },
      ];
      for (let i = 0; i < rockLayers.length; i++) {
        const L = rockLayers[i];
        const chunk = new THREE.Mesh(sharedRockGeo, L.m);
        chunk.scale.set(L.r * L.sx, L.r * L.sy, L.r * L.sz);
        chunk.position.set(L.x, L.y, L.z);
        chunk.rotation.set(i * 0.3, i * 1.1, i * 0.2);
        g.add(chunk);
      }

      const topGrass = new THREE.Mesh(sharedRockGeo, mossMat);
      topGrass.scale.set(7.2, 1.35, 6.2);
      topGrass.position.y = 0.2;
      g.add(topGrass);
      for (let v = 0; v < 5; v++) {
        const va = v * 1.25;
        const vine = new THREE.Mesh(sharedBoxGeo, vineMat);
        vine.scale.set(0.28, 2.2 + (v % 3) * 0.9, 0.16);
        vine.position.set(Math.cos(va) * 4.8, -1.1, Math.sin(va) * 3.8);
        g.add(vine);
      }

      const plinth = new THREE.Mesh(sharedBoxGeo, rockDarkMat);
      plinth.scale.set(5.4, 1.6, 5.2);
      plinth.position.y = 1.2;
      g.add(plinth);

      for (let t = 0; t < 3; t++) {
        const tier = new THREE.Mesh(sharedBoxGeo, t % 2 === 0 ? towerMat : rockMat);
        tier.scale.set(4.3 - t * 0.22, 3.0, 4.3 - t * 0.22);
        tier.position.set((t - 1) * 0.1, 3.4 + t * 2.85, 0);
        tier.rotation.y = t * 0.04;
        tier.castShadow = this.castShadow;
        g.add(tier);
      }

      const runeStrip = new THREE.Mesh(sharedBoxGeo, runeMat);
      runeStrip.scale.set(1.1, 5.8, 4.25);
      runeStrip.position.y = 5.9;
      g.add(runeStrip);

      for (let c = -1; c <= 1; c += 2) {
        const merlon = new THREE.Mesh(sharedBoxGeo, rockMat);
        merlon.scale.set(1.4, 1.35, 1.4);
        merlon.position.set(c * 1.35, 10.75, c * 1.1);
        g.add(merlon);
      }

      const archG = new THREE.Group();
      archG.position.set(4.5, 2.2, 0);
      const colL = new THREE.Mesh(sharedBoxGeo, towerMat);
      colL.scale.set(1.0, 4.6, 1.0);
      colL.position.set(-1.6, 1.2, 0);
      const colR = new THREE.Mesh(sharedBoxGeo, rockDarkMat);
      colR.scale.set(1.0, 3.8, 1.0);
      colR.position.set(1.6, 0.8, 0);
      const topArchGeo = new THREE.TorusGeometry(1.65, 0.42, 8, 18, Math.PI);
      const topArch = new THREE.Mesh(topArchGeo, towerMat);
      topArch.position.y = 3.2;
      archG.add(colL, colR, topArch);
      g.add(archG);
      this.disposables.push(topArchGeo);

      this.root.add(g);
      this.floatingIslands.push({ group: g, baseY: sp.y, phase: sp.phase });

      for (let r = 0; r < 6; r++) {
        const chip = new THREE.Mesh(sharedBoxGeo, r % 2 === 0 ? rockMat : rockDarkMat);
        chip.scale.set(1.2 + r * 0.14, 1.6 + (r % 2) * 0.6, 1.0);
        const angle = (r / 6) * Math.PI * 2;
        const baseY = sp.y + (r - 2.5) * 1.8;
        chip.position.set(
          sp.x + Math.cos(angle) * (9.5 + r * 0.8),
          baseY,
          sp.z + Math.sin(angle) * 6.5,
        );
        chip.rotation.set(r * 0.5, r * 0.9, r * 0.3);
        this.root.add(chip);
        this.floatingRocks.push({ mesh: chip, baseY, phase: sp.phase + r * 1.3, rotSpeed: 0.25 + r * 0.08 });
      }
    }
  }

  private buildLakeBridge(stoneTex: {
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  }): void {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex.map,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.2,
      roughnessMap: stoneTex.roughnessMap,
      roughness: 0.88,
      color: 0xc2b9a5,
    });
    const spanGeo = new THREE.BoxGeometry(9.6, 0.88, 3.6);
    const postGeo = new THREE.BoxGeometry(0.95, 2.3, 0.95);
    const colGeo = new THREE.BoxGeometry(1.5, 7.2, 1.5);
    const archGeo = new THREE.TorusGeometry(2.5, 0.65, 8, 18, Math.PI);
    this.disposables.push(stoneMat, spanGeo, postGeo, colGeo, archGeo);

    for (const side of [-1, 1]) {
      const span = new THREE.Mesh(spanGeo, stoneMat);
      span.position.set(side * 6.8, LAKE_WATER_LEVEL + 0.92, -31);
      span.rotation.z = side * -0.06;
      span.castShadow = this.castShadow;
      span.receiveShadow = true;
      this.root.add(span);

      const post = new THREE.Mesh(postGeo, stoneMat);
      post.position.set(side * 10.6, LAKE_WATER_LEVEL + 1.8, -29.8);
      this.root.add(post);
    }

    for (const x of [-18.5, 17.5]) {
      const archG = new THREE.Group();
      const gy = getMeadowGroundHeight(x, -42);
      archG.position.set(x, Math.max(LAKE_WATER_LEVEL, gy), -42);
      const colL = new THREE.Mesh(colGeo, stoneMat);
      colL.position.set(-2.5, 3.6, 0);
      const colR = new THREE.Mesh(colGeo, stoneMat);
      colR.position.set(2.5, 3.6, 0);
      const top = new THREE.Mesh(archGeo, stoneMat);
      top.position.y = 7.2;
      archG.add(colL, colR, top);
      this.root.add(archG);
    }
  }

  private buildMeadowProps(stoneTex: {
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  }): void {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x523927, roughness: 0.94 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x386e2f, roughness: 0.88 });
    const leafLightMat = new THREE.MeshStandardMaterial({ color: 0x5c963d, roughness: 0.84 });
    const rockMat = new THREE.MeshStandardMaterial({
      map: stoneTex.map,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.2,
      roughnessMap: stoneTex.roughnessMap,
      roughness: 0.92,
      color: 0x9b9586,
    });
    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.54, 4.4, 9);
    const canopyGeo = new THREE.DodecahedronGeometry(2.5, 1);
    const boulderGeo = new THREE.DodecahedronGeometry(1.0, 1);
    this.disposables.push(trunkMat, leafMat, leafLightMat, rockMat, trunkGeo, canopyGeo, boulderGeo);

    const treeCoords = [
      [-26, -18], [-32, 4], [-28, 22], [27, -14], [34, 6],
      [28, 24], [-38, -28], [38, -26], [-20, 32], [20, 34],
    ];
    for (let i = 0; i < treeCoords.length; i++) {
      const [x, z] = treeCoords[i];
      const y = getMeadowGroundHeight(x, z);
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.scale.setScalar(0.9 + (i % 3) * 0.24);

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 2.2;
      trunk.castShadow = this.castShadow;
      g.add(trunk);

      const c1 = new THREE.Mesh(canopyGeo, leafMat);
      c1.position.set(0, 5.1, 0);
      c1.scale.set(1.2, 0.82, 1.15);
      c1.castShadow = this.castShadow;
      g.add(c1);

      const c2 = new THREE.Mesh(canopyGeo, leafLightMat);
      c2.position.set(1.1, 6.2, 0.6);
      c2.scale.setScalar(0.76);
      g.add(c2);

      const c3 = new THREE.Mesh(canopyGeo, leafLightMat);
      c3.position.set(-1.1, 4.7, -0.7);
      c3.scale.setScalar(0.64);
      g.add(c3);

      this.root.add(g);
    }

    const boulders = [
      [-18, 12, 1.3], [17, 13, 1.5], [-8, -22, 1.1], [9, -23, 1.2], [-22, -4, 1.6], [22, -2, 1.4],
    ];
    for (let i = 0; i < boulders.length; i++) {
      const [bx, bz, bs] = boulders[i];
      const b = new THREE.Mesh(boulderGeo, rockMat);
      b.scale.set(bs * 1.3, bs * 0.65, bs * 1.0);
      b.position.set(bx, getMeadowGroundHeight(bx, bz) + bs * 0.25, bz);
      b.rotation.set(i * 0.3, i * 1.1, 0);
      b.receiveShadow = true;
      this.root.add(b);
    }
  }

  private buildPollen(): THREE.Points {
    const count = 130;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 68;
      positions[i * 3 + 1] = 0.8 + Math.random() * 14;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 68;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const sc = document.createElement('canvas');
    sc.width = 32;
    sc.height = 32;
    const sctx = sc.getContext('2d')!;
    const grad = sctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, 'rgba(255, 250, 210, 0.95)');
    grad.addColorStop(0.45, 'rgba(255, 240, 175, 0.45)');
    grad.addColorStop(1, 'rgba(255, 240, 175, 0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 32, 32);
    const tex = new THREE.CanvasTexture(sc);
    tex.colorSpace = THREE.SRGBColorSpace;

    const mat = new THREE.PointsMaterial({
      color: 0xfff5c0,
      map: tex,
      size: 0.48,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(geo, mat, tex);
    return new THREE.Points(geo, mat);
  }

  public update(elapsed: number, domainDarkness: number): void {
    this.skyMat.uniforms.uTime.value = elapsed;
    this.skyMat.uniforms.uDomainDarkness.value = domainDarkness;
    this.waterMat.uniforms.uTime.value = elapsed;
    this.waterMat.uniforms.uDomainDarkness.value = domainDarkness;
    this.grassMat.uniforms.uTime.value = elapsed;
    this.grassMat.uniforms.uDomainDarkness.value = domainDarkness;

    for (let i = 0; i < this.godRays.length; i++) {
      const m = this.godRays[i].material as THREE.MeshBasicMaterial;
      m.opacity = (0.068 + Math.sin(elapsed * 0.5 + i * 1.4) * 0.018) * (1 - domainDarkness);
    }

    for (const isl of this.floatingIslands) {
      isl.group.position.y = isl.baseY + Math.sin(elapsed * 0.55 + isl.phase) * 0.75;
    }
    for (const r of this.floatingRocks) {
      r.mesh.position.y = r.baseY + Math.sin(elapsed * 0.85 + r.phase) * 0.45;
      r.mesh.rotation.y += 0.004 * r.rotSpeed * 2;
    }

    this.pollenPoints.rotation.y = elapsed * 0.015;
    this.pollenPoints.position.y = Math.sin(elapsed * 0.4) * 0.3;
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
