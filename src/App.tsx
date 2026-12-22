/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine } from './engine/GameEngine';
import type { GameState, HudSnapshot, SpellId, WorldId } from './types/game';
import { createInitialCooldowns } from './spells/SpellRegistry';
import { TitleScreen } from './ui/TitleScreen';
import { GlassHUD } from './ui/GlassHUD';
import { GestureGuideModal } from './ui/GestureGuideModal';
import { LobbyMenu } from './ui/LobbyMenu';
import { SettingsModal } from './ui/SettingsModal';
import { CalibrationModal } from './ui/CalibrationModal';
import {
  AnimeImpactOverlay,
  type CinemaOverlayEvent,
} from './ui/AnimeImpactOverlay';
import {
  loadHandCalibration,
  loadSettings,
  saveHandCalibration,
  saveSettings,
  type ArcanaSettings,
  type HandCalibration,
} from './utils/settings';
import { sanitizeRoomCode, type MultiplayerMode } from './network/multiplayerLogic';

const INITIAL_HUD: HudSnapshot = {
  hp: 100,
  maxHp: 100,
  aura: 100,
  maxAura: 100,
  comboCount: 0,
  comboRank: 'D',
  comboTimer: 0,
  fps: 60,
  isSoftwareGl: false,
  cameraMode: 'third',
  quality: 'medium',
  worldId: 'meadow',
  activeSpellId: 'kon_fox',
  hotbarPage: 0,
  chargeProgress: 0,
  isCasting: false,
  activeDomainRemaining: 0,
  aegisRemaining: 0,
  clonesRemaining: 0,
  cooldowns: createInitialCooldowns(),
  pillarsRemaining: 14,
  totalPillars: 14,
  destructionPct: 0,
  stormIntensity: 0,
  annihilationProgress: 0,
  score: 0,
  isMuted: false,
  isPointerLocked: false,
  isWallRunning: false,
  webcamStatus: 'off',
  webcamError: null,
  detectedGesture: {
    gesture: 'none',
    spellId: null,
    confidence: 0,
    label: 'Relaxed Hand',
    handCount: 1,
  },
  stabilityProgress: 0,
  gameMode: 'sandbox',
  stageOutcome: 'none',
  boss: null,
  enemyCount: 0,
  dangerAngleRad: null,
  damageFlash: 0,
  parries: 0,
  stageTimeSec: 0,
  maxCombo: 0,
  damagePopups: [],
  mp: {
    status: 'offline',
    roomCode: '',
    role: null,
    mode: 'duel',
    peerConnected: false,
    peerName: 'Rival',
    peerHp: 100,
    peerMaxHp: 100,
    myWins: 0,
    peerWins: 0,
    roundNumber: 1,
    matchWinner: null,
    rttMs: null,
    error: null,
  },
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [gameState, setGameState] = useState<GameState>('title');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [guideOpen, setGuideOpen] = useState(false);
  const [lobbyOpen, setLobbyOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [calibOpen, setCalibOpen] = useState(false);
  const [settings, setSettings] = useState<ArcanaSettings>(() => loadSettings());
  const [handCalib, setHandCalib] = useState<HandCalibration>(() => loadHandCalibration());
  const [invitedRoomCode, setInvitedRoomCode] = useState('');
  const [invitedMode, setInvitedMode] = useState<MultiplayerMode | undefined>(undefined);
  const [cinemaOverlay, setCinemaOverlay] = useState<CinemaOverlayEvent | null>(null);
  const overlaySeqRef = useRef(1);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new GameEngine(container, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onGameStateChange: (state) => setGameState(state),
      onCinemaOverlay: (mode, durationMs, angleDeg) => {
        setCinemaOverlay({
          id: overlaySeqRef.current++,
          mode,
          durationMs,
          angleDeg,
        });
      },
    });
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    const worldParam = params.get('world');
    if (worldParam === 'meadow' || worldParam === 'shibuya' || worldParam === 'celestial') {
      engine.switchWorld(worldParam);
    }
    if (params.get('mode') === 'campaign') {
      engine.setGameMode('campaign');
    }
    const loadedSettings = loadSettings();
    engine.setAudioMix(
      loadedSettings.sfxVolume,
      loadedSettings.musicVolume,
      loadedSettings.musicEnabled,
      loadedSettings.voiceCallouts,
    );

    const roomParam = params.get('room');
    const mpParam: MultiplayerMode =
      params.get('mp') === 'coop' || params.get('mode') === 'coop' ? 'coop' : 'duel';
    if (roomParam) {
      const cleanedCode = sanitizeRoomCode(roomParam);
      setInvitedRoomCode(cleanedCode);
      setInvitedMode(mpParam);
      engine.setGameState('playing');
      setLobbyOpen(true);
    } else if (params.get('lobby') === '1') {
      engine.setGameState('playing');
      setLobbyOpen(true);
    } else if (params.get('settings') === '1') {
      engine.setGameState('playing');
      setSettingsOpen(true);
    } else if (params.get('calib') === '1') {
      engine.setGameState('playing');
      setCalibOpen(true);
    } else if (params.get('autostart') === '1') {
      engine.setGameState('playing');
    } else {
      document.body.dataset.state = 'title';
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Global Tab (Gesture Guide) & Escape/P (Pause) shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        setGuideOpen((prev) => !prev);
        return;
      }
      if (e.code === 'Escape' || (e.code === 'KeyP' && !e.repeat)) {
        if (guideOpen) {
          e.preventDefault();
          setGuideOpen(false);
          return;
        }
        if (calibOpen) {
          e.preventDefault();
          setCalibOpen(false);
          return;
        }
        if (settingsOpen) {
          e.preventDefault();
          setSettingsOpen(false);
          return;
        }
        if (lobbyOpen) {
          e.preventDefault();
          setLobbyOpen(false);
          return;
        }
        const eng = engineRef.current;
        if (!eng) return;
        if (gameState === 'playing') {
          e.preventDefault();
          eng.setGameState('paused');
        } else if (gameState === 'paused') {
          e.preventDefault();
          eng.setGameState('playing');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, guideOpen, lobbyOpen, settingsOpen, calibOpen]);

  const handleStart = useCallback(() => {
    engineRef.current?.startFromTitle();
  }, []);

  const handleSelectSpell = useCallback((id: SpellId) => {
    engineRef.current?.selectSpell(id);
  }, []);

  const handleCastSpell = useCallback((id: SpellId) => {
    engineRef.current?.triggerSpellCastNow(id);
  }, []);

  const handleMountPipRefs = useCallback(
    (canvas: HTMLCanvasElement | null, video: HTMLVideoElement | null) => {
      engineRef.current?.attachPipElements(canvas, video);
    },
    [],
  );

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b1322]">
      {/* Isolated WebGL canvas container so React state updates never recreate the scene */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {gameState === 'title' && (
        <TitleScreen
          onStart={handleStart}
          onOpenGuide={() => setGuideOpen(true)}
        />
      )}

      {gameState !== 'title' && (
        <GlassHUD
          hud={hud}
          onSelectSpell={handleSelectSpell}
          onCastSpell={handleCastSpell}
          onCycleHotbarPage={(dir) => engineRef.current?.cycleHotbarPage(dir)}
          onToggleCameraMode={() => engineRef.current?.toggleCameraMode()}
          onCycleQuality={() => engineRef.current?.cycleQuality()}
          onResetArena={() => engineRef.current?.resetArena()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onOpenGuide={() => setGuideOpen(true)}
          onPause={() => engineRef.current?.setGameState('paused')}
          onToggleWebcam={() => {
            const turningOn = hud.webcamStatus !== 'active';
            engineRef.current?.toggleWebcam();
            if (turningOn && !handCalib.calibrated) {
              setCalibOpen(true);
            }
          }}
          onSwitchWorld={(w: WorldId) => engineRef.current?.switchWorld(w)}
          onToggleCampaign={() => engineRef.current?.toggleCampaignMode()}
          onNextStage={() => engineRef.current?.advanceNextStage()}
          onRetryStage={() => engineRef.current?.resetArena()}
          onOpenLobby={() => setLobbyOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onRematch={() => engineRef.current?.requestRematch()}
          onLeaveRoom={() => engineRef.current?.leaveMultiplayerRoom()}
          onMountPipRefs={handleMountPipRefs}
        />
      )}

      {/* Pause Modal */}
      {gameState === 'paused' && !guideOpen && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Game Paused"
        >
          <div className="arcana-panel w-full max-w-sm rounded-3xl p-6 text-center text-slate-100">
            <h2 className="font-display text-2xl font-bold tracking-wider text-white">
              Paused
            </h2>
            <div className="mt-4 grid grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-xl border border-white/10 bg-slate-950/55 p-3">
                <div className="text-slate-400">Destroyed</div>
                <div className="font-mono-hud mt-1 text-lg font-bold text-rose-300">
                  {hud.destructionPct}%
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/55 p-3">
                <div className="text-slate-400">Intact</div>
                <div className="font-mono-hud mt-1 text-lg font-bold text-sky-300">
                  {hud.pillarsRemaining}/{hud.totalPillars}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/55 p-3">
                <div className="text-slate-400">Score</div>
                <div className="font-mono-hud mt-1 text-lg font-bold text-amber-200">
                  {hud.score}
                </div>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.setGameState('playing')}
                className="rounded-xl border border-sky-300/60 bg-sky-500/20 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-500/35"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.resetArena();
                  engineRef.current?.setGameState('playing');
                }}
                className="rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:bg-white/12"
              >
                Reset Arena
              </button>
              <button
                type="button"
                onClick={() => setLobbyOpen(true)}
                className="rounded-xl border border-emerald-300/40 bg-emerald-500/15 py-2.5 text-sm font-medium text-emerald-100 transition-colors hover:bg-emerald-500/28"
              >
                Online Multiplayer (1v1 / Co-op)
              </button>
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:bg-white/12"
              >
                Gesture Guide
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setGameState('title')}
                className="rounded-xl py-2 text-xs font-medium text-slate-300 transition-colors hover:text-white"
              >
                Return to Title
              </button>
            </div>
          </div>
        </div>
      )}

      <LobbyMenu
        open={lobbyOpen}
        worldId={hud.worldId}
        mp={hud.mp}
        initialJoinCode={invitedRoomCode}
        initialMode={invitedMode}
        onClose={() => setLobbyOpen(false)}
        onCreateRoom={(mode, world) => engineRef.current?.createMultiplayerRoom(mode, world)}
        onJoinRoom={(code, mode, world) => engineRef.current?.joinMultiplayerRoom(code, mode, world)}
        onLeaveRoom={() => engineRef.current?.leaveMultiplayerRoom()}
        onEnterArena={() => {
          setLobbyOpen(false);
          engineRef.current?.setGameState('playing');
        }}
        onSwitchMode={(mode) => engineRef.current?.setMultiplayerMode(mode)}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        quality={hud.quality}
        cameraMode={hud.cameraMode}
        calibrated={handCalib.calibrated}
        onClose={() => setSettingsOpen(false)}
        onChangeSettings={(next) => {
          setSettings(next);
          saveSettings(next);
          engineRef.current?.setAudioMix(
            next.sfxVolume,
            next.musicVolume,
            next.musicEnabled,
            next.voiceCallouts,
          );
        }}
        onSetQuality={(q) => engineRef.current?.setQuality(q)}
        onToggleCameraMode={() => engineRef.current?.toggleCameraMode()}
        onOpenCalibration={() => {
          setSettingsOpen(false);
          setCalibOpen(true);
        }}
      />

      <CalibrationModal
        open={calibOpen}
        onClose={() => setCalibOpen(false)}
        onComplete={(sensitivity) => {
          const next: HandCalibration = {
            calibrated: true,
            sensitivity,
            updatedAt: Date.now(),
          };
          setHandCalib(next);
          saveHandCalibration(next);
          setCalibOpen(false);
        }}
      />

      <GestureGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      <AnimeImpactOverlay event={cinemaOverlay} />
    </div>
  );
}
