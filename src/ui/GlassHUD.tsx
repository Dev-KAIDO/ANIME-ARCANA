import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  CameraOff,
  ChevronLeft,
  ChevronRight,
  Eye,
  Globe2,
  Pause,
  RotateCcw,
  Settings,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { HudSnapshot, SpellId, WorldId } from '../types/game';
import { getSpellById, getSpellsForPage } from '../spells/SpellRegistry';
import { WORLD_CONFIGS, WORLD_ORDER } from '../worlds/types';
import { getNextStageWorld } from '../combat/bossSpecs';
import { ArcanaCrestSvg, SpellEmblem } from './SpellIcons';

interface GlassHUDProps {
  hud: HudSnapshot;
  onSelectSpell: (spellId: SpellId) => void;
  onCastSpell: (spellId: SpellId) => void;
  onCycleHotbarPage: (dir: -1 | 1) => void;
  onToggleCameraMode: () => void;
  onCycleQuality: () => void;
  onResetArena: () => void;
  onToggleMute: () => void;
  onOpenGuide: () => void;
  onPause: () => void;
  onToggleWebcam: () => void;
  onSwitchWorld: (worldId: WorldId) => void;
  onToggleCampaign: () => void;
  onNextStage: () => void;
  onRetryStage: () => void;
  onOpenLobby: () => void;
  onOpenSettings: () => void;
  onRematch: () => void;
  onLeaveRoom: () => void;
  onMountPipRefs: (canvas: HTMLCanvasElement | null, video: HTMLVideoElement | null) => void;
}

const GLASS_PILL =
  'backdrop-blur-xl bg-slate-950/45 border border-white/15 rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_8px_32px_rgba(0,0,0,0.45)]';

