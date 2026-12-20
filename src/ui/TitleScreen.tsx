import { Play, BookOpen } from 'lucide-react';
import { ArcanaCrestSvg } from './SpellIcons';

interface TitleScreenProps {
  onStart: () => void;
  onOpenGuide: () => void;
}

export function TitleScreen({ onStart, onOpenGuide }: TitleScreenProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-between px-6 py-10">
      {/* Upper calm-sky title lockup leaving central meadow vista unobstructed */}
      <div className="mt-2 flex flex-col items-center text-center">
        <div className="flex items-center gap-3.5">
          <ArcanaCrestSvg className="h-12 w-12 drop-shadow-[0_4px_18px_rgba(56,232,255,0.45)]" />
          <svg
            viewBox="0 0 460 72"
            className="h-14 w-auto max-w-[82vw] drop-shadow-[0_6px_22px_rgba(9,16,32,0.72)] sm:h-16"
            role="img"
            aria-label="ANIME ARCANA"
          >
            <text
              x="230"
              y="50"
              textAnchor="middle"
              fill="#f8fafc"
              stroke="rgba(10,16,30,0.85)"
              strokeWidth="4"
              paintOrder="stroke fill"
              style={{
                fontFamily: 'Cinzel, Georgia, serif',
                fontWeight: 700,
                fontSize: '46px',
                letterSpacing: '0.14em',
              }}
            >
              ANIME ARCANA
            </text>
          </svg>
        </div>

        <p className="mt-1.5 rounded-full bg-slate-950/55 px-3.5 py-1 text-xs font-medium tracking-wider text-slate-100 shadow-sm">
          3 Destructible Worlds · 12 Hand Gestures · Bosses &amp; Online
        </p>

        <div className="pointer-events-auto mt-6 flex items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="flex items-center gap-2.5 rounded-full border border-sky-200/60 bg-slate-950/80 px-8 py-3 text-sm font-semibold tracking-wider text-white shadow-[0_10px_30px_rgba(0,0,0,0.45),0_0_24px_rgba(56,232,255,0.35)] transition-transform duration-150 hover:scale-105 hover:bg-slate-900"
          >
            <Play className="h-4 w-4 fill-sky-300 text-sky-300" />
            <span>Play</span>
          </button>
          <button
            type="button"
            onClick={onOpenGuide}
            className="arcana-panel flex items-center gap-2 rounded-full px-5 py-3 text-sm font-medium text-slate-100 transition-colors hover:border-sky-300/60 hover:text-sky-200"
          >
            <BookOpen className="h-4 w-4" />
            <span>Gesture Guide</span>
          </button>
        </div>
      </div>

      {/* Bottom flat single-line control hint */}
      <div className="arcana-text-shadow text-center text-xs font-medium tracking-wide text-slate-100/95">
        WASD Move · Space Double Jump · Shift Dash · 1–6 Spells · Q/E Sets · Click Cast · V Camera · Tab Guide
      </div>
    </div>
  );
}
