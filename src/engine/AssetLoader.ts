import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

export type ArcanaModelKey =
  | 'fps_hands'
  | 'kon_fox'
  | 'player_fighter'
  | 'boss_colossus'
  | 'boss_sovereign'
  | 'boss_calamity';

export interface FingerBoneChain {
  proximal: THREE.Bone | null;
  intermediate: THREE.Bone | null;
  distal: THREE.Bone | null;
}

export interface HandBoneMap {
  wrists: { left: THREE.Bone | null; right: THREE.Bone | null };
  left: [FingerBoneChain, FingerBoneChain, FingerBoneChain, FingerBoneChain, FingerBoneChain];
  right: [FingerBoneChain, FingerBoneChain, FingerBoneChain, FingerBoneChain, FingerBoneChain];
  hasAnyBone: boolean;
}

export interface LoadedModelRig {
  key: ArcanaModelKey;
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  mixer: THREE.AnimationMixer | null;
  actions: Map<string, THREE.AnimationAction>;
  bones: HandBoneMap;
  playAnimation: (keywords: string[], loop?: boolean, fadeSec?: number) => boolean;
  update: (dt: number) => void;
  dispose: () => void;
}

interface ModelManifest {
  models?: Partial<Record<ArcanaModelKey, string>>;
}

const EMPTY_CHAIN = (): FingerBoneChain => ({
  proximal: null,
  intermediate: null,
  distal: null,
});

function matchSide(name: string): 'left' | 'right' | null {
  const n = name.toLowerCase();
  if (/(^|[_\s.-])(l|left)([_\s.-]|$)|left/.test(n) || n.endsWith('_l') || n.endsWith('.l')) {
    return 'left';
  }
  if (/(^|[_\s.-])(r|right)([_\s.-]|$)|right/.test(n) || n.endsWith('_r') || n.endsWith('.r')) {
    return 'right';
  }
  return null;
}

function matchFingerIndex(name: string): number {
  const n = name.toLowerCase();
  if (n.includes('thumb')) return 0;
  if (n.includes('index')) return 1;
  if (n.includes('middle') || n.includes('mid')) return 2;
  if (n.includes('ring')) return 3;
  if (n.includes('pinky') || n.includes('little')) return 4;
  return -1;
}

function matchPhalanx(name: string): 'proximal' | 'intermediate' | 'distal' | null {
  const n = name.toLowerCase();
  if (/(distal|0?3|tip|end)/.test(n)) return 'distal';
  if (/(inter|mid|0?2)/.test(n)) return 'intermediate';
  if (/(prox|0?1|base|meta)/.test(n)) return 'proximal';
  return null;
}

/**
 * Scans a loaded GLTF skeleton for standard Mixamo, Blender, or Sketchfab finger bones
 * so procedural anime hand signs & live MediaPipe tracking can drive real rigged hands.
 */
export function extractHandBones(root: THREE.Object3D): HandBoneMap {
  const map: HandBoneMap = {
    wrists: { left: null, right: null },
    left: [EMPTY_CHAIN(), EMPTY_CHAIN(), EMPTY_CHAIN(), EMPTY_CHAIN(), EMPTY_CHAIN()],
    right: [EMPTY_CHAIN(), EMPTY_CHAIN(), EMPTY_CHAIN(), EMPTY_CHAIN(), EMPTY_CHAIN()],
    hasAnyBone: false,
  };

  root.traverse((obj) => {
    if (!(obj as THREE.Bone).isBone) return;
    const bone = obj as THREE.Bone;
    const side = matchSide(bone.name);
    if (!side) return;
    const fIdx = matchFingerIndex(bone.name);
    if (fIdx < 0) {
      const lower = bone.name.toLowerCase();
      if ((lower.includes('wrist') || lower.includes('hand')) && !map.wrists[side]) {
        map.wrists[side] = bone;
        map.hasAnyBone = true;
      }
      return;
    }

    const phalanx = matchPhalanx(bone.name);
    const chain = map[side][fIdx];
    if (phalanx === 'proximal' && !chain.proximal) {
      chain.proximal = bone;
      map.hasAnyBone = true;
    } else if (phalanx === 'intermediate' && !chain.intermediate) {
      chain.intermediate = bone;
      map.hasAnyBone = true;
    } else if (phalanx === 'distal' && !chain.distal) {
      chain.distal = bone;
      map.hasAnyBone = true;
    }
  });

  return map;
}

