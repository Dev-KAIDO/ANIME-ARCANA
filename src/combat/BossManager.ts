import * as THREE from 'three';
import type { BossHudState, BossId, WorldId } from '../types/game';
import { createPaintedStoneTextures } from '../engine/DestructionSystem';
import { applyAnimeRimGlow, type LoadedModelRig } from '../engine/AssetLoader';
import {
  BOSS_SPECS,
  computeHitDamage,
  shouldEnterPhase2,
  type BossSpec,
} from './bossSpecs';

export interface CombatEventCallbacks {
  onDamagePopup: (
    worldPos: THREE.Vector3,
    amount: number,
    kind: 'normal' | 'crit' | 'parry' | 'player',
    color: string,
  ) => void;
  onBossHit: (amount: number, isCrit: boolean, isKill: boolean) => void;
  onBossPhase2: () => void;
  onBossAttack: () => void;
  onPlayerProjectileHit: (
    damage: number,
    originPos: THREE.Vector3,
    projectilePos: THREE.Vector3,
  ) => 'parry' | 'blocked' | 'hit';
  onImpactFlash: (hexColor: string, durationMs: number, fovKick: number) => void;
  onBossTelegraph?: () => void;
}

interface EnemyMinion {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  pos: THREE.Vector3;
  hp: number;
  maxHp: number;
  orbitAngle: number;
  orbitRadius: number;
  bobPhase: number;
  shootTimer: number;
  alive: boolean;
  hitFlash: number;
}

interface EnemyProjectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  damage: number;
  age: number;
  maxAge: number;
  reflected: boolean;
  colorHex: number;
}

interface ShockwaveTelegraph {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  radius: number;
  maxRadius: number;
  age: number;
  duration: number;
  damage: number;
  hitDone: boolean;
}

interface AoeWarningCircle {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerDisc: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  innerMat: THREE.MeshBasicMaterial;
  center: THREE.Vector3;
  radius: number;
  age: number;
  duration: number;
  damage: number;
  colorHex: number;
  kind: 'slam' | 'barrage' | 'slice';
}

interface DefeatBurst {
  points: THREE.Points;
  geo: THREE.BufferGeometry;
  mat: THREE.PointsMaterial;
  velocities: Float32Array;
  age: number;
  duration: number;
}

