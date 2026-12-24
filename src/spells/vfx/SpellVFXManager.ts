import * as THREE from 'three';
import type { SpellId } from '../../types/game';
import type { DestructionSystem } from '../../engine/DestructionSystem';
import type { AudioSynth } from '../AudioSynth';
import { applyAnimeRimGlow, type LoadedModelRig } from '../../engine/AssetLoader';
import {
  createMagicRuneCircleTexture,
  createPaintedKonFoxTexture,
} from './animeTextures';
import type { CinemaOverlayMode } from '../../ui/AnimeImpactOverlay';

export interface VfxImpactCallback {
  onHit: (shatteredCount: number, hitCount: number, shake: number, hitstop: number) => void;
  onImpactFlash?: (hexColor: string, durationMs: number, fovKick: number) => void;
  onCinemaOverlay?: (mode: CinemaOverlayMode, durationMs: number, angleDeg?: number) => void;
  onLevitate?: (vy: number) => void;
  onCombatDamage?: (pos: THREE.Vector3, radius: number, damage: number, colorHex: number) => void;
}

interface LightSlot {
  light: THREE.PointLight;
  priority: number;
  usedThisFrame: boolean;
}

interface ProjectileVfx {
  mesh: THREE.Object3D;
  spellId: SpellId;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  damage: number;
  age: number;
  maxAge: number;
  gravityPull: number;
  aoeRadius: number;
  shake: number;
  hitstop: number;
  colorHex: number;
  flashHex: string;
  shaderMats: THREE.ShaderMaterial[];
  lightIntensity: number;
  lightDistance: number;
  lightPriority: number;
}

interface SlashArc {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  age: number;
  maxAge: number;
  vel: THREE.Vector3;
  damage: number;
  hitDone: boolean;
  isDomain: boolean;
  radius: number;
  colorHex: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
}

interface ShockwaveDome {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
}

interface RuneCircleVfx {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  riseSpeed: number;
  rotSpeed: number;
}

interface LightningBolt {
  group: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
  haloMat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
}

interface SmokeSpriteVfx {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
  rotSpeed: number;
}

interface EnergyPillarVfx {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  age: number;
  maxAge: number;
  baseRadius: number;
}

interface ConvergingPairVfx {
  group: THREE.Group;
  orbA: THREE.Mesh;
  orbB: THREE.Mesh;
  mats: THREE.ShaderMaterial[];
  center: THREE.Vector3;
  axisRight: THREE.Vector3;
  axisUp: THREE.Vector3;
  age: number;
  maxAge: number;
  burstColor: number;
}

interface KonFoxSummon {
  group: THREE.Group;
  headRoot: THREE.Group;
  portalMesh: THREE.Mesh;
  portalMat: THREE.ShaderMaterial;
  upperJaw: THREE.Group;
  lowerJaw: THREE.Group;
  auraRibbons: THREE.Mesh[];
  crackRings: THREE.Mesh[];
  eyeTrails: THREE.Mesh[];
  bodyMats: THREE.ShaderMaterial[];
  spriteMat: THREE.MeshBasicMaterial | null;
  echoMat: THREE.MeshBasicMaterial | null;
  disposeGeos: THREE.BufferGeometry[];
  glbRig: LoadedModelRig | null;
  age: number;
  maxAge: number;
  active: boolean;
  snapped: boolean;
  originPos: THREE.Vector3;
  forwardDir: THREE.Vector3;
  targetPos: THREE.Vector3;
  targetPillarId: string | null;
}

interface ShadowClone {
  group: THREE.Group;
  orbitAngle: number;
  shootTimer: number;
  bobPhase: number;
}

interface ParticleState {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  size: number;
  color: THREE.Color;
}

interface SpiritTargetOrb {
  mesh: THREE.Group;
  angle: number;
  radius: number;
  baseY: number;
  speed: number;
  alive: boolean;
  respawnTimer: number;
  pos: THREE.Vector3;
  colorHex: number;
}

// ---------------------------------------------------------------------------
// Shared GLSL Noise & Fresnel Utility Library
// ---------------------------------------------------------------------------
const GLSL_NOISE = /* glsl */ `
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(
      mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
      mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x),
      f.y
    ),
    mix(
      mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
      mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x),
      f.y
    ),
    f.z
  );
}

float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise3(p);
    p *= 2.04;
    a *= 0.5;
  }
  return v;
}
`;

function createPlasmaOrbMaterial(
  coreHex: number,
  midHex: number,
  rimHex: number,
  speed = 2.4,
  scale = 2.2,
  opacity = 0.94,
  additive = false,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: !additive,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uCore: { value: new THREE.Color(coreHex) },
      uMid: { value: new THREE.Color(midHex) },
      uRim: { value: new THREE.Color(rimHex) },
      uSpeed: { value: speed },
      uScale: { value: scale },
      uOpacity: { value: opacity },
      uPulse: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSpeed;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vPos;
      ${GLSL_NOISE}
      void main() {
        float n = fbm(position * 1.45 + vec3(uTime * uSpeed * 0.45, -uTime * uSpeed * 0.3, 0.0));
        vec3 displaced = position + normal * (n - 0.45) * 0.14;
        vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
        vPos = position;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCore;
      uniform vec3 uMid;
      uniform vec3 uRim;
      uniform float uSpeed;
      uniform float uScale;
      uniform float uOpacity;
      uniform float uPulse;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vPos;
      ${GLSL_NOISE}
      void main() {
        vec3 q = vPos * uScale + vec3(
          uTime * uSpeed * 0.65,
          sin(uTime * uSpeed * 0.5) * 1.1,
          -uTime * uSpeed * 0.55
        );
        float n1 = fbm(q);
        float n2 = fbm(q * 1.85 + vec3(n1 * 2.2, -uTime * uSpeed * 0.8, 1.7));
        float fresnel = pow(1.0 - max(dot(normalize(vNormalW), normalize(vViewDir)), 0.0), 2.15);
        vec3 col = mix(uCore, uMid, smoothstep(0.22, 0.78, n2));
        col = mix(col, uRim, clamp(fresnel * 1.18 + n1 * 0.28, 0.0, 1.0));
        float alpha = uOpacity * clamp(0.65 + fresnel * 0.55 + n2 * 0.25, 0.0, 1.0);
        gl_FragColor = vec4(col * uPulse, alpha);
      }
    `,
  });
}

function createCoronaMaterial(
  colorHex: number,
  power = 2.6,
  intensity = 1.15,
  pulseSpeed = 4.0,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uPower: { value: power },
      uIntensity: { value: intensity },
      uPulseSpeed: { value: pulseSpeed },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uPower;
      uniform float uIntensity;
      uniform float uPulseSpeed;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        float fresnel = pow(1.0 - max(dot(normalize(vNormalW), normalize(vViewDir)), 0.0), uPower);
        float pulse = 0.85 + 0.15 * sin(uTime * uPulseSpeed);
        gl_FragColor = vec4(uColor * uIntensity * pulse, fresnel * 0.88);
      }
    `,
  });
}

