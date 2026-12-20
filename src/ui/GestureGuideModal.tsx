import { useState } from 'react';
import { X } from 'lucide-react';
import { getSpellsForPage } from '../spells/SpellRegistry';
import { GestureDiagramSvg } from './SpellIcons';

interface GestureGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function GestureGuideModal({ open, onClose }: GestureGuideModalProps) {
  const [page, setPage] = useState<0 | 1>(0);
  if (!open) return null;
  const spells = getSpellsForPage(page);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/76 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Gesture Guide"
      onClick={onClose}
    >
      <div
        className="arcana-panel arcana-scroll max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-3xl p-6 text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-white">
              Gesture & Spell Compendium
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              All 12 hand-tracked abilities. Switch hotbar pages with <strong className="text-sky-200">Q / E</strong> and cast with <strong className="text-sky-200">1–6 + Left Click</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Gesture Guide"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 transition-colors hover:border-sky-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Set A / Set B Tabs */}
        <div className="mb-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPage(0)}
            className={`rounded-xl border px-4 py-1.5 text-xs font-semibold tracking-wider transition-colors ${
              page === 0
                ? 'border-sky-300 bg-sky-500/20 text-white'
                : 'border-white/15 bg-slate-950/45 text-slate-300 hover:text-white'
            }`}
          >
            Set A · Strikes & Domain (1–6)
          </button>
          <button
            type="button"
            onClick={() => setPage(1)}
            className={`rounded-xl border px-4 py-1.5 text-xs font-semibold tracking-wider transition-colors ${
              page === 1
                ? 'border-sky-300 bg-sky-500/20 text-white'
                : 'border-white/15 bg-slate-950/45 text-slate-300 hover:text-white'
            }`}
          >
            Set B · Beams, Summons & Aegis (1–6)
          </button>
        </div>

        {/* 6 Spell Cards for active set */}
        <div className="grid gap-3 sm:grid-cols-2">
          {spells.map((spell) => (
            <div
              key={spell.id}
              className="flex items-start gap-3.5 rounded-2xl border border-white/12 bg-slate-950/60 p-3.5"
            >
              <GestureDiagramSvg spellId={spell.id} color={spell.color} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="truncate text-sm font-bold" style={{ color: spell.color }}>
                    {spell.name}
                  </h3>
                  <span className="font-mono-hud rounded border border-white/20 bg-white/5 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                    {spell.slotKey}
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-medium text-slate-200">
                  {spell.gestureName}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  {spell.gestureHint}
                </p>
                <div className="font-mono-hud mt-2 flex items-center gap-2 whitespace-nowrap text-[10px] text-slate-300">
                  <span>Aura {spell.auraCost}</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>CD {spell.cooldown.toFixed(1)}s</span>
                </div>
                <p className="mt-0.5 truncate text-[10.5px] text-sky-200/80">{spell.role}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Controls summary */}
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 pt-4 text-xs text-slate-300">
          <span><strong className="text-white">WASD</strong> Move</span>
          <span><strong className="text-white">RMB / L</strong> Lock Look · <strong className="text-white">Esc</strong> Free</span>
          <span><strong className="text-white">Space</strong> Double Jump</span>
          <span><strong className="text-white">Shift</strong> Air Dash</span>
          <span><strong className="text-white">Q / E</strong> Switch Spell Set</span>
          <span><strong className="text-white">V</strong> 1st / 3rd Camera</span>
          <span><strong className="text-white">R</strong> Reset Arena</span>
        </div>
      </div>
    </div>
  );
}