export function GlassHUD({
  hud,
  onSelectSpell,
  onCastSpell,
  onCycleHotbarPage,
  onToggleCameraMode,
  onCycleQuality,
  onResetArena,
  onToggleMute,
  onOpenGuide,
  onPause,
  onToggleWebcam,
  onSwitchWorld,
  onToggleCampaign,
  onNextStage,
  onRetryStage,
  onOpenLobby,
  onOpenSettings,
  onRematch,
  onLeaveRoom,
  onMountPipRefs,
}: GlassHUDProps) {
  const pipCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastMilestoneRef = useRef(0);
  const [milestoneToast, setMilestoneToast] = useState<{ pct: number; label: string; color: string } | null>(null);

  useEffect(() => {
    onMountPipRefs(pipCanvasRef.current, videoRef.current);
    return () => onMountPipRefs(null, null);
  }, [onMountPipRefs]);

  useEffect(() => {
    const pct = hud.destructionPct;
    if (pct === 0) {
      lastMilestoneRef.current = 0;
      setMilestoneToast(null);
      return;
    }
    const milestones: Array<{ threshold: number; label: string; color: string }> = [
      { threshold: 100, label: 'ANNIHILATED', color: '#fb7185' },
      { threshold: 75, label: 'RUINED', color: '#f97316' },
      { threshold: 50, label: 'DEVASTATED', color: '#fb923c' },
      { threshold: 25, label: 'DAMAGED', color: '#fbbf24' },
    ];
    const hit = milestones.find((m) => pct >= m.threshold);
    if (hit && hit.threshold > lastMilestoneRef.current) {
      lastMilestoneRef.current = hit.threshold;
      setMilestoneToast({ pct: hit.threshold, label: hit.label, color: hit.color });
      const timer = window.setTimeout(() => {
        setMilestoneToast((prev) => (prev?.pct === hit.threshold ? null : prev));
      }, 2400);
      return () => window.clearTimeout(timer);
    }
  }, [hud.destructionPct]);

  const pageSpells = getSpellsForPage(hud.hotbarPage);
  const activeSpell = getSpellById(hud.activeSpellId);
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const auraPct = Math.max(0, Math.min(100, (hud.aura / hud.maxAura) * 100));
  const chargeDeg = Math.round(hud.chargeProgress * 180);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-5">
      {/* Red Hit Vignette Flash */}
      {hud.damageFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            opacity: hud.damageFlash * 0.55,
            background: 'radial-gradient(circle, transparent 48%, rgba(244,63,94,0.75) 100%)',
          }}
        />
      )}

      {/* 100% Annihilation Slow-Motion Cinematic Letterbox & Pulse */}
      {hud.annihilationProgress > 0 && (
        <div className="pointer-events-none fixed inset-0 z-30" aria-live="polite">
          <div
            className="absolute inset-0"
            style={{
              opacity: Math.sin(hud.annihilationProgress * Math.PI) * 0.7,
              background:
                'radial-gradient(circle, transparent 44%, rgba(244,63,94,0.48) 84%, rgba(15,23,42,0.88) 100%)',
            }}
          />
          <div
            className="absolute top-0 right-0 left-0 bg-slate-950/90 transition-all duration-150"
            style={{ height: `${Math.round(Math.sin(hud.annihilationProgress * Math.PI) * 62)}px` }}
          />
          <div
            className="absolute right-0 bottom-0 left-0 bg-slate-950/90 transition-all duration-150"
            style={{ height: `${Math.round(Math.sin(hud.annihilationProgress * Math.PI) * 62)}px` }}
          />
          <div className="absolute left-1/2 top-[22%] -translate-x-1/2 text-center">
            <div
              className="font-display text-3xl font-black tracking-[0.28em] text-amber-100 sm:text-5xl"
              style={{
                opacity: Math.min(1, Math.sin(hud.annihilationProgress * Math.PI) * 1.45),
                textShadow: '0 0 28px rgba(244,63,94,0.85), 0 4px 16px rgba(0,0,0,0.9)',
              }}
            >
              100% ANNIHILATED
            </div>
          </div>
        </div>
      )}

      {/* Floating 3D-Projected Damage Numbers */}
      <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden" aria-hidden="true">
        {hud.damagePopups.map((p) => (
          <div
            key={p.id}
            className="font-display absolute -translate-x-1/2 -translate-y-1/2 font-extrabold tracking-wide drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
            style={{
              left: `${p.x}%`,
              top: `${p.y}%`,
              color: p.color,
              fontSize: p.kind === 'crit' || p.kind === 'parry' ? '1.35rem' : p.kind === 'player' ? '1.15rem' : '1.0rem',
            }}
          >
            {p.text}
          </div>
        ))}
      </div>

      {/* Top Row */}
      <div className="flex items-start justify-between gap-2.5">
        {/* Top-Left: Frosted Glass Emblem + HP/Aura Bars + Pill Readout */}
        <div className="relative flex min-w-0 items-start gap-2">
          <div className="relative z-10 shrink-0 drop-shadow-[0_6px_18px_rgba(0,0,0,0.55)]">
            <ArcanaCrestSvg className="h-12 w-12 sm:h-14 sm:w-14" />
          </div>

          <div className="mt-0.5 flex flex-col gap-1.5">
            {/* Frosted HP Bar */}
            <div
              className="relative h-4 w-[164px] overflow-hidden rounded-full border border-white/20 bg-slate-950/50 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_16px_rgba(0,0,0,0.38)] sm:w-[196px]"
            >
              <div
                className="h-full origin-left rounded-full transition-transform duration-150"
                style={{
                  transform: `scaleX(${hpPct / 100})`,
                  background: 'linear-gradient(90deg, #10b981 0%, #4ade80 62%, #bbf7d0 100%)',
                }}
              />
              <span className="font-mono-hud absolute left-3 top-1/2 -translate-y-1/2 text-[9px] font-bold tracking-widest text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                HP {hud.hp}
              </span>
            </div>

            {/* Frosted Aura Bar with dynamic active-spell neon edge */}
            <div
              className="relative h-3.5 w-[148px] overflow-hidden rounded-full border bg-slate-950/50 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_4px_14px_rgba(0,0,0,0.35)] transition-colors duration-200 sm:w-[176px]"
              style={{
                borderColor: `${activeSpell.color}66`,
                boxShadow: `inset 0 1px 0 rgba(255,255,255,0.22), 0 0 14px ${activeSpell.color}33`,
              }}
            >
              <div
                className="h-full origin-left rounded-full transition-transform duration-100"
                style={{
                  transform: `scaleX(${auraPct / 100})`,
                  background: `linear-gradient(90deg, ${activeSpell.color} 0%, #67e8f9 65%, #f0f9ff 100%)`,
                }}
              />
              <span className="font-mono-hud absolute left-3 top-1/2 -translate-y-1/2 text-[8.5px] font-bold tracking-widest text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                AURA {hud.aura}
              </span>
            </div>

            {/* Sleek Frosted-Glass Pill: Elemental pips + Pillars / Score + adjacent non-wrapping Combo badge */}
            <div className="mt-0.5 flex flex-nowrap items-center gap-2">
              <div
                className={`inline-flex w-fit flex-nowrap items-center gap-2.5 whitespace-nowrap px-3 py-1 text-[11px] font-semibold ${GLASS_PILL}`}
                style={{ borderColor: `${activeSpell.color}40` }}
              >
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {pageSpells.map((sp) => {
                    const active = sp.id === hud.activeSpellId;
                    const ready = (hud.cooldowns[sp.id] ?? 0) <= 0.05;
                    return (
                      <span
                        key={sp.id}
                        className="block h-2 w-2 rotate-45 border transition-all duration-150"
                        style={{
                          borderColor: active ? '#ffffff' : ready ? sp.color : 'rgba(255,255,255,0.28)',
                          backgroundColor: active ? sp.color : ready ? `${sp.color}66` : 'rgba(15,23,42,0.75)',
                          boxShadow: active ? `0 0 8px ${sp.color}` : 'none',
                          transform: active ? 'rotate(45deg) scale(1.2)' : 'rotate(45deg)',
                        }}
                      />
                    );
                  })}
                </div>

                <span className="h-3 w-px bg-white/15" aria-hidden="true" />

                <div className="flex items-center gap-2" title="Arena destruction progress">
                  <div className="relative h-2 w-16 overflow-hidden rounded-full border border-white/15 bg-slate-950/80">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ease-out ${
                        hud.destructionPct >= 100
                          ? 'animate-pulse bg-gradient-to-r from-amber-300 via-rose-500 to-red-500'
                          : 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, hud.destructionPct))}%` }}
                    />
                  </div>
                  <span
                    className={`font-mono-hud text-[10px] font-bold tabular-nums ${
                      hud.destructionPct >= 100
                        ? 'text-rose-300'
                        : hud.destructionPct >= 50
                          ? 'text-orange-200'
                          : 'text-slate-100'
                    }`}
                  >
                    {hud.destructionPct}%
                  </span>
                  <span className="font-mono-hud text-[10px] text-slate-300/80 tabular-nums">
                    {hud.pillarsRemaining}/{hud.totalPillars}
                  </span>
                  <span className="text-white/30">·</span>
                  <span className="font-mono-hud text-[10px] text-amber-200 tabular-nums">{hud.score}</span>
                </div>
              </div>

              {hud.comboCount > 0 && (
                <div
                  className={`inline-flex items-center whitespace-nowrap px-2.5 py-1 text-xs font-bold leading-none ${GLASS_PILL}`}
                  style={{
                    borderColor: `${activeSpell.color}66`,
                    color: activeSpell.color,
                    textShadow: `0 0 10px ${activeSpell.color}88`,
                  }}
                >
                  <span className="font-display">{hud.comboRank} {hud.comboCount}x</span>
                </div>
              )}

              {hud.stormIntensity >= 0.2 && (
                <div
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1 text-[10px] font-bold tracking-wider leading-none ${GLASS_PILL}`}
                  style={{
                    borderColor: hud.stormIntensity >= 0.7 ? 'rgba(251,113,133,0.65)' : 'rgba(125,211,252,0.55)',
                    color: hud.stormIntensity >= 0.7 ? '#fecdd3' : '#bae6fd',
                  }}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${hud.stormIntensity >= 0.7 ? 'animate-pulse bg-rose-400' : 'bg-sky-300'}`}
                  />
                  <span className="font-mono-hud">
                    {hud.stormIntensity >= 0.7 ? 'TEMPEST' : hud.stormIntensity >= 0.42 ? 'STORM II' : 'STORM I'}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Top-Center: Frosted Glass World Switcher (Meadow | Shibuya | Peaks) */}
        <div
          className={`pointer-events-auto hidden items-center gap-1 p-1 md:flex ${GLASS_PILL}`}
          role="group"
          aria-label="Select world arena"
        >
          <Globe2 className="ml-2 mr-1 h-3.5 w-3.5 text-slate-300/80" />
          {WORLD_ORDER.map((id) => {
            const cfg = WORLD_CONFIGS[id];
            const active = hud.worldId === id;
            return (
              <button
                key={id}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSwitchWorld(id);
                }}
                aria-pressed={active}
                data-world-btn={id}
                className="rounded-xl px-2.5 py-1 text-[11px] font-semibold tracking-wide transition-all duration-150 whitespace-nowrap"
                style={{
                  backgroundColor: active ? `${cfg.accentColor}2e` : 'transparent',
                  color: active ? '#f8fafc' : 'rgba(226,232,240,0.72)',
                  boxShadow: active
                    ? `inset 0 0 0 1px ${cfg.accentColor}88, 0 0 14px ${cfg.accentColor}44`
                    : 'none',
                }}
              >
                {cfg.shortName}
              </button>
            );
          })}
          <span className="font-mono-hud mr-1.5 ml-0.5 text-[9.5px] text-slate-300/70">N</span>
          <span aria-hidden="true" className="mx-1 h-4 w-px bg-white/15" />
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCampaign();
            }}
            aria-pressed={hud.gameMode === 'campaign'}
            data-campaign-btn="true"
            className="flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[11px] font-bold tracking-wide transition-all duration-150 whitespace-nowrap"
            style={{
              backgroundColor: hud.gameMode === 'campaign' ? 'rgba(244,63,94,0.28)' : 'rgba(255,255,255,0.06)',
              color: hud.gameMode === 'campaign' ? '#fecdd3' : '#e2e8f0',
              boxShadow:
                hud.gameMode === 'campaign'
                  ? 'inset 0 0 0 1px rgba(251,113,133,0.75), 0 0 16px rgba(244,63,94,0.45)'
                  : 'none',
            }}
          >
            <Swords className="h-3.5 w-3.5 text-rose-300" />
            <span>{hud.gameMode === 'campaign' ? 'Boss ON' : 'Boss'}</span>
            <span className="font-mono-hud text-[9px] text-slate-300/75">B</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenLobby();
            }}
            data-online-btn="true"
            className="flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[11px] font-bold tracking-wide transition-all duration-150 whitespace-nowrap"
            style={{
              backgroundColor: hud.mp.peerConnected ? 'rgba(16,185,129,0.28)' : 'rgba(56,189,248,0.14)',
              color: hud.mp.peerConnected ? '#a7f3d0' : '#bae6fd',
              boxShadow: hud.mp.peerConnected
                ? 'inset 0 0 0 1px rgba(52,211,153,0.75), 0 0 14px rgba(16,185,129,0.38)'
                : 'inset 0 0 0 1px rgba(125,211,252,0.35)',
            }}
          >
            <Users className="h-3.5 w-3.5" />
            <span>
              {hud.mp.peerConnected
                ? `${hud.mp.mode === 'coop' ? 'Co-op' : 'Duel'}${hud.mp.rttMs ? ` ${hud.mp.rttMs}ms` : ''}`
                : hud.mp.status === 'waiting'
                  ? hud.mp.roomCode
                  : 'Online'}
            </span>
          </button>
        </div>

        {/* Top-Right: Frosted Glass Utility Controls */}
        <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-1.5">
          <div className="flex flex-nowrap items-center justify-end gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              const next = WORLD_ORDER[(WORLD_ORDER.indexOf(hud.worldId) + 1) % WORLD_ORDER.length];
              onSwitchWorld(next);
            }}
            aria-label="Switch world (N)"
            className={`flex h-9 items-center gap-1.5 px-2.5 text-xs font-medium text-slate-100 md:hidden whitespace-nowrap ${GLASS_PILL}`}
          >
            <Globe2 className="h-3.5 w-3.5" style={{ color: WORLD_CONFIGS[hud.worldId].accentColor }} />
            <span>{WORLD_CONFIGS[hud.worldId].shortName}</span>
          </button>
          <div className={`flex items-center gap-2 px-3 py-1.5 text-xs text-slate-100 ${GLASS_PILL}`}>
            <span className="font-mono-hud font-semibold text-sky-300">{hud.fps}</span>
            <span className="text-[10px] tracking-wider text-slate-300/80">FPS</span>
            <span aria-hidden="true" className="h-3.5 w-px bg-white/15" />
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleQuality();
              }}
              aria-label="Cycle graphics quality"
              className="font-medium capitalize text-slate-100 transition-colors hover:text-sky-300 whitespace-nowrap"
            >
              {hud.quality}
            </button>
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCameraMode();
            }}
            aria-label="Toggle camera perspective (V)"
            className={`flex h-9 items-center gap-1.5 px-2.5 text-xs font-medium text-slate-100 transition-colors hover:border-sky-300/60 hover:text-sky-200 whitespace-nowrap ${GLASS_PILL}`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span className="hidden 2xl:inline">{hud.cameraMode === 'first' ? '1st View' : '3rd View'}</span>
            <span className="font-mono-hud text-[10px] text-slate-300/75">V</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onResetArena();
            }}
            aria-label="Reset Arena (R)"
            className={`flex h-9 items-center gap-1.5 px-2.5 text-xs font-medium text-slate-100 transition-colors hover:border-amber-300/60 hover:text-amber-200 whitespace-nowrap ${GLASS_PILL}`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden 2xl:inline">Reset</span>
            <span className="font-mono-hud text-[10px] text-slate-300/75">R</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenGuide();
            }}
            aria-label="Open Gesture Guide (Tab)"
            className={`flex h-9 items-center gap-1.5 px-2.5 text-xs font-medium text-slate-100 transition-colors hover:border-sky-300/60 hover:text-sky-200 whitespace-nowrap ${GLASS_PILL}`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span className="hidden 2xl:inline">Guide</span>
            <span className="font-mono-hud hidden 2xl:inline text-[10px] text-slate-300/75">Tab</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={hud.isMuted ? 'Unmute audio (M)' : 'Mute audio (M)'}
            className={`flex h-9 w-9 items-center justify-center text-slate-100 transition-colors hover:border-sky-300/60 hover:text-sky-200 ${GLASS_PILL}`}
          >
            {hud.isMuted ? <VolumeX className="h-3.5 w-3.5 text-rose-300" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            aria-label="Open settings"
            data-settings-btn="true"
            className={`flex h-9 w-9 items-center justify-center text-slate-100 transition-colors hover:border-sky-300/60 hover:text-sky-200 ${GLASS_PILL}`}
          >
            <Settings className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause game (Esc)"
            className={`flex h-9 w-9 items-center justify-center text-slate-100 transition-colors hover:border-sky-300/60 hover:text-sky-200 ${GLASS_PILL}`}
          >
            <Pause className="h-3.5 w-3.5" />
          </button>
          </div>
          {hud.isSoftwareGl && (
            <div
              className={`hidden items-center gap-1.5 border-amber-300/35 px-2.5 py-1 text-[10px] font-medium text-amber-200 md:flex whitespace-nowrap ${GLASS_PILL}`}
              role="status"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-300" aria-hidden="true" />
              <span>Software WebGL · Enable Hardware Acceleration</span>
            </div>
          )}
        </div>
      </div>

      {/* Arena Destruction Milestone Toast */}
      {milestoneToast && (
        <div
          className="pointer-events-none fixed left-1/2 top-[118px] z-25 -translate-x-1/2 animate-pulse"
          role="status"
          aria-live="polite"
        >
          <div
            className={`flex items-center gap-2.5 whitespace-nowrap px-4 py-1.5 ${GLASS_PILL}`}
            style={{
              borderColor: `${milestoneToast.color}88`,
              boxShadow: `0 0 26px ${milestoneToast.color}55, inset 0 1px 0 rgba(255,255,255,0.28)`,
            }}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: milestoneToast.color, boxShadow: `0 0 8px ${milestoneToast.color}` }}
            />
            <span className="font-mono-hud text-xs font-bold tabular-nums text-white">
              {milestoneToast.pct}%
            </span>
            <span
              className="font-display text-xs font-extrabold tracking-[0.2em]"
              style={{ color: milestoneToast.color }}
            >
              {milestoneToast.label}
            </span>
          </div>
        </div>
      )}

      {/* Floating Glassmorphic Boss Health Bar (Top-Center beneath controls) */}
      {hud.boss && hud.gameMode === 'campaign' && hud.boss.alive && (
        <div
          className="pointer-events-none fixed left-1/2 top-[70px] z-20 w-[90vw] max-w-[440px] -translate-x-1/2"
          aria-label={`Boss: ${hud.boss.name}`}
        >
          <div
            className={`px-4 py-2 ${GLASS_PILL}`}
            style={{
              borderColor: hud.boss.telegraphing ? '#fb7185' : `${hud.boss.accentColor}66`,
              boxShadow: hud.boss.telegraphing
                ? '0 0 26px rgba(244,63,94,0.6), inset 0 1px 0 rgba(255,255,255,0.28)'
                : `0 10px 28px rgba(0,0,0,0.48), 0 0 18px ${hud.boss.accentColor}30`,
            }}
          >
            <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2">
                <span className="font-mono-hud rounded-full bg-white/10 px-2 py-0.5 text-[9.5px] font-bold tracking-wider text-amber-200">
                  STG {hud.boss.stageNumber}
                </span>
                <span className="font-display text-sm font-bold tracking-wide text-white">
                  {hud.boss.name}
                </span>
                {hud.boss.phase === 2 && (
                  <span className="font-mono-hud rounded-full bg-rose-500/30 px-1.5 py-0.5 text-[9px] font-bold tracking-widest text-rose-200 ring-1 ring-rose-400/60">
                    PHASE II
                  </span>
                )}
              </div>
              <span className="font-mono-hud text-[10.5px] font-semibold text-slate-200">
                {hud.boss.hp} / {hud.boss.maxHp}
              </span>
            </div>
            <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-900/75 ring-1 ring-white/15">
              <div
                className="h-full origin-left rounded-full transition-transform duration-150"
                style={{
                  transform: `scaleX(${Math.max(0, Math.min(1, hud.boss.hp / hud.boss.maxHp))})`,
                  background:
                    hud.boss.phase === 2
                      ? 'linear-gradient(90deg, #e11d48 0%, #fb7185 55%, #fde047 100%)'
                      : `linear-gradient(90deg, ${hud.boss.accentColor} 0%, #f8fafc 100%)`,
                }}
              />
              {/* 50% Phase II notch marker */}
              <span
                aria-hidden="true"
                className="absolute top-0 bottom-0 left-1/2 w-[2px] -translate-x-1/2 bg-white/75"
              />
            </div>
            <div className="mt-1 flex items-center justify-between text-[9.5px] text-slate-300/80">
              <span>{hud.boss.title}</span>
              <span className="font-mono-hud">
                {hud.enemyCount} hostiles{hud.boss.telegraphing ? ' · INCOMING!' : ''}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Floating 1v1 Duel Scoreboard Pill (Top-Center when connected in Duel mode) */}
      {hud.mp.peerConnected && hud.mp.mode === 'duel' && (
        <div
          className="pointer-events-none fixed left-1/2 top-[70px] z-20 -translate-x-1/2"
          aria-label="1v1 Duel Scoreboard"
        >
          <div className={`flex items-center gap-3 px-4 py-1.5 text-xs ${GLASS_PILL}`}>
            <div className="flex items-center gap-2">
              <span className="font-display text-xs font-bold text-sky-300">YOU</span>
              <span className="font-mono-hud rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-white">
                {hud.mp.myWins}/2
              </span>
            </div>
            <div className="flex flex-col items-center">
              <span className="font-mono-hud text-[9px] tracking-widest text-slate-400">
                RND {hud.mp.roundNumber}
              </span>
              <span className="font-display text-[11px] font-extrabold text-amber-200">VS</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono-hud rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-white">
                {hud.mp.peerWins}/2
              </span>
              <span className="font-display text-xs font-bold text-rose-300">RIVAL</span>
              <span className="font-mono-hud text-[10px] text-rose-200">{hud.mp.peerHp}</span>
            </div>
          </div>
        </div>
      )}

      {/* Center Curved Anime Reticle + Directional Danger Arc */}
      <div
        className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        aria-hidden="true"
      >
        {hud.dangerAngleRad !== null && (
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2"
            style={{ transform: `translate(-50%, -50%) rotate(${hud.dangerAngleRad}rad)` }}
          >
            <svg width="112" height="112" viewBox="0 0 112 112" fill="none">
              <path
                d="M36 16A44 44 0 0 1 76 16"
                stroke="#fb7185"
                strokeWidth="4"
                strokeLinecap="round"
                opacity="0.92"
              />
            </svg>
          </div>
        )}
        <div
          className="relative flex items-center justify-center transition-transform duration-100"
          style={{
            transform: `scale(${1 - hud.chargeProgress * 0.2 + (hud.isCasting ? 0.18 : 0)})`,
          }}
        >
          <svg width="46" height="46" viewBox="0 0 46 46" fill="none">
            <path
              d="M9 14A16 16 0 0 1 14 9M32 9a16 16 0 0 1 5 5M37 32a16 16 0 0 1-5 5M14 37a16 16 0 0 1-5-5"
              stroke="#ffffff"
              strokeOpacity="0.82"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <circle
              cx="23"
              cy="23"
              r="11.5"
              stroke={activeSpell.color}
              strokeOpacity="0.7"
              strokeWidth="1.25"
              strokeDasharray={hud.chargeProgress > 0.05 ? `${(chargeDeg / 180) * 72} 80` : '5 5'}
            />
            <path d="M23 5v5M23 36v5M5 23h5M36 23h5" stroke="#e0f2fe" strokeOpacity="0.9" strokeWidth="1.35" strokeLinecap="round" />
            <circle cx="23" cy="23" r="2.2" fill={activeSpell.color} />
          </svg>
        </div>

        {/* Active ability duration banners */}
        <div className="mt-2.5 flex flex-col items-center gap-1">
          {hud.activeDomainRemaining > 0 && (
            <div className="rounded-full border border-rose-400/55 bg-rose-950/55 px-3.5 py-0.5 font-display text-[11px] font-bold tracking-[0.18em] text-rose-100 backdrop-blur-xl shadow-[0_0_20px_rgba(244,63,94,0.35)]">
              CRIMSON DOMAIN · {hud.activeDomainRemaining.toFixed(1)}s
            </div>
          )}
          {hud.aegisRemaining > 0 && (
            <div className="rounded-full border border-violet-300/55 bg-violet-950/55 px-3.5 py-0.5 font-mono-hud text-[10px] font-semibold tracking-widest text-violet-100 backdrop-blur-xl">
              AEGIS SHIELD · {hud.aegisRemaining.toFixed(1)}s
            </div>
          )}
          {hud.clonesRemaining > 0 && (
            <div className="rounded-full border border-sky-300/55 bg-sky-950/55 px-3.5 py-0.5 font-mono-hud text-[10px] font-semibold tracking-widest text-sky-100 backdrop-blur-xl">
              MIRAGE CLONES · {hud.clonesRemaining.toFixed(1)}s
            </div>
          )}
          {hud.isWallRunning && (
            <div className="arcana-text-shadow font-mono-hud text-[11px] font-semibold tracking-widest text-sky-200">
              WALL RUN
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Frosted Spell Hotbar (Center) + Frosted Neon Hand-Tracking PiP (Right) */}
      <div className="relative flex items-end justify-between gap-4">
        <div className="hidden lg:flex lg:w-[232px] lg:flex-col lg:items-start lg:gap-1">
          <div className={`px-3 py-1.5 font-mono-hud text-[9.5px] leading-relaxed text-slate-200/85 ${GLASS_PILL}`}>
            <div><span className="text-sky-300">WASD</span> Move · <span className="text-sky-300">Shift</span> Dash</div>
            <div><span className="text-sky-300">RMB / L</span> Lock Look · <span className="text-sky-300">Esc</span> Free</div>
            <div><span className="text-sky-300">Click</span> Cast · <span className="text-sky-300">Space×2</span> Jump</div>
          </div>
        </div>

        {/* Bottom-Center: Frosted Translucent Anime Spell Dock */}
        <div className="pointer-events-auto mx-auto flex flex-col items-center gap-2">
          {/* Active Spell Pill Label + Cast trigger */}
          <div
            className={`flex items-center gap-2 px-4 py-1 text-xs font-medium text-slate-100 transition-all duration-200 ${GLASS_PILL}`}
            style={{
              borderColor: `${activeSpell.color}55`,
              boxShadow: `inset 0 1px 0 rgba(255,255,255,0.22), 0 8px 24px rgba(0,0,0,0.4), 0 0 18px ${activeSpell.color}28`,
            }}
          >
            <span className="font-mono-hud text-[10px] text-sky-300/90">
              {hud.hotbarPage === 0 ? 'SET A' : 'SET B'}
            </span>
            <span aria-hidden="true" className="text-white/30">|</span>
            <span className="font-semibold" style={{ color: activeSpell.color }}>
              {activeSpell.name}
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-white/35">·</span>
            <span className="hidden sm:inline text-slate-200/90">{activeSpell.gestureName}</span>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onCastSpell(activeSpell.id);
              }}
              aria-label={`Cast ${activeSpell.name}`}
              className="ml-1 rounded-full border border-white/25 bg-white/12 px-2.5 py-0.5 text-[10.5px] font-bold tracking-wider text-white transition-colors hover:bg-white/25"
            >
              CAST
            </button>
          </div>

          {/* Frosted Glass Arched Spell Dock */}
          <div
            className="relative flex items-center gap-1.5 rounded-[28px] border bg-slate-950/45 px-3 py-2 backdrop-blur-xl transition-all duration-200 sm:gap-2.5 sm:px-4"
            style={{
              borderColor: `${activeSpell.color}52`,
              boxShadow: `inset 0 1px 0 rgba(255,255,255,0.24), 0 12px 36px rgba(0,0,0,0.48), 0 0 28px ${activeSpell.color}30`,
            }}
          >
            {/* Left Page Pager */}
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleHotbarPage(-1);
              }}
              aria-label="Previous spell set (Q)"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/5 text-sky-200 transition-colors hover:border-sky-300/60 hover:bg-sky-400/20"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {/* 6 Circular Glowing Spell Orbs */}
            {pageSpells.map((spell) => {
              const active = spell.id === hud.activeSpellId;
              const cd = hud.cooldowns[spell.id] ?? 0;
              const onCooldown = cd > 0.05;
              const canAfford = hud.aura >= spell.auraCost;

              return (
                <button
                  key={spell.id}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (active) {
                      onCastSpell(spell.id);
                    } else {
                      onSelectSpell(spell.id);
                    }
                  }}
                  aria-label={`${spell.name} (${spell.slotKey})`}
                  aria-pressed={active}
                  className="relative flex items-center justify-center rounded-full border-2 backdrop-blur-md transition-all duration-150 hover:scale-105"
                  style={{
                    width: active ? '56px' : '46px',
                    height: active ? '56px' : '46px',
                    borderColor: active ? '#f0f9ff' : `${spell.color}88`,
                    background: active
                      ? `radial-gradient(circle, ${spell.color}62 0%, rgba(15,23,42,0.82) 74%)`
                      : `radial-gradient(circle, ${spell.color}26 0%, rgba(15,23,42,0.68) 78%)`,
                    boxShadow: active
                      ? `0 0 0 3px ${spell.color}70, 0 0 22px ${spell.color}bb`
                      : `0 0 10px ${spell.color}22`,
                    opacity: !canAfford && !onCooldown ? 0.56 : 1,
                    transform: active ? 'translateY(-6px)' : 'none',
                  }}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-2 h-2.5 w-2.5 rotate-45 border border-white/90"
                      style={{ backgroundColor: spell.color }}
                    />
                  )}
                  <SpellEmblem spellId={spell.id} className={active ? 'h-7 w-7' : 'h-5.5 w-5.5'} />
                  <span className="font-mono-hud absolute -bottom-1.5 rounded-full bg-slate-950/85 px-1.5 text-[9.5px] font-bold text-slate-100 ring-1 ring-white/25">
                    {spell.slotKey}
                  </span>
                  {onCooldown && (
                    <span className="font-mono-hud absolute inset-0 flex items-center justify-center rounded-full bg-slate-950/75 text-xs font-bold text-white">
                      {cd.toFixed(1)}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Right Page Pager */}
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleHotbarPage(1);
              }}
              aria-label="Next spell set (E)"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/5 text-sky-200 transition-colors hover:border-sky-300/60 hover:bg-sky-400/20"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Bottom-Right: Frosted Glass Webcam PiP + Dual-Tone Hand Skeleton */}
        <div
          className="pointer-events-auto relative w-[172px] overflow-hidden rounded-2xl border bg-slate-950/45 backdrop-blur-xl transition-all duration-200 sm:w-[232px]"
          style={{
            borderColor: hud.webcamStatus === 'active' ? activeSpell.color : `${activeSpell.color}55`,
            boxShadow: `inset 0 1px 0 rgba(255,255,255,0.22), 0 12px 34px rgba(0,0,0,0.48), 0 0 22px ${activeSpell.color}2a`,
          }}
        >
          <div className="relative h-[106px] w-full bg-slate-950/35 sm:h-[136px]">
            <video
              ref={videoRef}
              playsInline
              muted
              className="absolute inset-0 h-full w-full -scale-x-100 object-cover transition-opacity duration-200"
              style={{ opacity: hud.webcamStatus === 'active' ? 0.45 : 0 }}
            />
            <canvas
              ref={pipCanvasRef}
              width={232}
              height={136}
              className="relative z-10 h-full w-full"
            />
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleWebcam();
              }}
              aria-label={
                hud.webcamStatus === 'active'
                  ? 'Disable webcam hand tracking'
                  : 'Enable webcam hand tracking'
              }
              className="absolute right-2 top-2 z-20 flex h-7 w-7 items-center justify-center rounded-xl border border-white/20 bg-slate-950/55 text-slate-100 backdrop-blur-md transition-colors hover:border-sky-300/70 hover:text-sky-200"
            >
              {hud.webcamStatus === 'active' ? (
                <Camera className="h-3.5 w-3.5 text-emerald-300" />
              ) : (
                <CameraOff className="h-3.5 w-3.5 text-slate-300" />
              )}
            </button>
          </div>

          <div className="border-t border-white/12 bg-slate-950/40 px-3 py-2">
            <div className="flex items-center justify-between gap-2 text-[10.5px]">
              <span className="truncate font-semibold text-white">
                {hud.webcamStatus === 'loading'
                  ? 'Loading model...'
                  : hud.webcamStatus === 'error'
                    ? 'Camera blocked'
                    : hud.detectedGesture.label}
              </span>
              <span
                className="font-mono-hud text-[9.5px] font-bold"
                style={{ color: hud.webcamStatus === 'active' ? '#34d399' : '#7dd3fc' }}
              >
                {hud.webcamStatus === 'active' ? 'LIVE' : 'SIM'}
              </span>
            </div>
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full origin-left rounded-full transition-transform duration-100"
                style={{
                  transform: `scaleX(${Math.max(0.08, hud.stabilityProgress)})`,
                  background: `linear-gradient(90deg, ${activeSpell.color} 0%, #67e8f9 100%)`,
                }}
              />
            </div>
          </div>
        </div>
      </div>
      {/* Campaign Stage Victory / Defeat Glass Overlay */}
      {hud.stageOutcome !== 'none' && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={hud.stageOutcome === 'victory' ? 'Stage Cleared' : 'Defeated'}
        >
          <div className="arcana-panel w-full max-w-sm rounded-3xl border border-white/20 p-6 text-center text-slate-100">
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
              {hud.stageOutcome === 'victory' ? (
                <Trophy className="h-6 w-6 text-amber-300" />
              ) : (
                <Swords className="h-6 w-6 text-rose-400" />
              )}
            </div>
            <h2
              className={`font-display text-3xl font-bold tracking-wider ${
                hud.stageOutcome === 'victory' ? 'text-amber-200' : 'text-rose-300'
              }`}
            >
              {hud.stageOutcome === 'victory' ? 'STAGE CLEAR' : 'DEFEATED'}
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              {hud.boss?.name} · Rank {hud.comboRank}
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-xl border border-white/10 bg-slate-950/50 p-2.5">
                <div className="text-[10px] text-slate-400">Time</div>
                <div className="font-mono-hud mt-0.5 font-bold text-white">
                  {hud.stageTimeSec.toFixed(1)}s
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/50 p-2.5">
                <div className="text-[10px] text-slate-400">Parries</div>
                <div className="font-mono-hud mt-0.5 font-bold text-sky-300">
                  {hud.parries}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-950/50 p-2.5">
                <div className="text-[10px] text-slate-400">Max Combo</div>
                <div className="font-mono-hud mt-0.5 font-bold text-amber-200">
                  {hud.maxCombo}x
                </div>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-2">
              {hud.stageOutcome === 'victory' && getNextStageWorld(hud.worldId) && (
                <button
                  type="button"
                  onClick={onNextStage}
                  className="rounded-xl border border-amber-300/60 bg-amber-500/25 py-2.5 text-sm font-bold text-amber-100 transition-colors hover:bg-amber-500/35"
                >
                  Next Stage ({WORLD_CONFIGS[getNextStageWorld(hud.worldId)!].shortName})
                </button>
              )}
              <button
                type="button"
                onClick={onRetryStage}
                className="rounded-xl border border-sky-300/60 bg-sky-500/20 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-500/35"
              >
                Retry Stage
              </button>
              <button
                type="button"
                onClick={onToggleCampaign}
                className="rounded-xl py-2 text-xs font-medium text-slate-300 transition-colors hover:text-white"
              >
                Return to Sandbox
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1v1 Duel Match Result Overlay */}
      {hud.mp.matchWinner && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Duel Result"
        >
          <div className="arcana-panel w-full max-w-sm rounded-3xl border border-white/20 p-6 text-center text-slate-100">
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
              {hud.mp.matchWinner === 'me' ? (
                <Trophy className="h-6 w-6 text-amber-300" />
              ) : (
                <Swords className="h-6 w-6 text-rose-400" />
              )}
            </div>
            <h2
              className={`font-display text-3xl font-bold tracking-wider ${
                hud.mp.matchWinner === 'me' ? 'text-amber-200' : 'text-rose-300'
              }`}
            >
              {hud.mp.matchWinner === 'me' ? 'VICTORY' : 'DEFEAT'}
            </h2>
            <p className="font-mono-hud mt-1 text-xs text-slate-300">
              Final Score {hud.mp.myWins} — {hud.mp.peerWins}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={onRematch}
                className="rounded-xl border border-sky-300/60 bg-sky-500/25 py-2.5 text-sm font-bold text-white transition-colors hover:bg-sky-500/40"
              >
                Rematch
              </button>
              <button
                type="button"
                onClick={onLeaveRoom}
                className="rounded-xl py-2 text-xs font-medium text-slate-300 transition-colors hover:text-white"
              >
                Leave Room
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
