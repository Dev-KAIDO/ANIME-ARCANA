import * as THREE from 'three';
import type { SpellId } from '../../types/game';
import type { DestructionSystem } from '../../engine/DestructionSystem';
import type { AudioSynth } from '../AudioSynth';
import { applyAnimeRimGlow, type LoadedModelRig } from '../../engine/AssetLoader';

export interface VfxImpactCallback {
  onHit: (shatteredCount: number, hitCount: number, shake: number, hitstop: number) => void;
  onImpactFlash?: (hexColor: string, durationMs: number, fovKick: number) => void;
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

interface LightningBolt {
  line: THREE.Line;
  material: THREE.LineBasicMaterial;
  age: number;
  maxAge: number;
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
        float core = smoothstep(0.55, 0.05, jagged);
        float ring = smoothstep(0.42, 0.72, jagged) * smoothstep(0.98, 0.72, jagged);
        float outerFade = smoothstep(1.0, 0.58, jagged);
        vec3 col = mix(uSwirl, uInner, core);
        col += uRim * ring * (0.95 + n2 * 0.9);
        float alpha = outerFade * uOpacity * clamp(0.85 * core + 0.92 * ring + 0.25 * n1, 0.0, 1.0);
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
  private readonly sharedParticleGeo = new THREE.OctahedronGeometry(0.14, 0);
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
  private readonly bolts: LightningBolt[] = [];
  private readonly spiritTargets: SpiritTargetOrb[] = [];
  private readonly spiritOrbMats: THREE.ShaderMaterial[] = [];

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