function createSpectralBodyMaterial(
  baseHex: number,
  midHex: number,
  rimHex: number,
  opacity = 0.92,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uBase: { value: new THREE.Color(baseHex) },
      uMid: { value: new THREE.Color(midHex) },
      uRim: { value: new THREE.Color(rimHex) },
      uOpacity: { value: opacity },
      uFade: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      ${GLSL_NOISE}
      void main() {
        float wave = fbm(position * 1.15 + vec3(0.0, -uTime * 1.8, uTime * 0.6));
        vec3 displaced = position + normal * (wave - 0.5) * 0.07;
        vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
        vLocalPos = position;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uBase;
      uniform vec3 uMid;
      uniform vec3 uRim;
      uniform float uOpacity;
      uniform float uFade;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      ${GLSL_NOISE}
      void main() {
        vec3 n = normalize(vNormalW);
        vec3 v = normalize(vViewDir);
        float ndotv = max(dot(n, v), 0.0);
        float fresnel = pow(1.0 - ndotv, 1.75);
        float wisps = fbm(vLocalPos * 2.1 + vec3(0.0, -uTime * 2.5, sin(uTime * 1.3)));
        float streaks = smoothstep(0.38, 0.86, wisps);
        vec3 col = mix(uBase, uMid, streaks * 0.72);
        col = mix(col, uRim, clamp(fresnel * 1.35 + streaks * 0.22, 0.0, 1.0));
        // Subtle directional rim highlight for sculpted anime silhouette
        float topRim = pow(clamp(n.y * 0.5 + 0.5, 0.0, 1.0), 3.0) * 0.25;
        col += uRim * topRim;
        float alpha = uOpacity * uFade * clamp(0.72 + fresnel * 0.35 + streaks * 0.14, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createPortalShaderMaterial(
  innerHex: number,
  swirlHex: number,
  rimHex: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uInner: { value: new THREE.Color(innerHex) },
      uSwirl: { value: new THREE.Color(swirlHex) },
      uRim: { value: new THREE.Color(rimHex) },
      uOpacity: { value: 1.0 },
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
      uniform vec3 uInner;
      uniform vec3 uSwirl;
      uniform vec3 uRim;
      uniform float uOpacity;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float a = atan(p.y, p.x);
        float swirl = a + 4.5 * r - uTime * 3.1;
        float n1 = fbm(vec3(cos(swirl) * 2.1, sin(swirl) * 2.1, r * 3.2 - uTime * 1.4));
        float n2 = fbm(vec3(p * 3.8, uTime * 1.1));
        float jagged = r + (n1 - 0.5) * 0.18 + (n2 - 0.5) * 0.08;
        float core = smoothstep(0.46, 0.04, jagged);
        float arm = pow(max(0.0, sin(swirl * 3.0 + n1 * 2.2)), 4.0);
        float ring = smoothstep(0.56, 0.72, jagged) * smoothstep(0.88, 0.72, jagged);
        float outerFade = smoothstep(0.92, 0.44, jagged);
        vec3 col = mix(uInner, uSwirl, arm * 0.85 * outerFade);
        col += uRim * ring * (0.85 + n2 * 0.6);
        float alpha = outerFade * uOpacity * clamp(0.76 * core + 0.68 * arm * (1.0 - r * 0.6) + 0.78 * ring, 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createBeamShaderMaterial(
  coreHex: number,
  edgeHex: number,
  isOuter = false,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uCore: { value: new THREE.Color(coreHex) },
      uEdge: { value: new THREE.Color(edgeHex) },
      uOpacity: { value: isOuter ? 0.52 : 0.95 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCore;
      uniform vec3 uEdge;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      ${GLSL_NOISE}
      void main() {
        float scroll = vUv.y * 5.0 - uTime * 11.5;
        float n = fbm(vec3(vUv.x * 8.0, scroll, uTime * 2.0));
        float streaks = pow(smoothstep(0.28, 0.9, n), 1.4);
        float viewAlign = abs(dot(normalize(vNormalW), normalize(vViewDir)));
        float coreBand = pow(viewAlign, 1.8);
        vec3 col = mix(uEdge, uCore, clamp(coreBand + streaks * 0.45, 0.0, 1.0));
        float tipFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        float alpha = uOpacity * tipFade * (0.42 + coreBand * 0.55 + streaks * 0.35);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createSlashRibbonMaterial(
  coreHex: number,
  edgeHex: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uCore: { value: new THREE.Color(coreHex) },
      uEdge: { value: new THREE.Color(edgeHex) },
      uOpacity: { value: 1.0 },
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
      uniform vec3 uCore;
      uniform vec3 uEdge;
      uniform float uOpacity;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        float arc = sin(vUv.x * 3.14159265);
        float edge = sin(vUv.y * 3.14159265);
        float n = fbm(vec3(vUv.x * 9.0 - uTime * 8.0, vUv.y * 4.0, uTime * 3.0));
        float razor = pow(edge, 1.65) * pow(arc, 0.65);
        vec3 col = mix(uEdge, uCore, clamp(razor * 1.25 + n * 0.25, 0.0, 1.0));
        float alpha = razor * uOpacity * (0.72 + n * 0.45);
        gl_FragColor = vec4(col * 1.35, alpha);
      }
    `,
  });
}

function createDomainDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      ${GLSL_NOISE}
      void main() {
        vec3 p = normalize(vWorldPos);
        float height = clamp(p.y * 0.5 + 0.5, 0.0, 1.0);
        float n = fbm(vec3(p.xz * 6.5, p.y * 3.0 - uTime * 0.35));
        float gridRing = smoothstep(0.95, 0.995, abs(sin(p.y * 28.0 + uTime * 0.8)));
        float meridian = smoothstep(0.97, 0.998, abs(sin(atan(p.z, p.x) * 12.0)));
        float horizonGlow = pow(1.0 - abs(p.y), 3.6);
        vec3 voidCol = vec3(0.035, 0.004, 0.012);
        vec3 crimson = vec3(0.76, 0.05, 0.14);
        vec3 scar = vec3(1.0, 0.25, 0.34);
        vec3 col = mix(voidCol, crimson, horizonGlow * 0.65 + n * 0.22);
        col += scar * (gridRing * 0.18 + meridian * 0.09) * smoothstep(0.1, 0.7, 1.0 - height * 0.5);
        gl_FragColor = vec4(col, uOpacity * 0.9);
      }
    `,
  });
}

function createAegisShieldMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPos = position;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vPos;
      void main() {
        float fresnel = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 2.2);
        // Clean faceted hexagonal energy lattice approximation
        float latA = abs(sin((vPos.x * 4.5 + vPos.y * 2.6) * 2.4 + uTime * 0.9));
        float latB = abs(sin((vPos.z * 4.5 - vPos.y * 2.6) * 2.4 - uTime * 0.9));
        float lattice = smoothstep(0.92, 0.99, max(latA, latB));
        float scan = smoothstep(0.85, 1.0, sin(vPos.y * 5.0 - uTime * 4.0));
        vec3 base = vec3(0.42, 0.36, 0.98);
        vec3 cyan = vec3(0.32, 0.92, 1.0);
        vec3 col = mix(base, cyan, clamp(fresnel + scan * 0.5, 0.0, 1.0));
        float alpha = uOpacity * (fresnel * 0.68 + lattice * 0.24 + scan * 0.14);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createScorchRingMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.9 },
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
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float n = fbm(vec3(p * 4.5, uTime * 2.5));
        float ring = smoothstep(0.55, 0.82, r) * smoothstep(1.0, 0.84, r);
        float glow = ring * (0.65 + n * 0.7);
        gl_FragColor = vec4(uColor * 1.4, glow * uOpacity);
      }
    `,
  });
}

function createEnergyPillarMaterial(colorHex: number, edgeHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uEdge: { value: new THREE.Color(edgeHex) },
      uOpacity: { value: 0.9 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uEdge;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      ${GLSL_NOISE}
      void main() {
        float edgeFade = pow(abs(dot(normalize(vNormalW), normalize(vViewDir))), 2.95);
        float vFade = smoothstep(0.0, 0.09, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        float streaks = fbm(vec3(vUv.x * 10.0, vUv.y * 4.5 - uTime * 5.2, uTime * 1.2));
        float band = smoothstep(0.32, 0.92, streaks);
        vec3 col = mix(uEdge, uColor, clamp(edgeFade * 0.8 + band * 0.5, 0.0, 1.0));
        gl_FragColor = vec4(col * 1.2, edgeFade * vFade * (0.45 + band * 0.55) * uOpacity);
      }
    `,
  });
}

// ---------------------------------------------------------------------------
// SpellVFXManager
// ---------------------------------------------------------------------------
export class SpellVFXManager {
  public readonly root = new THREE.Group();

  // Shared reusable geometries (never leak per cast)
  private readonly sharedUnitSphere = new THREE.SphereGeometry(1, 24, 18);
  private readonly sharedRingGeo = new THREE.TorusGeometry(1, 0.045, 10, 44);
  private readonly sharedDiscGeo = new THREE.PlaneGeometry(2, 2);
  private readonly sharedSlashGeo: THREE.BufferGeometry;
  private readonly sharedParticleGeo = new THREE.ConeGeometry(0.028, 0.28, 4);
  private readonly sharedBoltGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  private readonly sharedDiamondGeo = new THREE.OctahedronGeometry(0.38, 0);
  private readonly sharedParticleMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Strict reusable pool of MAX 3 dynamic PointLights (eliminates FPS collapses)
  private readonly lightPool: LightSlot[] = [];

  // Persistent Spell Structures
  private readonly domainDome: THREE.Mesh;
  private readonly domainMat: THREE.ShaderMaterial;
  private domainTimer = 0;
  private domainIntensity = 0;
  private domainSlashTimer = 0;
  private readonly domainCenter = new THREE.Vector3();

  private readonly beamGroup = new THREE.Group();
  private readonly beamCoreMat: THREE.ShaderMaterial;
  private readonly beamOuterMat: THREE.ShaderMaterial;
  private readonly beamRings: THREE.Mesh[] = [];
  private readonly beamFlareMat: THREE.ShaderMaterial;
  private beamTimer = 0;
  private beamDamageAccum = 0;

  private readonly aegisGroup = new THREE.Group();
  private readonly aegisMat: THREE.ShaderMaterial;
  private readonly aegisRings: THREE.Mesh[] = [];
  private aegisTimer = 0;

  private readonly kon: KonFoxSummon;
  private readonly clones: ShadowClone[] = [];
  private cloneTimer = 0;
  private readonly cloneBodyMat: THREE.ShaderMaterial;
  private readonly cloneEyeMat: THREE.MeshBasicMaterial;

  // Dynamic active pools
  private readonly projectiles: ProjectileVfx[] = [];
  private readonly slashes: SlashArc[] = [];
  private readonly shockwaves: ShockwaveRing[] = [];
  private readonly shockDomes: ShockwaveDome[] = [];
  private readonly runeCircles: RuneCircleVfx[] = [];
  private readonly bolts: LightningBolt[] = [];
  private readonly smokeSprites: SmokeSpriteVfx[] = [];
  private readonly pillars: EnergyPillarVfx[] = [];
  private readonly convergingPairs: ConvergingPairVfx[] = [];
  private readonly sharedPillarGeo = new THREE.CylinderGeometry(0.65, 1.0, 1, 20, 1, true);
  private readonly spiritTargets: SpiritTargetOrb[] = [];
  private readonly spiritOrbMats: THREE.ShaderMaterial[] = [];
  private readonly konSpriteTex: THREE.CanvasTexture;
  private konTexExternal: THREE.Texture | null = null;
  private runeCircleTex: THREE.Texture;
  private readonly runeCircleTexFallback: THREE.CanvasTexture;
  private runeTexExternal: THREE.Texture | null = null;
  private smokeTex: THREE.Texture | null = null;
  private fireTex: THREE.Texture | null = null;
  private readonly sharedRunePlaneGeo: THREE.PlaneGeometry;

  // Instanced particle pool (1 draw call!)
  private readonly MAX_PARTICLES = 320;
  private readonly particleMesh: THREE.InstancedMesh;
  private readonly particles: ParticleState[] = [];
  private particleCursor = 0;
  private readonly dummy = new THREE.Object3D();
  private readonly _tmpVec = new THREE.Vector3();
  private readonly _tmpDir = new THREE.Vector3();
  private readonly _up = new THREE.Vector3(0, 1, 0);
  private readonly _quat = new THREE.Quaternion();

  constructor() {
    this.sharedSlashGeo = this.buildCrescentSlashGeometry();
    this.konSpriteTex = createPaintedKonFoxTexture();
    this.runeCircleTexFallback = createMagicRuneCircleTexture();
    this.runeCircleTex = this.runeCircleTexFallback;
    this.sharedRunePlaneGeo = new THREE.PlaneGeometry(1, 1);

    // Load studio-grade illustrated anime VFX sprites (graceful fallback if missing)
    const texLoader = new THREE.TextureLoader();
    const baseUrl = import.meta.env.BASE_URL || '/';
    texLoader.load(`${baseUrl}assets/vfx/kon_fox_head.png`, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      this.konTexExternal = tex;
      if (this.kon.spriteMat) {
        this.kon.spriteMat.map = tex;
        this.kon.spriteMat.needsUpdate = true;
      }
      if (this.kon.echoMat) {
        this.kon.echoMat.map = tex;
        this.kon.echoMat.needsUpdate = true;
      }
    });
    texLoader.load(`${baseUrl}assets/vfx/rune_circle.png`, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      this.runeTexExternal = tex;
      this.runeCircleTex = tex;
    });
    texLoader.load(`${baseUrl}assets/vfx/smoke_puff.png`, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      this.smokeTex = tex;
    });
    texLoader.load(`${baseUrl}assets/vfx/fire_explosion.png`, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      this.fireTex = tex;
    });

    // 1. Strict 3-PointLight pool
    for (let i = 0; i < 3; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 1, 1.8);
      light.visible = false;
      this.root.add(light);
      this.lightPool.push({ light, priority: -1, usedThisFrame: false });
    }

    // 2. Crimson Domain Void Dome
    this.domainMat = createDomainDomeMaterial();
    this.domainDome = new THREE.Mesh(
      new THREE.SphereGeometry(56, 32, 22),
      this.domainMat,
    );
    this.domainDome.visible = false;
    this.root.add(this.domainDome);

    // 3. Azure Wave (Kamehameha) Shader Beam
    const coreGeo = new THREE.CylinderGeometry(0.42, 0.56, 1, 18, 1, true);
    coreGeo.translate(0, 0.5, 0);
    const outerGeo = new THREE.CylinderGeometry(0.88, 1.18, 1, 20, 1, true);
    outerGeo.translate(0, 0.5, 0);

    this.beamCoreMat = createBeamShaderMaterial(0xe0faff, 0x38bdf8, false);
    this.beamOuterMat = createBeamShaderMaterial(0x38bdf8, 0x1d4ed8, true);
    this.beamFlareMat = createPlasmaOrbMaterial(0xffffff, 0x38e8ff, 0x0284c7, 5.2, 3.0, 0.88, true);

    const beamCore = new THREE.Mesh(coreGeo, this.beamCoreMat);
    const beamOuter = new THREE.Mesh(outerGeo, this.beamOuterMat);
    beamCore.rotation.x = Math.PI / 2;
    beamOuter.rotation.x = Math.PI / 2;
    this.beamGroup.add(beamOuter, beamCore);

    const flareMesh = new THREE.Mesh(this.sharedUnitSphere, this.beamFlareMat);
    flareMesh.scale.setScalar(1.05);
    this.beamGroup.add(flareMesh);

    const ringMat = createCoronaMaterial(0x7dd3fc, 1.4, 1.25, 7.0);
    for (let i = 0; i < 6; i++) {
      const r = new THREE.Mesh(this.sharedRingGeo, ringMat);
      r.scale.setScalar(1.12 + (i % 2) * 0.25);
      this.beamRings.push(r);
      this.beamGroup.add(r);
    }
    this.beamGroup.visible = false;
    this.root.add(this.beamGroup);

    // 4. Aegis Barrier Shield
    this.aegisMat = createAegisShieldMaterial();
    const shieldSphere = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 28, 22),
      this.aegisMat,
    );
    this.aegisGroup.add(shieldSphere);
    const aegisRingMat = createCoronaMaterial(0x67e8f9, 1.5, 1.1, 5.0);
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(this.sharedRingGeo, aegisRingMat);
      ring.scale.setScalar(2.38 + i * 0.16);
      ring.rotation.x = i === 0 ? Math.PI * 0.35 : -Math.PI * 0.32;
      this.aegisRings.push(ring);
      this.aegisGroup.add(ring);
    }
    this.aegisGroup.visible = false;
    this.root.add(this.aegisGroup);

    // 5. Kon Spirit Fox (Sculpted Dark-Spectral Fresnel Entity + Swirling Portal)
    this.kon = this.buildKonFoxSummon();
    this.root.add(this.kon.group);

    // 6. Shadow Clones (Spectral Humanoid Fresnel Silhouettes)
    this.cloneBodyMat = createSpectralBodyMaterial(0x0d1528, 0x1e3a8a, 0x38bdf8, 0.85);
    this.cloneEyeMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
    for (let i = 0; i < 3; i++) {
      const clone = this.buildShadowClone(i * ((Math.PI * 2) / 3));
      this.clones.push(clone);
      this.root.add(clone.group);
    }

    // 6b. Floating Spirit Crystal Talismans (sleek, subtle outer-arena combo targets — no garish planets!)
    const targetColors = [
      { core: 0xffe4e6, mid: 0xe11d48, rim: 0xfda4af, hex: 0xf43f5e },
      { core: 0xf0f9ff, mid: 0x0ea5e9, rim: 0x7dd3fc, hex: 0x38e8ff },
      { core: 0xfaf5ff, mid: 0x9333ea, rim: 0xd8b4fe, hex: 0xa855f7 },
      { core: 0xfefce8, mid: 0xd97706, rim: 0xfde68a, hex: 0xfbbf24 },
    ];
    for (let i = 0; i < targetColors.length; i++) {
      const tc = targetColors[i];
      const grp = new THREE.Group();
      const coreMat = createPlasmaOrbMaterial(tc.core, tc.mid, tc.rim, 2.2, 1.8, 0.78, false);
      const ringMat = createCoronaMaterial(tc.rim, 1.2, 0.85, 3.2);
      this.spiritOrbMats.push(coreMat, ringMat);
      const crystal = new THREE.Mesh(this.sharedDiamondGeo, coreMat);
      crystal.scale.set(0.85, 1.45, 0.85);
      const haloRing = new THREE.Mesh(this.sharedRingGeo, ringMat);
      haloRing.scale.setScalar(0.62);
      haloRing.rotation.x = Math.PI * 0.45;
      grp.add(crystal, haloRing);
      this.root.add(grp);
      this.spiritTargets.push({
        mesh: grp,
        angle: (i / targetColors.length) * Math.PI * 2 + 0.55,
        radius: 24 + (i % 2) * 5.5,
        baseY: 7.8 + (i % 2) * 2.8,
        speed: (i % 2 === 0 ? 1 : -1) * (0.22 + i * 0.04),
        alive: true,
        respawnTimer: 0,
        pos: new THREE.Vector3(),
        colorHex: tc.hex,
      });
    }

    // 7. Instanced Particle Pool
    this.particleMesh = new THREE.InstancedMesh(
      this.sharedParticleGeo,
      this.sharedParticleMat,
      this.MAX_PARTICLES,
    );
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.root.add(this.particleMesh);

    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        age: 0,
        maxAge: 1,
        size: 0,
        color: new THREE.Color(1, 1, 1),
      });
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      this.particleMesh.setColorAt(i, new THREE.Color(1, 1, 1));
    }
  }

  private buildCrescentSlashGeometry(): THREE.BufferGeometry {
    const segs = 22;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const outerR = 3.2;
    const innerR = 1.9;
    const arcSpan = Math.PI * 0.86;

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const angle = (t - 0.5) * arcSpan;
      const taper = Math.sin(t * Math.PI);
      const rIn = outerR - (outerR - innerR) * taper;
      const xOut = Math.sin(angle) * outerR;
      const yOut = Math.cos(angle) * outerR * 0.45 - outerR * 0.35;
      const xIn = Math.sin(angle) * rIn;
      const yIn = Math.cos(angle) * rIn * 0.45 - outerR * 0.35;
      const zCurve = (1 - taper) * 0.65;

      positions.push(xIn, yIn, zCurve, xOut, yOut, -zCurve * 0.25);
      uvs.push(t, 0, t, 1);

      if (i < segs) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  private buildKonFoxSummon(): KonFoxSummon {
    const group = new THREE.Group();
    group.visible = false;

    const bodyMats: THREE.ShaderMaterial[] = [];
    const disposeGeos: THREE.BufferGeometry[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposeGeos.push(g);
      return g;
    };

    // Swirling obsidian-crimson-orange void spiral vortex portal behind the 2.5D Kitsune
    const portalMat = createPortalShaderMaterial(0x040106, 0xd9480f, 0xff2a55);
    const portalGeo = trackGeo(new THREE.PlaneGeometry(18.5, 18.5));
    const portalMesh = new THREE.Mesh(portalGeo, portalMat);
    portalMesh.position.set(0, 0.45, -3.2);
    group.add(portalMesh);

    // Rotating calligraphic neon rune & crack rings framing the portal
    const crimsonRiftMat = createCoronaMaterial(0xff1e4d, 1.15, 1.65, 8.5);
    const orangeRiftMat = createCoronaMaterial(0xfb923c, 1.1, 1.55, 7.0);
    bodyMats.push(crimsonRiftMat, orangeRiftMat);

    const crackRings: THREE.Mesh[] = [];
    const outerCrackGeo = trackGeo(new THREE.RingGeometry(4.8, 5.38, 6));
    const crackRingA = new THREE.Mesh(outerCrackGeo, crimsonRiftMat);
    crackRingA.position.set(0, 0.25, -2.5);
    group.add(crackRingA);
    crackRings.push(crackRingA);

    const innerCrackGeo = trackGeo(new THREE.RingGeometry(3.45, 3.88, 8));
    const crackRingB = new THREE.Mesh(innerCrackGeo, orangeRiftMat);
    crackRingB.position.set(0, 0.25, -2.1);
    group.add(crackRingB);
    crackRings.push(crackRingB);

    // 2.5D Layered Painted Anime Kitsune Spirit Fox (NO spheres/boxes/cones!)
    const headRoot = new THREE.Group();
    group.add(headRoot);

    const upperJaw = new THREE.Group();
    const lowerJaw = new THREE.Group();
    headRoot.add(upperJaw, lowerJaw);

    const spriteMat = new THREE.MeshBasicMaterial({
      map: this.konTexExternal ?? this.konSpriteTex,
      transparent: true,
      alphaTest: 0.02,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const foxPlaneGeo = trackGeo(new THREE.PlaneGeometry(12.2, 12.2));
    const foxMain = new THREE.Mesh(foxPlaneGeo, spriteMat);
    foxMain.position.set(0, 0.4, 0.2);
    upperJaw.add(foxMain);

    // Subtle parallax crimson energy afterimage behind the painted Kitsune
    const afterImageMat = new THREE.MeshBasicMaterial({
      map: this.konTexExternal ?? this.konSpriteTex,
      color: 0xff1e4d,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const foxEcho = new THREE.Mesh(foxPlaneGeo, afterImageMat);
    foxEcho.position.set(0, 0.3, -0.85);
    foxEcho.scale.setScalar(1.09);
    lowerJaw.add(foxEcho);

    // Sweeping dark-crimson & orange energy ribbons erupting from the rift vortex
    const auraRibbons: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s < 5; s++) {
        const rad = 2.8 + s * 0.85;
        const twist = ang + s * 0.46;
        pts.push(new THREE.Vector3(Math.cos(twist) * rad, Math.sin(twist) * rad, -0.5 - s * 1.1));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const ribbonGeo = trackGeo(new THREE.TubeGeometry(curve, 18, 0.18 - (i % 2) * 0.05, 6, false));
      const ribbon = new THREE.Mesh(ribbonGeo, i % 2 === 0 ? crimsonRiftMat : orangeRiftMat);
      auraRibbons.push(ribbon);
      headRoot.add(ribbon);
    }

    return {
      group,
      headRoot,
      portalMesh,
      portalMat,
      upperJaw,
      lowerJaw,
      auraRibbons,
      crackRings,
      eyeTrails: [],
      bodyMats,
      spriteMat,
      echoMat: afterImageMat,
      disposeGeos,
      glbRig: null,
      age: 0,
      maxAge: 0.98,
      active: false,
      snapped: false,
      originPos: new THREE.Vector3(),
      forwardDir: new THREE.Vector3(0, 0, -1),
      targetPos: new THREE.Vector3(),
      targetPillarId: null,
    };
  }

  public attachKonGlb(rig: LoadedModelRig): void {
    if (this.kon.glbRig) {
      this.kon.group.remove(this.kon.glbRig.scene);
      this.kon.glbRig.dispose();
    }
    this.kon.glbRig = rig;
    // Normalize loaded GLB size to frame cleanly inside the portal
    const box = new THREE.Box3().setFromObject(rig.scene);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scale = 7.4 / maxDim;
    rig.scene.scale.setScalar(scale);
    const center = box.getCenter(new THREE.Vector3()).multiplyScalar(scale);
    rig.scene.position.set(-center.x, -center.y + 0.35, -center.z + 0.5);
    applyAnimeRimGlow(rig.scene, 0xff2a55, 0.42);
    this.kon.headRoot.visible = false;
    this.kon.group.add(rig.scene);
  }

  private buildShadowHoundMesh(): { group: THREE.Group; mats: THREE.ShaderMaterial[] } {
    const group = new THREE.Group();
    const bodyMat = createSpectralBodyMaterial(0x070a14, 0x1e293b, 0x38bdf8, 0.9);
    const eyeMat = createCoronaMaterial(0x38e8ff, 1.1, 2.0, 10.0);

    // Sculpted sleek lupine silhouette (zero boxes/cones!)
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 1.35, 10, 12), bodyMat);
    torso.rotation.x = Math.PI / 2;
    group.add(torso);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.54, 14, 12), bodyMat);
    chest.position.set(0, 0.14, 0.56);
    chest.scale.set(0.92, 1.05, 1.0);
    group.add(chest);

    const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.62, 8, 12), bodyMat);
    head.rotation.x = Math.PI / 2 + 0.1;
    head.position.set(0, 0.44, 1.24);
    group.add(head);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.36, 6, 8), bodyMat);
      ear.position.set(side * 0.22, 0.72, 1.02);
      ear.rotation.z = side * -0.25;
      ear.rotation.x = -0.35;
      group.add(ear);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), eyeMat);
      eye.scale.set(1.5, 0.65, 1.0);
      eye.position.set(side * 0.16, 0.52, 1.44);
      group.add(eye);
    }

    // Trailing dark energy tail ribbon
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.05, -0.75),
      new THREE.Vector3(0, 0.28, -1.35),
      new THREE.Vector3(0, 0.52, -2.0),
    ]);
    const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.14, 6, false), bodyMat);
    group.add(tail);

    const auraShell = new THREE.Mesh(this.sharedUnitSphere, createCoronaMaterial(0x38bdf8, 2.4, 0.9, 8.0));
    auraShell.scale.set(0.95, 0.85, 1.65);
    group.add(auraShell);

    return { group, mats: [bodyMat, eyeMat] };
  }

  private buildShadowClone(orbitAngle: number): ShadowClone {
    const group = new THREE.Group();
    group.visible = false;

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.72, 8, 12), this.cloneBodyMat);
    torso.position.y = 1.15;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), this.cloneBodyMat);
    head.position.y = 1.78;
    const cloak = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.78, 8, 12), this.cloneBodyMat);
    cloak.position.set(0, 0.78, -0.06);
    cloak.scale.set(1.05, 1.0, 0.72);
    group.add(torso, head, cloak);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 6, 6), this.cloneEyeMat);
      eye.scale.set(1.6, 0.55, 0.8);
      eye.position.set(side * 0.075, 1.79, 0.17);
      group.add(eye);
    }

    const auraRing = new THREE.Mesh(this.sharedRingGeo, createCoronaMaterial(0x38bdf8, 1.4, 0.9, 5.0));
    auraRing.rotation.x = Math.PI / 2;
    auraRing.scale.setScalar(0.68);
    auraRing.position.y = 0.08;
    group.add(auraRing);

    return {
      group,
      orbitAngle,
      shootTimer: 0.45 + orbitAngle * 0.16,
      bobPhase: orbitAngle * 1.4,
    };
  }

  // ---------------------------------------------------------------------------
  // Public State Queries
  // ---------------------------------------------------------------------------
  public getDomainDarkness(): number {
    return this.domainIntensity;
  }

  public getDomainRemaining(): number {
    return Math.max(0, this.domainTimer);
  }

  public getAegisRemaining(): number {
    return Math.max(0, this.aegisTimer);
  }

  public getClonesRemaining(): number {
    return Math.max(0, this.cloneTimer);
  }

  public isBeamActive(): boolean {
    return this.beamTimer > 0;
  }

  /**
   * Pre-compiles every reusable VFX rig and GLSL shader variant during startup / world load
   * so the first cast of Kon, Crimson Domain, Azure Wave, or Void Purple never stutters.
   */
  public prewarmShaders(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
  ): void {
    const prevKon = this.kon.group.visible;
    const prevDomain = this.domainDome.visible;
    const prevBeam = this.beamGroup.visible;
    const prevAegis = this.aegisGroup.visible;
    const prevClones = this.clones.map((c) => c.group.visible);

    this.kon.group.visible = true;
    this.domainDome.visible = true;
    this.beamGroup.visible = true;
    this.aegisGroup.visible = true;
    for (const c of this.clones) c.group.visible = true;

    const warmupGroup = new THREE.Group();
    const mPlasma = createPlasmaOrbMaterial(0xffffff, 0x38bdf8, 0xa855f7, 3.0, 2.4, 0.95, false);
    const mPlasmaAdditive = createPlasmaOrbMaterial(0xffffff, 0x38bdf8, 0x0284c7, 4.0, 3.0, 0.92, true);
    const mCorona = createCoronaMaterial(0x38bdf8, 2.0, 1.4, 8.0);
    const mSlash = createSlashRibbonMaterial(0xf0f9ff, 0x38e8ff);
    const mScorch = createScorchRingMaterial(0x38e8ff);
    const mBolt = new THREE.LineBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.9 });
    const gBolt = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -100, 0),
      new THREE.Vector3(0, -101, 0),
    ]);

    const addSample = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(0, -200, 0);
      warmupGroup.add(mesh);
    };
    addSample(this.sharedUnitSphere, mPlasma);
    addSample(this.sharedUnitSphere, mPlasmaAdditive);
    addSample(this.sharedUnitSphere, mCorona);
    addSample(this.sharedSlashGeo, mSlash);
    addSample(this.sharedDiscGeo, mScorch);
    addSample(this.sharedBoltGeo, mBolt);

    scene.add(warmupGroup);
    renderer.compile(scene, camera);
    scene.remove(warmupGroup);

    mPlasma.dispose();
    mPlasmaAdditive.dispose();
    mCorona.dispose();
    mSlash.dispose();
    mScorch.dispose();
    mBolt.dispose();
    gBolt.dispose();

    this.kon.group.visible = prevKon;
    this.domainDome.visible = prevDomain;
    this.beamGroup.visible = prevBeam;
    this.aegisGroup.visible = prevAegis;
    this.clones.forEach((c, idx) => {
      c.group.visible = prevClones[idx];
    });
  }

  public reset(): void {
    this.domainTimer = 0;
    this.domainIntensity = 0;
    this.domainDome.visible = false;
    this.beamTimer = 0;
    this.beamGroup.visible = false;
    this.aegisTimer = 0;
    this.aegisGroup.visible = false;
    this.cloneTimer = 0;
    for (const c of this.clones) c.group.visible = false;
    this.kon.active = false;
    this.kon.group.visible = false;

    for (const p of this.projectiles) this.disposeProjectile(p);
    this.projectiles.length = 0;

    for (const s of this.slashes) {
      this.root.remove(s.mesh);
      s.material.dispose();
    }
    this.slashes.length = 0;

    for (const r of this.shockwaves) {
      this.root.remove(r.mesh);
      r.material.dispose();
    }
    this.shockwaves.length = 0;

    for (const d of this.shockDomes) {
      this.root.remove(d.mesh);
      d.material.dispose();
    }
    this.shockDomes.length = 0;

    for (const c of this.runeCircles) {
      this.root.remove(c.mesh);
      c.material.dispose();
    }
    this.runeCircles.length = 0;

    for (const b of this.bolts) {
      this.root.remove(b.group);
      b.coreMat.dispose();
      b.haloMat.dispose();
    }
    this.bolts.length = 0;
    for (const sm of this.smokeSprites) {
      this.root.remove(sm.sprite);
      sm.material.dispose();
    }
    this.smokeSprites.length = 0;

    for (const pl of this.pillars) {
      this.root.remove(pl.mesh);
      pl.material.dispose();
    }
    this.pillars.length = 0;

    for (const cp of this.convergingPairs) {
      this.root.remove(cp.group);
      for (const m of cp.mats) m.dispose();
    }
    this.convergingPairs.length = 0;

    for (const slot of this.lightPool) {
      slot.light.visible = false;
      slot.light.intensity = 0;
    }

    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.particles[i].active = false;
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
  }

  private disposeProjectile(p: ProjectileVfx): void {
    this.root.remove(p.mesh);
    for (const m of p.shaderMats) m.dispose();
  }

  private requestLight(
    pos: THREE.Vector3,
    colorHex: number,
    intensity: number,
    distance: number,
    priority: number,
  ): void {
    // Pick an unused slot or steal the lowest-priority slot
    let chosen: LightSlot | null = null;
    for (const slot of this.lightPool) {
      if (!slot.usedThisFrame) {
        chosen = slot;
        break;
      }
    }
    if (!chosen) {
      let lowest = this.lightPool[0];
      for (const slot of this.lightPool) {
        if (slot.priority < lowest.priority) lowest = slot;
      }
      if (priority <= lowest.priority) return;
      chosen = lowest;
    }
    chosen.usedThisFrame = true;
    chosen.priority = priority;
    chosen.light.visible = true;
    chosen.light.color.setHex(colorHex);
    chosen.light.intensity = intensity;
    chosen.light.distance = distance;
    chosen.light.position.copy(pos);
  }

  // ---------------------------------------------------------------------------
  // Cast Entry Point for All 12 Spells
  // ---------------------------------------------------------------------------
  public castSpell(
    spellId: SpellId,
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    playerPos: THREE.Vector3,
    destruction: DestructionSystem,
    audio: AudioSynth,
    callbacks: VfxImpactCallback,
  ): void {
    const dir = direction.clone().normalize();

    // Fix Kon overlapping another major spell cleanly (e.g. casting Azure Wave / Fireball mid-summon)
    if (this.kon.active && spellId !== 'kon_fox' && spellId !== 'aegis_armor') {
      this.kon.active = false;
      this.kon.group.visible = false;
    }

    switch (spellId) {
      case 'kon_fox': {
        const target = this.findNearestTarget(origin, dir, destruction, 14);
        const visualAnchor = origin.clone().addScaledVector(dir, 14.5);
        visualAnchor.y = Math.max(4.4, origin.y + 1.9);
        this.kon.active = true;
        this.kon.age = 0;
        this.kon.maxAge = 0.98;
        this.kon.snapped = false;
        this.kon.originPos.copy(visualAnchor);
        this.kon.forwardDir.copy(dir);
        this.kon.targetPos.copy(target.pos);
        this.kon.targetPillarId = target.id;
        this.kon.group.visible = true;
        this.kon.portalMat.uniforms.uOpacity.value = 1;
        this.kon.glbRig?.playAnimation(['roar', 'bite', 'attack'], false, 0.06);
        this.spawnShockwave(visualAnchor, 0xff2a55, 1.4, 10.5, 0.58);
        this.spawnShockwaveDome(visualAnchor, 0xff2a55, 1.0, 9.2, 0.52);
        this.spawnRuneCircle(visualAnchor.clone().addScaledVector(dir, 1.8), dir, 0xff2a55, 2.2, 11.2, 0.72, 0, 2.8);
        this.spawnEnergyPillar(target.pos, 0xff2a55, 0x0b020a, 2.2, 26, 0.56);
        this.spawnBurst(visualAnchor, 0x0b020a, 24, 10);
        this.spawnBurst(visualAnchor, 0xfb7185, 24, 13);
        this.spawnSmokeCloud(visualAnchor, 0x0f0309, 6, 3.6, 4.6, 1.8, 1.05, 0.74);
        callbacks.onCinemaOverlay?.('kon', 640);
        callbacks.onImpactFlash?.('#ff2a55', 52, 9.5);
        break;
      }

      case 'great_fireball': {
        const fbLaunchDir = dir.clone().normalize();
        const fbStart = origin.clone().addScaledVector(fbLaunchDir, 2.2);
        const group = new THREE.Group();
        const coreMat = createPlasmaOrbMaterial(0xfff3b0, 0xf97316, 0xef4444, 3.6, 2.8, 0.84, false);
        const coronaMat = createCoronaMaterial(0xff6b00, 2.3, 1.1, 9.0);
        const core = new THREE.Mesh(this.sharedUnitSphere, coreMat);
        core.scale.setScalar(0.84);
        const corona = new THREE.Mesh(this.sharedUnitSphere, coronaMat);
        corona.scale.setScalar(1.22);
        group.add(core, corona);
        group.position.copy(fbStart);
        this.root.add(group);
        this.projectiles.push({
          mesh: group,
          spellId,
          pos: fbStart,
          vel: dir.multiplyScalar(47),
          radius: 1.35,
          damage: 64,
          age: 0,
          maxAge: 2.6,
          gravityPull: 0,
          aoeRadius: 6.4,
          shake: 0.72,
          hitstop: 0.028,
          colorHex: 0xf97316,
          flashHex: '#fb923c',
          shaderMats: [coreMat, coronaMat],
          lightIntensity: 4.8,
          lightDistance: 16,
          lightPriority: 7,
        });
        // 3 stacked horizontal rising golden-orange ritual circles above the blast corridor (Small Magic style!)
        const fbDir = dir.clone().normalize();
        const targetFloor = origin.clone().addScaledVector(fbDir, 13.5);
        for (let k = 0; k < 3; k++) {
          this.spawnRuneCircle(
            new THREE.Vector3(targetFloor.x, Math.max(0.6, targetFloor.y - 1.2 + k * 2.6), targetFloor.z),
            this._up,
            k === 1 ? 0xfde047 : 0xf97316,
            2.6 + k * 1.1,
            8.2 + k * 2.2,
            0.96,
            2.2,
            (k % 2 === 0 ? 1 : -1) * 3.8,
          );
        }
        // Plus forward blast rings launching with the fireball
        for (let k = 0; k < 2; k++) {
          const rPos = origin.clone().addScaledVector(fbDir, 2.8 + k * 2.4);
          this.spawnRuneCircle(rPos, fbDir, k === 0 ? 0xf97316 : 0xfde047, 1.8, 4.8 + k, 0.72, 0.2, 4.2);
        }
        this.spawnShockwaveDome(origin.clone().addScaledVector(fbDir, 4.2), 0xff6b00, 0.6, 3.8, 0.38);
        this.spawnEnergyPillar(targetFloor, 0xf97316, 0xfde047, 1.6, 18, 0.55);
        this.spawnBurst(origin.clone().addScaledVector(fbDir, 2.6), 0xfde047, 16, 10);
        this.spawnBurst(origin.clone().addScaledVector(fbDir, 2.4), 0x26120c, 10, 6);
        callbacks.onImpactFlash?.('#f97316', 44, 5.8);
        break;
      }

      case 'void_purple': {
        const vpDir = dir.clone().normalize();
        const vpStart = origin.clone().addScaledVector(vpDir, 2.4);
        const group = new THREE.Group();
        const coreMat = createPlasmaOrbMaterial(0x0b021a, 0x6d28d9, 0x38e8ff, 3.1, 2.9, 0.96, false);
        const coronaMat = createCoronaMaterial(0xa855f7, 2.0, 1.5, 8.0);
        const ringMat = createCoronaMaterial(0xf472b6, 1.4, 1.4, 6.0);
        const core = new THREE.Mesh(this.sharedUnitSphere, coreMat);
        core.scale.setScalar(1.08);
        const corona = new THREE.Mesh(this.sharedUnitSphere, coronaMat);
        corona.scale.setScalar(1.64);
        const r1 = new THREE.Mesh(this.sharedRingGeo, ringMat);
        r1.scale.setScalar(1.85);
        r1.rotation.x = Math.PI * 0.42;
        const r2 = new THREE.Mesh(this.sharedRingGeo, ringMat);
        r2.scale.setScalar(2.15);
        r2.rotation.y = Math.PI * 0.48;
        group.add(core, corona, r1, r2);
        group.position.copy(vpStart);
        this.root.add(group);
        this.projectiles.push({
          mesh: group,
          spellId,
          pos: vpStart,
          vel: dir.multiplyScalar(40),
          radius: 1.5,
          damage: 90,
          age: 0,
          maxAge: 2.9,
          gravityPull: 11.5,
          aoeRadius: 8.2,
          shake: 0.85,
          hitstop: 0.028,
          colorHex: 0xa855f7,
          flashHex: '#c084fc',
          shaderMats: [coreMat, coronaMat, ringMat],
          lightIntensity: 5.2,
          lightDistance: 18,
          lightPriority: 9,
        });
        // Iconic Red + Blue converging orbs spiraling into Hollow Purple + crackling violet arcs!
        this.spawnConvergingOrbs(vpStart, vpDir, 0xf43f5e, 0x38bdf8, 0xc084fc, 0.42);
        this.spawnRuneCircle(vpStart.clone().addScaledVector(vpDir, -0.5), vpDir, 0xc084fc, 1.6, 7.6, 0.72, 0, 3.8);
        this.spawnBranchingLightning(vpStart.clone().add(new THREE.Vector3(-2.6, 1.2, 0)), vpStart, 0xf472b6, 0.42);
        this.spawnBranchingLightning(vpStart.clone().add(new THREE.Vector3(2.6, -1.0, 0)), vpStart, 0x38bdf8, 0.42);
        this.spawnEnergyPillar(playerPos, 0xa855f7, 0x38bdf8, 1.8, 22, 0.65);
        callbacks.onCinemaOverlay?.('solar', 110);
        callbacks.onImpactFlash?.('#a855f7', 44, 6.0);
        break;
      }

      case 'spiral_wind': {
        const swDir = dir.clone().normalize();
        const swStart = origin.clone().addScaledVector(swDir, 1.9);
        const group = new THREE.Group();
        const coreMat = createPlasmaOrbMaterial(0xf0f9ff, 0x38bdf8, 0x0284c7, 5.8, 3.6, 0.92, true);
        const ringMat = createCoronaMaterial(0x7dd3fc, 1.3, 1.3, 12.0);
        const core = new THREE.Mesh(this.sharedUnitSphere, coreMat);
        core.scale.setScalar(0.85);
        for (let i = 0; i < 3; i++) {
          const r = new THREE.Mesh(this.sharedRingGeo, ringMat);
          r.scale.setScalar(1.08 + i * 0.14);
          r.rotation.set(i * 1.1, i * 0.8, 0);
          group.add(r);
        }
        group.add(core);
        group.position.copy(swStart);
        this.root.add(group);
        this.projectiles.push({
          mesh: group,
          spellId,
          pos: swStart,
          vel: dir.multiplyScalar(56),
          radius: 1.05,
          damage: 56,
          age: 0,
          maxAge: 2.2,
          gravityPull: 0,
          aoeRadius: 5.4,
          shake: 0.56,
          hitstop: 0.028,
          colorHex: 0x38bdf8,
          flashHex: '#38bdf8',
          shaderMats: [coreMat, ringMat],
          lightIntensity: 3.8,
          lightDistance: 13,
          lightPriority: 6,
        });
        this.spawnRuneCircle(swStart, swDir, 0x7dd3fc, 1.1, 4.6, 0.56, 0, 7.2);
        this.spawnShockwaveDome(swStart, 0xbae6fd, 0.5, 4.2, 0.36);
        this.spawnEnergyPillar(playerPos, 0x38bdf8, 0xf0f9ff, 1.35, 16, 0.45);
        this.spawnBurst(swStart, 0xe0f2fe, 14, 11);
        break;
      }

      case 'aegis_armor': {
        this.aegisTimer = 7.0;
        this.aegisGroup.visible = true;
        this.spawnShockwave(playerPos, 0x818cf8, 0.8, 6.2, 0.55);
        this.spawnRuneCircle(playerPos.clone().add(new THREE.Vector3(0, 0.3, 0)), this._up, 0xfde047, 1.4, 5.8, 0.9, 0.25, 2.2);
        this.spawnRuneCircle(playerPos.clone().addScaledVector(dir, -1.2).add(new THREE.Vector3(0, 1.7, 0)), dir, 0x67e8f9, 1.2, 3.8, 0.95, 0, -2.0);
        this.spawnEnergyPillar(playerPos, 0x67e8f9, 0xfde047, 1.6, 18, 0.62);
        this.spawnBurst(playerPos, 0x67e8f9, 26, 8.5);
        audio.playImpactBoom(0.42);
        callbacks.onImpactFlash?.('#818cf8', 35, 3.5);
        break;
      }

      case 'crimson_domain': {
        this.domainTimer = 6.2;
        this.domainSlashTimer = 0.08;
        this.domainCenter.copy(playerPos);
        this.domainDome.position.set(playerPos.x, playerPos.y - 2, playerPos.z);
        this.domainDome.visible = true;
        this.spawnShockwave(playerPos, 0xf43f5e, 1.5, 24, 0.92);
        this.spawnShockwaveDome(playerPos, 0xff1e4d, 1.5, 22, 0.78);
        this.spawnRuneCircle(playerPos.clone().add(new THREE.Vector3(0, 0.4, 0)), this._up, 0xff1e4d, 2.5, 19.0, 1.0, 0.8, 1.8);
        this.spawnRuneCircle(playerPos.clone().add(new THREE.Vector3(0, 2.8, 0)), this._up, 0xfb7185, 2.0, 14.5, 0.92, 2.6, -2.4);
        this.spawnEnergyPillar(playerPos, 0xff1e4d, 0x1a020a, 3.2, 42, 0.95);
        this.spawnBurst(playerPos, 0xff2a55, 34, 14);
        const domainBlastOrigin = playerPos.clone().addScaledVector(dir, 9.5);
        domainBlastOrigin.y = playerPos.y + 0.5;
        const initRes = destruction.applyExplosion(domainBlastOrigin, 22, 54, 0xff1e4d);
        if (initRes.hits > 0) {
          audio.playImpactBoom(0.75);
          callbacks.onHit(initRes.shattered, initRes.hits, 0.55, 0.02);
        }
        callbacks.onCinemaOverlay?.('solar', 110);
        callbacks.onImpactFlash?.('#ff1e4d', 48, 8.5);
        break;
      }

      case 'azure_wave': {
        this.beamTimer = 1.65;
        this.beamDamageAccum = 0;
        this.beamGroup.visible = true;
        this.spawnShockwave(origin, 0x38e8ff, 0.5, 4.8, 0.45);
        this.spawnShockwaveDome(origin, 0x38e8ff, 0.6, 5.2, 0.45);
        this.spawnRuneCircle(origin.clone().addScaledVector(dir, 0.9), dir, 0x38e8ff, 1.2, 4.6, 0.85, 0, 5.2);
        this.spawnRuneCircle(origin.clone().addScaledVector(dir, 2.4), dir, 0xe0f2fe, 0.9, 3.6, 0.72, 0, -6.2);
        this.spawnEnergyPillar(playerPos, 0x38e8ff, 0x1d4ed8, 1.5, 18, 0.58);
        callbacks.onCinemaOverlay?.('solar', 95);
        callbacks.onImpactFlash?.('#38e8ff', 42, 7.5);
        break;
      }

      case 'shadow_hounds': {
        // Summoning ink portal seal beneath hero + dramatic shadow burst
        this.spawnRuneCircle(playerPos.clone().add(new THREE.Vector3(0, 0.25, 0)), this._up, 0x38bdf8, 1.8, 7.2, 0.78, 0.15, -3.2);
        this.spawnEnergyPillar(playerPos, 0x38bdf8, 0x050814, 1.9, 14, 0.46);
        this.spawnBurst(origin, 0x0a0d1a, 20, 8);
        for (let i = 0; i < 3; i++) {
          const { group, mats } = this.buildShadowHoundMesh();
          const spread = (i - 1) * 0.16;
          const hDir = dir.clone().applyAxisAngle(this._up, spread).normalize();
          const spawnPos = origin.clone().addScaledVector(hDir, 0.8);
          spawnPos.y = Math.max(playerPos.y + 0.75, 1.2);
          group.position.copy(spawnPos);
          group.scale.setScalar(1.32);
          group.lookAt(spawnPos.clone().add(hDir));
          this.root.add(group);
          this.projectiles.push({
            mesh: group,
            spellId,
            pos: spawnPos,
            vel: hDir.multiplyScalar(59 + i * 4.2),
            radius: 1.45,
            damage: 64,
            age: 0,
            maxAge: 2.3,
            gravityPull: 0,
            aoeRadius: 4.8,
            shake: 0.58,
            hitstop: 0.028,
            colorHex: 0x38bdf8,
            flashHex: '#38bdf8',
            shaderMats: mats,
            lightIntensity: i === 1 ? 3.8 : 0,
            lightDistance: 12,
            lightPriority: i === 1 ? 6 : 0,
          });
        }
        this.spawnBurst(origin, 0x38bdf8, 22, 9);
        callbacks.onImpactFlash?.('#38bdf8', 35, 3.8);
        break;
      }

      case 'shadow_clones': {
        this.cloneTimer = 8.0;
        for (const c of this.clones) {
          c.group.visible = true;
          c.shootTimer = 0.25 + Math.random() * 0.35;
        }
        this.spawnShockwave(playerPos, 0x38bdf8, 0.8, 7.5, 0.52);
        this.spawnRuneCircle(playerPos.clone().add(new THREE.Vector3(0, 0.3, 0)), this._up, 0x7dd3fc, 1.6, 8.2, 0.82, 0.2, 3.4);
        this.spawnBurst(playerPos, 0xf1f5f9, 26, 8.5);
        this.spawnBurst(playerPos, 0x7dd3fc, 28, 9.5);
        callbacks.onImpactFlash?.('#38bdf8', 35, 4.0);
        break;
      }

      case 'lightning_blade': {
        // Giant overhead ornate cyan sky spell circle raining forked Zeus lightning straight down!
        const targetPos = origin.clone().addScaledVector(dir, 16);
        const skyCirclePos = new THREE.Vector3(targetPos.x, targetPos.y + 18, targetPos.z);
        this.spawnRuneCircle(origin.clone().addScaledVector(dir, 1.6), dir, 0x38e8ff, 1.4, 5.8, 0.56, 0, 6.2);
        this.spawnRuneCircle(skyCirclePos, this._up, 0x38bdf8, 3.2, 13.5, 0.96, 0, -4.4);
        this.spawnRuneCircle(new THREE.Vector3(targetPos.x, Math.max(0.35, targetPos.y - 1.1), targetPos.z), this._up, 0x7dd3fc, 2.0, 9.5, 0.72, 0.2, 3.8);
        this.spawnEnergyPillar(targetPos, 0x38bdf8, 0x0369a1, 1.2, 26, 0.44);
        this.spawnBranchingLightning(origin, targetPos, 0x38bdf8, 0.48);
        this.spawnBranchingLightning(skyCirclePos, targetPos, 0x7dd3fc, 0.62);
        this.spawnBranchingLightning(
          new THREE.Vector3(targetPos.x + 2.8, skyCirclePos.y, targetPos.z - 2.2),
          new THREE.Vector3(targetPos.x + 1.2, targetPos.y, targetPos.z - 0.8),
          0x0ea5e9,
          0.52,
        );
        this.spawnBurst(origin.clone().addScaledVector(dir, 2.6), 0x7dd3fc, 18, 12);
        this.spawnBurst(targetPos, 0xe0f2fe, 24, 15);
        this.spawnSmokeCloud(targetPos, 0x94a3b8, 7, 3.8, 3.6, 2.2, 1.7, 0.65);
        this.spawnSmokeCloud(targetPos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x38bdf8, 3, 2.2, 3.4, 2.8, 0.9, 0.55, true);
        this.spawnShockwave(playerPos, 0x60a5fa, 0.8, 8.2, 0.48);
        this.spawnShockwaveDome(targetPos, 0x60a5fa, 1.2, 9.2, 0.52);
        const res = destruction.applyExplosion(targetPos, 6.4, 86, 0x60a5fa);
        callbacks.onCombatDamage?.(targetPos, 7.2, 94, 0x60a5fa);
        if (res.hits > 0) {
          audio.playImpactBoom(0.86);
          callbacks.onHit(res.shattered, res.hits, 0.82, 0.03);
        }
        callbacks.onCinemaOverlay?.('solar', 150);
        callbacks.onImpactFlash?.('#60a5fa', 48, 8.0);
        break;
      }

      case 'spirit_bomb': {
        const group = new THREE.Group();
        const coreMat = createPlasmaOrbMaterial(0xf8fafc, 0x38e8ff, 0x0284c7, 2.2, 1.85, 0.96, false);
        const coronaMat = createCoronaMaterial(0x7dd3fc, 1.9, 1.45, 5.5);
        const ringMat = createCoronaMaterial(0xfde047, 1.2, 1.25, 4.0);
        const core = new THREE.Mesh(this.sharedUnitSphere, coreMat);
        core.scale.setScalar(1.78);
        const corona = new THREE.Mesh(this.sharedUnitSphere, coronaMat);
        corona.scale.setScalar(2.42);
        const ring = new THREE.Mesh(this.sharedRingGeo, ringMat);
        ring.scale.setScalar(2.85);
        ring.rotation.x = Math.PI * 0.44;
        const ringB = new THREE.Mesh(this.sharedRingGeo, coronaMat);
        ringB.scale.setScalar(3.15);
        ringB.rotation.y = Math.PI * 0.42;
        group.add(core, corona, ring, ringB);
        const spawn = playerPos.clone().add(new THREE.Vector3(0, 5.6, 0)).addScaledVector(dir, 4.4);
        group.position.copy(spawn);
        this.root.add(group);
        this.projectiles.push({
          mesh: group,
          spellId,
          pos: spawn,
          vel: dir.multiplyScalar(32),
          radius: 2.65,
          damage: 145,
          age: 0,
          maxAge: 3.4,
          gravityPull: 8.5,
          aoeRadius: 11.8,
          shake: 0.96,
          hitstop: 0.028,
          colorHex: 0x38e8ff,
          flashHex: '#7dd3fc',
          shaderMats: [coreMat, coronaMat, ringMat],
          lightIntensity: 6.2,
          lightDistance: 24,
          lightPriority: 10,
        });
        callbacks.onLevitate?.(12.5);
        // 3 stacked golden-cyan sky-rise ritual circles + soaring vertical convergence pillar + sky arcs!
        this.spawnRuneCircle(playerPos.clone().add(new THREE.Vector3(0, 0.5, 0)), this._up, 0x38e8ff, 2.4, 13.5, 1.25, 2.4, 2.4);
        this.spawnRuneCircle(playerPos.clone().add(new THREE.Vector3(0, 3.6, 0)), this._up, 0xfde047, 2.0, 10.6, 1.15, 3.2, -3.2);
        this.spawnRuneCircle(playerPos.clone().add(new THREE.Vector3(0, 6.8, 0)), this._up, 0xe0f2fe, 1.6, 8.8, 1.0, 2.8, 3.8);
        this.spawnEnergyPillar(playerPos, 0x38e8ff, 0xfde047, 3.0, 44, 1.05);
        this.spawnBranchingLightning(spawn.clone().add(new THREE.Vector3(-4.5, 4.5, -2)), spawn, 0x7dd3fc, 0.65);
        this.spawnBranchingLightning(spawn.clone().add(new THREE.Vector3(4.5, 4.2, 2)), spawn, 0xfde047, 0.65);
        callbacks.onCinemaOverlay?.('solar', 180);
        callbacks.onImpactFlash?.('#7dd3fc', 54, 8.8);
        break;
      }

      case 'dimensional_cleave': {
        const slashAngle = (Math.random() - 0.5) * 44 - 18;
        const cleaveDir = dir.clone().normalize();
        const cleavePos = origin.clone().addScaledVector(cleaveDir, 2.2);
        this.spawnSlashArc(cleavePos, cleaveDir.clone().multiplyScalar(68), 0x38e8ff, 0xf0f9ff, 1.38, false, 88);
        this.spawnSlashArc(cleavePos.clone().addScaledVector(cleaveDir, 0.8), cleaveDir.clone().multiplyScalar(64), 0x818cf8, 0xe0f2fe, 1.15, false, 44);
        this.spawnRuneCircle(origin.clone().addScaledVector(cleaveDir, 2.6), cleaveDir, 0xe0f2fe, 1.4, 6.6, 0.48, 0, 8.5);
        this.spawnBurst(origin.clone().addScaledVector(cleaveDir, 3.2), 0x38e8ff, 22, 13);
        this.spawnSmokeCloud(origin.clone().addScaledVector(cleaveDir, 9.0), 0xcbd5e1, 5, 3.2, 3.0, 1.6, 1.4, 0.55);
        callbacks.onCinemaOverlay?.('cleave', 210, slashAngle);
        callbacks.onImpactFlash?.('#e0f2fe', 48, 7.4);
        break;
      }
    }
  }

  private findNearestTarget(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    destruction: DestructionSystem,
    fallbackDist: number,
  ): { pos: THREE.Vector3; id: string | null } {
    const colliders = destruction.getColliders();
    let bestScore = Infinity;
    let bestPos: THREE.Vector3 | null = null;
    let bestId: string | null = null;
    for (const c of colliders) {
      if (!c.intact) continue;
      const to = this._tmpVec.set(c.x - origin.x, c.height * 0.52 - origin.y, c.z - origin.z);
      const dist = to.length();
      if (dist > 44 || dist < 1) continue;
      const align = to.normalize().dot(dir);
      if (align < 0.45) continue;
      const score = dist * (1.5 - align);
      if (score < bestScore) {
        bestScore = score;
        bestPos = new THREE.Vector3(c.x, c.height * 0.52, c.z);
        bestId = c.id;
      }
    }
    if (bestPos) return { pos: bestPos, id: bestId };
    return {
      pos: origin.clone().addScaledVector(dir, fallbackDist),
      id: null,
    };
  }

  private spawnSlashArc(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    edgeHex: number,
    coreHex: number,
    scale: number,
    isDomain: boolean,
    damage: number,
  ): void {
    const mat = createSlashRibbonMaterial(coreHex, edgeHex);
    const mesh = new THREE.Mesh(this.sharedSlashGeo, mat);
    mesh.position.copy(pos);
    mesh.scale.setScalar(scale);
    if (isDomain) {
      mesh.rotation.set(
        (Math.random() - 0.5) * 1.4,
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 1.8,
      );
    } else {
      const look = pos.clone().add(vel);
      mesh.lookAt(look);
      mesh.rotation.z = (Math.random() - 0.5) * 0.65;
    }
    this.root.add(mesh);
    this.slashes.push({
      mesh,
      material: mat,
      age: 0,
      maxAge: isDomain ? 0.34 : 0.72,
      vel,
      damage,
      hitDone: false,
      isDomain,
      radius: isDomain ? 3.8 : 4.2,
      colorHex: edgeHex,
    });
  }

  private spawnShockwave(
    pos: THREE.Vector3,
    colorHex: number,
    startScale: number,
    endScale: number,
    maxAge: number,
  ): void {
    const mat = createScorchRingMaterial(colorHex);
    const mesh = new THREE.Mesh(this.sharedDiscGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, Math.max(0.12, pos.y - 0.1), pos.z);
    mesh.scale.setScalar(startScale);
    this.root.add(mesh);
    this.shockwaves.push({
      mesh,
      material: mat,
      age: 0,
      maxAge,
      startScale,
      endScale,
    });
  }

  private spawnShockwaveDome(
    pos: THREE.Vector3,
    colorHex: number,
    startScale: number,
    endScale: number,
    maxAge: number,
  ): void {
    const mat = createCoronaMaterial(colorHex, 5.4, 0.78, 3.0);
    const mesh = new THREE.Mesh(this.sharedUnitSphere, mat);
    mesh.position.copy(pos);
    mesh.scale.setScalar(startScale);
    this.root.add(mesh);
    this.shockDomes.push({
      mesh,
      material: mat,
      age: 0,
      maxAge,
      startScale,
      endScale,
    });
  }

  private spawnRuneCircle(
    pos: THREE.Vector3,
    normalDir: THREE.Vector3,
    colorHex: number,
    startScale: number,
    endScale: number,
    maxAge: number,
    riseSpeed: number,
    rotSpeed: number,
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      map: this.runeCircleTex,
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(this.sharedRunePlaneGeo, mat);
    mesh.position.copy(pos);
    mesh.lookAt(pos.clone().add(normalDir));
    mesh.scale.setScalar(startScale);
    this.root.add(mesh);
    this.runeCircles.push({
      mesh,
      material: mat,
      age: 0,
      maxAge,
      startScale,
      endScale,
      riseSpeed,
      rotSpeed,
    });
  }

  private spawnEnergyPillar(
    pos: THREE.Vector3,
    colorHex: number,
    edgeHex: number,
    baseRadius: number,
    height: number,
    maxAge: number,
  ): void {
    const mat = createEnergyPillarMaterial(colorHex, edgeHex);
    const mesh = new THREE.Mesh(this.sharedPillarGeo, mat);
    mesh.position.set(pos.x, Math.max(0, pos.y) + height * 0.48, pos.z);
    mesh.scale.set(baseRadius, height, baseRadius);
    this.root.add(mesh);
    this.pillars.push({
      mesh,
      material: mat,
      age: 0,
      maxAge,
      baseRadius,
    });
  }

  private spawnConvergingOrbs(
    center: THREE.Vector3,
    forwardDir: THREE.Vector3,
    colorA: number,
    colorB: number,
    burstColor: number,
    maxAge: number,
  ): void {
    const group = new THREE.Group();
    const matA = createPlasmaOrbMaterial(0xfff1f2, colorA, 0xbe123c, 5.2, 3.0, 0.94, true);
    const matB = createPlasmaOrbMaterial(0xf0f9ff, colorB, 0x1d4ed8, 5.2, 3.0, 0.94, true);
    const orbA = new THREE.Mesh(this.sharedUnitSphere, matA);
    const orbB = new THREE.Mesh(this.sharedUnitSphere, matB);
    orbA.scale.setScalar(0.68);
    orbB.scale.setScalar(0.68);
    group.add(orbA, orbB);
    this.root.add(group);
    const axisRight = new THREE.Vector3().crossVectors(forwardDir, this._up);
    if (axisRight.lengthSq() < 0.01) axisRight.set(1, 0, 0);
    axisRight.normalize();
    const axisUp = new THREE.Vector3().crossVectors(axisRight, forwardDir).normalize();
    this.convergingPairs.push({
      group,
      orbA,
      orbB,
      mats: [matA, matB],
      center: center.clone(),
      axisRight,
      axisUp,
      age: 0,
      maxAge,
      burstColor,
    });
  }

  private spawnBranchingLightning(
    start: THREE.Vector3,
    end: THREE.Vector3,
    colorHex: number,
    maxAge: number,
  ): void {
    this.spawnLightningBolt(start, end, 0xf0f9ff, maxAge);
    this.spawnLightningBolt(start, end, colorHex, maxAge * 1.08);
    // 4 jagged forked sub-branches radiating outward
    for (let f = 0; f < 4; f++) {
      const midT = 0.25 + f * 0.16;
      const forkStart = new THREE.Vector3().lerpVectors(start, end, midT);
      const forkEnd = forkStart.clone().add(
        new THREE.Vector3(
          (Math.random() - 0.5) * 9.5,
          (Math.random() - 0.5) * 6.5,
          (Math.random() - 0.5) * 9.5,
        ),
      );
      this.spawnLightningBolt(forkStart, forkEnd, f % 2 === 0 ? colorHex : 0xbae6fd, maxAge * 0.85);
    }
  }

  private spawnLightningBolt(
    start: THREE.Vector3,
    end: THREE.Vector3,
    colorHex: number,
    maxAge: number,
  ): void {
    const segments = 11;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = new THREE.Vector3().lerpVectors(start, end, t);
      if (i > 0 && i < segments) {
        const amp = Math.sin(t * Math.PI) * 1.65;
        p.x += (Math.random() - 0.5) * amp;
        p.y += (Math.random() - 0.5) * amp * 0.75;
        p.z += (Math.random() - 0.5) * amp;
      }
      pts.push(p);
    }
    const group = new THREE.Group();
    const isWhite = colorHex >= 0xdceeff;
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const up = this._up;
    const segDir = new THREE.Vector3();
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      segDir.subVectors(b, a);
      const len = segDir.length();
      if (len < 0.01) continue;
      segDir.normalize();
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      const taper = 1.0 - (i / pts.length) * 0.48;
      const coreR = (isWhite ? 0.078 : 0.048) * taper;
      const haloR = (isWhite ? 0.25 : 0.16) * taper;

      const core = new THREE.Mesh(this.sharedBoltGeo, coreMat);
      core.position.copy(mid);
      core.quaternion.setFromUnitVectors(up, segDir);
      core.scale.set(coreR, len * 1.04, coreR);

      const halo = new THREE.Mesh(this.sharedBoltGeo, haloMat);
      halo.position.copy(mid);
      halo.quaternion.copy(core.quaternion);
      halo.scale.set(haloR, len * 1.06, haloR);

      group.add(halo, core);
    }
    this.root.add(group);
    this.bolts.push({ group, coreMat, haloMat, age: 0, maxAge });
  }

  public spawnSmokeCloud(
    pos: THREE.Vector3,
    colorHex: number,
    count: number,
    spread: number,
    baseScale: number,
    riseSpeed: number,
    maxAge: number,
    baseOpacity = 0.72,
    additive = false,
  ): void {
    const tex = this.smokeTex;
    if (!tex || this.smokeSprites.length > 96) return;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: colorHex,
        transparent: true,
        opacity: baseOpacity,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        rotation: Math.random() * Math.PI * 2,
      });
      const sprite = new THREE.Sprite(mat);
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * spread;
      sprite.position.set(
        pos.x + Math.cos(ang) * rad,
        pos.y + Math.random() * spread * 0.55,
        pos.z + Math.sin(ang) * rad,
      );
      const s = baseScale * (0.72 + Math.random() * 0.65);
      sprite.scale.setScalar(s * 0.4);
      this.root.add(sprite);
      this.smokeSprites.push({
        sprite,
        material: mat,
        vel: new THREE.Vector3(
          Math.cos(ang) * spread * (0.8 + Math.random() * 1.1),
          riseSpeed * (0.75 + Math.random() * 0.65),
          Math.sin(ang) * spread * (0.8 + Math.random() * 1.1),
        ),
        age: 0,
        maxAge: maxAge * (0.8 + Math.random() * 0.42),
        startScale: s * 0.42,
        endScale: s * 2.05,
        baseOpacity,
        rotSpeed: (Math.random() - 0.5) * 0.55,
      });
    }
  }

  public spawnFireExplosion(pos: THREE.Vector3, scale: number, maxAge = 0.85): void {
    const tex = this.fireTex;
    if (!tex || this.smokeSprites.length > 96) return;
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: i === 0 ? 0xffffff : i === 1 ? 0xffedd5 : 0xfb923c,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        blending: i === 0 ? THREE.AdditiveBlending : THREE.NormalBlending,
        rotation: Math.random() * Math.PI * 2,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(
        pos.x + (Math.random() - 0.5) * scale * 0.35,
        pos.y + i * scale * 0.16,
        pos.z + (Math.random() - 0.5) * scale * 0.35,
      );
      sprite.scale.setScalar(scale * 0.45);
      this.root.add(sprite);
      this.smokeSprites.push({
        sprite,
        material: mat,
        vel: new THREE.Vector3((Math.random() - 0.5) * 2.2, 2.5 + i * 1.8, (Math.random() - 0.5) * 2.2),
        age: 0,
        maxAge: maxAge * (0.85 + i * 0.18),
        startScale: scale * 0.42,
        endScale: scale * (1.85 + i * 0.25),
        baseOpacity: 0.94,
        rotSpeed: (Math.random() - 0.5) * 0.7,
      });
    }
  }

  public spawnBurst(pos: THREE.Vector3, hex: number, count: number, speed: number): void {
    const color = new THREE.Color(hex);
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.MAX_PARTICLES;
      p.active = true;
      p.pos.copy(pos);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI - Math.PI / 2;
      const mag = speed * (0.35 + Math.random() * 0.85);
      p.vel.set(
        Math.cos(theta) * Math.cos(phi) * mag,
        Math.abs(Math.sin(phi)) * mag * 0.85 + 1.8,
        Math.sin(theta) * Math.cos(phi) * mag,
      );
      p.age = 0;
      p.maxAge = 0.38 + Math.random() * 0.42;
      p.size = 0.42 + Math.random() * 0.68;
      p.color.copy(color);
    }
  }

  // ---------------------------------------------------------------------------
  // Per-Frame Simulation Update
  // ---------------------------------------------------------------------------
  public update(
    dt: number,
    elapsed: number,
    cameraOrigin: THREE.Vector3,
    cameraDir: THREE.Vector3,
    playerPos: THREE.Vector3,
    playerYaw: number,
    destruction: DestructionSystem,
    audio: AudioSynth,
    callbacks: VfxImpactCallback,
  ): void {
    // Reset dynamic light pool frame allocation
    for (const slot of this.lightPool) {
      slot.usedThisFrame = false;
      slot.priority = -1;
      slot.light.visible = false;
      slot.light.intensity = 0;
    }

    // 1. Kon Spirit Fox Summon
    if (this.kon.active) {
      this.kon.age += dt;
      const t = this.kon.age / this.kon.maxAge;
      this.kon.portalMat.uniforms.uTime.value = elapsed;
      for (const m of this.kon.bodyMats) {
        if (m.uniforms.uTime) m.uniforms.uTime.value = elapsed;
      }

      // Explosive snappy emergence centered in viewport, roaring jaws wide, crushing chomp
      const lunge = Math.min(1, t / 0.18);
      const easeOut = 1 - Math.pow(1 - lunge, 4);
      const fade = t > 0.68 ? Math.max(0, 1 - (t - 0.68) / 0.32) : 1;

      const backDir = this._tmpDir.copy(this.kon.forwardDir);
      this.kon.group.position
        .copy(this.kon.originPos)
        .addScaledVector(backDir, (1 - easeOut) * 5.2 - 1.6);
      // Face fiercely straight back at the player/camera
      this.kon.group.lookAt(
        this.kon.group.position.x - this.kon.forwardDir.x,
        this.kon.group.position.y - 0.35,
        this.kon.group.position.z - this.kon.forwardDir.z,
      );

      const scalePop = easeOut * (0.9 + Math.sin(t * Math.PI) * 0.18);
      this.kon.group.scale.setScalar(Math.max(0.05, scalePop));
      this.kon.portalMat.uniforms.uOpacity.value = fade;
      this.kon.portalMesh.rotation.z = elapsed * 2.4;
      for (const m of this.kon.bodyMats) {
        if (m.uniforms.uFade) m.uniforms.uFade.value = fade;
      }

      for (let i = 0; i < this.kon.auraRibbons.length; i++) {
        this.kon.auraRibbons[i].rotation.z = elapsed * (i % 2 === 0 ? 2.6 : -2.2) + i;
      }
      for (let i = 0; i < this.kon.crackRings.length; i++) {
        this.kon.crackRings[i].rotation.z = elapsed * (i % 2 === 0 ? -1.85 : 2.35);
      }
      this.kon.glbRig?.update(dt);

      if (this.kon.spriteMat) {
        this.kon.spriteMat.opacity = fade;
      }
      if (this.kon.echoMat) {
        this.kon.echoMat.opacity = 0.42 * fade;
      }
      if (t < 0.32) {
        this.kon.upperJaw.position.y = 0.25 * easeOut;
        this.kon.lowerJaw.position.y = -0.18 * easeOut;
      } else {
        const snapT = Math.min(1, (t - 0.32) / 0.08);
        this.kon.upperJaw.position.y = THREE.MathUtils.lerp(0.25, -0.06, snapT);
        this.kon.lowerJaw.position.y = THREE.MathUtils.lerp(-0.18, 0.04, snapT);
      }

      if (!this.kon.snapped && t >= 0.36) {
        this.kon.snapped = true;
        const res = destruction.applyExplosion(this.kon.targetPos, 8.8, 138, 0xff2a55);
        callbacks.onCombatDamage?.(this.kon.targetPos, 11.2, 175, 0xff2a55);
        this.spawnShockwave(this.kon.targetPos, 0xff2a55, 1.8, 15.5, 0.65);
        this.spawnShockwaveDome(this.kon.targetPos, 0xfb923c, 1.2, 12.0, 0.6);
        this.spawnFireExplosion(this.kon.targetPos.clone().add(new THREE.Vector3(0, 2.2, 0)), 8.2, 0.85);
        this.spawnSmokeCloud(this.kon.targetPos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0x160a12, 10, 4.2, 5.4, 3.6, 2.1, 0.84);
        this.spawnSmokeCloud(this.kon.originPos, 0x2a0a16, 6, 3.2, 4.2, 2.4, 1.6, 0.72);
        this.spawnBurst(this.kon.targetPos, 0xfb7185, 36, 17);
        this.spawnBurst(this.kon.originPos, 0xf97316, 20, 12);
        audio.playImpactBoom(1.0);
        callbacks.onHit(res.shattered, Math.max(1, res.hits), 1.0, 0.028);
        callbacks.onImpactFlash?.('#ff2a55', 40, 9.5);
      }

      this.requestLight(this.kon.group.position, 0xff2a55, 5.5 * fade, 24, 11);

      if (this.kon.age >= this.kon.maxAge) {
        this.kon.active = false;
        this.kon.group.visible = false;
      }
    }

    // 2. Crimson Domain
    if (this.domainTimer > 0) {
      this.domainTimer = Math.max(0, this.domainTimer - dt);
      this.domainIntensity = Math.min(1, this.domainIntensity + dt * 3.8);
      this.domainMat.uniforms.uTime.value = elapsed;
      this.domainMat.uniforms.uOpacity.value = this.domainIntensity;
      this.domainDome.visible = true;

      this.domainSlashTimer -= dt;
      if (this.domainSlashTimer <= 0) {
        this.domainSlashTimer = 0.24;
        const targets = destruction.getColliders().filter(
          (c) => c.intact && Math.hypot(c.x - this.domainCenter.x, c.z - this.domainCenter.z) <= 28,
        );
        let slashPos: THREE.Vector3;
        if (targets.length > 0 && Math.random() < 0.72) {
          const pick = targets[Math.floor(Math.random() * targets.length)];
          slashPos = new THREE.Vector3(pick.x, Math.min(pick.height * 0.55, 5.5) + Math.random() * 1.6, pick.z);
        } else {
          const ang = Math.random() * Math.PI * 2;
          const rad = 3.5 + Math.random() * 18;
          slashPos = new THREE.Vector3(
            this.domainCenter.x + Math.cos(ang) * rad,
            this.domainCenter.y + 1.2 + Math.random() * 5.0,
            this.domainCenter.z + Math.sin(ang) * rad,
          );
        }
        this.spawnSlashArc(slashPos, new THREE.Vector3(), 0xff1e4d, 0xffe4e6, 1.28, true, 46);
        audio.playSlash();
      }
      this.requestLight(
        this._tmpVec.set(this.domainCenter.x, this.domainCenter.y + 5, this.domainCenter.z),
        0xff1e4d,
        4.4 * this.domainIntensity,
        36,
        8,
      );
    } else if (this.domainIntensity > 0) {
      this.domainIntensity = Math.max(0, this.domainIntensity - dt * 1.9);
      this.domainMat.uniforms.uOpacity.value = this.domainIntensity;
      if (this.domainIntensity <= 0.01) this.domainDome.visible = false;
    }

    // 3. Azure Wave Beam
    if (this.beamTimer > 0) {
      this.beamTimer = Math.max(0, this.beamTimer - dt);
      const beamLen = 36;
      this.beamCoreMat.uniforms.uTime.value = elapsed;
      this.beamOuterMat.uniforms.uTime.value = elapsed;
      this.beamFlareMat.uniforms.uTime.value = elapsed;

      this.beamGroup.visible = true;
      this.beamGroup.position.copy(cameraOrigin);
      this._tmpVec.copy(cameraOrigin).addScaledVector(cameraDir, beamLen);
      this.beamGroup.lookAt(this._tmpVec);
      this.beamGroup.children[0].scale.set(1, beamLen, 1);
      this.beamGroup.children[1].scale.set(1, beamLen, 1);

      for (let i = 0; i < this.beamRings.length; i++) {
        const z = ((elapsed * 22 + i * (beamLen / this.beamRings.length)) % beamLen);
        this.beamRings[i].position.z = z;
        this.beamRings[i].rotation.z = elapsed * 6 + i;
      }

      // Position beam light slightly forward of camera lens so hands don't clip white
      this._tmpVec.copy(cameraOrigin).addScaledVector(cameraDir, 4.2);
      this.requestLight(this._tmpVec, 0x38e8ff, 4.8, 22, 9);

      this.beamDamageAccum += dt;
      if (this.beamDamageAccum >= 0.14) {
        this.beamDamageAccum = 0;
        let totalHits = 0;
        let totalShattered = 0;
        const hitPoint = new THREE.Vector3();
        let anyHit = false;
        for (const c of destruction.getColliders()) {
          if (!c.intact) continue;
          const dx = c.x - cameraOrigin.x;
          const dz = c.z - cameraOrigin.z;
          const proj = dx * cameraDir.x + dz * cameraDir.z;
          if (proj < 0 || proj > beamLen) continue;
          const cx = cameraOrigin.x + cameraDir.x * proj;
          const cy = cameraOrigin.y + cameraDir.y * proj;
          const cz = cameraOrigin.z + cameraDir.z * proj;
          const perp = Math.hypot(c.x - cx, c.z - cz);
          if (perp <= c.radius + 2.2 && cy >= -0.5 && cy <= c.height + 1.5) {
            hitPoint.set(cx, Math.max(0.8, cy), cz);
            const r = destruction.applyExplosion(hitPoint, 3.6, 24, 0x38e8ff);
            totalHits += r.hits;
            totalShattered += r.shattered;
            anyHit = true;
          }
        }
        // Beam sweeps boss & minions cleanly along ray even when pillars are down
        if (callbacks.onCombatDamage) {
          const midPt = cameraOrigin.clone().addScaledVector(cameraDir, 15);
          const farPt = cameraOrigin.clone().addScaledVector(cameraDir, 26);
          callbacks.onCombatDamage(midPt, 7.2, 34, 0x38e8ff);
          callbacks.onCombatDamage(farPt, 7.2, 34, 0x38e8ff);
        }
        if (anyHit && totalHits > 0) {
          this.spawnBurst(hitPoint, 0x38e8ff, 12, 10);
          this.spawnShockwave(hitPoint, 0x7dd3fc, 0.7, 4.2, 0.35);
          callbacks.onHit(totalShattered, totalHits, 0.32, 0);
        }
      }
      if (this.beamTimer <= 0) this.beamGroup.visible = false;
    }

    // 4. Aegis Barrier Shield
    if (this.aegisTimer > 0) {
      this.aegisTimer = Math.max(0, this.aegisTimer - dt);
      const fade = this.aegisTimer < 0.8 ? this.aegisTimer / 0.8 : 1;
      this.aegisMat.uniforms.uTime.value = elapsed;
      this.aegisMat.uniforms.uOpacity.value = 0.88 * fade;
      this.aegisGroup.visible = true;
      this.aegisGroup.position.set(playerPos.x, playerPos.y + 1.35, playerPos.z);
      this.aegisRings[0].rotation.z = elapsed * 2.2;
      this.aegisRings[1].rotation.z = -elapsed * 1.9;
      if (this.aegisTimer <= 0) this.aegisGroup.visible = false;
    }

    // 5. Shadow Clones
    if (this.cloneTimer > 0) {
      this.cloneTimer = Math.max(0, this.cloneTimer - dt);
      this.cloneBodyMat.uniforms.uTime.value = elapsed;
      for (const clone of this.clones) {
        clone.orbitAngle += dt * 1.15;
        const r = 3.2;
        const cx = playerPos.x + Math.cos(clone.orbitAngle) * r;
        const cz = playerPos.z + Math.sin(clone.orbitAngle) * r;
        const cy = playerPos.y + Math.sin(elapsed * 3.0 + clone.bobPhase) * 0.25;
        clone.group.position.set(cx, cy, cz);
        clone.group.rotation.y = playerYaw;

        clone.shootTimer -= dt;
        if (clone.shootTimer <= 0) {
          clone.shootTimer = 1.45;
          const origin = new THREE.Vector3(cx, cy + 1.45, cz);
          const target = this.findNearestTarget(origin, cameraDir, destruction, 22);
          const vel = target.pos.clone().sub(origin).normalize().multiplyScalar(28);
          this.spawnSlashArc(origin, vel, 0x38bdf8, 0xe0f2fe, 0.56, false, 24);
        }
      }
      if (this.cloneTimer <= 0) {
        for (const c of this.clones) c.group.visible = false;
      }
    }

    // 6. Active Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      for (const m of p.shaderMats) {
        if (m.uniforms.uTime) m.uniforms.uTime.value = elapsed;
      }

      if (p.gravityPull > 0) {
        destruction.applyGravityPull(p.pos, p.aoeRadius * 1.5, p.gravityPull, dt);
      }

      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      if (p.spellId === 'void_purple' || p.spellId === 'spiral_wind' || p.spellId === 'spirit_bomb') {
        p.mesh.rotation.y += dt * 4.2;
        p.mesh.rotation.x += dt * 2.1;
      } else if (p.spellId === 'shadow_hounds') {
        p.mesh.position.y = Math.max(0.85, p.pos.y + Math.sin(elapsed * 14 + i) * 0.14);
      }

      if (p.lightIntensity > 0) {
        this.requestLight(p.pos, p.colorHex, p.lightIntensity, p.lightDistance, p.lightPriority);
      }

      const hitGround = p.pos.y < 0.35;
      let hitPillar = false;
      for (const c of destruction.getColliders()) {
        if (!c.intact) continue;
        if (p.pos.y <= c.height + p.radius) {
          const d = Math.hypot(c.x - p.pos.x, c.z - p.pos.z);
          if (d <= c.radius + p.radius) {
            hitPillar = true;
            break;
          }
        }
      }
      const expired = p.age >= p.maxAge;

      if (hitGround || hitPillar || expired) {
        if (!expired || hitPillar || hitGround) {
          const res = destruction.applyExplosion(p.pos, p.aoeRadius, p.damage, p.colorHex);
          callbacks.onCombatDamage?.(p.pos, Math.max(4.5, p.aoeRadius * 1.15), p.damage * 1.1, p.colorHex);
          this.spawnShockwave(p.pos, p.colorHex, 0.9, p.aoeRadius * 1.45, 0.62);
          this.spawnShockwaveDome(p.pos, p.colorHex, 0.85, p.aoeRadius * 1.28, 0.65);
          this.spawnBurst(p.pos, p.colorHex, 30, 14);
          if (p.spellId === 'great_fireball' || p.spellId === 'spirit_bomb') {
            this.spawnFireExplosion(p.pos.clone().add(new THREE.Vector3(0, 2.2, 0)), p.aoeRadius * 1.28, 1.05);
            this.spawnSmokeCloud(p.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xd6cfc0, 8, p.aoeRadius * 0.55, 4.2, 1.8, 1.9, 0.68);
            this.spawnSmokeCloud(p.pos.clone().add(new THREE.Vector3(0, 3.8, 0)), 0x291a16, 8, p.aoeRadius * 0.35, 5.2, 4.2, 2.3, 0.82);
            callbacks.onCinemaOverlay?.('solar', p.spellId === 'spirit_bomb' ? 145 : 115);
          } else if (p.spellId === 'void_purple') {
            this.spawnSmokeCloud(p.pos, 0x1e0b38, 10, p.aoeRadius * 0.45, 4.8, 2.6, 1.8, 0.82);
            this.spawnSmokeCloud(p.pos, 0xc084fc, 4, p.aoeRadius * 0.3, 3.8, 2.0, 1.1, 0.65, true);
            callbacks.onCinemaOverlay?.('solar', 115);
          } else {
            this.spawnSmokeCloud(p.pos, 0xcbd5e1, 5, 2.2, 2.8, 2.2, 1.2, 0.55);
          }
          audio.playImpactBoom(Math.min(1, p.damage / 100));
          callbacks.onHit(res.shattered, Math.max(1, res.hits), p.shake, p.hitstop);
          if (res.shattered > 0) {
            callbacks.onImpactFlash?.(p.flashHex, 42, 5.8);
          }
        }
        this.disposeProjectile(p);
        this.projectiles.splice(i, 1);
      }
    }

    // 7. Slash Arcs
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.age += dt;
      const t = s.age / s.maxAge;
      s.material.uniforms.uTime.value = elapsed;
      s.material.uniforms.uOpacity.value = Math.max(0, 1 - t);
      if (!s.isDomain) {
        s.mesh.position.addScaledVector(s.vel, dt);
        s.mesh.scale.multiplyScalar(1 + dt * 1.15);
      } else {
        s.mesh.scale.setScalar(1.15 + t * 0.55);
      }

      if (!s.hitDone && t >= 0.16) {
        s.hitDone = true;
        const res = destruction.applyExplosion(s.mesh.position, s.radius, s.damage, s.colorHex);
        callbacks.onCombatDamage?.(s.mesh.position, s.radius * 1.25, s.damage * 1.15, s.colorHex);
        if (res.hits > 0) {
          this.spawnBurst(s.mesh.position, s.colorHex, 14, 9);
          callbacks.onHit(res.shattered, res.hits, s.isDomain ? 0.34 : 0.62, 0.035);
        }
      }

      if (s.age >= s.maxAge) {
        this.root.remove(s.mesh);
        s.material.dispose();
        this.slashes.splice(i, 1);
      }
    }

    // 8. Shockwave Rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const r = this.shockwaves[i];
      r.age += dt;
      const t = Math.min(1, r.age / r.maxAge);
      const ease = 1 - Math.pow(1 - t, 3);
      r.mesh.scale.setScalar(THREE.MathUtils.lerp(r.startScale, r.endScale, ease));
      r.material.uniforms.uTime.value = elapsed;
      r.material.uniforms.uOpacity.value = (1 - t) * 0.92;
      if (r.age >= r.maxAge) {
        this.root.remove(r.mesh);
        r.material.dispose();
        this.shockwaves.splice(i, 1);
      }
    }

    // 8b. Transparent Air-Compression Shockwave Domes
    for (let i = this.shockDomes.length - 1; i >= 0; i--) {
      const d = this.shockDomes[i];
      d.age += dt;
      const t = Math.min(1, d.age / d.maxAge);
      const ease = 1 - Math.pow(1 - t, 3);
      d.mesh.scale.setScalar(THREE.MathUtils.lerp(d.startScale, d.endScale, ease));
      d.material.uniforms.uTime.value = elapsed;
      d.material.uniforms.uIntensity.value = Math.pow(1 - t, 1.8) * 0.85;
      if (d.age >= d.maxAge) {
        this.root.remove(d.mesh);
        d.material.dispose();
        this.shockDomes.splice(i, 1);
      }
    }

    // 8c. Stacked Rotating Magic Rune Circles
    for (let i = this.runeCircles.length - 1; i >= 0; i--) {
      const c = this.runeCircles[i];
      c.age += dt;
      const t = Math.min(1, c.age / c.maxAge);
      const ease = 1 - Math.pow(1 - t, 3);
      c.mesh.scale.setScalar(THREE.MathUtils.lerp(c.startScale, c.endScale, ease));
      c.mesh.position.y += c.riseSpeed * dt;
      c.mesh.rotation.z += c.rotSpeed * dt;
      c.material.opacity = t < 0.18 ? t / 0.18 : (1 - (t - 0.18) / 0.82) * 0.9;
      if (c.age >= c.maxAge) {
        this.root.remove(c.mesh);
        c.material.dispose();
        this.runeCircles.splice(i, 1);
      }
    }

    // 9. Lightning Bolts (Thick 3D Volumetric Core + Outer Electric Halo!)
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.age += dt;
      const life = Math.max(0, 1 - b.age / b.maxAge);
      const flicker = 0.72 + Math.sin(elapsed * 95 + i * 7.3) * 0.28;
      b.coreMat.opacity = Math.min(1, life * flicker * 1.15);
      b.haloMat.opacity = life * 0.56 * flicker;
      if (b.age >= b.maxAge) {
        this.root.remove(b.group);
        b.coreMat.dispose();
        b.haloMat.dispose();
        this.bolts.splice(i, 1);
      }
    }

    // 9a. Painterly Soft-Billboard Smoke & Fire Explosion Plumes
    for (let i = this.smokeSprites.length - 1; i >= 0; i--) {
      const sm = this.smokeSprites[i];
      sm.age += dt;
      const t = Math.min(1, sm.age / sm.maxAge);
      const easeOut = 1 - Math.pow(1 - t, 3);
      sm.sprite.position.addScaledVector(sm.vel, dt);
      sm.vel.multiplyScalar(Math.max(0, 1 - dt * 1.65));
      sm.sprite.scale.setScalar(THREE.MathUtils.lerp(sm.startScale, sm.endScale, easeOut));
      sm.material.rotation += sm.rotSpeed * dt;
      const alpha = t < 0.14 ? t / 0.14 : Math.pow(1 - (t - 0.14) / 0.86, 1.35);
      sm.material.opacity = sm.baseOpacity * Math.max(0, alpha);
      if (sm.age >= sm.maxAge) {
        this.root.remove(sm.sprite);
        sm.material.dispose();
        this.smokeSprites.splice(i, 1);
      }
    }

    // 9b. Rising Vertical Sky Energy Pillars
    for (let i = this.pillars.length - 1; i >= 0; i--) {
      const pl = this.pillars[i];
      pl.age += dt;
      const t = Math.min(1, pl.age / pl.maxAge);
      pl.material.uniforms.uTime.value = elapsed;
      const widthCurve = t < 0.16 ? 0.4 + (t / 0.16) * 0.85 : 1.25 * (1 - (t - 0.16) * 0.72);
      pl.mesh.scale.x = pl.baseRadius * Math.max(0.15, widthCurve);
      pl.mesh.scale.z = pl.mesh.scale.x;
      pl.material.uniforms.uOpacity.value = Math.sin(t * Math.PI) * 0.82;
      if (pl.age >= pl.maxAge) {
        this.root.remove(pl.mesh);
        pl.material.dispose();
        this.pillars.splice(i, 1);
      }
    }

    // 9c. Converging Red/Blue Orbs (Hollow Purple fusion choreography)
    for (let i = this.convergingPairs.length - 1; i >= 0; i--) {
      const cp = this.convergingPairs[i];
      cp.age += dt;
      const t = Math.min(1, cp.age / cp.maxAge);
      const radius = (1 - t * t) * 2.8;
      const angle = t * Math.PI * 3.2;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      cp.orbA.position
        .copy(cp.center)
        .addScaledVector(cp.axisRight, cosA * radius)
        .addScaledVector(cp.axisUp, sinA * radius * 0.55);
      cp.orbB.position
        .copy(cp.center)
        .addScaledVector(cp.axisRight, -cosA * radius)
        .addScaledVector(cp.axisUp, -sinA * radius * 0.55);
      for (const m of cp.mats) m.uniforms.uTime.value = elapsed;
      const orbScale = 0.72 * (1 - t * 0.35);
      cp.orbA.scale.setScalar(orbScale);
      cp.orbB.scale.setScalar(orbScale);
      if (cp.age >= cp.maxAge) {
        this.spawnBurst(cp.center, cp.burstColor, 20, 11);
        this.root.remove(cp.group);
        for (const m of cp.mats) m.dispose();
        this.convergingPairs.splice(i, 1);
      }
    }

    // 10. Instanced Particle Pool
    let anyActive = false;
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyActive = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.vel.y -= 9.5 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const life = 1 - p.age / p.maxAge;
      this.dummy.position.copy(p.pos);
      if (p.vel.lengthSq() > 0.01) {
        this._tmpDir.copy(p.vel).normalize();
        this._quat.setFromUnitVectors(this._up, this._tmpDir);
        this.dummy.quaternion.copy(this._quat);
      }
      const s = p.size * life;
      this.dummy.scale.set(s * 0.52, s * 2.85, s * 0.52);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyActive) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }

    // 11. Floating Spirit Target Orbs (dynamic moving targets for combo excitement)
    for (const m of this.spiritOrbMats) {
      if (m.uniforms.uTime) m.uniforms.uTime.value = elapsed;
    }
    for (const orb of this.spiritTargets) {
      if (!orb.alive) {
        orb.respawnTimer -= dt;
        if (orb.respawnTimer <= 0) {
          orb.alive = true;
          orb.mesh.visible = true;
          this.spawnBurst(orb.pos, orb.colorHex, 10, 5);
        }
        continue;
      }
      orb.angle += orb.speed * dt;
      orb.pos.set(
        Math.cos(orb.angle) * orb.radius,
        orb.baseY + Math.sin(elapsed * 2.1 + orb.angle * 2) * 1.15,
        Math.sin(orb.angle) * orb.radius - 4,
      );
      orb.mesh.position.copy(orb.pos);
      orb.mesh.rotation.y = elapsed * 2.0 + orb.angle;
      orb.mesh.children[1].rotation.z = elapsed * 3.2;

      // Check collision against active projectiles, slashes, Kon Fox snap, or beam
      let popped = false;
      if (this.kon.active && this.kon.snapped && orb.pos.distanceTo(this.kon.originPos) < 10.5) {
        popped = true;
      }
      if (!popped && this.beamTimer > 0) {
        const dx = orb.pos.x - cameraOrigin.x;
        const dy = orb.pos.y - cameraOrigin.y;
        const dz = orb.pos.z - cameraOrigin.z;
        const proj = dx * cameraDir.x + dy * cameraDir.y + dz * cameraDir.z;
        if (proj > 0 && proj < 36) {
          const cx = cameraOrigin.x + cameraDir.x * proj;
          const cy = cameraOrigin.y + cameraDir.y * proj;
          const cz = cameraOrigin.z + cameraDir.z * proj;
          if (Math.hypot(orb.pos.x - cx, orb.pos.y - cy, orb.pos.z - cz) < 2.8) popped = true;
        }
      }
      if (!popped) {
        for (const p of this.projectiles) {
          if (orb.pos.distanceTo(p.pos) < p.radius + 1.8) {
            popped = true;
            break;
          }
        }
      }
      if (!popped) {
        for (const s of this.slashes) {
          if (orb.pos.distanceTo(s.mesh.position) < s.radius + 1.4) {
            popped = true;
            break;
          }
        }
      }

      if (popped) {
        orb.alive = false;
        orb.respawnTimer = 4.0;
        orb.mesh.visible = false;
        this.spawnShockwave(orb.pos, orb.colorHex, 0.8, 7.2, 0.52);
        this.spawnBurst(orb.pos, orb.colorHex, 30, 14);
        audio.playImpactBoom(0.65);
        callbacks.onHit(1, 3, 0.45, 0.032);
        callbacks.onImpactFlash?.(`#${orb.colorHex.toString(16).padStart(6, '0')}`, 36, 4.5);
      }
    }
  }

  public dispose(): void {
    this.reset();
    this.sharedUnitSphere.dispose();
    this.sharedRingGeo.dispose();
    this.sharedDiscGeo.dispose();
    this.sharedSlashGeo.dispose();
    this.sharedParticleGeo.dispose();
    this.sharedBoltGeo.dispose();
    this.sharedDiamondGeo.dispose();
    this.sharedParticleMat.dispose();
    this.domainMat.dispose();
    this.domainDome.geometry.dispose();
    this.beamCoreMat.dispose();
    this.beamOuterMat.dispose();
    this.beamFlareMat.dispose();
    this.aegisMat.dispose();
    this.kon.portalMat.dispose();
    this.kon.spriteMat?.dispose();
    this.kon.echoMat?.dispose();
    this.konSpriteTex.dispose();
    this.konTexExternal?.dispose();
    this.runeCircleTexFallback.dispose();
    this.runeTexExternal?.dispose();
    this.smokeTex?.dispose();
    this.fireTex?.dispose();
    this.sharedRunePlaneGeo.dispose();
    this.sharedPillarGeo.dispose();
    for (const g of this.kon.disposeGeos) g.dispose();
    for (const m of this.kon.bodyMats) m.dispose();
    this.kon.glbRig?.dispose();
    this.cloneBodyMat.dispose();
    this.cloneEyeMat.dispose();
    for (const m of this.spiritOrbMats) m.dispose();
    this.particleMesh.geometry.dispose();
  }
}
