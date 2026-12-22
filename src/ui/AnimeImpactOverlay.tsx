import { useEffect, useState } from 'react';

export type CinemaOverlayMode = 'kon' | 'cleave' | 'solar';

export interface CinemaOverlayEvent {
  id: number;
  mode: CinemaOverlayMode;
  durationMs: number;
  angleDeg?: number;
}

interface AnimeImpactOverlayProps {
  event: CinemaOverlayEvent | null;
}

const SPEED_LINE_ANGLES = Array.from({ length: 36 }, (_, i) => i * 10 + (i % 3) * 2.1);

export function AnimeImpactOverlay({ event }: AnimeImpactOverlayProps) {
  const [active, setActive] = useState<CinemaOverlayEvent | null>(null);

  useEffect(() => {
    if (!event) return;
    setActive(event);
    const timer = window.setTimeout(() => {
      setActive((cur) => (cur?.id === event.id ? null : cur));
    }, Math.max(90, event.durationMs));
    return () => window.clearTimeout(timer);
  }, [event]);

  if (!active) return null;

  if (active.mode === 'kon') {
    return (
      <div
        data-testid="anime-impact-overlay"
        data-mode="kon"
        className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
        aria-hidden="true"
        style={{
          animation: `arcanaKonFade ${active.durationMs}ms cubic-bezier(0.22, 1, 0.36, 1) forwards`,
        }}
      >
        {/* Deep Crimson Twilight Wash */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 48%, rgba(255,30,77,0.22) 0%, rgba(18,2,10,0.74) 72%, rgba(5,0,5,0.92) 100%)',
          }}
        />

        {/* Corner Black Manga Ink Splatters */}
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
          <g fill="#060208" opacity="0.92">
            {/* Top-left splatter */}
            <path d="M-20,-20 L210,0 Q145,58 178,118 Q104,88 78,176 Q46,112 -20,165 Z" />
            <circle cx="222" cy="78" r="14" />
            <circle cx="152" cy="188" r="9" />
            <circle cx="264" cy="36" r="7" />
            {/* Top-right splatter */}
            <path d="M1460,-20 L1210,0 Q1288,68 1244,132 Q1322,92 1358,184 Q1398,108 1460,174 Z" />
            <circle cx="1192" cy="74" r="13" />
            <circle cx="1270" cy="196" r="8" />
            {/* Bottom-left splatter */}
            <path d="M-20,920 L-20,700 Q54,752 96,690 Q114,772 204,744 Q152,824 224,920 Z" />
            <circle cx="212" cy="792" r="12" />
            <circle cx="124" cy="658" r="8" />
            {/* Bottom-right splatter */}
            <path d="M1460,920 L1220,920 Q1288,818 1218,764 Q1318,780 1354,686 Q1392,764 1460,718 Z" />
            <circle cx="1210" cy="790" r="15" />
            <circle cx="1312" cy="652" r="9" />
          </g>

          {/* Giant Animated Neon Line-Art Fox Hand Seal */}
          <g
            transform="translate(720,455)"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {/* Outer glowing ritual halo */}
            <circle r="218" stroke="#ff2a55" strokeWidth="2.5" opacity="0.5" strokeDasharray="18 10" />
            <circle r="196" stroke="#fbcfe8" strokeWidth="1.5" opacity="0.45" />
            {/* Stylized Kitsune Fox Hand-Sign Silhouette (pink-white neon brush stroke) */}
            <path
              d="M-66,118 L-74,-16 L-112,-142 Q-92,-162 -76,-132 L-42,-36 L-12,-42 L0,-16 L12,-42 L42,-36 L76,-132 Q92,-162 112,-142 L74,-16 L66,118 M-52,32 Q0,-6 52,32 M-34,12 L-10,44 L10,44 L34,12"
              stroke="#ff2a55"
              strokeWidth="12"
              opacity="0.48"
              style={{ filter: 'blur(6px)' }}
            />
            <path
              d="M-66,118 L-74,-16 L-112,-142 Q-92,-162 -76,-132 L-42,-36 L-12,-42 L0,-16 L12,-42 L42,-36 L76,-132 Q92,-162 112,-142 L74,-16 L66,118 M-52,32 Q0,-6 52,32 M-34,12 L-10,44 L10,44 L34,12"
              stroke="#fff1f2"
              strokeWidth="4.2"
            />
          </g>
        </svg>

        {/* Bold Brush Typography "KON" */}
        <div className="absolute inset-0 flex items-center justify-center">
          <span
            className="font-display select-none text-[112px] font-black italic tracking-[0.22em] text-white sm:text-[148px]"
            style={{
              textShadow:
                '0 0 28px rgba(255,30,77,0.95), 0 0 64px rgba(255,30,77,0.7), 6px 8px 0px #060208',
              transform: 'skewX(-8deg)',
            }}
          >
            KON
          </span>
        </div>

        <style>{`
          @keyframes arcanaKonFade {
            0% { opacity: 0; transform: scale(1.06); }
            12% { opacity: 1; transform: scale(1.0); }
            72% { opacity: 0.94; transform: scale(1.0); }
            100% { opacity: 0; transform: scale(1.03); }
          }
        `}</style>
      </div>
    );
  }

  if (active.mode === 'cleave') {
    const rot = active.angleDeg ?? -28;
    return (
      <div
        data-testid="anime-impact-overlay"
        data-mode="cleave"
        className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
        aria-hidden="true"
        style={{
          animation: `arcanaCleaveFlash ${active.durationMs}ms ease-out forwards`,
        }}
      >
        {/* High-contrast B&W Manga Parchment Impact Frame */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle, rgba(255,255,255,0.94) 0%, rgba(226,232,240,0.88) 48%, rgba(10,12,18,0.95) 100%)',
          }}
        />
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
          <g transform="translate(720,450)">
            {/* Giant Calligraphic Rune Circle */}
            <circle r="245" fill="none" stroke="#0b0f19" strokeWidth="5" />
            <circle r="218" fill="none" stroke="#0b0f19" strokeWidth="2.5" strokeDasharray="24 12" />
            <polygon points="0,-212 184,106 -184,106" fill="none" stroke="#0b0f19" strokeWidth="3" opacity="0.7" />
            <polygon points="0,212 184,-106 -184,-106" fill="none" stroke="#0b0f19" strokeWidth="3" opacity="0.7" />
            {/* Razor Diagonal Slash Cut Line */}
            <g transform={`rotate(${rot})`}>
              <line x1="-1100" y1="0" x2="1100" y2="0" stroke="#000000" strokeWidth="26" />
              <line x1="-1100" y1="0" x2="1100" y2="0" stroke="#38e8ff" strokeWidth="10" />
              <line x1="-1100" y1="0" x2="1100" y2="0" stroke="#ffffff" strokeWidth="4" />
            </g>
          </g>
        </svg>
        <style>{`
          @keyframes arcanaCleaveFlash {
            0% { opacity: 1; }
            65% { opacity: 0.92; }
            100% { opacity: 0; }
          }
        `}</style>
      </div>
    );
  }

  // Mode C — Solar / Massive Impact Radial Speed-Lines
  return (
    <div
      data-testid="anime-impact-overlay"
      data-mode="solar"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
      aria-hidden="true"
      style={{
        animation: `arcanaSolarLines ${active.durationMs}ms ease-out forwards`,
      }}
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle, rgba(255,255,255,0.28) 0%, rgba(251,146,60,0.42) 55%, rgba(12,6,18,0.78) 100%)',
        }}
      />
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        <g transform="translate(720,450)">
          {SPEED_LINE_ANGLES.map((deg, idx) => {
            const inner = 190 + (idx % 4) * 38;
            const thick = idx % 3 === 0 ? 18 : idx % 2 === 0 ? 10 : 6;
            const col = idx % 5 === 0 ? '#09050b' : idx % 2 === 0 ? '#ffffff' : '#fb923c';
            return (
              <polygon
                key={idx}
                points={`${inner},${-thick * 0.14} 960,${-thick} 960,${thick} ${inner},${thick * 0.14}`}
                fill={col}
                opacity={idx % 5 === 0 ? 0.85 : 0.72}
                transform={`rotate(${deg})`}
              />
            );
          })}
        </g>
      </svg>
      <style>{`
        @keyframes arcanaSolarLines {
          0% { opacity: 1; transform: scale(1.0); }
          100% { opacity: 0; transform: scale(1.05); }
        }
      `}</style>
    </div>
  );
}