    // 6b. Floating Spirit Target Orbs (dynamic aerial targets that burst into combo chains!)
    const targetColors = [
      { core: 0xfff3b0, mid: 0xf43f5e, rim: 0xffb3c1, hex: 0xf43f5e },
      { core: 0xf0f9ff, mid: 0x38e8ff, rim: 0x7dd3fc, hex: 0x38e8ff },
      { core: 0xfaf5ff, mid: 0xa855f7, rim: 0xf472b6, hex: 0xa855f7 },
      { core: 0xecfdf5, mid: 0x34d399, rim: 0x67e8f9, hex: 0x34d399 },
    ];
    for (let i = 0; i < targetColors.length; i++) {
      const tc = targetColors[i];
      const grp = new THREE.Group();
      const coreMat = createPlasmaOrbMaterial(tc.core, tc.mid, tc.rim, 3.2, 2.5, 0.94, false);
      const ringMat = createCoronaMaterial(tc.rim, 1.3, 1.35, 6.0);
      this.spiritOrbMats.push(coreMat, ringMat);
      const orb = new THREE.Mesh(this.sharedUnitSphere, coreMat);
      orb.scale.setScalar(0.95);
      const haloRing = new THREE.Mesh(this.sharedRingGeo, ringMat);
      haloRing.scale.setScalar(1.42);
      haloRing.rotation.x = Math.PI * 0.4;
      grp.add(orb, haloRing);
      this.root.add(grp);
      this.spiritTargets.push({
        mesh: grp,
        angle: (i / targetColors.length) * Math.PI * 2,
        radius: 15 + (i % 2) * 5.5,
        baseY: 5.8 + (i % 2) * 3.2,
        speed: (i % 2 === 0 ? 1 : -1) * (0.28 + i * 0.05),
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

    // Solid opaque FrontSide spectral materials prevent messy internal z-fighting on the fox muzzle
    const obsidianMat = createSpectralBodyMaterial(0x09040e, 0x1d0618, 0xe11d48, 1.0);
    obsidianMat.transparent = false;
    obsidianMat.side = THREE.FrontSide;
    obsidianMat.depthWrite = true;

    const maskMat = createSpectralBodyMaterial(0xf8f3f6, 0xe0cedc, 0xff2a55, 1.0);
    maskMat.transparent = false;
    maskMat.side = THREE.FrontSide;
    maskMat.depthWrite = true;

    const crestMat = createSpectralBodyMaterial(0x160518, 0x450924, 0xff1e4d, 1.0);
    crestMat.transparent = false;
    crestMat.side = THREE.FrontSide;
    crestMat.depthWrite = true;

    const eyeGlowMat = createCoronaMaterial(0xff1448, 0.9, 2.5, 10.0);
    const warpaintMat = createCoronaMaterial(0xd90429, 0.85, 1.35, 4.0);
    const fangMat = createSpectralBodyMaterial(0xffffff, 0xfecdd3, 0xffffff, 1.0);
    fangMat.transparent = false;
    fangMat.side = THREE.FrontSide;
    fangMat.depthWrite = true;

    const riftRingMat = createCoronaMaterial(0x38e8ff, 1.25, 1.45, 7.0);
    const crimsonRiftMat = createCoronaMaterial(0xff1e4d, 1.15, 1.5, 8.5);
    bodyMats.push(
      obsidianMat,
      maskMat,
      crestMat,
      eyeGlowMat,
      warpaintMat,
      fangMat,
      riftRingMat,
      crimsonRiftMat,
    );

    // Swirling Dark Void Rift Portal behind the Kitsune
    const portalMat = createPortalShaderMaterial(0x050108, 0x420520, 0xff2a55);
    const portalGeo = trackGeo(new THREE.PlaneGeometry(20, 20));
    const portalMesh = new THREE.Mesh(portalGeo, portalMat);
    portalMesh.position.set(0, 0.4, -4.8);
    group.add(portalMesh);

    // Jagged rotating void-rift crack rings framing the portal
    const crackRings: THREE.Mesh[] = [];
    const outerCrackShape = trackGeo(new THREE.RingGeometry(4.4, 4.92, 6));
    const crackRingA = new THREE.Mesh(outerCrackShape, crimsonRiftMat);
    crackRingA.position.set(0, 0.35, -3.5);
    crackRingA.scale.set(1.12, 1.0, 1.0);
    group.add(crackRingA);
    crackRings.push(crackRingA);

    const innerCrackShape = trackGeo(new THREE.RingGeometry(3.2, 3.55, 8));
    const crackRingB = new THREE.Mesh(innerCrackShape, riftRingMat);
    crackRingB.position.set(0, 0.35, -2.9);
    group.add(crackRingB);
    crackRings.push(crackRingB);

    const headRoot = new THREE.Group();
    group.add(headRoot);

    // Razor-sharp swept Kitsune ear blades
    const makeEarBladeGeo = (width: number, height: number, depth: number) => {
      const s = new THREE.Shape();
      s.moveTo(-width * 0.55, 0);
      s.quadraticCurveTo(-width * 0.72, height * 0.46, -width * 0.08, height);
      s.quadraticCurveTo(width * 0.46, height * 0.56, width * 0.5, 0);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, {
        depth,
        bevelEnabled: true,
        bevelThickness: depth * 0.25,
        bevelSize: width * 0.08,
        bevelSegments: 2,
        curveSegments: 10,
      });
      g.translate(0, 0, -depth * 0.5);
      return trackGeo(g);
    };

    // Thick, bold curved predator fangs
    const makeFangGeo = (baseW: number, len: number, curve: number) => {
      const s = new THREE.Shape();
      s.moveTo(-baseW * 0.5, 0);
      s.quadraticCurveTo(-baseW * 0.3, -len * 0.55, curve, -len);
      s.quadraticCurveTo(baseW * 0.45, -len * 0.45, baseW * 0.5, 0);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, {
        depth: baseW * 0.75,
        bevelEnabled: true,
        bevelThickness: baseW * 0.2,
        bevelSize: baseW * 0.08,
        bevelSegments: 1,
      });
      g.translate(0, 0, -baseW * 0.375);
      return trackGeo(g);
    };

    // Upper Jaw / Sculpted Porcelain Kitsune Mask
    const upperJaw = new THREE.Group();
    headRoot.add(upperJaw);

    // Solid sculpted dark-obsidian cranium backing (frames deep-set glowing eyes)
    const skullCoreGeo = trackGeo(new THREE.SphereGeometry(2.15, 22, 16));
    const skullCore = new THREE.Mesh(skullCoreGeo, obsidianMat);
    skullCore.scale.set(1.14, 0.86, 1.18);
    skullCore.position.set(0, 0.55, -0.55);
    upperJaw.add(skullCore);

    // Sleek sculpted white porcelain mask crown / forehead dome curving cleanly into the brow
    const crownPlateGeo = trackGeo(new THREE.SphereGeometry(2.08, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.58));
    const crownPlate = new THREE.Mesh(crownPlateGeo, maskMat);
    crownPlate.scale.set(1.12, 0.82, 1.24);
    crownPlate.position.set(0, 0.86, -0.25);
    crownPlate.rotation.x = 0.22;
    upperJaw.add(crownPlate);

    // Crimson forehead Kitsune diamond seal
    const sigilGeo = trackGeo(new THREE.OctahedronGeometry(0.42, 0));
    const sigil = new THREE.Mesh(sigilGeo, eyeGlowMat);
    sigil.scale.set(0.68, 1.65, 0.25);
    sigil.position.set(0, 1.72, 1.62);
    sigil.rotation.x = -0.35;
    upperJaw.add(sigil);

    // Tall predator Kitsune ears (already crisp & iconic!) + sleek swept-back cheek blades
    const earOuterGeo = makeEarBladeGeo(1.72, 4.45, 0.28);
    const earInnerGeo = makeEarBladeGeo(0.92, 3.25, 0.14);
    const cheekArmorGeo = makeEarBladeGeo(1.38, 2.85, 0.26);
    const stripeGeo = trackGeo(new THREE.BoxGeometry(0.24, 1.05, 0.24));

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earOuterGeo, maskMat);
      ear.position.set(side * 1.56, 1.55, -0.45);
      ear.rotation.z = side * -0.36;
      ear.rotation.y = side * 0.24;
      ear.rotation.x = -0.18;
      upperJaw.add(ear);

