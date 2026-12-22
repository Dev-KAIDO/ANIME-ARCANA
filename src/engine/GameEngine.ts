import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type {
  CameraMode,
  DamagePopup,
  GameMode,
  GameState,
  GestureDetectionResult,
  HandLandmark,
  HudSnapshot,
  MultiplayerHudState,
  MultiplayerStatus,
  QualityLevel,
  SpellId,
  StageOutcome,
  WorldId,
} from '../types/game';
import {
  canCastSpell,
  computeComboRank,
  createInitialCooldowns,
  getSpellById,
  getSpellByPageAndKey,
  tickCooldowns,
} from '../spells/SpellRegistry';
import { createInitialPlayerState, PLAYER_EYE_HEIGHT, stepPlayerPhysics, type PlayerState } from './PlayerPhysics';
import { DestructionSystem } from './DestructionSystem';
import { StormSystem } from './StormSystem';
import { PlayerRig } from './PlayerRig';
import { AssetLoader } from './AssetLoader';
import { MeadowRuinsWorld } from '../worlds/MeadowRuinsWorld';
import { ShibuyaCityWorld } from '../worlds/ShibuyaCityWorld';
import { CelestialPeaksWorld } from '../worlds/CelestialPeaksWorld';
import { WORLD_ORDER, type ArcanaWorld } from '../worlds/types';
import { SpellVFXManager } from '../spells/vfx/SpellVFXManager';
import { AudioSynth } from '../spells/AudioSynth';
import { BossManager, type CombatEventCallbacks } from '../combat/BossManager';
import { evaluatePlayerHit, getNextStageWorld } from '../combat/bossSpecs';
import {
  computeDuelRoundOutcome,
  computeSpellPvpDamage,
  type MultiplayerMode,
} from '../network/multiplayerLogic';
import { PeerMultiplayer, type NetMessage } from '../network/PeerMultiplayer';
import { RemoteFighterRig } from '../network/RemoteFighterRig';
import {
  buildPreviewHandPose,
  buildRelaxedHandPose,
  GestureStabilizer,
} from '../gestures/GestureClassifier';
import { drawNeonHandSkeleton, HandTracker } from '../gestures/HandTracker';
import type { CinemaOverlayMode } from '../ui/AnimeImpactOverlay';

const _camDir = new THREE.Vector3();
const _castOrigin = new THREE.Vector3();
const _tmpVec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameStateChange: (state: GameState) => void;
  onCinemaOverlay?: (mode: CinemaOverlayMode, durationMs: number, angleDeg?: number) => void;
}