function makeFresnelAuraMat(colorHex: number, opacity = 0.55): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        float fres = pow(1.0 - max(dot(vNormal, vViewDir), 0.0), 3.1);
        float wave = 0.72 + 0.28 * sin(vLocalPos.y * 3.8 - uTime * 7.2 + vLocalPos.x * 2.1);
        float pulse = 0.82 + 0.18 * sin(uTime * 5.2);
        gl_FragColor = vec4(uColor * (1.25 + fres * 0.9), fres * uOpacity * pulse * wave);
      }
    `,
  });
}

export class BossManager {
  public readonly root = new THREE.Group();

  private active = false;
  private spec: BossSpec = BOSS_SPECS.meadow;
  private bossGroup: THREE.Group | null = null;
  private weakPointMesh: THREE.Mesh | null = null;
  private auraMesh: THREE.Mesh | null = null;
  private auraMat: THREE.ShaderMaterial | null = null;
  private ringMeshes: THREE.Object3D[] = [];
  private cloakStrips: THREE.Mesh[] = [];
  private leftArm: THREE.Object3D | null = null;
  private rightArm: THREE.Object3D | null = null;
  private bodyMat: THREE.MeshStandardMaterial | null = null;
  private readonly bossGlbRigs = new Map<BossId, LoadedModelRig>();
  private activeGlbRig: LoadedModelRig | null = null;
  private bossFallbackGroup: THREE.Group | null = null;
  private bossPos = new THREE.Vector3();
  private bossBaseY = 0;
  private bossHp = 0;
  private bossMaxHp = 1;
  private phase: 1 | 2 = 1;
  private alive = false;
  private attackTimer = 2.0;
  private telegraphTimer = 0;
  private hitFlashTimer = 0;
  private staggerTimer = 0;
  private defeatTimer = 0;
  private strafeAngle = 0;
  private dashVel = new THREE.Vector3();
  private knockbackVel = new THREE.Vector3();
  private pendingAttackPos = new THREE.Vector3();

  private minions: EnemyMinion[] = [];
  private projectiles: EnemyProjectile[] = [];
  private shockwaves: ShockwaveTelegraph[] = [];
  private warnings: AoeWarningCircle[] = [];
  private defeatBurst: DefeatBurst | null = null;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private readonly sharedProjGeo = new THREE.OctahedronGeometry(0.62, 1);
  private readonly sharedRingGeo = new THREE.RingGeometry(0.85, 1.0, 48);
  private readonly sharedWarnRingGeo = new THREE.RingGeometry(0.88, 1.0, 48);
  private readonly sharedWarnDiscGeo = new THREE.CircleGeometry(1.0, 36);
  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpWeakPos = new THREE.Vector3();

  constructor() {
    this.sharedRingGeo.rotateX(-Math.PI / 2);
    this.sharedWarnRingGeo.rotateX(-Math.PI / 2);
    this.sharedWarnDiscGeo.rotateX(-Math.PI / 2);
  }

  public isActive(): boolean {
    return this.active;
  }

  public isBossAlive(): boolean {
    return this.active && this.alive;
  }

  public getEnemyCount(): number {
    return this.minions.filter((m) => m.alive).length + (this.active && this.alive ? 1 : 0);
  }

  public getBossHud(): BossHudState | null {
    if (!this.active) return null;
    return {
      id: this.spec.id,
      stageNumber: this.spec.stageNumber,
      name: this.spec.name,
      title: this.spec.title,
      hp: Math.max(0, Math.round(this.bossHp)),
      maxHp: this.bossMaxHp,
      phase: this.phase,
      accentColor: this.phase === 2 ? '#ff3b5c' : this.spec.accentColor,
      telegraphing: this.telegraphTimer > 0,
      alive: this.alive,
    };
  }

  public getNetworkState(): {
    hp: number;
    maxHp: number;
    phase: 1 | 2;
    alive: boolean;
    x: number;
    y: number;
    z: number;
  } | null {
    if (!this.active) return null;
    return {
      hp: Math.max(0, Math.round(this.bossHp)),
      maxHp: this.bossMaxHp,
      phase: this.phase,
      alive: this.alive,
      x: this.bossPos.x,
      y: this.bossPos.y,
      z: this.bossPos.z,
    };
  }

  public applyNetworkState(
    hp: number,
    maxHp: number,
    phase: 1 | 2,
    alive: boolean,
    x: number,
    y: number,
    z: number,
    onPhase2?: () => void,
  ): void {
    if (!this.active) return;
    const wasAlive = this.alive;
    const prevPhase = this.phase;
    this.bossMaxHp = maxHp;
    this.bossHp = Math.max(0, Math.min(maxHp, hp));
    if (phase === 2 && prevPhase === 1) {
      if (this.auraMat) {
        this.auraMat.uniforms.uColor.value.setHex(0xff2a55);
        this.auraMat.uniforms.uOpacity.value = 0.65;
      }
      this.activeGlbRig?.playAnimation(['roar', 'phase2', 'taunt', 'powerup'], false, 0.14);
      onPhase2?.();
    }
    this.phase = phase;
    this.alive = alive;
    if (this.bossGroup) {
      this.bossGroup.visible = alive;
      this.bossPos.lerp(this.tmpVec.set(x, y, z), 0.35);
      this.bossGroup.position.copy(this.bossPos);
    }
    if (!alive && wasAlive) {
      this.activeGlbRig?.playAnimation(['defeat', 'death', 'die'], false, 0.1);
      this.clearAllMinions();
    }
  }

  public getDangerAngle(playerPos: THREE.Vector3, playerYaw: number): number | null {
    if (!this.active || !this.alive) return null;
    // Prefer closest incoming enemy projectile, else fall back to telegraphing boss
    let threat: THREE.Vector3 | null = null;
    let bestDist = Infinity;
    for (const p of this.projectiles) {
      if (p.reflected) continue;
      const d = p.pos.distanceTo(playerPos);
      if (d < 22 && d < bestDist) {
        bestDist = d;
        threat = p.pos;
      }
    }
    if (!threat && this.telegraphTimer > 0) {
      threat = this.bossPos;
    }
    if (!threat) return null;

    const dx = threat.x - playerPos.x;
    const dz = threat.z - playerPos.z;
    // Forward direction in Three.js camera space is (-sin(yaw), -cos(yaw))
    const fwdX = -Math.sin(playerYaw);
    const fwdZ = -Math.cos(playerYaw);
    const rightX = Math.cos(playerYaw);
    const rightZ = -Math.sin(playerYaw);
    const dotFwd = dx * fwdX + dz * fwdZ;
    const dotRight = dx * rightX + dz * rightZ;
    return Math.atan2(dotRight, dotFwd);
  }

  public spawnStage(worldId: WorldId, groundFn: (x: number, z: number) => number): void {
    this.clear();
    this.active = true;
    this.spec = BOSS_SPECS[worldId];
    this.bossMaxHp = this.spec.maxHp;
    this.bossHp = this.spec.maxHp;
    this.phase = 1;
    this.alive = true;
    this.attackTimer = 1.9;
    this.telegraphTimer = 0;
    this.hitFlashTimer = 0;
    this.staggerTimer = 0;
    this.defeatTimer = 0;
    this.strafeAngle = 0;
    this.dashVel.set(0, 0, 0);
    this.knockbackVel.set(0, 0, 0);

    const gy = groundFn(this.spec.spawnPos[0], this.spec.spawnPos[2]);
    this.bossBaseY = gy + this.spec.spawnPos[1];
    this.bossPos.set(this.spec.spawnPos[0], this.bossBaseY, this.spec.spawnPos[2]);

    const built = this.buildBossRig(this.spec);
    this.bossGroup = built.group;
    this.bossFallbackGroup = built.fallbackGroup;
    this.weakPointMesh = built.weakPoint;
    this.auraMesh = built.auraMesh;
    this.auraMat = built.auraMat;
    this.ringMeshes = built.rings;
    this.cloakStrips = built.cloakStrips;
    this.leftArm = built.leftArm;
    this.rightArm = built.rightArm;
    this.bodyMat = built.bodyMat;
    this.activeGlbRig = this.bossGlbRigs.get(this.spec.id) ?? null;
    if (this.activeGlbRig) {
      this.mountGlbOnCurrentBoss(this.activeGlbRig, this.spec);
    }
    this.bossGroup.position.copy(this.bossPos);
    this.root.add(this.bossGroup);

    // Spawn 2 initial Spectral Sentinel minions flanking the arena
    this.spawnMinionWave(2, groundFn);
  }

  public attachBossGlb(bossId: BossId, rig: LoadedModelRig): void {
    const prev = this.bossGlbRigs.get(bossId);
    if (prev && prev !== rig) {
      prev.scene.parent?.remove(prev.scene);
      prev.dispose();
    }
    const specForBoss = Object.values(BOSS_SPECS).find((s) => s.id === bossId);
    if (specForBoss) {
      const box = new THREE.Box3().setFromObject(rig.scene);
      const size = box.getSize(new THREE.Vector3());
      const scale = specForBoss.bodyHeight / Math.max(size.y, 0.001);
      rig.scene.scale.setScalar(scale);
      const center = box.getCenter(new THREE.Vector3()).multiplyScalar(scale);
      rig.scene.position.set(-center.x, -box.min.y * scale, -center.z);
      applyAnimeRimGlow(rig.scene, specForBoss.accentHex, 0.32);
    }
    this.bossGlbRigs.set(bossId, rig);

    if (this.active && this.spec.id === bossId && this.bossGroup) {
      this.activeGlbRig = rig;
      this.mountGlbOnCurrentBoss(rig, this.spec);
    }
  }

  private mountGlbOnCurrentBoss(rig: LoadedModelRig, spec: BossSpec): void {
    if (!this.bossGroup) return;
    if (this.bossFallbackGroup) this.bossFallbackGroup.visible = false;
    this.bossGroup.add(rig.scene);
    rig.playAnimation(['idle', 'hover', 'fly', 'stand'], true, 0.15);
    void spec;
  }

  public clear(): void {
    this.active = false;
    this.alive = false;
    if (this.activeGlbRig && this.activeGlbRig.scene.parent) {
      this.activeGlbRig.scene.parent.remove(this.activeGlbRig.scene);
    }
    this.activeGlbRig = null;
    if (this.bossGroup) {
      this.root.remove(this.bossGroup);
      this.bossGroup = null;
    }
    this.bossFallbackGroup = null;
    this.weakPointMesh = null;
    this.auraMesh = null;
    this.auraMat = null;
    this.ringMeshes = [];
    this.cloakStrips = [];
    this.leftArm = null;
    this.rightArm = null;
    this.bodyMat = null;
    this.staggerTimer = 0;
    this.defeatTimer = 0;

    for (const m of this.minions) this.root.remove(m.group);
    this.minions = [];

    for (const p of this.projectiles) this.root.remove(p.mesh);
    this.projectiles = [];

    for (const s of this.shockwaves) {
      this.root.remove(s.mesh);
      s.mat.dispose();
    }
    this.shockwaves = [];

    for (const w of this.warnings) {
      this.root.remove(w.group);
      w.outerMat.dispose();
      w.innerMat.dispose();
    }
    this.warnings = [];

    if (this.defeatBurst) {
      this.root.remove(this.defeatBurst.points);
      this.defeatBurst.geo.dispose();
      this.defeatBurst.mat.dispose();
      this.defeatBurst = null;
    }

    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
  }

  private buildBossRig(spec: BossSpec) {
    const group = new THREE.Group();
    const fallbackGroup = new THREE.Group();
    group.add(fallbackGroup);
    const rings: THREE.Object3D[] = [];
    let leftArm: THREE.Object3D | null = null;
    let rightArm: THREE.Object3D | null = null;

    const stoneTex = createPaintedStoneTextures();
    this.disposables.push(stoneTex.map, stoneTex.bumpMap, stoneTex.roughnessMap, stoneTex.runeMap);

    const accentMat = new THREE.MeshBasicMaterial({ color: spec.accentHex });
    const secMat = new THREE.MeshBasicMaterial({ color: spec.secondaryHex });
    const darkObsidianMat = new THREE.MeshStandardMaterial({
      color: 0x161421,
      roughness: 0.35,
      metalness: 0.78,
    });
    const auraMat = makeFresnelAuraMat(spec.accentHex, 0.11);
    this.disposables.push(accentMat, secMat, darkObsidianMat, auraMat);

    const bodyMatParams: THREE.MeshStandardMaterialParameters = {
      color:
        spec.id === 'stone_colossus'
          ? 0x8b8678
          : spec.id === 'cursed_sovereign'
            ? 0x1a1026
            : 0xf4eee0,
      roughness: spec.id === 'stone_colossus' ? 0.9 : spec.id === 'cursed_sovereign' ? 0.36 : 0.28,
      metalness: spec.id === 'stone_colossus' ? 0.16 : spec.id === 'cursed_sovereign' ? 0.62 : 0.72,
      emissive: new THREE.Color(spec.id === 'cursed_sovereign' ? 0x260516 : 0x000000),
      emissiveIntensity: 0.48,
    };
    if (spec.id === 'stone_colossus') {
      bodyMatParams.map = stoneTex.map;
      bodyMatParams.bumpMap = stoneTex.bumpMap;
      bodyMatParams.bumpScale = 0.24;
    }
    const bodyMat = new THREE.MeshStandardMaterial(bodyMatParams);
    const trimMat = new THREE.MeshStandardMaterial({
      color:
        spec.id === 'sky_calamity'
          ? 0xd99e26
          : spec.id === 'cursed_sovereign'
            ? 0x7c1fa2
            : 0x3b4d54,
      roughness: 0.3,
      metalness: 0.84,
    });
    const cleanAuraMat = auraMat;
    this.disposables.push(bodyMat, trimMat);

    // Helper: swept curved anime blade/feather geometry for soaring wings
    const makeWingBladeGeo = (length: number, width: number, curve: number, tipDrop: number) => {
      const s = new THREE.Shape();
      s.moveTo(0, -width * 0.28);
      s.quadraticCurveTo(length * 0.42, width * 0.42 + curve, length, tipDrop);
      s.quadraticCurveTo(length * 0.48, -width * 0.55 + curve * 0.4, 0, -width * 0.58);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, {
        depth: 0.14,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 1,
        curveSegments: 8,
      });
      geo.translate(0, 0, -0.07);
      return geo;
    };

    // Weak-point glowing core crystal (aim here for 1.6x CRIT!)
    const wpGeo = new THREE.OctahedronGeometry(0.82, 1);
    const weakPoint = new THREE.Mesh(wpGeo, accentMat);
    weakPoint.position.set(0, spec.weakPointOffsetY, 1.48);
    group.add(weakPoint);
    this.disposables.push(wpGeo);

    // Subtle elongated vertical Fresnel aura shell (flares crimson in Phase 2)
    const auraGeo = new THREE.SphereGeometry(spec.bodyRadius * 1.28, 22, 16);
    const auraMesh = new THREE.Mesh(auraGeo, cleanAuraMat);
    auraMesh.position.y = spec.bodyHeight * 0.54;
    auraMesh.scale.set(0.95, 1.28, 0.85);
    group.add(auraMesh);
    this.disposables.push(auraGeo);

    if (spec.id === 'stone_colossus') {
      // Sculpted Rune-Carved Ancient Titan (heroic wide silhouette + tassets + monolith pauldrons)
      const chestGeo = new THREE.CylinderGeometry(2.55, 1.7, 3.8, 6);
      const chest = new THREE.Mesh(chestGeo, bodyMat);
      chest.position.y = 5.3;
      chest.scale.set(1.18, 1.0, 0.78);
      chest.castShadow = true;

      const runeStripMat = new THREE.MeshStandardMaterial({
        map: stoneTex.runeMap,
        emissiveMap: stoneTex.runeMap,
        emissive: spec.accentHex,
        emissiveIntensity: 1.5,
        roughness: 0.22,
      });
      this.disposables.push(runeStripMat);
      const tabardGeo = new THREE.BoxGeometry(1.15, 3.55, 1.95);
      const tabard = new THREE.Mesh(tabardGeo, runeStripMat);
      tabard.position.set(0, 5.0, 0.12);

      const beltGeo = new THREE.CylinderGeometry(1.85, 1.38, 1.2, 6);
      const belt = new THREE.Mesh(beltGeo, trimMat);
      belt.position.y = 2.9;

      // Floating lower stone tassets (completes the titan silhouette)
      const tassetGeo = new THREE.BoxGeometry(1.15, 2.0, 0.65);
      const tassetL = new THREE.Mesh(tassetGeo, bodyMat);
      tassetL.position.set(-1.35, 1.75, 0.25);
      tassetL.rotation.z = -0.18;
      const tassetR = tassetL.clone();
      tassetR.position.x = 1.35;
      tassetR.rotation.z = 0.18;
      const loinGeo = new THREE.BoxGeometry(0.95, 2.3, 0.45);
      const loin = new THREE.Mesh(loinGeo, runeStripMat);
      loin.position.set(0, 1.55, 0.85);

      const headGeo = new THREE.OctahedronGeometry(1.18, 0);
      const head = new THREE.Mesh(headGeo, bodyMat);
      head.position.y = 7.85;
      head.scale.set(1.0, 1.15, 0.92);
      const visorGeo = new THREE.BoxGeometry(1.48, 0.26, 0.46);
      const visor = new THREE.Mesh(visorGeo, secMat);
      visor.position.set(0, 7.9, 0.86);
      const hornGeo = new THREE.ConeGeometry(0.32, 1.65, 4);
      const hL = new THREE.Mesh(hornGeo, trimMat);
      hL.position.set(-0.98, 8.85, 0);
      hL.rotation.z = 0.48;
      const hR = hL.clone();
      hR.position.x = 0.98;
      hR.rotation.z = -0.48;

      // Floating jagged stone monolith pauldrons & wide heroic forearms
      const lArm = new THREE.Group();
      lArm.position.set(-3.75, 6.25, 0);
      const rArm = new THREE.Group();
      rArm.position.set(3.75, 6.25, 0);
      const pauldronGeo = new THREE.DodecahedronGeometry(1.45, 0);
      const upperArmGeo = new THREE.CylinderGeometry(0.66, 0.56, 2.3, 6);
      const forearmGeo = new THREE.BoxGeometry(1.62, 2.95, 1.5);
      const cuffGeo = new THREE.BoxGeometry(1.78, 0.42, 1.66);
      const spikeGeo = new THREE.ConeGeometry(0.4, 1.55, 4);
      for (const [idx, arm] of [lArm, rArm].entries()) {
        const sgn = idx === 0 ? -1 : 1;
        const p = new THREE.Mesh(pauldronGeo, bodyMat);
        p.scale.set(1.18, 0.9, 1.12);
        const sp = new THREE.Mesh(spikeGeo, accentMat);
        sp.position.set(sgn * 0.72, 1.58, 0);
        sp.rotation.z = -sgn * 0.52;
        const ua = new THREE.Mesh(upperArmGeo, trimMat);
        ua.position.set(sgn * 0.15, -1.45, 0);
        ua.rotation.z = sgn * 0.14;
        const fa = new THREE.Mesh(forearmGeo, bodyMat);
        fa.position.set(sgn * 0.45, -3.35, 0.45);
        const cuff = new THREE.Mesh(cuffGeo, accentMat);
        cuff.position.set(sgn * 0.45, -4.45, 0.45);
        arm.add(p, sp, ua, fa, cuff);
        fallbackGroup.add(arm);
      }
      leftArm = lArm;
      rightArm = rArm;

      const haloGeo = new THREE.TorusGeometry(4.45, 0.13, 8, 44);
      const halo = new THREE.Mesh(haloGeo, accentMat);
      halo.position.set(0, 6.0, -1.75);
      const innerHaloGeo = new THREE.TorusGeometry(3.15, 0.08, 6, 6);
      const innerHalo = new THREE.Mesh(innerHaloGeo, secMat);
      innerHalo.position.set(0, 6.0, -1.6);
      fallbackGroup.add(chest, tabard, belt, tassetL, tassetR, loin, head, visor, hL, hR, halo, innerHalo);
      rings.push(halo, innerHalo);
      this.disposables.push(
        chestGeo, tabardGeo, beltGeo, tassetGeo, loinGeo, headGeo, visorGeo, hornGeo,
        pauldronGeo, upperArmGeo, forearmGeo, cuffGeo, spikeGeo, haloGeo, innerHaloGeo,
      );
    } else if (spec.id === 'cursed_sovereign') {
      // Menacing Oni-Armored Phantom Monarch with dramatic upward-swept demon wings
      const chestGeo = new THREE.CylinderGeometry(1.95, 1.05, 3.2, 6);
      const chest = new THREE.Mesh(chestGeo, bodyMat);
      chest.position.y = 5.3;
      chest.scale.set(1.18, 1.0, 0.72);
      const waistGeo = new THREE.CylinderGeometry(1.1, 0.78, 1.4, 6);
      const waist = new THREE.Mesh(waistGeo, trimMat);
      waist.position.y = 3.2;

      // Armored shoulder blades
      const shoulderGeo = new THREE.ConeGeometry(1.15, 2.2, 4);
      const sL = new THREE.Mesh(shoulderGeo, darkObsidianMat);
      sL.position.set(-2.15, 6.45, 0);
      sL.rotation.z = 1.05;
      const sR = sL.clone();
      sR.position.x = 2.15;
      sR.rotation.z = -1.05;

      // Long tattered downward coat tails / spectral mantle
      const tailGeo = makeWingBladeGeo(3.6, 0.95, 0.35, -0.45);
      const tails = new THREE.Group();
      tails.position.y = 3.0;
      for (let t = 0; t < 4; t++) {
        const ang = -0.62 + t * 0.42;
        const tail = new THREE.Mesh(tailGeo, t % 2 === 0 ? bodyMat : trimMat);
        tail.position.set((t - 1.5) * 0.62, 0, -0.25);
        tail.rotation.z = -Math.PI * 0.5 + ang * 0.45;
        tail.rotation.y = (t - 1.5) * 0.14;
        tails.add(tail);
      }

      const headGeo = new THREE.DodecahedronGeometry(0.95, 0);
      const head = new THREE.Mesh(headGeo, darkObsidianMat);
      head.position.y = 7.45;
      const hornGeo = new THREE.ConeGeometry(0.24, 2.45, 5);
      const hornL = new THREE.Mesh(hornGeo, accentMat);
      hornL.position.set(-0.92, 8.45, 0.12);
      hornL.rotation.z = 0.68;
      const hornR = hornL.clone();
      hornR.position.x = 0.92;
      hornR.rotation.z = -0.68;
      const crownGeo = new THREE.TorusGeometry(0.98, 0.08, 6, 12);
      const crown = new THREE.Mesh(crownGeo, secMat);
      crown.position.y = 8.15;
      crown.rotation.x = Math.PI * 0.5;
      const eyeGeo = new THREE.BoxGeometry(0.42, 0.14, 0.24);
      const eyeL = new THREE.Mesh(eyeGeo, accentMat);
      eyeL.position.set(-0.34, 7.45, 0.85);
      eyeL.rotation.z = -0.22;
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.34;
      eyeR.rotation.z = 0.22;

      // Dramatic curved demon wings sweeping UP & OUTWARD (zero straight sticks!)
      const demonMainGeo = makeWingBladeGeo(7.0, 1.55, 1.9, 1.65);
      const demonMidGeo = makeWingBladeGeo(5.6, 1.15, 1.2, 0.65);
      const demonLowGeo = makeWingBladeGeo(4.2, 0.9, 0.75, -0.35);
      const lWing = new THREE.Group();
      lWing.position.set(-1.35, 5.9, -0.55);
      const rWing = new THREE.Group();
      rWing.position.set(1.35, 5.9, -0.55);

      const buildDemonSide = (wg: THREE.Group, mirror: number) => {
        const inner = new THREE.Group();
        inner.scale.x = mirror;
        const w1 = new THREE.Mesh(demonMainGeo, darkObsidianMat);
        w1.rotation.z = 0.34;
        const w1Vein = new THREE.Mesh(demonMainGeo, accentMat);
        w1Vein.scale.set(0.92, 0.36, 1.18);
        w1Vein.position.set(0.25, 0.15, 0.02);
        w1Vein.rotation.z = 0.34;
        const w2 = new THREE.Mesh(demonMidGeo, trimMat);
        w2.position.set(0.1, -0.65, -0.18);
        w2.rotation.z = 0.06;
        const w3 = new THREE.Mesh(demonLowGeo, accentMat);
        w3.position.set(-0.05, -1.25, -0.32);
        w3.rotation.z = -0.28;
        inner.add(w1, w1Vein, w2, w3);
        wg.add(inner);
      };
      buildDemonSide(lWing, -1);
      buildDemonSide(rWing, 1);
      fallbackGroup.add(lWing, rWing);
      leftArm = lWing;
      rightArm = rWing;

      const ringGeo = new THREE.TorusGeometry(4.0, 0.12, 8, 42);
      const ring = new THREE.Mesh(ringGeo, secMat);
      ring.position.set(0, 5.6, -1.65);
      const ring2Geo = new THREE.TorusGeometry(2.9, 0.08, 6, 6);
      const ring2 = new THREE.Mesh(ring2Geo, accentMat);
      ring2.position.set(0, 5.6, -1.45);
      rings.push(ring, ring2);

      fallbackGroup.add(chest, waist, sL, sR, tails, head, hornL, hornR, crown, eyeL, eyeR, ring, ring2);
      this.disposables.push(
        chestGeo, waistGeo, shoulderGeo, tailGeo, headGeo, hornGeo, crownGeo, eyeGeo,
        demonMainGeo, demonMidGeo, demonLowGeo, ringGeo, ring2Geo,
      );
    } else {
      // Majestic Layered Ivory & Gold Seraph Boss with grand sweeping feathered V-wings
      const chestGeo = new THREE.CylinderGeometry(1.75, 1.05, 3.3, 6);
      const chest = new THREE.Mesh(chestGeo, bodyMat);
      chest.position.y = 5.45;
      chest.scale.set(1.12, 1.0, 0.72);
      const sashGeo = new THREE.TorusGeometry(1.42, 0.24, 6, 6);
      const sash = new THREE.Mesh(sashGeo, trimMat);
      sash.position.y = 3.75;
      sash.rotation.x = Math.PI * 0.5;

      // Sculpted layered waist armor plates / flowing celestial robes (replaces ice-cream cone!)
      const skirtBladeGeo = makeWingBladeGeo(3.6, 1.05, 0.25, -0.3);
      const robeGroup = new THREE.Group();
      robeGroup.position.y = 3.65;
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const plate = new THREE.Mesh(skirtBladeGeo, i % 2 === 0 ? bodyMat : trimMat);
        plate.position.set(Math.sin(ang) * 0.88, 0, Math.cos(ang) * 0.62);
        plate.rotation.y = ang + Math.PI * 0.5;
        plate.rotation.z = -Math.PI * 0.44;
        robeGroup.add(plate);
      }

      // Armored shoulder wings / gorget
      const gorgetGeo = new THREE.BoxGeometry(3.4, 0.65, 1.35);
      const gorget = new THREE.Mesh(gorgetGeo, trimMat);
      gorget.position.y = 6.85;

      const headGeo = new THREE.OctahedronGeometry(0.95, 0);
      const head = new THREE.Mesh(headGeo, trimMat);
      head.position.y = 7.95;
      const maskGeo = new THREE.BoxGeometry(0.9, 0.82, 0.55);
      const mask = new THREE.Mesh(maskGeo, bodyMat);
      mask.position.set(0, 7.95, 0.62);
      const visorGeo = new THREE.BoxGeometry(0.86, 0.16, 0.22);
      const visor = new THREE.Mesh(visorGeo, secMat);
      visor.position.set(0, 8.05, 0.86);
      const crownGeo = new THREE.TorusGeometry(1.32, 0.13, 8, 24);
      const crown = new THREE.Mesh(crownGeo, accentMat);
      crown.position.y = 8.65;
      crown.rotation.x = Math.PI / 2;
      const crestGeo = new THREE.ConeGeometry(0.28, 1.85, 4);
      const crest = new THREE.Mesh(crestGeo, secMat);
      crest.position.set(0, 9.25, 0);

      // Grand sweeping 3-tier curved feathered seraph wings per side (heroic V-silhouette!)
      const upperWingGeo = makeWingBladeGeo(8.2, 1.85, 2.35, 2.65);
      const midWingGeo = makeWingBladeGeo(6.8, 1.5, 1.45, 0.95);
      const lowWingGeo = makeWingBladeGeo(5.1, 1.15, 0.85, -0.45);
      const tipAccentGeo = makeWingBladeGeo(3.2, 0.62, 0.65, 1.1);

      const lWing = new THREE.Group();
      lWing.position.set(-1.35, 6.0, -0.55);
      const rWing = new THREE.Group();
      rWing.position.set(1.35, 6.0, -0.55);

      const buildSeraphSide = (wg: THREE.Group, mirror: number) => {
        const inner = new THREE.Group();
        inner.scale.x = mirror;
        const wTop = new THREE.Mesh(upperWingGeo, bodyMat);
        wTop.rotation.z = 0.42;
        const wTopTip = new THREE.Mesh(tipAccentGeo, trimMat);
        wTopTip.position.set(4.9, 3.65, 0.08);
        wTopTip.rotation.z = 0.48;

        const wMid = new THREE.Mesh(midWingGeo, trimMat);
        wMid.position.set(0.2, -0.75, -0.18);
        wMid.rotation.z = 0.12;

        const wLow = new THREE.Mesh(lowWingGeo, secMat);
        wLow.position.set(-0.05, -1.55, -0.34);
        wLow.rotation.z = -0.24;

        inner.add(wTop, wTopTip, wMid, wLow);
        wg.add(inner);
      };
      buildSeraphSide(lWing, -1);
      buildSeraphSide(rWing, 1);
      fallbackGroup.add(lWing, rWing);
      leftArm = lWing;
      rightArm = rWing;

      const haloOuterGeo = new THREE.TorusGeometry(4.95, 0.13, 8, 46);
      const haloInnerGeo = new THREE.TorusGeometry(3.45, 0.09, 6, 8);
      const haloOuter = new THREE.Mesh(haloOuterGeo, accentMat);
      haloOuter.position.set(0, 5.8, -1.75);
      const haloInner = new THREE.Mesh(haloInnerGeo, secMat);
      haloInner.position.set(0, 5.8, -1.55);
      rings.push(haloOuter, haloInner);

      fallbackGroup.add(
        chest, sash, robeGroup, gorget, head, mask, visor, crown, crest, haloOuter, haloInner,
      );
      this.disposables.push(
        chestGeo, sashGeo, skirtBladeGeo, gorgetGeo, headGeo, maskGeo, visorGeo,
        crownGeo, crestGeo, upperWingGeo, midWingGeo, lowWingGeo, tipAccentGeo,
        haloOuterGeo, haloInnerGeo,
      );
    }

    // Flowing dark energy cloak strips & weapon/wing aura trail ribbons (anime silhouette depth)
    const cloakStrips: THREE.Mesh[] = [];
    const cloakGeo = new THREE.PlaneGeometry(1.15, spec.bodyHeight * 0.72, 1, 3);
    cloakGeo.translate(0, -spec.bodyHeight * 0.34, 0);
    const cloakDarkMat = new THREE.MeshBasicMaterial({
      color: spec.id === 'sky_calamity' ? 0x1e293b : 0x0b0814,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const cloakGlowMat = new THREE.MeshBasicMaterial({
      color: spec.accentHex,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (let i = 0; i < 5; i++) {
      const strip = new THREE.Mesh(cloakGeo, i % 2 === 0 ? cloakDarkMat : cloakGlowMat);
      strip.position.set((i - 2) * 0.92, spec.bodyHeight * 0.62, -1.05 - Math.abs(i - 2) * 0.18);
      strip.rotation.x = 0.22;
      fallbackGroup.add(strip);
      cloakStrips.push(strip);
    }
    this.disposables.push(cloakGeo, cloakDarkMat, cloakGlowMat);

    // Subtle energy trail crescents mounted on arms/wings
    const trailGeo = new THREE.TorusGeometry(spec.id === 'stone_colossus' ? 1.8 : 2.9, 0.08, 6, 20, Math.PI * 0.9);
    const trailMat = new THREE.MeshBasicMaterial({
      color: spec.secondaryHex,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    if (leftArm) {
      const tl = new THREE.Mesh(trailGeo, trailMat);
      tl.position.set(-1.1, -1.2, -0.3);
      tl.rotation.z = 1.9;
      leftArm.add(tl);
    }
    if (rightArm) {
      const tr = new THREE.Mesh(trailGeo, trailMat);
      tr.position.set(1.1, -1.2, -0.3);
      tr.rotation.z = 0.35;
      rightArm.add(tr);
    }
    this.disposables.push(trailGeo, trailMat);

    return {
      group,
      fallbackGroup,
      weakPoint,
      auraMesh,
      auraMat: cleanAuraMat,
      rings,
      cloakStrips,
      leftArm,
      rightArm,
      bodyMat,
    };
  }

  private spawnMinionWave(count: number, groundFn: (x: number, z: number) => number): void {
    const bodyGeo = new THREE.OctahedronGeometry(0.75, 0);
    const ringGeo = new THREE.TorusGeometry(1.05, 0.08, 6, 18);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b2e,
      roughness: 0.35,
      metalness: 0.6,
    });
    const coreMat = new THREE.MeshBasicMaterial({ color: this.spec.secondaryHex });
    this.disposables.push(bodyGeo, ringGeo, bodyMat, coreMat);

    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      const ring = new THREE.Mesh(ringGeo, coreMat);
      ring.rotation.x = Math.PI / 2;
      g.add(body, ring);

      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.6;
      const radius = 11 + i * 2.5;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius - 8;
      const y = groundFn(x, z) + 2.8 + (i % 2) * 1.4;
      g.position.set(x, y, z);
      this.root.add(g);

      this.minions.push({
        group: g,
        coreMesh: ring,
        pos: g.position.clone(),
        hp: 110,
        maxHp: 110,
        orbitAngle: angle,
        orbitRadius: radius,
        bobPhase: i * 1.7,
        shootTimer: 2.2 + i * 1.1,
        alive: true,
        hitFlash: 0,
      });
    }
  }

  public applyDamage(
    center: THREE.Vector3,
    blastRadius: number,
    baseDamage: number,
    callbacks: CombatEventCallbacks,
    groundFn: (x: number, z: number) => number,
  ): void {
    if (!this.active) return;

    // 1. Hit Boss (check weak-point first for crisp 1.6x CRIT!)
    if (this.alive && this.bossGroup && this.weakPointMesh) {
      this.weakPointMesh.getWorldPosition(this.tmpWeakPos);
      const wpDist = center.distanceTo(this.tmpWeakPos);
      const bodyCenter = this.tmpVec.set(
        this.bossPos.x,
        this.bossPos.y + this.spec.bodyHeight * 0.5,
        this.bossPos.z,
      );
      const bodyDist = center.distanceTo(bodyCenter);

      if (wpDist <= blastRadius + this.spec.weakPointRadius || bodyDist <= blastRadius + this.spec.bodyRadius) {
        const isWeakPoint = wpDist <= blastRadius + this.spec.weakPointRadius * 0.95;
        const { amount, isCrit } = computeHitDamage(baseDamage, isWeakPoint, this.phase === 2);
        this.bossHp = Math.max(0, this.bossHp - amount);
        this.hitFlashTimer = 0.14;

        // Stagger / knockback reaction on crit or heavy blast
        const pushDir = this.bossPos.clone().sub(center).setY(0);
        if (pushDir.lengthSq() > 0.01) {
          pushDir.normalize();
          const strength = isCrit ? 11.5 : 5.2;
          this.knockbackVel.addScaledVector(pushDir, strength);
        }
        this.staggerTimer = Math.max(this.staggerTimer, isCrit ? 0.38 : 0.16);

        const popupPos = isWeakPoint ? this.tmpWeakPos.clone() : bodyCenter.clone();
        popupPos.y += 0.9;
        callbacks.onDamagePopup(
          popupPos,
          amount,
          isCrit ? 'crit' : 'normal',
          isCrit ? '#fde047' : '#ffffff',
        );

        const killed = this.bossHp <= 0;
        callbacks.onBossHit(amount, isCrit, killed);

        if (killed) {
          this.activeGlbRig?.playAnimation(['defeat', 'death', 'die'], false, 0.1);
          this.alive = false;
          this.defeatTimer = 1.5;
          this.clearAllMinions();
          this.spawnDefeatDisintegration(this.bossPos.clone().setY(this.bossPos.y + this.spec.bodyHeight * 0.5));
          callbacks.onImpactFlash(this.spec.accentColor, 260, 12);
        } else if (shouldEnterPhase2(this.bossHp, this.bossMaxHp, this.phase === 2)) {
          this.phase = 2;
          this.activeGlbRig?.playAnimation(['roar', 'stagger', 'hit'], false, 0.12);
          if (this.auraMat) {
            this.auraMat.uniforms.uColor.value.setHex(0xff2a55);
            this.auraMat.uniforms.uOpacity.value = 0.72;
          }
          callbacks.onBossPhase2();
          callbacks.onImpactFlash('#ff2a55', 110, 8);
          this.spawnMinionWave(3, groundFn);
        }
      }
    }

    // 2. Hit Spectral Minions
    for (const m of this.minions) {
      if (!m.alive) continue;
      if (center.distanceTo(m.pos) <= blastRadius + 1.45) {
        m.hp -= baseDamage;
        m.hitFlash = 0.12;
        callbacks.onDamagePopup(m.pos.clone().setY(m.pos.y + 1.0), Math.round(baseDamage), 'normal', '#93c5fd');
        if (m.hp <= 0) {
          m.alive = false;
          m.group.visible = false;
          callbacks.onBossHit(0, false, false);
        }
      }
    }
  }

  private clearAllMinions(): void {
    for (const m of this.minions) {
      m.alive = false;
      m.group.visible = false;
    }
  }

  private spawnProjectile(
    origin: THREE.Vector3,
    target: THREE.Vector3,
    speed: number,
    damage: number,
    colorHex: number,
  ): void {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    const mesh = new THREE.Mesh(this.sharedProjGeo, mat);
    mesh.position.copy(origin);
    this.root.add(mesh);
    this.disposables.push(mat);

    const vel = target.clone().sub(origin).normalize().multiplyScalar(speed);
    this.projectiles.push({
      mesh,
      pos: mesh.position,
      vel,
      radius: 0.78,
      damage,
      age: 0,
      maxAge: 5.5,
      reflected: false,
      colorHex,
    });
  }

  private spawnShockwave(pos: THREE.Vector3, maxRadius: number, damage: number, colorHex: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.sharedRingGeo, mat);
    mesh.position.set(pos.x, pos.y + 0.12, pos.z);
    this.root.add(mesh);
    this.shockwaves.push({
      mesh,
      mat,
      pos: mesh.position.clone(),
      radius: 1.5,
      maxRadius,
      age: 0,
      duration: 1.35,
      damage,
      hitDone: false,
    });
  }

  private spawnAoeWarning(
    pos: THREE.Vector3,
    radius: number,
    damage: number,
    colorHex: number,
    kind: 'slam' | 'barrage' | 'slice',
    duration = 1.2,
  ): void {
    const group = new THREE.Group();
    group.position.set(pos.x, pos.y + 0.14, pos.z);
    const outerMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outerRing = new THREE.Mesh(this.sharedWarnRingGeo, outerMat);
    outerRing.scale.setScalar(radius);
    const innerDisc = new THREE.Mesh(this.sharedWarnDiscGeo, innerMat);
    innerDisc.scale.setScalar(0.05);
    group.add(outerRing, innerDisc);
    this.root.add(group);
    this.warnings.push({
      group,
      outerRing,
      innerDisc,
      outerMat,
      innerMat,
      center: pos.clone(),
      radius,
      age: 0,
      duration,
      damage,
      colorHex,
      kind,
    });
  }

  private spawnDefeatDisintegration(center: THREE.Vector3): void {
    if (this.defeatBurst) {
      this.root.remove(this.defeatBurst.points);
      this.defeatBurst.geo.dispose();
      this.defeatBurst.mat.dispose();
    }
    const count = 64;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 2.4;
      positions[i * 3] = center.x + Math.cos(a) * r;
      positions[i * 3 + 1] = center.y + (Math.random() - 0.5) * 5.2;
      positions[i * 3 + 2] = center.z + Math.sin(a) * r;
      const spd = 2.6 + Math.random() * 6.4;
      velocities[i * 3] = Math.cos(a) * spd;
      velocities[i * 3 + 1] = 2.4 + Math.random() * 5.2;
      velocities[i * 3 + 2] = Math.sin(a) * spd;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: this.spec.accentHex,
      size: 0.72,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    this.root.add(points);
    this.defeatBurst = { points, geo, mat, velocities, age: 0, duration: 1.5 };
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    domainSlowActive: boolean,
    groundFn: (x: number, z: number) => number,
    callbacks: CombatEventCallbacks,
  ): void {
    if (!this.active) return;
    const simDt = domainSlowActive ? dt * 0.52 : dt;

    // 0. Dramatic Slow-Mo Defeat Disintegration sequence
    if (!this.alive && this.defeatTimer > 0 && this.bossGroup) {
      this.defeatTimer = Math.max(0, this.defeatTimer - dt * 0.65);
      const frac = this.defeatTimer / 1.5;
      this.bossGroup.position.y += dt * 1.4;
      this.bossGroup.position.x += Math.sin(elapsed * 42) * dt * 1.8 * frac;
      this.bossGroup.scale.set(
        THREE.MathUtils.lerp(0.18, 1.0, frac),
        THREE.MathUtils.lerp(0.08, 1.0, frac),
        THREE.MathUtils.lerp(0.18, 1.0, frac),
      );
      this.bossGroup.rotation.y += dt * 2.2 * (1 - frac + 0.3);
      if (this.bodyMat) {
        this.bodyMat.emissive.setHex(this.spec.accentHex);
        this.bodyMat.emissiveIntensity = 1.6 * frac;
      }
      if (this.defeatTimer <= 0) {
        this.bossGroup.visible = false;
        this.bossGroup.scale.setScalar(1);
      }
    }
    if (this.defeatBurst) {
      this.defeatBurst.age += dt;
      const t = Math.min(1, this.defeatBurst.age / this.defeatBurst.duration);
      const attr = this.defeatBurst.geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        attr.setXYZ(
          i,
          attr.getX(i) + this.defeatBurst.velocities[i * 3] * dt * 0.65,
          attr.getY(i) + this.defeatBurst.velocities[i * 3 + 1] * dt * 0.65,
          attr.getZ(i) + this.defeatBurst.velocities[i * 3 + 2] * dt * 0.65,
        );
      }
      attr.needsUpdate = true;
      this.defeatBurst.mat.opacity = (1 - t) * 0.95;
      if (t >= 1) {
        this.root.remove(this.defeatBurst.points);
        this.defeatBurst.geo.dispose();
        this.defeatBurst.mat.dispose();
        this.defeatBurst = null;
      }
    }

    // 1. Update Boss AI & Animations
    if (this.alive && this.bossGroup) {
      this.strafeAngle += simDt * (this.phase === 2 ? 0.65 : 0.38);
      const orbitR = this.spec.id === 'stone_colossus' ? 15 : 19;
      const targetX = Math.sin(this.strafeAngle) * orbitR;
      const targetZ = -Math.abs(Math.cos(this.strafeAngle * 0.85)) * 16 - 6;

      this.bossPos.x = THREE.MathUtils.lerp(this.bossPos.x, targetX, simDt * (this.spec.moveSpeed * 0.16));
      this.bossPos.z = THREE.MathUtils.lerp(this.bossPos.z, targetZ, simDt * (this.spec.moveSpeed * 0.16));
      this.bossPos.addScaledVector(this.dashVel, simDt);
      this.dashVel.multiplyScalar(Math.max(0, 1 - simDt * 4));
      this.bossPos.addScaledVector(this.knockbackVel, simDt);
      this.knockbackVel.multiplyScalar(Math.max(0, 1 - simDt * 6.5));

      const groundY = groundFn(this.bossPos.x, this.bossPos.z);
      const hover =
        this.spec.id === 'stone_colossus'
          ? 0.25 + Math.sin(elapsed * 2.1) * 0.28
          : this.spec.spawnPos[1] + Math.sin(elapsed * 2.6) * 0.85;
      this.bossPos.y = groundY + hover;

      this.bossGroup.position.copy(this.bossPos);
      this.bossGroup.lookAt(playerPos.x, this.bossPos.y, playerPos.z);

      // Stagger recoil tilt on critical / heavy hits
      if (this.staggerTimer > 0) {
        this.staggerTimer = Math.max(0, this.staggerTimer - dt);
        const s = this.staggerTimer / 0.38;
        this.bossGroup.rotation.x -= s * 0.24;
        this.bossGroup.position.x += Math.sin(elapsed * 60) * s * 0.26;
      }

      // Animate flowing energy cloak strips
      for (let i = 0; i < this.cloakStrips.length; i++) {
        const strip = this.cloakStrips[i];
        strip.rotation.x = 0.22 + Math.sin(elapsed * 4.4 + i * 0.85) * (this.phase === 2 ? 0.26 : 0.14);
        strip.rotation.z = Math.cos(elapsed * 3.1 + i * 1.1) * 0.1;
      }

      // Animate wings / arms & halo rings (or loaded GLB mixer)
      this.activeGlbRig?.update(simDt);
      if (this.leftArm && this.rightArm && !this.activeGlbRig) {
        const swing = Math.sin(elapsed * (this.phase === 2 ? 4.8 : 2.6)) * (this.spec.id === 'sky_calamity' ? 0.36 : 0.22);
        this.leftArm.rotation.z = swing;
        this.rightArm.rotation.z = -swing;
      }
      this.ringMeshes.forEach((r, i) => {
        r.rotation.z += simDt * (i % 2 === 0 ? 0.9 : -1.35) * (this.phase === 2 ? 1.8 : 1);
      });
      if (this.auraMat) {
        this.auraMat.uniforms.uTime.value = elapsed;
      }
      if (this.weakPointMesh) {
        const pulse = this.telegraphTimer > 0 ? 1.48 : 1.0 + Math.sin(elapsed * 5.0) * 0.12;
        this.weakPointMesh.scale.setScalar(pulse);
        this.weakPointMesh.rotation.y += simDt * 2.8;
      }

      // Hit flash feedback on boss material
      if (this.bodyMat) {
        if (this.hitFlashTimer > 0) {
          this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
          this.bodyMat.emissive.setHex(0xffffff);
          this.bodyMat.emissiveIntensity = 0.72;
        } else if (this.phase === 2) {
          this.bodyMat.emissive.setHex(0x6b0b22);
          this.bodyMat.emissiveIntensity = 0.58;
        } else {
          this.bodyMat.emissive.setHex(this.spec.id === 'cursed_sovereign' ? 0x2d0618 : 0x000000);
          this.bodyMat.emissiveIntensity = 0.4;
        }
      }

      // Telegraph & 1.2s AoE Magic Warning Circle Cycle
      if (this.telegraphTimer > 0) {
        this.telegraphTimer -= simDt;
        if (this.telegraphTimer <= 0) {
          this.fireBossAttack(this.pendingAttackPos.clone(), callbacks);
          this.attackTimer =
            this.phase === 2 ? this.spec.attackCooldownP2 : this.spec.attackCooldownP1;
        }
      } else {
        this.attackTimer -= simDt;
        if (this.attackTimer <= 0) {
          this.telegraphTimer = 1.2;
          this.pendingAttackPos.copy(playerPos);
          const col = this.phase === 2 ? 0xff3b5c : this.spec.accentHex;
          const warnPos =
            this.spec.id === 'stone_colossus'
              ? new THREE.Vector3(this.bossPos.x, groundFn(this.bossPos.x, this.bossPos.z), this.bossPos.z)
              : new THREE.Vector3(playerPos.x, groundFn(playerPos.x, playerPos.z), playerPos.z);
          const warnRadius = this.spec.id === 'stone_colossus' ? 11.5 : 6.8;
          this.spawnAoeWarning(
            warnPos,
            warnRadius,
            this.spec.projectileDamage + 4,
            col,
            this.spec.id === 'stone_colossus' ? 'slam' : this.spec.id === 'cursed_sovereign' ? 'slice' : 'barrage',
            1.2,
          );
          callbacks.onBossTelegraph?.();
        }
      }
    }

    // 1b. Update AoE Magic Warning Circles on the Ground
    for (let i = this.warnings.length - 1; i >= 0; i--) {
      const w = this.warnings[i];
      w.age += simDt;
      const t = Math.min(1, w.age / w.duration);
      w.innerDisc.scale.setScalar(Math.max(0.05, w.radius * t));
      w.outerRing.rotation.y += dt * (2.2 + t * 4.5);
      w.innerMat.opacity = 0.14 + t * 0.42;
      w.outerMat.opacity = t > 0.78 ? 0.65 + Math.sin(elapsed * 42) * 0.35 : 0.85;
      if (t >= 1) {
        if (w.kind !== 'slam') {
          this.spawnShockwave(w.center, w.radius + 1.8, w.damage, w.colorHex);
        }
        this.root.remove(w.group);
        w.outerMat.dispose();
        w.innerMat.dispose();
        this.warnings.splice(i, 1);
      }
    }

    // 2. Update Spectral Minions
    for (const m of this.minions) {
      if (!m.alive) continue;
      m.orbitAngle += simDt * 0.62;
      const mx = Math.cos(m.orbitAngle) * m.orbitRadius;
      const mz = Math.sin(m.orbitAngle) * m.orbitRadius - 6;
      const my = groundFn(mx, mz) + 2.7 + Math.sin(elapsed * 2.4 + m.bobPhase) * 0.75;
      m.pos.set(mx, my, mz);
      m.group.position.copy(m.pos);
      m.coreMesh.rotation.z += simDt * 2.5;
      if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);

      m.shootTimer -= simDt;
      if (m.shootTimer <= 0 && this.alive) {
        m.shootTimer = this.phase === 2 ? 2.6 : 3.9;
        const aim = playerPos.clone().setY(playerPos.y + 1.3);
        this.spawnProjectile(m.pos, aim, 18, 9, this.spec.secondaryHex);
      }
    }

    // 3. Update Enemy Projectiles (check player hit & Aegis Parry reflection!)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += simDt;
      p.pos.addScaledVector(p.vel, simDt);
      p.mesh.rotation.x += dt * 6;
      p.mesh.rotation.y += dt * 4.5;

      if (p.reflected) {
        if (this.alive) {
          const bossCenter = this.tmpVec.set(
            this.bossPos.x,
            this.bossPos.y + this.spec.bodyHeight * 0.5,
            this.bossPos.z,
          );
          if (p.pos.distanceTo(bossCenter) <= this.spec.bodyRadius + 1.2) {
            this.applyDamage(p.pos, 3.0, 210, callbacks, groundFn);
            this.root.remove(p.mesh);
            this.projectiles.splice(i, 1);
            continue;
          }
        }
      } else {
        const playerCenter = this.tmpVec.set(playerPos.x, playerPos.y + 1.25, playerPos.z);
        if (p.pos.distanceTo(playerCenter) <= p.radius + 1.15) {
          const outcome = callbacks.onPlayerProjectileHit(p.damage, this.bossPos, p.pos);
          if (outcome === 'parry' && this.alive) {
            // Reflect straight back at the Boss for massive cyan damage!
            p.reflected = true;
            p.age = 0;
            const target = this.tmpWeakPos.set(
              this.bossPos.x,
              this.bossPos.y + this.spec.weakPointOffsetY,
              this.bossPos.z,
            );
            p.vel.copy(target).sub(p.pos).normalize().multiplyScalar(42);
            (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(0x38e8ff);
            callbacks.onDamagePopup(playerCenter.clone().setY(playerPos.y + 2.2), 0, 'parry', '#38e8ff');
            continue;
          } else {
            if (outcome === 'hit') {
              callbacks.onDamagePopup(
                playerCenter.clone().setY(playerPos.y + 2.0),
                p.damage,
                'player',
                '#fb7185',
              );
            }
            this.root.remove(p.mesh);
            this.projectiles.splice(i, 1);
            continue;
          }
        }
      }

      if (p.age >= p.maxAge || p.pos.y < groundFn(p.pos.x, p.pos.z) - 2) {
        this.root.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // 4. Update Expanding Ground Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.age += simDt;
      const t = Math.min(1, s.age / s.duration);
      s.radius = THREE.MathUtils.lerp(1.5, s.maxRadius, t);
      s.mesh.scale.setScalar(s.radius);
      s.mat.opacity = (1 - t) * 0.85;

      if (!s.hitDone) {
        const horizDist = Math.hypot(playerPos.x - s.pos.x, playerPos.z - s.pos.z);
        const lowEnough = playerPos.y - s.pos.y < 1.55;
        if (Math.abs(horizDist - s.radius) < 1.15 && lowEnough) {
          s.hitDone = true;
          const outcome = callbacks.onPlayerProjectileHit(s.damage, s.pos, s.pos);
          if (outcome === 'hit') {
            callbacks.onDamagePopup(
              new THREE.Vector3(playerPos.x, playerPos.y + 2.0, playerPos.z),
              s.damage,
              'player',
              '#fb7185',
            );
          } else if (outcome === 'parry') {
            callbacks.onDamagePopup(
              new THREE.Vector3(playerPos.x, playerPos.y + 2.1, playerPos.z),
              0,
              'parry',
              '#38e8ff',
            );
          }
        }
      }

      if (t >= 1) {
        this.root.remove(s.mesh);
        s.mat.dispose();
        this.shockwaves.splice(i, 1);
      }
    }
  }

  private fireBossAttack(playerPos: THREE.Vector3, callbacks: CombatEventCallbacks): void {
    callbacks.onBossAttack();
    this.activeGlbRig?.playAnimation(['attack', 'cast', 'slam', 'strike'], false, 0.12);
    const origin = this.bossPos.clone();
    origin.y += this.spec.weakPointOffsetY;
    const aim = playerPos.clone().setY(playerPos.y + 1.2);
    const col = this.phase === 2 ? 0xff3b5c : this.spec.accentHex;

    if (this.spec.id === 'stone_colossus') {
      // Shockwave slam + rock projectile burst
      this.spawnShockwave(new THREE.Vector3(this.bossPos.x, this.bossPos.y, this.bossPos.z), 24, 16, col);
      const count = this.phase === 2 ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) * 0.5) * 3.2;
        const target = aim.clone().add(new THREE.Vector3(offset, 0, 0));
        this.spawnProjectile(origin, target, this.spec.projectileSpeed, this.spec.projectileDamage, col);
      }
    } else if (this.spec.id === 'cursed_sovereign') {
      // Fan of rapid crimson slashes + swift lateral dash
      const count = this.phase === 2 ? 5 : 3;
      const side = new THREE.Vector3(playerPos.z - origin.z, 0, -(playerPos.x - origin.x)).normalize();
      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) * 0.5) * 3.0;
        const target = aim.clone().addScaledVector(side, spread);
        this.spawnProjectile(origin, target, this.spec.projectileSpeed, this.spec.projectileDamage, col);
      }
      this.dashVel.set((Math.random() > 0.5 ? 1 : -1) * 14, 0, 0);
    } else {
      // Sky Calamity: radiant meteor barrage + ground ring burst
      const count = this.phase === 2 ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const offset = new THREE.Vector3((Math.random() - 0.5) * 7, 0, (Math.random() - 0.5) * 5);
        this.spawnProjectile(
          origin.clone().add(new THREE.Vector3((i - 1.5) * 2.2, 1.5, 0)),
          aim.clone().add(offset),
          this.spec.projectileSpeed,
          this.spec.projectileDamage,
          i % 2 === 0 ? col : this.spec.secondaryHex,
        );
      }
      if (this.phase === 2) {
        this.spawnShockwave(new THREE.Vector3(playerPos.x, 0, playerPos.z), 14, 15, this.spec.secondaryHex);
      }
    }
  }

  public dispose(): void {
    this.clear();
    for (const rig of this.bossGlbRigs.values()) {
      rig.dispose();
    }
    this.bossGlbRigs.clear();
    this.sharedProjGeo.dispose();
    this.sharedRingGeo.dispose();
    this.sharedWarnRingGeo.dispose();
    this.sharedWarnDiscGeo.dispose();
  }
}