      const earInner = new THREE.Mesh(earInnerGeo, eyeGlowMat);
      earInner.position.set(side * 1.52, 1.75, -0.18);
      earInner.rotation.z = side * -0.36;
      earInner.rotation.y = side * 0.24;
      earInner.rotation.x = -0.18;
      upperJaw.add(earInner);

      // Swept-back angular cheek plates hugging the jawline (NOT flat sideways airplane wings!)
      const cheek = new THREE.Mesh(cheekArmorGeo, maskMat);
      cheek.position.set(side * 1.72, 0.22, 0.85);
      cheek.rotation.order = 'YXZ';
      cheek.rotation.y = side * -0.92;
      cheek.rotation.x = -1.25;
      cheek.rotation.z = side * 0.18;
      upperJaw.add(cheek);

      // Crimson Kitsune cheek warpaint mark angled boldly down under each eye
      const stripe = new THREE.Mesh(stripeGeo, warpaintMat);
      stripe.position.set(side * 1.38, 0.14, 1.88);
      stripe.rotation.z = side * 0.56;
      stripe.rotation.x = 0.25;
      upperJaw.add(stripe);
    }

    // Solid sculpted tapered porcelain fox snout bridge extending cleanly forward
    const snoutGeo = trackGeo(new THREE.CylinderGeometry(0.58, 1.35, 3.3, 6));
    snoutGeo.rotateX(Math.PI / 2);
    snoutGeo.scale(1.16, 0.64, 1.0);
    const upperMuzzle = new THREE.Mesh(snoutGeo, maskMat);
    upperMuzzle.position.set(0, 0.14, 2.02);
    upperMuzzle.rotation.x = 0.08;
    upperJaw.add(upperMuzzle);