/**
 * Applies a subtle emissive anime Fresnel rim glow overlay to any loaded GLB meshes
 * without erasing their underlying PBR textures.
 */
export function applyAnimeRimGlow(
  root: THREE.Object3D,
  rimColorHex: number,
  emissiveIntensity = 0.25,
): void {
  const rim = new THREE.Color(rimColorHex);
  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (mat instanceof THREE.MeshStandardMaterial) {
        if (!mat.emissiveMap && mat.emissive.getHex() === 0) {
          mat.emissive.copy(rim);
          mat.emissiveIntensity = emissiveIntensity;
        }
        mat.envMapIntensity = Math.max(mat.envMapIntensity, 0.75);
      }
    }
  });
}

/**
 * Production GLB / Draco Asset Loader.
 * Reads `/models/manifest.json` first so missing optional `.glb` files NEVER trigger 404 console spam.
 * Dropping a model in `public/models/` and registering it in `manifest.json` hot-swaps the rig automatically.
 */
export class AssetLoader {
  private readonly gltfLoader: GLTFLoader;
  private readonly dracoLoader: DRACOLoader;
  private manifestPromise: Promise<ModelManifest> | null = null;
  private readonly cache = new Map<ArcanaModelKey, Promise<LoadedModelRig | null>>();

  constructor() {
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath(
      'https://www.gstatic.com/draco/versioned/decoders/1.5.7/',
    );
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);
  }

  private getManifest(): Promise<ModelManifest> {
    if (!this.manifestPromise) {
      this.manifestPromise = fetch('/models/manifest.json', { cache: 'no-cache' })
        .then(async (res) => {
          if (!res.ok) return { models: {} };
          return (await res.json()) as ModelManifest;
        })
        .catch(() => ({ models: {} }));
    }
    return this.manifestPromise;
  }

  public async loadModel(key: ArcanaModelKey): Promise<LoadedModelRig | null> {
    const existing = this.cache.get(key);
    if (existing) return existing;

    const task = (async (): Promise<LoadedModelRig | null> => {
      const manifest = await this.getManifest();
      const relUrl = manifest.models?.[key];
      if (!relUrl) return null;

      try {
        const gltf = await new Promise<GLTF>((resolve, reject) => {
          this.gltfLoader.load(relUrl, resolve, undefined, reject);
        });
        return this.wrapGltf(key, gltf);
      } catch {
        return null;
      }
    })();

    this.cache.set(key, task);
    return task;
  }

  private wrapGltf(key: ArcanaModelKey, gltf: GLTF): LoadedModelRig {
    const scene = gltf.scene;
    const animations = gltf.animations ?? [];
    const mixer = animations.length > 0 ? new THREE.AnimationMixer(scene) : null;
    const actions = new Map<string, THREE.AnimationAction>();

    if (mixer) {
      for (const clip of animations) {
        actions.set(clip.name.toLowerCase(), mixer.clipAction(clip));
      }
    }

    const bones = extractHandBones(scene);
    let currentAction: THREE.AnimationAction | null = null;

    const playAnimation = (keywords: string[], loop = true, fadeSec = 0.2): boolean => {
      if (!mixer || actions.size === 0) return false;
      let target: THREE.AnimationAction | undefined;
      for (const kw of keywords) {
        const k = kw.toLowerCase();
        for (const [name, action] of actions.entries()) {
          if (name.includes(k)) {
            target = action;
            break;
          }
        }
        if (target) break;
      }
      if (!target) target = actions.values().next().value;
      if (!target || target === currentAction) return Boolean(target);

      target.reset();
      target.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
      target.clampWhenFinished = !loop;
      target.play();
      if (currentAction) {
        currentAction.crossFadeTo(target, fadeSec, false);
      }
      currentAction = target;
      return true;
    };

    if (animations.length > 0) {
      playAnimation(['idle', 'stand', 'breathe'], true, 0);
    }

    return {
      key,
      scene,
      animations,
      mixer,
      actions,
      bones,
      playAnimation,
      update: (dt: number) => {
        mixer?.update(dt);
      },
      dispose: () => {
        mixer?.stopAllAction();
        scene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.geometry?.dispose();
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) m?.dispose();
          }
        });
      },
    };
  }

  public dispose(): void {
    this.dracoLoader.dispose();
    this.cache.clear();
  }
}
