import { useEffect, useState } from 'react';
import { Check, Copy, Link2, LogOut, Radio, Shield, Swords, Users, X } from 'lucide-react';
import type { MultiplayerHudState, WorldId } from '../types/game';
import { WORLD_CONFIGS, WORLD_ORDER } from '../worlds/types';
import {
  buildInviteUrl,
  sanitizeRoomCode,
  type MultiplayerMode,
} from '../network/multiplayerLogic';

interface LobbyMenuProps {
  open: boolean;
  worldId: WorldId;
  mp: MultiplayerHudState;
  initialJoinCode?: string;
  initialMode?: MultiplayerMode;
  onClose: () => void;
  onCreateRoom: (mode: MultiplayerMode, worldId: WorldId) => void;
  onJoinRoom: (code: string, mode: MultiplayerMode, worldId: WorldId) => void;
  onLeaveRoom: () => void;
  onEnterArena: () => void;
  onSwitchMode: (mode: MultiplayerMode) => void;
}

export function LobbyMenu({
  open,
  worldId,
  mp,
  initialJoinCode = '',
  initialMode,
  onClose,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onEnterArena,
  onSwitchMode,
}: LobbyMenuProps) {
  const [selectedMode, setSelectedMode] = useState<MultiplayerMode>(initialMode ?? mp.mode);
  const [selectedWorld, setSelectedWorld] = useState<WorldId>(worldId);
  const [joinCode, setJoinCode] = useState(() => sanitizeRoomCode(initialJoinCode));
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedWorld(worldId);
    if (initialMode) setSelectedMode(initialMode);
    if (initialJoinCode) setJoinCode(sanitizeRoomCode(initialJoinCode));
  }, [open, worldId, initialMode, initialJoinCode]);

  if (!open) return null;

  const isInRoom = mp.status !== 'offline' && mp.status !== 'error';

  const copyText = async (text: string, kind: 'code' | 'link') => {
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 1800);
    }
  };

  const inviteUrl = mp.roomCode
    ? buildInviteUrl(window.location.origin, window.location.pathname, mp.roomCode, mp.mode, selectedWorld)
    : '';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Online Multiplayer Lobby"
    >
      <div className="arcana-panel relative w-full max-w-md rounded-3xl border border-white/20 p-6 text-slate-100 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close multiplayer lobby"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 transition-colors hover:bg-white/15 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-sky-300/40 bg-sky-500/20">
            <Users className="h-5 w-5 text-sky-300" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold tracking-wider text-white">
              ONLINE ARCANA
            </h2>
            <p className="text-[11px] text-slate-300/80">
              Peer-to-peer WebRTC · Zero backend · Direct room code
            </p>
          </div>
        </div>

        {/* Mode Selection */}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={isInRoom && mp.role === 'guest'}
            onClick={() => {
              setSelectedMode('duel');
              if (isInRoom && mp.role === 'host') onSwitchMode('duel');
            }}
            className={`flex flex-col items-center gap-1 rounded-2xl border p-3 text-center transition-all ${
              (isInRoom ? mp.mode : selectedMode) === 'duel'
                ? 'border-rose-400/75 bg-rose-500/20 text-white shadow-[0_0_18px_rgba(244,63,94,0.28)]'
                : 'border-white/12 bg-slate-950/45 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Swords className="h-5 w-5 text-rose-300" />
            <span className="text-xs font-bold">1v1 Anime Duel</span>
            <span className="text-[10px] text-slate-300/75">Best of 3 rounds</span>
          </button>

          <button
            type="button"
            disabled={isInRoom && mp.role === 'guest'}
            onClick={() => {
              setSelectedMode('coop');
              if (isInRoom && mp.role === 'host') onSwitchMode('coop');
            }}
            className={`flex flex-col items-center gap-1 rounded-2xl border p-3 text-center transition-all ${
              (isInRoom ? mp.mode : selectedMode) === 'coop'
                ? 'border-emerald-400/75 bg-emerald-500/20 text-white shadow-[0_0_18px_rgba(16,185,129,0.28)]'
                : 'border-white/12 bg-slate-950/45 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Shield className="h-5 w-5 text-emerald-300" />
            <span className="text-xs font-bold">Co-op Boss Raid</span>
            <span className="text-[10px] text-slate-300/75">Team vs 3 Bosses</span>
          </button>
        </div>

        {/* Arena Picker (before creating) */}
        {!isInRoom && (
          <div className="mt-4">
            <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              Arena
            </div>
            <div className="grid grid-cols-3 gap-2">
              {WORLD_ORDER.map((id) => {
                const cfg = WORLD_CONFIGS[id];
                const active = selectedWorld === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedWorld(id)}
                    className="rounded-xl border px-2 py-2 text-[11px] font-semibold transition-all"
                    style={{
                      borderColor: active ? cfg.accentColor : 'rgba(255,255,255,0.12)',
                      backgroundColor: active ? `${cfg.accentColor}26` : 'rgba(15,23,42,0.45)',
                      color: active ? '#fff' : '#cbd5e1',
                    }}
                  >
                    {cfg.shortName}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Active Room View */}
        {isInRoom ? (
          <div className="mt-5 space-y-3">
            <div className="rounded-2xl border border-white/15 bg-slate-950/55 p-4 text-center">
              <div className="flex items-center justify-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-widest text-slate-300">
                <Radio
                  className={`h-3.5 w-3.5 ${
                    mp.status === 'connected' ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                />
                <span>
                  {mp.status === 'creating'
                    ? 'Opening Room...'
                    : mp.status === 'waiting'
                      ? 'Waiting for Friend...'
                      : mp.status === 'connecting'
                        ? 'Connecting...'
                        : `Connected${mp.rttMs ? ` · ${mp.rttMs}ms` : ''}`}
                </span>
              </div>

              <div className="font-mono-hud mt-2 text-3xl font-black tracking-[0.28em] text-sky-200">
                {mp.roomCode || '------'}
              </div>

              <div className="mt-3 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => copyText(mp.roomCode, 'code')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-white/16"
                >
                  {copied === 'code' ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied === 'code' ? 'Copied' : 'Copy Code'}
                </button>
                <button
                  type="button"
                  onClick={() => copyText(inviteUrl, 'link')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300/35 bg-sky-500/18 px-3 py-1.5 text-[11px] font-semibold text-sky-100 transition-colors hover:bg-sky-500/28"
                >
                  {copied === 'link' ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Link2 className="h-3.5 w-3.5" />}
                  {copied === 'link' ? 'Link Copied!' : 'Copy Invite Link'}
                </button>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onEnterArena}
                className="flex-1 rounded-xl border border-sky-300/60 bg-sky-500/25 py-2.5 text-sm font-bold text-white transition-colors hover:bg-sky-500/38"
              >
                {mp.status === 'connected' ? 'Fight Now' : 'Play While Waiting'}
              </button>
              <button
                type="button"
                onClick={onLeaveRoom}
                aria-label="Leave room"
                className="flex items-center justify-center rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2.5 text-rose-200 transition-colors hover:bg-rose-500/28"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            <button
              type="button"
              data-create-room-btn="true"
              onClick={() => onCreateRoom(selectedMode, selectedWorld)}
              className="w-full rounded-xl border border-sky-300/65 bg-sky-500/25 py-2.5 text-sm font-bold text-white transition-colors hover:bg-sky-500/40"
            >
              Create Room & Get Code
            </button>

            <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-slate-400">
              <span className="h-px flex-1 bg-white/12" />
              or join friend
              <span className="h-px flex-1 bg-white/12" />
            </div>

            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                onJoinRoom(joinCode, selectedMode, selectedWorld);
              }}
            >
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(sanitizeRoomCode(e.target.value))}
                placeholder="ROOM CODE"
                maxLength={6}
                aria-label="Room code"
                className="font-mono-hud flex-1 rounded-xl border border-white/15 bg-slate-950/60 px-3.5 py-2.5 text-center text-sm font-bold tracking-[0.22em] text-white placeholder:text-slate-500 focus:border-sky-300/70 focus:outline-none"
              />
              <button
                type="submit"
                disabled={joinCode.length < 4}
                className="rounded-xl border border-emerald-300/50 bg-emerald-500/22 px-4 py-2.5 text-sm font-bold text-emerald-100 transition-colors hover:bg-emerald-500/35 disabled:opacity-45"
              >
                Join
              </button>
            </form>
          </div>
        )}

        {mp.error && (
          <div className="mt-3 rounded-xl border border-rose-400/45 bg-rose-500/18 px-3 py-2 text-center text-xs text-rose-100">
            {mp.error}
          </div>
        )}
      </div>
    </div>
  );
}