export class GameEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly isSoftwareGl: boolean;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer | null = null;
  private readonly bloomPass: UnrealBloomPass | null = null;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly fog: THREE.FogExp2;

  private readonly worlds = new Map<WorldId, ArcanaWorld>();
  private worldId: WorldId = 'meadow';
  private activeWorld: ArcanaWorld;
  private readonly maxAniso: number;
  private readonly destruction: DestructionSystem;
  private readonly stormSystem: StormSystem;
  private readonly assetLoader = new AssetLoader();
  private readonly playerRig: PlayerRig;
  private readonly vfx: SpellVFXManager;
  private readonly bossManager: BossManager;
  private readonly remoteRig: RemoteFighterRig;
  private readonly mp: PeerMultiplayer;
  private mpStatus: MultiplayerStatus = 'offline';
  private mpMode: MultiplayerMode = 'duel';
  private mpError: string | null = null;
  private mpRttMs: number | null = null;
  private mpPeerHp = 100;
  private mpPeerAegis = false;
  private mpMyWins = 0;
  private mpPeerWins = 0;
  private mpRoundNumber = 1;
  private mpMatchWinner: 'me' | 'peer' | null = null;
  private mpSyncAccum = 0;
  private mpBossSyncAccum = 0;
  private lastSyncedDestroyedKey = '';
  private mpRoundResetTimer = 0;
  private readonly audio = new AudioSynth();
  private readonly handTracker = new HandTracker();
  private readonly gestureStabilizer = new GestureStabilizer();

  private pipCanvas: HTMLCanvasElement | null = null;
  private videoEl: HTMLVideoElement | null = null;

  private gameState: GameState = 'title';
  private quality: QualityLevel = 'medium';
  private cameraMode: CameraMode = 'third';
  private skyRiseTimer = 0;
  private skyRiseDuration = 1.0;
  private skyRiseStartY = 0;
  private skyRisePeakHeight = 0;
  private skyRiseCameraPull = 0;
  private skyRiseSpellId: SpellId | null = null;
  private skyRiseVisual = 0;

  private player: PlayerState = createInitialPlayerState();
  private hp = 100;
  private readonly maxHp = 100;
  private aura = 100;
  private readonly maxAura = 100;
  private score = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private maxCombo = 0;
  private gameMode: GameMode = 'sandbox';
  private stageOutcome: StageOutcome = 'none';
  private parries = 0;
  private stageTimeSec = 0;
  private playerInvulnTimer = 0;
  private damageFlash = 0;
  private nextPopupId = 1;
  private popups: Array<{
    id: number;
    worldPos: THREE.Vector3;
    text: string;
    color: string;
    kind: 'normal' | 'crit' | 'parry' | 'player';
    age: number;
    maxAge: number;
  }> = [];
  private readonly projVec = new THREE.Vector3();

  private activeSpellId: SpellId = 'kon_fox';
  private hotbarPage: 0 | 1 = 0;
  private cooldowns = createInitialCooldowns();
  private isCharging = false;
  private chargeProgress = 0;
  private bufferedSpellId: SpellId | null = null;
  private bufferedSpellTimer = 0;
  private anticipationGesture: string = 'none';
  private handPoseHoldTimer = 0;
  private hitstopTimer = 0;
  private annihilationTriggered = false;
  private annihilationTimer = 0;
  private stormIntensity = 0;
  private baseFogDensity = 0.0062;
  private trauma = 0;
  private isPointerLocked = false;
  private skipNextLockDelta = false;
  private isRightDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private readonly keysHeld = new Set<string>();
  private jumpJustPressed = false;
  private dashJustPressed = false;

  private webcamStatus: 'off' | 'loading' | 'active' | 'error' = 'off';
  private webcamError: string | null = null;
  private detectedGesture: GestureDetectionResult = {
    gesture: 'none',
    spellId: null,
    confidence: 0,
    label: 'Preview Mode',
    handCount: 0,
  };
  private stabilityProgress = 0;
  private currentHands: HandLandmark[][] = [];

  private frameId = 0;
  private disposed = false;
  private elapsed = 0;
  private lastTime = 0;
  private hudEmitAccum = 0;
  private fpsAccumTime = 0;
  private fpsFrames = 0;
  private fps = 60;
  private camOrbitAngle = 0;
  private tpCamPos = new THREE.Vector3(0, 4.2, 22);
  private tpCamLook = new THREE.Vector3(0, 2, -6);
  private fovKick = 0;
  private impactFlashTimer = 0;
  private impactFlashDuration = 0.042;
  private readonly impactFlashEl: HTMLDivElement;
  private readonly speedLinesEl: HTMLDivElement;
  private speedIntensity = 0;
  private touchActive = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Zero-overhead 40ms anime impact flash overlay
    this.impactFlashEl = document.createElement('div');
    this.impactFlashEl.style.position = 'absolute';
    this.impactFlashEl.style.inset = '0';
    this.impactFlashEl.style.pointerEvents = 'none';
    this.impactFlashEl.style.opacity = '0';
    this.impactFlashEl.style.mixBlendMode = 'screen';
    this.impactFlashEl.style.zIndex = '10';
    container.appendChild(this.impactFlashEl);

    // Anime radial speed lines overlay for dashes, beams, and high-energy bursts
    this.speedLinesEl = document.createElement('div');
    this.speedLinesEl.style.position = 'absolute';
    this.speedLinesEl.style.inset = '0';
    this.speedLinesEl.style.pointerEvents = 'none';
    this.speedLinesEl.style.opacity = '0';
    this.speedLinesEl.style.zIndex = '9';
    this.speedLinesEl.style.background =
      'repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,0.22) 0deg 1.1deg, transparent 1.1deg 9deg)';
    this.speedLinesEl.style.webkitMaskImage =
      'radial-gradient(circle at 50% 50%, transparent 42%, black 88%)';
    this.speedLinesEl.style.maskImage =
      'radial-gradient(circle at 50% 50%, transparent 42%, black 88%)';
    container.appendChild(this.speedLinesEl);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xc9e2ea, 0.0062);
    this.scene.fog = this.fog;

    // Subtle sky-balanced environment reflection (eliminates blinding white studio glare)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.08).texture;
    this.scene.environmentIntensity = 0.2;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(66, width / height, 0.1, 450);
    this.scene.add(this.camera);

    // Balanced warm golden sunlight + cool sky/meadow hemisphere fill
    this.hemiLight = new THREE.HemisphereLight(0x8ecae6, 0x3b6e2f, 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe8ba, 1.8);
    this.sunLight.position.set(38, 42, -32);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 135;
    this.sunLight.shadow.camera.left = -38;
    this.sunLight.shadow.camera.right = 38;
    this.sunLight.shadow.camera.top = 38;
    this.sunLight.shadow.camera.bottom = -38;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Build initial World, Destruction Pillars, Player Rig, and VFX
    this.activeWorld = this.getOrCreateWorld('meadow');
    this.scene.add(this.activeWorld.root);

    this.destruction = new DestructionSystem(this.maxAniso, !this.isSoftwareGl);
    this.destruction.setWorld(this.worldId, (x, z) => this.activeWorld.getGroundHeight(x, z));
    this.scene.add(this.destruction.root);

    this.stormSystem = new StormSystem();
    this.stormSystem.setWorld(this.worldId);
    this.scene.add(this.stormSystem.root);

    this.applyWorldEnvironment(this.activeWorld);
    this.audio.setAmbientWorld(this.worldId);

    this.playerRig = new PlayerRig(!this.isSoftwareGl);
    this.camera.add(this.playerRig.fpHandsGroup);
    this.scene.add(this.playerRig.tpCharacterGroup);

    this.vfx = new SpellVFXManager();
    this.scene.add(this.vfx.root);

    this.bossManager = new BossManager();
    this.scene.add(this.bossManager.root);

    this.remoteRig = new RemoteFighterRig();
    this.scene.add(this.remoteRig.group);

    this.loadOptionalGlbAssets();

    this.mp = new PeerMultiplayer({
      onStatusChange: (status, err) => {
        this.mpStatus = status;
        this.mpError = err;
        this.remoteRig.setVisible(status === 'connected');
        this.emitHud();
      },
      onPeerConnected: (role) => {
        this.mpMyWins = 0;
        this.mpPeerWins = 0;
        this.mpRoundNumber = 1;
        this.mpMatchWinner = null;
        this.mpPeerHp = this.maxHp;
        this.hp = this.maxHp;
        this.remoteRig.setMode(this.mpMode);
        this.remoteRig.setVisible(true);
        const sp = this.activeWorld.config.spawnPos;
        const offsetZ = role === 'host' ? sp[2] + 4 : sp[2] - 18;
        this.player.x = role === 'host' ? 0 : 0;
        this.player.z = offsetZ;
        this.player.yaw = role === 'host' ? 0 : Math.PI;
        this.remoteRig.snapTo(0, this.activeWorld.getGroundHeight(0, role === 'host' ? sp[2] - 18 : sp[2] + 4), role === 'host' ? sp[2] - 18 : sp[2] + 4, role === 'host' ? Math.PI : 0);
        if (this.mpMode === 'coop') {
          this.setGameMode('campaign');
        } else {
          this.setGameMode('sandbox');
        }
        if (role === 'host') {
          this.mp.send({ type: 'world_sync', worldId: this.worldId, mode: this.mpMode });
          this.sendDestructSync(true);
        }
        this.emitHud();
      },
      onPeerDisconnected: () => {
        this.remoteRig.setVisible(false);
        this.mpRttMs = null;
        this.emitHud();
      },
      onMessage: (msg) => this.handleNetMessage(msg),
      onRttUpdate: (rttMs) => {
        this.mpRttMs = rttMs;
      },
    });

    // Post-processing UnrealBloomPass on real GPUs (software WebGL renders directly for speed)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.34,
        0.28,
        0.92,
      );
      this.composer.addPass(this.bloomPass);
      this.vfx.prewarmShaders(this.renderer, this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTime = performance.now();
    this.emitHud();
    this.tick();
  }

  private loadOptionalGlbAssets(): void {
    void this.assetLoader.loadModel('fps_hands').then((rig) => {
      if (!rig) return;
      if (this.disposed) {
        rig.dispose();
        return;
      }
      this.playerRig.attachGlbHands(rig);
    });
    void this.assetLoader.loadModel('player_fighter').then((rig) => {
      if (!rig) return;
      if (this.disposed) {
        rig.dispose();
        return;
      }
      this.playerRig.attachGlbFighter(rig);
    });
    void this.assetLoader.loadModel('kon_fox').then((rig) => {
      if (!rig) return;
      if (this.disposed) {
        rig.dispose();
        return;
      }
      this.vfx.attachKonGlb(rig);
    });
    void this.assetLoader.loadModel('boss_colossus').then((rig) => {
      if (!rig) return;
      if (this.disposed) {
        rig.dispose();
        return;
      }
      this.bossManager.attachBossGlb('stone_colossus', rig);
    });
    void this.assetLoader.loadModel('boss_sovereign').then((rig) => {
      if (!rig) return;
      if (this.disposed) {
        rig.dispose();
        return;
      }
      this.bossManager.attachBossGlb('cursed_sovereign', rig);
    });
    void this.assetLoader.loadModel('boss_calamity').then((rig) => {
      if (!rig) return;
      if (this.disposed) {
        rig.dispose();
        return;
      }
      this.bossManager.attachBossGlb('sky_calamity', rig);
    });
  }

  public attachPipElements(canvas: HTMLCanvasElement | null, video: HTMLVideoElement | null): void {
    this.pipCanvas = canvas;
    this.videoEl = video;
  }

  public setGameState(next: GameState): void {
    this.gameState = next;
    document.body.dataset.state = next;
    this.callbacks.onGameStateChange(next);

    if (next === 'playing') {
      this.audio.unlock();
      this.keysHeld.clear();
      this.isCharging = false;
      this.chargeProgress = 0;
    } else {
      this.keysHeld.clear();
      this.isCharging = false;
      this.chargeProgress = 0;
      this.audio.stopCharge();
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
    this.emitHud();
  }

  public startFromTitle(): void {
    this.setGameState('playing');
  }

  public selectSpell(spellId: SpellId): void {
    const spell = getSpellById(spellId);
    this.activeSpellId = spellId;
    this.hotbarPage = spell.setIndex;
    this.isCharging = false;
    this.chargeProgress = 0;
    this.handPoseHoldTimer = 2.2;
    this.audio.stopCharge();
    this.emitHud();
  }

  public setHotbarPage(page: 0 | 1): void {
    if (this.hotbarPage === page) return;
    this.hotbarPage = page;
    this.emitHud();
  }

  public cycleHotbarPage(dir: -1 | 1): void {
    const next: 0 | 1 = dir === 1 ? (this.hotbarPage === 0 ? 1 : 0) : (this.hotbarPage === 1 ? 0 : 1);
    this.setHotbarPage(next);
  }

  public toggleCameraMode(): void {
    this.cameraMode = this.cameraMode === 'first' ? 'third' : 'first';
    this.emitHud();
  }

  public cycleQuality(): void {
    const order: QualityLevel[] = ['low', 'medium', 'high'];
    const next = order[(order.indexOf(this.quality) + 1) % order.length];
    this.setQuality(next);
  }

  public setQuality(quality: QualityLevel): void {
    this.quality = quality;
    this.activeWorld.setQuality(quality);
    if (!this.isSoftwareGl) {
      const ratio =
        quality === 'high'
          ? Math.min(window.devicePixelRatio, 2)
          : quality === 'medium'
            ? Math.min(window.devicePixelRatio, 1.5)
            : 1;
      this.renderer.setPixelRatio(ratio);
      if (this.bloomPass) {
        this.bloomPass.enabled = quality !== 'low';
        this.bloomPass.strength = quality === 'high' ? 0.22 : 0.18;
        this.bloomPass.radius = 0.24;
        this.bloomPass.threshold = 0.98;
      }
      this.renderer.shadowMap.enabled = quality !== 'low';
    }
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud();
  }

  public setAudioMix(
    sfxVolume: number,
    musicVolume: number,
    musicEnabled: boolean,
    voiceCallouts = false,
  ): void {
    this.audio.setMix(sfxVolume, musicVolume, musicEnabled, voiceCallouts);
  }

  public resetArena(): void {
    this.destruction.resetAll();
    this.vfx.reset();
    this.cooldowns = createInitialCooldowns();
    this.aura = this.maxAura;
    this.hp = this.maxHp;
    const sp = this.activeWorld.config.spawnPos;
    this.player = createInitialPlayerState();
    this.player.x = sp[0];
    this.player.z = sp[2];
    this.player.y = this.activeWorld.getGroundHeight(sp[0], sp[2]);
    this.comboCount = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.score = 0;
    this.parries = 0;
    this.stageTimeSec = 0;
    this.playerInvulnTimer = 0;
    this.damageFlash = 0;
    this.stageOutcome = 'none';
    this.annihilationTriggered = false;
    this.annihilationTimer = 0;
    this.stormIntensity = 0;
    this.stormSystem.reset();
    this.popups = [];
    if (this.gameMode === 'campaign') {
      this.bossManager.spawnStage(this.worldId, (x, z) => this.activeWorld.getGroundHeight(x, z));
    } else {
      this.bossManager.clear();
    }
    this.isCharging = false;
    this.chargeProgress = 0;
    this.audio.stopCharge();
    this.sendDestructSync(true);
    this.emitHud();
  }

  public setGameMode(mode: GameMode): void {
    this.gameMode = mode;
    this.stageOutcome = 'none';
    this.parries = 0;
    this.stageTimeSec = 0;
    this.maxCombo = 0;
    this.hp = this.maxHp;
    this.aura = this.maxAura;
    this.popups = [];
    if (mode === 'campaign') {
      this.bossManager.spawnStage(this.worldId, (x, z) => this.activeWorld.getGroundHeight(x, z));
      const sp = this.activeWorld.config.spawnPos;
      this.player = createInitialPlayerState();
      this.player.x = sp[0];
      this.player.z = sp[2];
      this.player.y = this.activeWorld.getGroundHeight(sp[0], sp[2]);
    } else {
      this.bossManager.clear();
    }
    this.emitHud();
  }

  public toggleCampaignMode(): void {
    this.setGameMode(this.gameMode === 'campaign' ? 'sandbox' : 'campaign');
  }

  public advanceNextStage(): void {
    const next = getNextStageWorld(this.worldId) ?? 'meadow';
    this.gameMode = 'campaign';
    this.switchWorld(next);
  }

  private getCombatCallbacks(): CombatEventCallbacks {
    return {
      onDamagePopup: (worldPos, amount, kind, color) => {
        const text =
          kind === 'parry'
            ? 'PARRY!'
            : kind === 'crit'
              ? `${amount} CRIT!`
              : kind === 'player'
                ? `-${amount}`
                : `${amount}`;
        this.popups.push({
          id: this.nextPopupId++,
          worldPos: worldPos.clone(),
          text,
          color,
          kind,
          age: 0,
          maxAge: kind === 'crit' || kind === 'parry' ? 1.15 : 0.85,
        });
        if (this.popups.length > 14) this.popups.shift();
      },
      onBossHit: (amount, isCrit, isKill) => {
        this.score += amount + (isCrit ? 120 : 0) + (isKill ? 1500 : 0);
        this.comboCount += isCrit ? 3 : 1;
        this.maxCombo = Math.max(this.maxCombo, this.comboCount);
        this.comboTimer = 4.5;
        if (isCrit) this.hitstopTimer = Math.max(this.hitstopTimer, 0.028);
        if (isKill) {
          this.stageOutcome = 'victory';
          this.audio.playVictory();
          this.emitHud();
        }
      },
      onBossPhase2: () => {
        this.trauma = Math.min(1, this.trauma + 0.85);
        this.audio.playBossPhase2();
      },
      onBossAttack: () => {
        this.audio.playBossAttack();
      },
      onBossTelegraph: () => {
        this.audio.playAoeWarning();
      },
      onPlayerProjectileHit: (damage) => {
        const outcome = evaluatePlayerHit(
          this.vfx.getAegisRemaining() > 0,
          this.playerInvulnTimer > 0,
        );
        if (outcome === 'parry') {
          this.parries += 1;
          this.score += 350;
          this.comboCount += 4;
          this.maxCombo = Math.max(this.maxCombo, this.comboCount);
          this.comboTimer = 5.0;
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.028);
          this.trauma = Math.min(1, this.trauma + 0.45);
          this.audio.playParry();
          this.triggerImpactFlash('#38e8ff', 65, 5.5);
        } else if (outcome === 'hit') {
          this.hp = Math.max(0, this.hp - damage);
          this.playerInvulnTimer = 0.65;
          this.damageFlash = 0.85;
          this.trauma = Math.min(1, this.trauma + 0.55);
          this.audio.playPlayerHit();
          if (this.hp <= 0) {
            this.stageOutcome = 'defeat';
            this.emitHud();
          }
        }
        return outcome;
      },
      onImpactFlash: (hexColor, durationMs, fovKick) => {
        this.triggerImpactFlash(hexColor, durationMs, fovKick);
      },
    };
  }

  public switchWorld(nextId: WorldId): void {
    if (nextId === this.worldId && this.worlds.has(nextId)) return;
    const nextWorld = this.getOrCreateWorld(nextId);
    this.scene.remove(this.activeWorld.root);
    this.worldId = nextId;
    this.activeWorld = nextWorld;
    this.activeWorld.setQuality(this.quality);
    this.scene.add(this.activeWorld.root);
    this.applyWorldEnvironment(this.activeWorld);
    this.audio.setAmbientWorld(nextId);
    this.destruction.setWorld(nextId, (x, z) => this.activeWorld.getGroundHeight(x, z));
    this.stormSystem.setWorld(nextId);
    this.annihilationTriggered = false;
    this.annihilationTimer = 0;
    this.stormIntensity = 0;
    this.skyRiseTimer = 0;
    this.skyRiseVisual = 0;
    this.skyRiseSpellId = null;
    this.vfx.reset();
    this.cooldowns = createInitialCooldowns();
    this.aura = this.maxAura;
    this.hp = this.maxHp;
    const sp = this.activeWorld.config.spawnPos;
    this.player = createInitialPlayerState();
    this.player.x = sp[0];
    this.player.z = sp[2];
    this.player.y = this.activeWorld.getGroundHeight(sp[0], sp[2]);
    this.isCharging = false;
    this.chargeProgress = 0;
    this.stageOutcome = 'none';
    this.stageTimeSec = 0;
    this.parries = 0;
    this.popups = [];
    this.audio.stopCharge();
    if (this.gameMode === 'campaign') {
      this.bossManager.spawnStage(this.worldId, (x, z) => this.activeWorld.getGroundHeight(x, z));
    } else {
      this.bossManager.clear();
    }
    if (!this.isSoftwareGl) {
      this.vfx.prewarmShaders(this.renderer, this.scene, this.camera);
    }
    if (this.mp.isConnected() && this.mp.getRole() === 'host') {
      this.mp.send({ type: 'world_sync', worldId: this.worldId, mode: this.mpMode });
      this.sendDestructSync(true);
    }
    this.emitHud();
  }

  public cycleWorld(): void {
    const idx = WORLD_ORDER.indexOf(this.worldId);
    const next = WORLD_ORDER[(idx + 1) % WORLD_ORDER.length];
    this.switchWorld(next);
  }

  private getOrCreateWorld(id: WorldId): ArcanaWorld {
    const existing = this.worlds.get(id);
    if (existing) return existing;
    let created: ArcanaWorld;
    if (id === 'shibuya') {
      created = new ShibuyaCityWorld(this.maxAniso, !this.isSoftwareGl, this.quality);
    } else if (id === 'celestial') {
      created = new CelestialPeaksWorld(this.maxAniso, !this.isSoftwareGl, this.quality);
    } else {
      created = new MeadowRuinsWorld(this.maxAniso, !this.isSoftwareGl, this.quality);
    }
    this.worlds.set(id, created);
    return created;
  }

  private applyWorldEnvironment(world: ArcanaWorld): void {
    const c = world.config;
    this.fog.color.setHex(c.fogColor);
    this.fog.density = c.fogDensity;
    this.baseFogDensity = c.fogDensity;
    this.sunLight.color.setHex(c.sunColor);
    this.sunLight.intensity = c.sunIntensity;
    this.sunLight.position.set(c.sunPosition[0], c.sunPosition[1], c.sunPosition[2]);
    this.hemiLight.color.setHex(c.hemiSky);
    this.hemiLight.groundColor.setHex(c.hemiGround);
    this.hemiLight.intensity = c.hemiIntensity;
    this.renderer.toneMappingExposure = c.exposure;
  }

  public async toggleWebcam(): Promise<void> {
    if (this.handTracker.isActive()) {
      this.handTracker.stop();
      this.webcamStatus = 'off';
      this.webcamError = null;
      this.gestureStabilizer.reset();
      this.emitHud();
      return;
    }

    if (!this.videoEl) return;
    this.webcamStatus = 'loading';
    this.webcamError = null;
    this.emitHud();

    try {
      await this.handTracker.start(this.videoEl);
      this.webcamStatus = 'active';
    } catch (err) {
      this.webcamStatus = 'error';
      this.webcamError =
        err instanceof Error ? err.message : 'Camera access unavailable.';
    }
    this.emitHud();
  }

  public triggerSpellCastNow(spellId?: SpellId): void {
    const id = spellId ?? this.activeSpellId;
    this.activeSpellId = id;
    if (!canCastSpell(id, this.aura, this.cooldowns)) {
      // 120ms input buffer so casts pressed just before cooldown clears fire instantly
      this.bufferedSpellId = id;
      this.bufferedSpellTimer = 0.12;
      return;
    }
    this.bufferedSpellId = null;
    this.bufferedSpellTimer = 0;
    this.fireSpell(id);
  }

  private startSkyRise(
    spellId: SpellId,
    peakHeight: number,
    duration: number,
    cameraPull: number,
  ): void {
    const groundY = this.activeWorld.getGroundHeight(this.player.x, this.player.z);
    // Avoid compounding infinitely if cast mid-air
    this.skyRiseStartY = Math.min(this.player.y, groundY + 1.8);
    this.skyRisePeakHeight = peakHeight;
    this.skyRiseDuration = duration;
    this.skyRiseTimer = duration;
    this.skyRiseCameraPull = cameraPull;
    this.skyRiseSpellId = spellId;
    this.player.vy = 0;
    this.player.grounded = false;
  }

  private computeCastOrigin(outDir: THREE.Vector3, outOrigin: THREE.Vector3): void {
    this.camera.getWorldDirection(outDir).normalize();
    if (this.cameraMode === 'third') {
      // Launch straight from the hero's hands/chest in 3rd-person instead of behind the camera
      const sinY = Math.sin(this.player.yaw);
      const cosY = Math.cos(this.player.yaw);
      outDir.set(
        -sinY * Math.cos(this.player.pitch),
        Math.sin(this.player.pitch),
        -cosY * Math.cos(this.player.pitch),
      ).normalize();
      outOrigin
        .set(this.player.x, this.player.y + 1.55, this.player.z)
        .addScaledVector(outDir, 1.35);
    } else {
      outOrigin.copy(this.camera.position).addScaledVector(outDir, 1.45);
      outOrigin.y -= 0.16;
    }
  }

  private fireSpell(spellId: SpellId): void {
    const spell = getSpellById(spellId);
    this.audio.unlock();
    this.aura = Math.max(0, this.aura - spell.auraCost);
    this.cooldowns = { ...this.cooldowns, [spellId]: spell.cooldown };
    this.isCharging = false;
    this.chargeProgress = 0;
    this.handPoseHoldTimer = 2.5;
    this.audio.playSpellCast(spellId);

    this.trauma = Math.min(1, this.trauma + spell.cameraShake * 0.65);

    // Sky-rise levitation choreography for heavy/ultimate anime spells
    if (spellId === 'spirit_bomb') {
      this.startSkyRise(spellId, 7.6, 1.55, 1.0);
    } else if (spellId === 'crimson_domain') {
      this.startSkyRise(spellId, 4.2, 1.08, 0.8);
    } else if (spellId === 'void_purple') {
      this.startSkyRise(spellId, 2.8, 0.88, 0.62);
    } else if (spellId === 'lightning_blade') {
      this.startSkyRise(spellId, 2.2, 0.68, 0.52);
    } else if (spellId === 'azure_wave') {
      this.startSkyRise(spellId, 1.4, 0.82, 0.42);
    }

    // Lightning Blade forward storm dash impulse
    if (spellId === 'lightning_blade') {
      const sinY = Math.sin(this.player.yaw);
      const cosY = Math.cos(this.player.yaw);
      this.player.vx -= sinY * 18;
      this.player.vz -= cosY * 18;
      this.player.dashTimer = Math.max(this.player.dashTimer, 0.22);
    }

    this.computeCastOrigin(_camDir, _castOrigin);

    this.vfx.castSpell(
      spellId,
      _castOrigin,
      _camDir,
      _tmpVec.set(this.player.x, this.player.y, this.player.z),
      this.destruction,
      this.audio,
      {
        onHit: (shatteredCount, hitCount, shake, hitstop) => {
          if (hitCount > 0) {
            this.score += hitCount * 25 + shatteredCount * 250;
            this.comboCount += hitCount + shatteredCount * 2;
            this.comboTimer = 4.5;
            this.trauma = Math.min(1, this.trauma + shake);
            if (hitstop > 0) this.hitstopTimer = Math.max(this.hitstopTimer, Math.min(0.014, hitstop));
          }
        },
        onImpactFlash: (hexColor, durationMs, fovKick) => {
          this.triggerImpactFlash(hexColor, durationMs, fovKick);
        },
        onCombatDamage: (pos, radius, damage) => {
          this.handleSpellCombatImpact(spellId, pos, radius, damage);
        },
        onCinemaOverlay: (mode, durationMs, angleDeg) => {
          this.callbacks.onCinemaOverlay?.(mode, durationMs, angleDeg);
        },
        onLevitate: (vy) => {
          if (this.skyRiseTimer <= 0) {
            this.player.vy = Math.max(this.player.vy, vy);
          }
          this.player.grounded = false;
          this.player.jumpsRemaining = Math.max(this.player.jumpsRemaining, 1);
        },
      },
    );

    if (this.mp.isConnected()) {
      this.mp.send({
        type: 'spell',
        seq: this.mp.nextSeq(),
        spellId,
        ox: _castOrigin.x,
        oy: _castOrigin.y,
        oz: _castOrigin.z,
        dx: _camDir.x,
        dy: _camDir.y,
        dz: _camDir.z,
      });
    }

    this.emitHud();
  }

  public createMultiplayerRoom(mode: MultiplayerMode, worldId: WorldId): string {
    this.mpMode = mode;
    this.remoteRig.setMode(mode);
    if (worldId !== this.worldId) {
      this.switchWorld(worldId);
    }
    const code = this.mp.createRoom(mode, this.worldId);
    this.emitHud();
    return code;
  }

  public joinMultiplayerRoom(code: string, mode: MultiplayerMode, worldId: WorldId): void {
    this.mpMode = mode;
    this.remoteRig.setMode(mode);
    if (worldId !== this.worldId) {
      this.switchWorld(worldId);
    }
    this.mp.joinRoom(code, mode, this.worldId);
    this.emitHud();
  }

  public leaveMultiplayerRoom(): void {
    this.mp.disconnect();
    this.remoteRig.setVisible(false);
    this.mpMatchWinner = null;
    this.mpRttMs = null;
    this.emitHud();
  }

  public setMultiplayerMode(mode: MultiplayerMode): void {
    this.mpMode = mode;
    this.remoteRig.setMode(mode);
    if (this.mp.isConnected() && this.mp.getRole() === 'host') {
      this.mp.send({ type: 'world_sync', worldId: this.worldId, mode });
      if (mode === 'coop') {
        this.setGameMode('campaign');
      } else {
        this.setGameMode('sandbox');
      }
    }
    this.emitHud();
  }

  public requestRematch(): void {
    this.mpMyWins = 0;
    this.mpPeerWins = 0;
    this.mpRoundNumber = 1;
    this.mpMatchWinner = null;
    this.resetRoundPositions();
    if (this.mp.isConnected()) {
      this.mp.send({ type: 'rematch' });
    }
    this.emitHud();
  }

  private resetRoundPositions(): void {
    this.hp = this.maxHp;
    this.mpPeerHp = this.maxHp;
    this.aura = this.maxAura;
    const role = this.mp.getRole();
    const sp = this.activeWorld.config.spawnPos;
    this.player.x = 0;
    this.player.z = role === 'guest' ? sp[2] - 18 : sp[2] + 4;
    this.player.y = this.activeWorld.getGroundHeight(this.player.x, this.player.z);
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.yaw = role === 'guest' ? Math.PI : 0;
    this.destruction.resetAll();
    this.sendDestructSync(true);
  }

  private sendDestructSync(force: boolean): void {
    if (!this.mp.isConnected() || this.mp.getRole() !== 'host') return;
    const destroyedIds = this.destruction.getDestroyedIds();
    const key = `${this.worldId}:${destroyedIds.slice().sort().join(',')}`;
    if (!force && key === this.lastSyncedDestroyedKey) return;
    this.lastSyncedDestroyedKey = key;
    this.mp.send({
      type: 'destruct_sync',
      seq: this.mp.nextSeq(),
      worldId: this.worldId,
      destroyedIds,
    });
  }

  private handleSpellCombatImpact(spellId: SpellId, pos: THREE.Vector3, radius: number, damage: number): void {
    // 1. Boss damage (host-authoritative in Co-op!)
    if (this.mp.isConnected() && this.mpMode === 'coop' && this.mp.getRole() === 'guest') {
      this.mp.send({
        type: 'boss_dmg',
        seq: this.mp.nextSeq(),
        ox: pos.x,
        oy: pos.y,
        oz: pos.z,
        radius,
        damage,
      });
    } else {
      this.bossManager.applyDamage(
        pos,
        radius,
        damage,
        this.getCombatCallbacks(),
        (x, z) => this.activeWorld.getGroundHeight(x, z),
      );
    }

    // 2. PvP Duel hit detection against remote fighter
    if (this.mp.isConnected() && this.mpMode === 'duel' && this.mpMatchWinner === null) {
      const rp = this.remoteRig.getPosition();
      const targetCenter = _tmpVec.set(rp.x, rp.y + 1.25, rp.z);
      if (pos.distanceTo(targetCenter) <= radius + 1.55) {
        const res = computeSpellPvpDamage(
          damage,
          this.mpPeerAegis,
          this.vfx.getDomainRemaining() > 0,
        );
        if (res.parried) {
          this.popups.push({
            id: this.nextPopupId++,
            worldPos: targetCenter.clone().setY(rp.y + 2.4),
            text: 'PARRY!',
            color: '#38e8ff',
            kind: 'parry',
            age: 0,
            maxAge: 1.0,
          });
        } else {
          this.mpPeerHp = Math.max(0, this.mpPeerHp - res.damage);
          this.popups.push({
            id: this.nextPopupId++,
            worldPos: targetCenter.clone().setY(rp.y + 2.3),
            text: `${res.damage}`,
            color: '#fb7185',
            kind: 'crit',
            age: 0,
            maxAge: 0.95,
          });
          this.mp.send({
            type: 'duel_hit',
            seq: this.mp.nextSeq(),
            damage: res.damage,
            spellId,
          });
          if (this.mp.getRole() === 'host') {
            this.checkDuelRoundEnd();
          }
        }
      }
    }
  }

  private checkDuelRoundEnd(): void {
    const out = computeDuelRoundOutcome(this.hp, this.mpPeerHp, this.mpMyWins, this.mpPeerWins, 2);
    if (!out.roundEnded) return;
    this.mpMyWins = out.nextMyWins;
    this.mpPeerWins = out.nextPeerWins;
    this.mpMatchWinner = out.matchWinner;
    const isHost = this.mp.getRole() === 'host';
    if (!out.matchWinner) {
      this.mpRoundNumber += 1;
      this.mpRoundResetTimer = 1.6;
    } else {
      if (out.matchWinner === 'me') this.audio.playVictory();
    }
    this.mp.send({
      type: 'round_sync',
      seq: this.mp.nextSeq(),
      hostWins: isHost ? this.mpMyWins : this.mpPeerWins,
      guestWins: isHost ? this.mpPeerWins : this.mpMyWins,
      roundNumber: this.mpRoundNumber,
      matchWinner:
        out.matchWinner === null
          ? null
          : isHost
            ? out.matchWinner === 'me'
              ? 'host'
              : 'guest'
            : out.matchWinner === 'me'
              ? 'guest'
              : 'host',
      resetRound: !out.matchWinner,
    });
    this.emitHud();
  }

  private handleNetMessage(msg: NetMessage): void {
    switch (msg.type) {
      case 'hello': {
        this.mpMode = msg.mode;
        this.remoteRig.setMode(msg.mode);
        break;
      }
      case 'world_sync': {
        this.mpMode = msg.mode;
        this.remoteRig.setMode(msg.mode);
        if (msg.worldId !== this.worldId) {
          this.switchWorld(msg.worldId);
        }
        this.setGameMode(msg.mode === 'coop' ? 'campaign' : 'sandbox');
        break;
      }
      case 'destruct_sync': {
        if (msg.worldId === this.worldId) {
          this.destruction.applyDestroyedIds(msg.destroyedIds);
          this.emitHud();
        }
        break;
      }
      case 'state': {
        this.mpPeerHp = msg.hp;
        this.mpPeerAegis = msg.aegis;
        this.remoteRig.applyNetworkState(
          msg.x,
          msg.y,
          msg.z,
          msg.yaw,
          msg.hp,
          msg.spellId,
          msg.charging,
          msg.aegis,
        );
        break;
      }
      case 'spell': {
        // Replay peer's spell visually in our arena (no double damage loop)
        const origin = new THREE.Vector3(msg.ox, msg.oy, msg.oz);
        const dir = new THREE.Vector3(msg.dx, msg.dy, msg.dz).normalize();
        const rp = this.remoteRig.getPosition();
        this.vfx.castSpell(msg.spellId, origin, dir, rp, this.destruction, this.audio, {
          onHit: () => {},
        });
        break;
      }
      case 'duel_hit': {
        if (this.mpMode !== 'duel' || this.mpMatchWinner !== null) break;
        const outcome = evaluatePlayerHit(this.vfx.getAegisRemaining() > 0, this.playerInvulnTimer > 0);
        if (outcome === 'parry') {
          this.parries += 1;
          this.audio.playParry();
          this.triggerImpactFlash('#38e8ff', 60, 5);
          this.mp.send({ type: 'duel_parry', seq: this.mp.nextSeq() });
        } else if (outcome === 'hit') {
          this.hp = Math.max(0, this.hp - msg.damage);
          this.playerInvulnTimer = 0.45;
          this.damageFlash = 0.85;
          this.trauma = Math.min(1, this.trauma + 0.5);
          this.audio.playPlayerHit();
          if (this.mp.getRole() === 'host') {
            this.checkDuelRoundEnd();
          }
        }
        break;
      }
      case 'duel_parry': {
        this.audio.playParry();
        break;
      }
      case 'boss_dmg': {
        if (this.mp.getRole() === 'host') {
          this.bossManager.applyDamage(
            new THREE.Vector3(msg.ox, msg.oy, msg.oz),
            msg.radius,
            msg.damage,
            this.getCombatCallbacks(),
            (x, z) => this.activeWorld.getGroundHeight(x, z),
          );
        }
        break;
      }
      case 'boss_sync': {
        if (this.mp.getRole() === 'guest') {
          this.bossManager.applyNetworkState(
            msg.hp,
            msg.maxHp,
            msg.phase,
            msg.alive,
            msg.x,
            msg.y,
            msg.z,
            () => {
              this.trauma = Math.min(1, this.trauma + 0.65);
              this.triggerImpactFlash('#ff2a55', 75, 5);
              this.audio.playBossPhase2();
              this.popups.push({
                id: this.nextPopupId++,
                worldPos: new THREE.Vector3(msg.x, msg.y + 7, msg.z),
                text: 'PHASE II',
                color: '#ff3b5c',
                kind: 'crit',
                age: 0,
                maxAge: 1.4,
              });
            },
          );
          if (!msg.alive && this.stageOutcome === 'none') {
            this.stageOutcome = 'victory';
            this.audio.playVictory();
            this.emitHud();
          }
        }
        break;
      }
      case 'round_sync': {
        const isHost = this.mp.getRole() === 'host';
        this.mpMyWins = isHost ? msg.hostWins : msg.guestWins;
        this.mpPeerWins = isHost ? msg.guestWins : msg.hostWins;
        this.mpRoundNumber = msg.roundNumber;
        this.mpMatchWinner =
          msg.matchWinner === null
            ? null
            : isHost
              ? msg.matchWinner === 'host'
                ? 'me'
                : 'peer'
              : msg.matchWinner === 'guest'
                ? 'me'
                : 'peer';
        if (msg.resetRound) {
          this.mpRoundResetTimer = 1.6;
        } else if (this.mpMatchWinner === 'me') {
          this.audio.playVictory();
        }
        this.emitHud();
        break;
      }
      case 'rematch': {
        this.mpMyWins = 0;
        this.mpPeerWins = 0;
        this.mpRoundNumber = 1;
        this.mpMatchWinner = null;
        this.resetRoundPositions();
        this.emitHud();
        break;
      }
      default:
        break;
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    window.addEventListener('mousemove', this.handleMouseMove);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    canvas.addEventListener('touchstart', this.handleTouchStart, { passive: true });
    canvas.addEventListener('touchmove', this.handleTouchMove, { passive: false });
    window.addEventListener('touchend', this.handleTouchEnd);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    if (this.bloomPass) this.bloomPass.resolution.set(w, h);
  };

  private handleBlur = (): void => {
    this.keysHeld.clear();
    this.isRightDragging = false;
    this.isCharging = false;
    this.chargeProgress = 0;
    this.audio.stopCharge();
  };

  private handlePointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    if (locked && !this.isPointerLocked) {
      this.skipNextLockDelta = true;
    }
    this.isPointerLocked = locked;
    if (!locked) {
      this.isRightDragging = false;
      this.skipNextLockDelta = false;
    }
    this.emitHud();
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.gameState === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.startFromTitle();
      }
      return;
    }

    if (this.gameState !== 'playing') return;

    this.keysHeld.add(e.code);

    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) this.jumpJustPressed = true;
    }
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) {
      this.dashJustPressed = true;
    }
    if (e.code === 'KeyV' && !e.repeat) {
      this.toggleCameraMode();
    }
    if (e.code === 'KeyR' && !e.repeat) {
      this.resetArena();
    }
    if (e.code === 'KeyM' && !e.repeat) {
      this.toggleMute();
    }
    if (e.code === 'KeyQ' && !e.repeat) {
      this.cycleHotbarPage(-1);
    }
    if (e.code === 'KeyE' && !e.repeat) {
      this.cycleHotbarPage(1);
    }
    if (e.code === 'KeyN' && !e.repeat) {
      this.cycleWorld();
    }
    if (e.code === 'KeyB' && !e.repeat) {
      this.toggleCampaignMode();
    }
    if (e.code === 'KeyL' && !e.repeat) {
      this.renderer.domElement.requestPointerLock?.();
    }
    const spell = getSpellByPageAndKey(this.hotbarPage, e.key);
    if (spell && !e.repeat) {
      this.selectSpell(spell.id);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.gameState !== 'playing') return;
    if (e.button === 0) {
      this.audio.unlock();
      this.startSpellCharge();
    } else if (e.button === 2) {
      this.audio.unlock();
      this.isRightDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.renderer.domElement.requestPointerLock?.();
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 2) {
      this.isRightDragging = false;
      return;
    }
    if (e.button === 0) {
      if (this.isCharging && this.gameState === 'playing') {
        this.fireSpell(this.activeSpellId);
      }
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.gameState !== 'playing') return;
    const sens = 0.0032;

    // Only rotate camera when Pointer Lock is active (RMB / L) or while actively holding RMB
    if (this.isPointerLocked) {
      if (this.skipNextLockDelta) {
        this.skipNextLockDelta = false;
        return;
      }
      if (Math.abs(e.movementX) > 160 || Math.abs(e.movementY) > 160) {
        return;
      }
      this.player.yaw -= e.movementX * sens;
      this.player.pitch = THREE.MathUtils.clamp(
        this.player.pitch - e.movementY * sens,
        -1.38,
        1.42,
      );
      return;
    }

    if (!this.isRightDragging) {
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      return;
    }

    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (Math.abs(dx) < 180 && Math.abs(dy) < 180) {
      this.player.yaw -= dx * sens * 1.35;
      this.player.pitch = THREE.MathUtils.clamp(
        this.player.pitch - dy * sens * 1.35,
        -1.38,
        1.42,
      );
    }
  };

  private handleTouchStart = (e: TouchEvent): void => {
    if (this.gameState !== 'playing' || e.touches.length === 0) return;
    this.touchActive = true;
    this.lastPointerX = e.touches[0].clientX;
    this.lastPointerY = e.touches[0].clientY;
  };

  private handleTouchMove = (e: TouchEvent): void => {
    if (!this.touchActive || this.gameState !== 'playing' || e.touches.length === 0) return;
    e.preventDefault();
    const dx = e.touches[0].clientX - this.lastPointerX;
    const dy = e.touches[0].clientY - this.lastPointerY;
    this.lastPointerX = e.touches[0].clientX;
    this.lastPointerY = e.touches[0].clientY;
    this.player.yaw -= dx * 0.0055;
    this.player.pitch = THREE.MathUtils.clamp(
      this.player.pitch - dy * 0.0055,
      -1.38,
      1.42,
    );
  };

  private handleTouchEnd = (): void => {
    this.touchActive = false;
  };

  private startSpellCharge(): void {
    if (!canCastSpell(this.activeSpellId, this.aura, this.cooldowns)) {
      this.bufferedSpellId = this.activeSpellId;
      this.bufferedSpellTimer = 0.12;
      return;
    }
    const spell = getSpellById(this.activeSpellId);
    if (spell.castMode === 'instant') {
      this.fireSpell(this.activeSpellId);
      return;
    }
    this.isCharging = true;
    this.chargeProgress = 0.18;
    this.audio.startCharge(this.activeSpellId);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);

    // FPS measurement
    this.fpsAccumTime += rawDt;
    this.fpsFrames += 1;
    if (this.fpsAccumTime >= 0.45) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccumTime);
      this.fpsFrames = 0;
      this.fpsAccumTime = 0;
    }

    if (this.gameState !== 'paused') {
      this.elapsed += dt;

      // Hitstop freezes physics briefly while 100% annihilation eases into dramatic anime slow-motion!
      let simDt = dt;
      if (this.annihilationTimer > 0) {
        this.annihilationTimer = Math.max(0, this.annihilationTimer - dt);
        const p = this.annihilationTimer / 2.6;
        const slowCurve = Math.sin(p * Math.PI);
        simDt = dt * THREE.MathUtils.lerp(1.0, 0.25, slowCurve);
      }
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        simDt = Math.min(simDt, dt * 0.08);
      }

      this.updateSimulation(dt, simDt, now);
    }

    this.renderFrame();

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateSimulation(dt: number, simDt: number, nowMs: number): void {
    // Title screen scenic orbiting flyover of Emerald Meadow Ruins
    if (this.gameState === 'title') {
      this.camOrbitAngle += dt * 0.14;
      const radius = 28;
      const cx = Math.sin(this.camOrbitAngle) * radius;
      const cz = Math.cos(this.camOrbitAngle) * radius * 0.85 + 2;
      this.camera.position.set(cx, 10.5 + Math.sin(this.elapsed * 0.35) * 1.1, cz);
      this.camera.lookAt(0, 4.2, -16);
      this.playerRig.fpHandsGroup.visible = false;
      this.playerRig.tpCharacterGroup.visible = true;
      const groundY = this.activeWorld.getGroundHeight(0, 8);
      this.playerRig.tpCharacterGroup.position.set(0, groundY + 0.05, 8);
      this.playerRig.tpCharacterGroup.rotation.y = Math.PI;
      this.playerRig.update(dt, this.elapsed, this.activeSpellId, 0.08, false, 1.5, 0, false, null, false);
      this.activeWorld.update(this.elapsed, 0);
      this.destruction.update(dt, this.elapsed);
      return;
    }

    // Regenerate Aura smoothly & tick cooldowns
    this.aura = Math.min(this.maxAura, this.aura + dt * 11.5);
    this.cooldowns = tickCooldowns(this.cooldowns, dt);
    // Execute 120ms buffered cast the instant its cooldown/aura clears
    if (this.bufferedSpellId && this.bufferedSpellTimer > 0) {
      this.bufferedSpellTimer = Math.max(0, this.bufferedSpellTimer - dt);
      if (canCastSpell(this.bufferedSpellId, this.aura, this.cooldowns)) {
        const queued = this.bufferedSpellId;
        this.bufferedSpellId = null;
        this.bufferedSpellTimer = 0;
        this.fireSpell(queued);
      } else if (this.bufferedSpellTimer === 0) {
        this.bufferedSpellId = null;
      }
    }
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.comboCount = 0;
    }
    if (this.playerInvulnTimer > 0) {
      this.playerInvulnTimer = Math.max(0, this.playerInvulnTimer - dt);
    }
    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - dt * 2.8);
    }
    if (this.gameMode === 'campaign' && this.stageOutcome === 'none') {
      this.stageTimeSec += dt;
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].age += dt;
      this.popups[i].worldPos.y += dt * 1.65;
      if (this.popups[i].age >= this.popups[i].maxAge) {
        this.popups.splice(i, 1);
      }
    }

    // Charge progression
    if (this.isCharging) {
      const spell = getSpellById(this.activeSpellId);
      this.chargeProgress = Math.min(1, this.chargeProgress + dt / spell.chargeDuration);
      if (spell.castMode === 'sustained' && this.chargeProgress >= 1) {
        this.fireSpell(this.activeSpellId);
      }
    }

    // Read movement input
    const forward =
      (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') ? 1 : 0) -
      (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') ? 1 : 0);
    const right =
      (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') ? 1 : 0) -
      (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') ? 1 : 0);

    const events = stepPlayerPhysics(
      this.player,
      {
        forward,
        right,
        jumpJustPressed: this.jumpJustPressed,
        jumpHeld: this.keysHeld.has('Space'),
        dashJustPressed: this.dashJustPressed,
      },
      this.destruction.getColliders(),
      simDt,
      (x, z) => this.activeWorld.getGroundHeight(x, z),
      this.activeWorld.getPlatforms?.() ?? [],
      this.activeWorld.getUpdrafts?.() ?? [],
    );
    this.jumpJustPressed = false;
    this.dashJustPressed = false;

    if (events.jumped) this.audio.playJump(false);
    if (events.doubleJumped) {
      this.audio.playJump(true);
    }
    if (events.updrafted) {
      this.audio.playJump(true);
      this.fovKick = Math.min(10, this.fovKick + 4.5);
    }
    if (events.dashed) {
      this.audio.playDash();
    }
    if (events.landed) {
      this.trauma = Math.min(1, this.trauma + this.player.landImpulse * 0.25);
    }

    // Update smooth sky-rise ultimate levitation (uses unscaled dt so camera never hitches)
    let skyCraneFactor = 0;
    if (this.skyRiseTimer > 0) {
      this.skyRiseTimer = Math.max(0, this.skyRiseTimer - dt);
      const p = 1 - this.skyRiseTimer / Math.max(0.01, this.skyRiseDuration);
      const riseCurve =
        p < 0.34
          ? 1 - Math.pow(1 - p / 0.34, 3)
          : p < 0.78
            ? 1
            : Math.cos(((p - 0.78) / 0.22) * (Math.PI * 0.5));
      const targetY = this.skyRiseStartY + this.skyRisePeakHeight * riseCurve;
      this.player.y = THREE.MathUtils.lerp(this.player.y, targetY, 1 - Math.exp(-9.0 * dt));
      this.player.vy = 0;
      this.player.grounded = false;
      this.player.jumpsRemaining = Math.max(this.player.jumpsRemaining, 1);
      skyCraneFactor = Math.sin(p * Math.PI) * this.skyRiseCameraPull;
      if (this.skyRiseTimer <= 0) {
        this.skyRiseSpellId = null;
      }
    }
    this.skyRiseVisual = THREE.MathUtils.lerp(this.skyRiseVisual, skyCraneFactor, 1 - Math.exp(-8 * dt));

    // Persistent camera mode — strictly respects player's V toggle with zero auto-flipping!
    const effectiveThird = this.cameraMode === 'third';
    const damp = 1 - Math.exp(-12 * dt);

    // Camera shake trauma decay
    this.trauma = Math.max(0, this.trauma - dt * 1.85);
    const shake = this.trauma * this.trauma;
    const shakeX = (Math.random() - 0.5) * shake * 0.36;
    const shakeY = (Math.random() - 0.5) * shake * 0.36;

    // Free cursor mode never auto-turns camera near screen edges

    // Update radial anime speed lines for dashes, beams, heavy casts & high combo momentum
    const targetSpeedLine =
      this.player.dashTimer > 0
        ? 0.9
        : this.vfx.isBeamActive()
          ? 0.72
          : Math.min(0.65, this.comboCount * 0.06);
    this.speedIntensity = THREE.MathUtils.lerp(
      this.speedIntensity,
      Math.max(targetSpeedLine, this.fovKick * 0.08),
      damp,
    );
    this.speedLinesEl.style.opacity = this.speedIntensity.toFixed(3);

    // Update 40ms impact flash overlay decay
    if (this.impactFlashTimer > 0) {
      this.impactFlashTimer = Math.max(0, this.impactFlashTimer - dt);
      const frac = this.impactFlashTimer / Math.max(0.01, this.impactFlashDuration);
      this.impactFlashEl.style.opacity = (frac * 0.48).toFixed(3);
    } else if (this.impactFlashEl.style.opacity !== '0') {
      this.impactFlashEl.style.opacity = '0';
    }

    // Dynamic FOV kick on dash / beam / sky-rise ultimates
    this.fovKick = Math.max(0, this.fovKick - dt * 16);
    const targetFov =
      (this.player.dashTimer > 0 ? 78 : this.vfx.isBeamActive() ? 72 : 66) +
      this.fovKick +
      this.skyRiseVisual * 6.5;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, damp);
      this.camera.updateProjectionMatrix();
    }

    const horizSpeed = Math.hypot(this.player.vx, this.player.vz);
    if (!effectiveThird) {
      this.playerRig.fpHandsGroup.visible = true;
      this.playerRig.tpCharacterGroup.visible = false;
      const headBob = Math.sin(this.player.distanceTraveled * 1.1) * Math.min(0.06, horizSpeed * 0.005);
      this.camera.position.set(
        this.player.x + shakeX,
        this.player.y + PLAYER_EYE_HEIGHT + headBob + shakeY,
        this.player.z,
      );
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.player.yaw;
      this.camera.rotation.x = this.player.pitch;
      this.camera.rotation.z = this.player.isWallRunning ? 0.14 : 0;
    } else {
      this.playerRig.fpHandsGroup.visible = false;
      this.playerRig.tpCharacterGroup.visible = true;
      this.playerRig.tpCharacterGroup.position.set(this.player.x, this.player.y, this.player.z);
      this.playerRig.tpCharacterGroup.rotation.y = this.player.yaw;

      const sinY = Math.sin(this.player.yaw);
      const cosY = Math.cos(this.player.yaw);
      const dist = 6.2 + this.skyRiseVisual * 3.1;
      const sideOffset = 1.05 * (1 - this.skyRiseVisual * 0.45);
      const desiredX = this.player.x + sinY * dist + cosY * sideOffset;
      const desiredY = this.player.y + 3.2 - this.skyRiseVisual * 1.45 - this.player.pitch * 2.2;
      const desiredZ = this.player.z + cosY * dist - sinY * sideOffset;
      this.tpCamPos.lerp(_tmpVec.set(desiredX, Math.max(1.1, desiredY), desiredZ), damp);
      this.camera.position.set(
        this.tpCamPos.x + shakeX,
        this.tpCamPos.y + shakeY,
        this.tpCamPos.z,
      );
      const lookX = this.player.x - sinY * (12 + this.skyRiseVisual * 4);
      const lookY = this.player.y + 1.85 + this.skyRiseVisual * 1.55 + this.player.pitch * 7.5;
      const lookZ = this.player.z - cosY * (12 + this.skyRiseVisual * 4);
      this.tpCamLook.lerp(_tmpVec.set(lookX, lookY, lookZ), damp);
      this.camera.lookAt(this.tpCamLook);
    }

    // Local webcam hand tracking frame (~22 Hz throttled detection, 60 FPS interpolation)
    if (this.handTracker.isActive()) {
      const frame = this.handTracker.detectFrame(nowMs);
      if (frame) {
        this.detectedGesture = frame.detection;
        const stab = this.gestureStabilizer.update(frame.detection, dt * 1000);
        this.stabilityProgress = stab.stabilityProgress;
        // Immediate frame-1 visual/audio anticipation when a valid hand sign starts locking
        if (
          frame.detection.gesture !== 'none' &&
          frame.detection.spellId &&
          stab.stabilityProgress > 0 &&
          stab.stabilityProgress < 1 &&
          this.anticipationGesture !== frame.detection.gesture
        ) {
          this.anticipationGesture = frame.detection.gesture;
          this.chargeProgress = Math.max(this.chargeProgress, 0.2);
          this.audio.startCharge(frame.detection.spellId);
        } else if (frame.detection.gesture === 'none') {
          if (this.anticipationGesture !== 'none') {
            this.anticipationGesture = 'none';
            if (!this.isCharging) this.audio.stopCharge();
          }
        }
        if (stab.justConfirmed && stab.confirmedSpellId) {
          this.anticipationGesture = 'none';
          this.selectSpell(stab.confirmedSpellId);
          this.triggerSpellCastNow(stab.confirmedSpellId);
        }
      }
      this.currentHands = this.handTracker.getInterpolatedHands(dt);
    } else {
      // Show natural relaxed open hand when idle; smoothly morph into active spell seal when selecting/charging/casting
      if (this.handPoseHoldTimer > 0) this.handPoseHoldTimer = Math.max(0, this.handPoseHoldTimer - dt);
      const posingNow = this.handPoseHoldTimer > 0 || this.chargeProgress > 0.04 || this.vfx.isBeamActive();
      if (posingNow) {
        this.currentHands = buildPreviewHandPose(this.activeSpellId, this.elapsed);
        const activeSpell = getSpellById(this.activeSpellId);
        this.detectedGesture = {
          gesture: activeSpell.gestureId,
          spellId: activeSpell.id,
          confidence: 1,
          label: activeSpell.gestureName,
          handCount: this.currentHands.length,
        };
      } else {
        this.currentHands = buildRelaxedHandPose(this.elapsed);
        this.detectedGesture = {
          gesture: 'none',
          spellId: null,
          confidence: 0,
          label: 'Relaxed Hand',
          handCount: 1,
        };
      }
      this.stabilityProgress = this.chargeProgress;
    }

    const isHandPosing =
      this.handPoseHoldTimer > 0 ||
      this.chargeProgress > 0.04 ||
      this.vfx.isBeamActive() ||
      (this.handTracker.isActive() && this.currentHands.length > 0);

    // Update character rig & sculpted 3D hands (natural idle -> smooth seal transition + sky-rise pose + storm wind physics)
    this.playerRig.update(
      dt,
      this.elapsed,
      this.activeSpellId,
      this.chargeProgress,
      this.vfx.isBeamActive(),
      horizSpeed,
      this.player.distanceTraveled,
      this.player.isWallRunning,
      this.handTracker.isActive() ? this.currentHands : null,
      isHandPosing,
      this.stormIntensity,
      this.skyRiseVisual,
    );

    // Update VFX & Destruction (origin anchored cleanly at hero hands in 3rd-person!)
    this.computeCastOrigin(_camDir, _castOrigin);
    _tmpVec.set(this.player.x, this.player.y, this.player.z);
    this.vfx.update(
      simDt,
      this.elapsed,
      _castOrigin,
      _camDir,
      _tmpVec,
      this.player.yaw,
      this.destruction,
      this.audio,
      {
        onHit: (shatteredCount, hitCount, hitShake, hitstop) => {
          if (hitCount > 0) {
            this.score += hitCount * 25 + shatteredCount * 250;
            this.comboCount += hitCount + shatteredCount * 2;
            this.comboTimer = 4.5;
            this.trauma = Math.min(1, this.trauma + hitShake);
            if (hitstop > 0) this.hitstopTimer = Math.max(this.hitstopTimer, Math.min(0.014, hitstop));
          }
        },
        onImpactFlash: (hexColor, durationMs, fovKick) => {
          this.triggerImpactFlash(hexColor, durationMs, fovKick);
        },
        onCombatDamage: (pos, radius, damage) => {
          this.handleSpellCombatImpact(this.activeSpellId, pos, radius, damage);
        },
        onCinemaOverlay: (mode, durationMs, angleDeg) => {
          this.callbacks.onCinemaOverlay?.(mode, durationMs, angleDeg);
        },
        onLevitate: (vy) => {
          if (this.skyRiseTimer <= 0) {
            this.player.vy = Math.max(this.player.vy, vy);
          }
          this.player.grounded = false;
          this.player.jumpsRemaining = Math.max(this.player.jumpsRemaining, 1);
        },
      },
    );
    if (this.gameMode === 'campaign' && this.stageOutcome === 'none') {
      this.bossManager.update(
        simDt,
        this.elapsed,
        _tmpVec.set(this.player.x, this.player.y, this.player.z),
        this.vfx.getDomainRemaining() > 0,
        (x, z) => this.activeWorld.getGroundHeight(x, z),
        this.getCombatCallbacks(),
      );
    }

    // Update Remote Fighter Rig & 22 Hz WebRTC state/boss broadcast
    if (this.mp.isConnected()) {
      this.remoteRig.update(dt, this.elapsed);
      if (this.mpRoundResetTimer > 0) {
        this.mpRoundResetTimer = Math.max(0, this.mpRoundResetTimer - dt);
        if (this.mpRoundResetTimer === 0 && this.mpMatchWinner === null) {
          this.resetRoundPositions();
        }
      }
      this.mpSyncAccum += dt;
      if (this.mpSyncAccum >= 0.045) {
        this.mpSyncAccum = 0;
        this.mp.send({
          type: 'state',
          seq: this.mp.nextSeq(),
          x: this.player.x,
          y: this.player.y,
          z: this.player.z,
          yaw: this.player.yaw,
          hp: Math.round(this.hp),
          spellId: this.activeSpellId,
          charging: this.chargeProgress,
          aegis: this.vfx.getAegisRemaining() > 0,
          wallRunning: this.player.isWallRunning,
        });
      }
      if (this.mp.getRole() === 'host') {
        this.sendDestructSync(false);
      }
      if (this.mpMode === 'coop' && this.mp.getRole() === 'host') {
        this.mpBossSyncAccum += dt;
        if (this.mpBossSyncAccum >= 0.14) {
          this.mpBossSyncAccum = 0;
          const bs = this.bossManager.getNetworkState();
          if (bs) {
            this.mp.send({
              type: 'boss_sync',
              seq: this.mp.nextSeq(),
              hp: bs.hp,
              maxHp: bs.maxHp,
              phase: bs.phase,
              alive: bs.alive,
              x: bs.x,
              y: bs.y,
              z: bs.z,
            });
          }
        }
      }
    }
    this.destruction.update(simDt, this.elapsed);

    // Check 100% arena annihilation slow-motion cinematic climax (once per arena reset!)
    const destStatus = this.destruction.getStatus();
    if (destStatus.total > 0 && destStatus.destructionPct >= 100 && !this.annihilationTriggered) {
      this.annihilationTriggered = true;
      this.annihilationTimer = 2.6;
      this.trauma = Math.min(1, this.trauma + 0.85);
      this.fovKick = 9.5;
      this.triggerImpactFlash('#fb7185', 220, 8);
      this.audio.playAnnihilationBoom();
      this.stormSystem.triggerBolt(this.player.x, this.player.z, (i) => this.audio.playThunder(i));
    }

    // Dynamic storm weather escalating with arena destruction %
    const stormMod = this.stormSystem.update(
      dt,
      destStatus.destructionPct,
      this.player.x,
      this.player.z,
      (intensity) => this.audio.playThunder(intensity),
    );
    this.stormIntensity = stormMod.intensity;

    // Harmoniously blend storm twilight + soft lightning flash + Crimson Domain darkness
    const dark = this.vfx.getDomainDarkness();
    const wc = this.activeWorld.config;
    this.activeWorld.update(this.elapsed, dark);
    this.fog.color
      .setHex(wc.fogColor)
      .lerp(new THREE.Color(stormMod.stormTintHex), stormMod.intensity * 0.62)
      .lerp(new THREE.Color(wc.domainFogColor), dark * 0.96);
    this.fog.density = this.baseFogDensity * stormMod.fogDensityMult;
    const flashBoost = stormMod.lightningFlash * 1.15;
    this.sunLight.intensity =
      THREE.MathUtils.lerp(wc.sunIntensity * stormMod.sunDimMult, 0.22, dark) + flashBoost;
    this.hemiLight.intensity =
      THREE.MathUtils.lerp(wc.hemiIntensity * stormMod.hemiDimMult, 0.16, dark) + flashBoost * 0.45;

    // Draw neon wireframe skeleton into bottom-right PiP canvas
    if (this.pipCanvas) {
      const ctx = this.pipCanvas.getContext('2d');
      if (ctx) {
        const spell = getSpellById(this.activeSpellId);
        drawNeonHandSkeleton(
          ctx,
          this.pipCanvas.width,
          this.pipCanvas.height,
          this.currentHands,
          spell.color,
          '#38e8ff',
        );
      }
    }

    // Throttled HUD updates (~10Hz) so React never fights the 60fps loop
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.09) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private renderFrame(): void {
    if (this.composer && !this.isSoftwareGl && this.quality !== 'low') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private emitHud(): void {
    const status = this.destruction.getStatus();
    this.callbacks.onHudUpdate({
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      aura: Math.round(this.aura),
      maxAura: this.maxAura,
      comboCount: this.comboCount,
      comboRank: computeComboRank(this.comboCount),
      comboTimer: this.comboTimer,
      fps: this.fps,
      isSoftwareGl: this.isSoftwareGl,
      cameraMode: this.cameraMode,
      quality: this.quality,
      worldId: this.worldId,
      activeSpellId: this.activeSpellId,
      hotbarPage: this.hotbarPage,
      chargeProgress: this.chargeProgress,
      isCasting: this.vfx.isBeamActive(),
      activeDomainRemaining: this.vfx.getDomainRemaining(),
      aegisRemaining: this.vfx.getAegisRemaining(),
      clonesRemaining: this.vfx.getClonesRemaining(),
      cooldowns: { ...this.cooldowns },
      pillarsRemaining: status.intact,
      totalPillars: status.total,
      destructionPct: status.destructionPct,
      stormIntensity: this.stormIntensity,
      annihilationProgress: this.annihilationTimer > 0 ? this.annihilationTimer / 2.6 : 0,
      score: Math.round(this.score),
      isMuted: this.audio.isMuted(),
      isPointerLocked: this.isPointerLocked,
      isWallRunning: this.player.isWallRunning,
      webcamStatus: this.webcamStatus,
      webcamError: this.webcamError,
      detectedGesture: this.detectedGesture,
      stabilityProgress: this.stabilityProgress,
      gameMode: this.gameMode,
      stageOutcome: this.stageOutcome,
      boss: this.bossManager.getBossHud(),
      enemyCount: this.bossManager.getEnemyCount(),
      dangerAngleRad: this.bossManager.getDangerAngle(
        _tmpVec.set(this.player.x, this.player.y, this.player.z),
        this.player.yaw,
      ),
      damageFlash: this.damageFlash,
      parries: this.parries,
      stageTimeSec: this.stageTimeSec,
      maxCombo: Math.max(this.maxCombo, this.comboCount),
      damagePopups: this.projectPopups(),
      mp: this.buildMpHud(),
    });
  }

  private buildMpHud(): MultiplayerHudState {
    return {
      status: this.mpStatus,
      roomCode: this.mp.getRoomCode(),
      role: this.mp.getRole(),
      mode: this.mpMode,
      peerConnected: this.mp.isConnected(),
      peerName: this.mpMode === 'coop' ? 'Ally' : 'Rival',
      peerHp: Math.round(this.mpPeerHp),
      peerMaxHp: this.maxHp,
      myWins: this.mpMyWins,
      peerWins: this.mpPeerWins,
      roundNumber: this.mpRoundNumber,
      matchWinner: this.mpMatchWinner,
      rttMs: this.mpRttMs,
      error: this.mpError,
    };
  }

  private projectPopups(): DamagePopup[] {
    if (this.popups.length === 0) return [];
    const out: DamagePopup[] = [];
    for (const p of this.popups) {
      this.projVec.copy(p.worldPos).project(this.camera);
      if (this.projVec.z > 1) continue;
      const sx = (this.projVec.x * 0.5 + 0.5) * 100;
      const sy = (-this.projVec.y * 0.5 + 0.5) * 100;
      if (sx < -5 || sx > 105 || sy < -5 || sy > 105) continue;
      out.push({ id: p.id, x: sx, y: sy, text: p.text, color: p.color, kind: p.kind });
    }
    return out;
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousedown', this.handleMouseDown);
    canvas.removeEventListener('contextmenu', this.handleContextMenu);
    canvas.removeEventListener('touchstart', this.handleTouchStart);
    canvas.removeEventListener('touchmove', this.handleTouchMove);
    window.removeEventListener('touchend', this.handleTouchEnd);

    this.handTracker.dispose();
    this.audio.dispose();
    for (const w of this.worlds.values()) {
      w.dispose();
    }
    this.worlds.clear();
    this.mp.disconnect();
    this.remoteRig.dispose();
    this.destruction.dispose();
    this.stormSystem.dispose();
    this.bossManager.dispose();
    this.playerRig.dispose();
    this.vfx.dispose();
    this.assetLoader.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.impactFlashEl.parentElement === this.container) {
      this.container.removeChild(this.impactFlashEl);
    }
    if (this.speedLinesEl.parentElement === this.container) {
      this.container.removeChild(this.speedLinesEl);
    }
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }

  private triggerImpactFlash(hexColor: string, durationMs: number, fovKick: number): void {
    this.impactFlashDuration = Math.max(0.03, durationMs / 1000);
    this.impactFlashTimer = this.impactFlashDuration;
    this.impactFlashEl.style.background = `radial-gradient(circle, ${hexColor}bb 0%, rgba(255,255,255,0.65) 45%, ${hexColor}22 100%)`;
    this.fovKick = Math.min(10, this.fovKick + fovKick * 0.72);
  }
}