    // Dark obsidian dorsal nose ridge + fierce tip
    const ridgeGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.24, 2.6));
    const ridge = new THREE.Mesh(ridgeGeo, obsidianMat);
    ridge.position.set(0, 0.56, 2.1);
    ridge.rotation.x = 0.14;
    upperJaw.add(ridge);

    const noseGeo = trackGeo(new THREE.OctahedronGeometry(0.44, 1));
    const noseTip = new THREE.Mesh(noseGeo, obsidianMat);
    noseTip.scale.set(1.25, 0.72, 0.92);
    noseTip.position.set(0, 0.08, 3.68);
    upperJaw.add(noseTip);

    // Fierce, unmistakable slanted glowing crimson Kitsune eyes angled DOWN toward the nose bridge!
    const eyeOuterGeo = trackGeo(new THREE.SphereGeometry(0.42, 12, 10));
    const browGeo = trackGeo(new THREE.BoxGeometry(1.55, 0.24, 0.55));
    const eyeTrails: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      // Dark eye socket backdrop for razor contrast
      const socket = new THREE.Mesh(eyeOuterGeo, obsidianMat);
      socket.scale.set(1.78, 0.72, 0.42);
      socket.position.set(side * 1.15, 0.86, 1.72);
      socket.rotation.z = side * 0.32;
      socket.rotation.y = side * 0.42;
      upperJaw.add(socket);

      // Blazing crimson eye slit slanted inward-down aggressively (V-glare!)
      const eye = new THREE.Mesh(eyeOuterGeo, eyeGlowMat);
      eye.scale.set(1.56, 0.42, 0.36);
      eye.position.set(side * 1.18, 0.88, 1.88);
      eye.rotation.z = side * 0.38;
      eye.rotation.y = side * 0.42;
      upperJaw.add(eye);

      // Heavy obsidian angry brow plate crushing down over the inner eye corner
      const brow = new THREE.Mesh(browGeo, obsidianMat);
      brow.position.set(side * 1.06, 1.14, 1.88);
      brow.rotation.z = side * 0.46;
      brow.rotation.y = side * 0.36;
      brow.rotation.x = 0.18;
      upperJaw.add(brow);

      // Fiery spectral eye trail sweeping up & back from the outer eye corner
      const trailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 1.62, 1.12, 1.72),
        new THREE.Vector3(side * 2.55, 1.62, 0.35),
        new THREE.Vector3(side * 3.35, 2.28, -1.65),
        new THREE.Vector3(side * 3.9, 2.88, -3.55),
      ]);
      const trailGeo = trackGeo(new THREE.TubeGeometry(trailCurve, 18, 0.14, 6, false));
      const trail = new THREE.Mesh(trailGeo, eyeGlowMat);
      eyeTrails.push(trail);
      upperJaw.add(trail);
    }

    // Thick menacing curved ivory upper predator fangs
    const mainFangGeo = makeFangGeo(0.46, 1.28, -0.14);
    const sideFangGeo = makeFangGeo(0.32, 0.84, -0.08);
    for (const side of [-1, 1]) {
      const fMain = new THREE.Mesh(mainFangGeo, fangMat);
      fMain.position.set(side * 0.64, -0.14, 3.05);
      fMain.rotation.x = 0.14;
      fMain.rotation.z = side * -0.1;
      upperJaw.add(fMain);

      const fMid = new THREE.Mesh(sideFangGeo, fangMat);
      fMid.position.set(side * 0.94, -0.12, 2.18);
      fMid.rotation.x = 0.1;
      upperJaw.add(fMid);
    }

    // Articulated Void-Obsidian Lower Jaw lined with glowing crimson maw interior
    const lowerJaw = new THREE.Group();
    lowerJaw.position.set(0, -0.42, 0.45);
    headRoot.add(lowerJaw);

    const mandibleGeo = trackGeo(new THREE.CylinderGeometry(0.48, 1.12, 3.0, 6));
    mandibleGeo.rotateX(Math.PI / 2);
    mandibleGeo.scale(1.06, 0.5, 1.0);
    const mandible = new THREE.Mesh(mandibleGeo, obsidianMat);
    mandible.position.set(0, -0.22, 1.72);
    mandible.rotation.x = -0.08;
    lowerJaw.add(mandible);

    const mawGlowGeo = trackGeo(new THREE.PlaneGeometry(1.5, 2.3));
    mawGlowGeo.rotateX(-Math.PI / 2);
    const mawGlow = new THREE.Mesh(mawGlowGeo, eyeGlowMat);
    mawGlow.position.set(0, 0.08, 1.65);
    lowerJaw.add(mawGlow);

    const lowerFangGeo = makeFangGeo(0.36, 0.95, 0.1);
    for (const side of [-1, 1]) {
      const lFang = new THREE.Mesh(lowerFangGeo, fangMat);
      lFang.position.set(side * 0.54, 0.06, 2.68);
      lFang.rotation.z = Math.PI;
      lFang.rotation.x = -0.16;
      lowerJaw.add(lFang);

      const lSide = new THREE.Mesh(sideFangGeo, fangMat);
      lSide.position.set(side * 0.78, 0.04, 1.9);
      lSide.rotation.z = Math.PI;
      lSide.rotation.x = -0.12;
      lowerJaw.add(lSide);
    }

    // Swirling Spectral Void-Flame Ribbons spiraling behind the Kitsune
    const auraRibbons: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s < 5; s++) {
        const rad = 2.55 + s * 0.72;
        const twist = ang + s * 0.44;
        pts.push(new THREE.Vector3(Math.cos(twist) * rad, Math.sin(twist) * rad, -0.8 - s * 1.15));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const ribbonGeo = trackGeo(new THREE.TubeGeometry(curve, 18, 0.16 - (i % 2) * 0.05, 6, false));
      const ribbon = new THREE.Mesh(ribbonGeo, i % 2 === 0 ? crimsonRiftMat : riftRingMat);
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
      eyeTrails,
      bodyMats,
      disposeGeos,
      glbRig: null,
      age: 0,
      maxAge: 0.95,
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
    const boltLine = new THREE.Line(gBolt, mBolt);
    boltLine.position.set(0, -200, 0);
    warmupGroup.add(boltLine);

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

    for (const b of this.bolts) {
      this.root.remove(b.line);
      b.line.geometry.dispose();
      b.material.dispose();
    }
    this.bolts.length = 0;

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

    switch (spellId) {
      case 'kon_fox': {
        const target = this.findNearestTarget(origin, dir, destruction, 14);
        // Frame the visual Kitsune summon right across the player's forward sightline so it is 100% visible!
        const visualAnchor = origin.clone().addScaledVector(dir, 14.5);
        visualAnchor.y = Math.max(4.4, origin.y + 1.9);
        this.kon.active = true;
        this.kon.age = 0;
        this.kon.maxAge = 0.95;
        this.kon.snapped = false;
        this.kon.originPos.copy(visualAnchor);
        this.kon.forwardDir.copy(dir);
        this.kon.targetPos.copy(target.pos);
        this.kon.targetPillarId = target.id;
        this.kon.group.visible = true;
        this.kon.portalMat.uniforms.uOpacity.value = 1;
        this.kon.glbRig?.playAnimation(['roar', 'bite', 'attack'], false, 0.06);
        this.spawnShockwave(visualAnchor, 0x38e8ff, 1.4, 9.8, 0.55);
        this.spawnBurst(visualAnchor, 0xfb7185, 28, 13);
        callbacks.onImpactFlash?.('#ff2a55', 36, 8.5);
        break;
      }

      case 'great_fireball': {
        const group = new THREE.Group();
        const coreMat = createPlasmaOrbMaterial(0xfff3b0, 0xf97316, 0xef4444, 3.6, 2.8, 0.96, false);
        const coronaMat = createCoronaMaterial(0xff6b00, 2.1, 1.35, 9.0);
        const core = new THREE.Mesh(this.sharedUnitSphere, coreMat);
        core.scale.setScalar(1.18);
        const corona = new THREE.Mesh(this.sharedUnitSphere, coronaMat);
        corona.scale.setScalar(1.62);
        group.add(core, corona);
        group.position.copy(origin);
        this.root.add(group);
        this.projectiles.push({
          mesh: group,
          spellId,
          pos: origin.clone(),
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
        callbacks.onImpactFlash?.('#f97316', 36, 4.0);
        break;
      }

      case 'void_purple': {
        const group = new THREE.Group();
        const coreMat = createPlasmaOrbMaterial(0x0b021a, 0x6d28d9, 0x38e8ff, 3.1, 2.9, 0.98, false);
        const coronaMat = createCoronaMaterial(0xa855f7, 2.0, 1.5, 8.0);
        const ringMat = createCoronaMaterial(0xf472b6, 1.4, 1.4, 6.0);
        const core = new THREE.Mesh(this.sharedUnitSphere, coreMat);
        core.scale.setScalar(1.12);
        const corona = new THREE.Mesh(this.sharedUnitSphere, coronaMat);
        corona.scale.setScalar(1.7);
        const r1 = new THREE.Mesh(this.sharedRingGeo, ringMat);
        r1.scale.setScalar(1.85);
        r1.rotation.x = Math.PI * 0.42;
        const r2 = new THREE.Mesh(this.sharedRingGeo, ringMat);
        r2.scale.setScalar(2.15);
        r2.rotation.y = Math.PI * 0.48;
        group.add(core, corona, r1, r2);
        group.position.copy(origin);
        this.root.add(group);
        this.projectiles.push({
          mesh: group,
          spellId,
          pos: origin.clone(),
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
        callbacks.onImpactFlash?.('#a855f7', 44, 6.0);
        break;
      }

      case 'spiral_wind': {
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
        group.position.copy(origin);
        this.root.add(group);
        this.projectiles.push({
          mesh: group,
          spellId,
          pos: origin.clone(),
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
        break;
      }

      case 'aegis_armor': {
        this.aegisTimer = 7.0;
        this.aegisGroup.visible = true;
        this.spawnShockwave(playerPos, 0x818cf8, 0.8, 6.2, 0.55);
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
        this.spawnShockwave(playerPos, 0xf43f5e, 1.5, 22, 0.9);
        this.spawnBurst(playerPos, 0xff2a55, 34, 14);
        callbacks.onImpactFlash?.('#ff1e4d', 48, 8.5);
        break;
      }

      case 'azure_wave': {
        this.beamTimer = 1.65;
        this.beamDamageAccum = 0;
        this.beamGroup.visible = true;
        this.spawnShockwave(origin, 0x38e8ff, 0.5, 4.5, 0.45);
        callbacks.onImpactFlash?.('#38e8ff', 42, 7.5);
        break;
      }

      case 'shadow_hounds': {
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
        this.spawnBurst(playerPos, 0x7dd3fc, 28, 9.5);
        callbacks.onImpactFlash?.('#38bdf8', 35, 4.0);
        break;
      }

      case 'lightning_blade': {
        // Crackling storm dash + piercing lightning strike
        const targetPos = origin.clone().addScaledVector(dir, 14);
        this.spawnLightningBolt(origin, targetPos, 0x60a5fa, 0.38);
        this.spawnLightningBolt(origin, targetPos.clone().add(new THREE.Vector3(0.4, 0.3, -0.3)), 0xf0f9ff, 0.32);
        this.spawnBurst(origin, 0x7dd3fc, 26, 12);
        this.spawnShockwave(playerPos, 0x60a5fa, 0.6, 5.8, 0.42);
        const res = destruction.applyExplosion(targetPos, 5.5, 72, 0x60a5fa);
        callbacks.onCombatDamage?.(targetPos, 6.2, 82, 0x60a5fa);
        if (res.hits > 0) {
          audio.playImpactBoom(0.75);
          callbacks.onHit(res.shattered, res.hits, 0.68, 0.028);
        }
        callbacks.onImpactFlash?.('#60a5fa', 42, 7.0);
        break;
      }

      case 'spirit_bomb': {
        const group = new THREE.Group();
        const coreMat = createPlasmaOrbMaterial(0xf8fafc, 0x38e8ff, 0x0284c7, 2.2, 1.85, 0.96, false);
        const coronaMat = createCoronaMaterial(0x7dd3fc, 1.9, 1.45, 5.5);
        const ringMat = createCoronaMaterial(0xbae6fd, 1.2, 1.25, 4.0);
        const core = new THREE.Mesh(this.sharedUnitSphere, coreMat);
        core.scale.setScalar(2.35);
        const corona = new THREE.Mesh(this.sharedUnitSphere, coronaMat);
        corona.scale.setScalar(3.25);
        const ring = new THREE.Mesh(this.sharedRingGeo, ringMat);
        ring.scale.setScalar(3.6);
        ring.rotation.x = Math.PI * 0.44;
        group.add(core, corona, ring);
        const spawn = origin.clone().add(new THREE.Vector3(0, 2.6, 0));
        group.position.copy(spawn);
        this.root.add(group);
        this.projectiles.push({
          mesh: group,
          spellId,
          pos: spawn,
          vel: dir.multiplyScalar(30),
          radius: 2.55,
          damage: 145,
          age: 0,
          maxAge: 3.2,
          gravityPull: 8.0,
          aoeRadius: 11.5,
          shake: 0.96,
          hitstop: 0.028,
          colorHex: 0x38e8ff,
          flashHex: '#7dd3fc',
          shaderMats: [coreMat, coronaMat, ringMat],
          lightIntensity: 6.2,
          lightDistance: 24,
          lightPriority: 10,
        });
        callbacks.onImpactFlash?.('#7dd3fc', 48, 8.0);
        break;
      }

      case 'dimensional_cleave': {
        this.spawnSlashArc(origin, dir.multiplyScalar(63), 0x38e8ff, 0xf0f9ff, 1.0, false, 78);
        this.spawnBurst(origin, 0x38e8ff, 22, 11);
        callbacks.onImpactFlash?.('#e0f2fe', 40, 6.2);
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

  private spawnLightningBolt(
    start: THREE.Vector3,
    end: THREE.Vector3,
    colorHex: number,
    maxAge: number,
  ): void {
    const segments = 12;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = new THREE.Vector3().lerpVectors(start, end, t);
      if (i > 0 && i < segments) {
        const amp = Math.sin(t * Math.PI) * 1.35;
        p.x += (Math.random() - 0.5) * amp;
        p.y += (Math.random() - 0.5) * amp;
        p.z += (Math.random() - 0.5) * amp;
      }
      pts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const material = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
    });
    const line = new THREE.Line(geo, material);
    this.root.add(line);
    this.bolts.push({ line, material, age: 0, maxAge });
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
      p.maxAge = 0.42 + Math.random() * 0.48;
      p.size = 0.45 + Math.random() * 0.9;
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

      if (t < 0.32) {
        this.kon.upperJaw.rotation.x = -0.38 * easeOut;
        this.kon.lowerJaw.rotation.x = 0.62 * easeOut;
      } else {
        const snapT = Math.min(1, (t - 0.32) / 0.08);
        this.kon.upperJaw.rotation.x = THREE.MathUtils.lerp(-0.38, 0.04, snapT);
        this.kon.lowerJaw.rotation.x = THREE.MathUtils.lerp(0.62, -0.02, snapT);
      }

      if (!this.kon.snapped && t >= 0.36) {
        this.kon.snapped = true;
        const res = destruction.applyExplosion(this.kon.targetPos, 8.2, 130, 0xff2a55);
        callbacks.onCombatDamage?.(this.kon.targetPos, 10.5, 165, 0xff2a55);
        this.spawnShockwave(this.kon.targetPos, 0xff2a55, 1.8, 13.5, 0.58);
        this.spawnBurst(this.kon.targetPos, 0xfb7185, 42, 17);
        this.spawnBurst(this.kon.originPos, 0x38e8ff, 22, 11);
        audio.playImpactBoom(1.0);
        callbacks.onHit(res.shattered, Math.max(1, res.hits), 1.0, 0.028);
        callbacks.onImpactFlash?.('#ff2a55', 36, 9.5);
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
        const ang = Math.random() * Math.PI * 2;
        const rad = 3.5 + Math.random() * 14;
        const slashPos = new THREE.Vector3(
          this.domainCenter.x + Math.cos(ang) * rad,
          this.domainCenter.y + 1.2 + Math.random() * 5.0,
          this.domainCenter.z + Math.sin(ang) * rad,
        );
        this.spawnSlashArc(slashPos, new THREE.Vector3(), 0xff1e4d, 0xffe4e6, 1.15, true, 36);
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
          this.spawnShockwave(p.pos, p.colorHex, 0.9, p.aoeRadius * 1.35, 0.58);
          this.spawnBurst(p.pos, p.colorHex, 28, 12);
          audio.playImpactBoom(Math.min(1, p.damage / 100));
          callbacks.onHit(res.shattered, Math.max(1, res.hits), p.shake, p.hitstop);
          if (res.shattered > 0) {
            callbacks.onImpactFlash?.(p.flashHex, 40, 5.2);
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

    // 9. Lightning Bolts
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.age += dt;
      b.material.opacity = Math.max(0, 1 - b.age / b.maxAge);
      if (b.age >= b.maxAge) {
        this.root.remove(b.line);
        b.line.geometry.dispose();
        b.material.dispose();
        this.bolts.splice(i, 1);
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
      this.dummy.rotation.set(p.age * 7, p.age * 5, 0);
      this.dummy.scale.setScalar(p.size * life);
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
    void this._quat;
  }

  public dispose(): void {
    this.reset();
    this.sharedUnitSphere.dispose();
    this.sharedRingGeo.dispose();
    this.sharedDiscGeo.dispose();
    this.sharedSlashGeo.dispose();
    this.sharedParticleGeo.dispose();
    this.sharedParticleMat.dispose();
    this.domainMat.dispose();
    this.domainDome.geometry.dispose();
    this.beamCoreMat.dispose();
    this.beamOuterMat.dispose();
    this.beamFlareMat.dispose();
    this.aegisMat.dispose();
    this.kon.portalMat.dispose();
    for (const g of this.kon.disposeGeos) g.dispose();
    for (const m of this.kon.bodyMats) m.dispose();
    this.kon.glbRig?.dispose();
    this.cloneBodyMat.dispose();
    this.cloneEyeMat.dispose();
    for (const m of this.spiritOrbMats) m.dispose();
    this.particleMesh.geometry.dispose();
  }
}
