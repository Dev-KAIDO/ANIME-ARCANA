export type GameState = 'title' | 'playing' | 'paused';
export type GameMode = 'sandbox' | 'campaign';
export type BossId = 'stone_colossus' | 'cursed_sovereign' | 'sky_calamity';
export type StageOutcome = 'none' | 'victory' | 'defeat';
export type CameraMode = 'first' | 'third';
export type QualityLevel = 'low' | 'medium' | 'high';
export type WorldId = 'meadow' | 'shibuya' | 'celestial';

export interface BossHudState {
  id: BossId;
  stageNumber: 1 | 2 | 3;
  name: string;
  title: string;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
  accentColor: string;
  telegraphing: boolean;
  alive: boolean;
}

export interface DamagePopup {
  id: number;
  x: number; // viewport % 0..100
  y: number; // viewport % 0..100
  text: string;
  color: string;
  kind: 'normal' | 'crit' | 'parry' | 'player';
}

export type SpellId =
  | 'kon_fox'
  | 'crimson_domain'
  | 'void_purple'
  | 'dimensional_cleave'
  | 'spiral_wind'
  | 'lightning_blade'
  | 'azure_wave'
  | 'spirit_bomb'
  | 'great_fireball'
  | 'shadow_clones'
  | 'shadow_hounds'
  | 'aegis_armor';

export type GestureId =
  | 'none'
  | 'fox_sign'
  | 'crossed_fingers'
  | 'pinched_fingers'
  | 'two_finger_swipe'
  | 'open_palm'
  | 'claw_hand'
  | 'cupped_palms'
  | 'hands_raised'
  | 'tiger_seal'
  | 'cross_plus_hands'
  | 'hound_seal'
  | 'closed_fist';

export type ComboRank = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS';

export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export interface GestureDetectionResult {
  gesture: GestureId;
  spellId: SpellId | null;
  confidence: number;
  label: string;
  handCount: number;
}

export interface PillarCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  intact: boolean;
}

export interface PlatformCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
  bottomY?: number;
  wallRunnable?: boolean;
}

export interface UpdraftZone {
  id: string;
  x: number;
  z: number;
  baseY: number;
  radius: number;
  height: number;
  boostVy: number;
}

export interface SpellDefinition {
  id: SpellId;
  setIndex: 0 | 1; // Set A (0) or Set B (1)
  slotKey: '1' | '2' | '3' | '4' | '5' | '6';
  name: string;
  shortName: string;
  gestureId: GestureId;
  gestureName: string;
  gestureHint: string;
  role: string;
  color: string;
  glowColor: string;
  accentHex: number;
  secondaryHex: number;
  auraCost: number;
  cooldown: number;
  chargeDuration: number;
  castMode: 'instant' | 'charge_release' | 'sustained';
  triggersThirdPerson: boolean;
  hitstop: number;
  cameraShake: number;
  damage: number;
  blastRadius: number;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  aura: number;
  maxAura: number;
  comboCount: number;
  comboRank: ComboRank;
  comboTimer: number;
  fps: number;
  isSoftwareGl: boolean;
  cameraMode: CameraMode;
  quality: QualityLevel;
  worldId: WorldId;
  activeSpellId: SpellId;
  hotbarPage: 0 | 1;
  chargeProgress: number;
  isCasting: boolean;
  activeDomainRemaining: number;
  aegisRemaining: number;
  clonesRemaining: number;
  cooldowns: Record<SpellId, number>;
  pillarsRemaining: number;
  totalPillars: number;
  destructionPct: number;
  stormIntensity: number;
  annihilationProgress: number;
  score: number;
  isMuted: boolean;
  isPointerLocked: boolean;
  isWallRunning: boolean;
  webcamStatus: 'off' | 'loading' | 'active' | 'error';
  webcamError: string | null;
  detectedGesture: GestureDetectionResult;
  stabilityProgress: number;
  gameMode: GameMode;
  stageOutcome: StageOutcome;
  boss: BossHudState | null;
  enemyCount: number;
  dangerAngleRad: number | null;
  damageFlash: number;
  parries: number;
  stageTimeSec: number;
  maxCombo: number;
  damagePopups: DamagePopup[];
  mp: MultiplayerHudState;
}

export type MultiplayerStatus = 'offline' | 'creating' | 'waiting' | 'connecting' | 'connected' | 'error';

export interface MultiplayerHudState {
  status: MultiplayerStatus;
  roomCode: string;
  role: 'host' | 'guest' | null;
  mode: 'duel' | 'coop';
  peerConnected: boolean;
  peerName: string;
  peerHp: number;
  peerMaxHp: number;
  myWins: number;
  peerWins: number;
  roundNumber: number;
  matchWinner: 'me' | 'peer' | null;
  rttMs: number | null;
  error: string | null;
}

