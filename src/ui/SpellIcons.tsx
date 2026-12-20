import type { SpellId } from '../types/game';

export function SpellEmblem({
  spellId,
  className = 'w-6 h-6',
}: {
  spellId: SpellId;
  className?: string;
}) {
  switch (spellId) {
    case 'kon_fox':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M4.5 4.2L9.2 8.2h5.6l4.7-4-1.2 8.2L12 20.6 5.7 12.4 4.5 4.2Z"
            fill="#fff1f2"
            stroke="#ff4d6d"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M6.4 6.2L8.5 8.5M17.6 6.2L15.5 8.5" stroke="#ff2952" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M8.2 12.4l2.2 1.2M15.8 12.4l-2.2 1.2" stroke="#ff1e42" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 8.6l1.3 2.5-1.3 1-1.3-1L12 8.6Z" fill="#ff2952" />
          <path d="M10.8 16.4h2.4L12 18.2l-1.2-1.8Z" fill="#2a0814" />
        </svg>
      );
    case 'crimson_domain':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9.2" stroke="#ff3b5c" strokeWidth="1.6" strokeOpacity="0.92" />
          <ellipse cx="12" cy="12" rx="9.2" ry="3.8" transform="rotate(-24 12 12)" stroke="#ff8fa3" strokeWidth="1.3" />
          <ellipse cx="12" cy="12" rx="9.2" ry="3.8" transform="rotate(34 12 12)" stroke="#ff3b5c" strokeWidth="1.3" />
          <path d="M9.5 6.5L13 17.5M14.5 6.5L11 17.5" stroke="#fff1f2" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'void_purple':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="5.2" fill="#3b0764" stroke="#d8b4fe" strokeWidth="1.8" />
          <path d="M4.2 12a7.8 7.8 0 0 1 13.6-5.2M19.8 12a7.8 7.8 0 0 1-13.6 5.2" stroke="#b469ff" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M12 3.2L13.5 7M12 20.8L10.5 17M3.5 8.5L7.2 10M20.5 15.5L16.8 14" stroke="#38bdf8" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2.1" fill="#f3e8ff" />
        </svg>
      );
    case 'dimensional_cleave':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M4 17.5C7 10 13 6 20.5 5.5" stroke="#e2e8f0" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M5.5 19.5C9.5 13 14.5 9.5 20.5 9.2" stroke="#38bdf8" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.85" />
          <path d="M9 12.2l1.8-1.8M14 8.8l2-1.2" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'spiral_wind':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.2" stroke="#60b8ff" strokeWidth="1.4" strokeOpacity="0.58" />
          <path d="M12 5.2c3.8 0 6.8 3 6.8 6.8 0 2.7-1.9 4.8-4.5 4.8-2.2 0-3.8-1.6-3.8-3.5 0-1.6 1.2-2.7 2.6-2.7" stroke="#e0f2fe" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 18.8c-3.8 0-6.8-3-6.8-6.8 0-2.7 1.9-4.8 4.5-4.8 2.2 0 3.8 1.6 3.8 3.5" stroke="#60b8ff" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="12" cy="12" r="1.9" fill="#ffffff" />
        </svg>
      );
    case 'lightning_blade':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M13.8 2.8L5.6 13h5.4l-1.2 8.2 8.6-10.6h-5.6l1-7.8Z" fill="#0891b2" stroke="#e0f7ff" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M4.5 7.5l2.5 1.8M18.2 16.5l2.2 1.2" stroke="#38e8ff" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'azure_wave':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="7.5" cy="12" r="4.2" fill="#0891b2" stroke="#e0f2fe" strokeWidth="1.6" />
          <path d="M10.5 9.2L21 7.2M11 12H21.5M10.5 14.8L21 16.8" stroke="#38e8ff" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M5 6.8L8.2 9.4M5 17.2L8.2 14.6" stroke="#a5f3fc" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="7.5" cy="12" r="1.8" fill="#ffffff" />
        </svg>
      );
    case 'spirit_bomb':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="11.5" r="6.2" fill="rgba(251,191,36,0.35)" stroke="#fef08a" strokeWidth="1.8" />
          <circle cx="12" cy="11.5" r="3" fill="#ffffff" />
          <ellipse cx="12" cy="11.5" rx="9.4" ry="3.4" stroke="#67e8f9" strokeWidth="1.4" />
          <path d="M12 2.4v2M12 18.6v2.2M3.2 11.5h1.8M19 11.5h1.8" stroke="#fbbf24" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'great_fireball':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M12.2 3.2c1.2 3.6 5.6 5.6 5.6 10.6a5.8 5.8 0 1 1-11.6 0c0-2.8 1.5-4.9 3.2-6.5.2 1.8 1.2 2.8 2.2 2.8-.6-2.4-.5-4.8.6-6.9Z" fill="#f97316" stroke="#fef08a" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M12 11.8c1.4 1.4 2.4 2.5 2.4 4.1a2.4 2.4 0 1 1-4.8 0c0-1.6 1-2.7 2.4-4.1Z" fill="#fef08a" />
        </svg>
      );
    case 'shadow_clones':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="8" cy="8.5" r="2.6" stroke="#67e8f9" strokeWidth="1.5" strokeOpacity="0.85" />
          <path d="M3.8 18.5c0-2.6 1.8-4.5 4.2-4.5" stroke="#67e8f9" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.85" />
          <circle cx="16" cy="8.5" r="2.6" stroke="#cbd5e1" strokeWidth="1.5" strokeOpacity="0.85" />
          <path d="M20.2 18.5c0-2.6-1.8-4.5-4.2-4.5" stroke="#cbd5e1" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.85" />
          <circle cx="12" cy="7.5" r="3" fill="#0f172a" stroke="#ffffff" strokeWidth="1.6" />
          <path d="M7.2 19.2c0-3 2.1-5.2 4.8-5.2s4.8 2.2 4.8 5.2" fill="#0f172a" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'shadow_hounds':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M5 6.5l3.2 2.4h7.6L19 6.5l-.8 7-6.2 6.8L5.8 13.5 5 6.5Z" fill="#1e1b4b" stroke="#818cf8" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="9.6" cy="12" r="1.1" fill="#67e8f9" />
          <circle cx="14.4" cy="12" r="1.1" fill="#67e8f9" />
          <path d="M10.5 16.5h3" stroke="#a5b4fc" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'aegis_armor':
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M12 2.8L4.8 6v6.2c0 4.6 3.1 7.6 7.2 9 4.1-1.4 7.2-4.4 7.2-9V6L12 2.8Z" fill="rgba(139,92,246,0.28)" stroke="#c4b5fd" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M12 6.2v11.6M7.2 9.4h9.6M8.2 13.8l3.8 2.4 3.8-2.4" stroke="#67e8f9" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function ArcanaCrestSvg({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
      {/* Outer beveled crystal diamond */}
      <polygon
        points="24,2 44,24 24,46 4,24"
        fill="rgba(12, 22, 42, 0.92)"
        stroke="#7dd3fc"
        strokeWidth="2.2"
      />
      <polygon
        points="24,6.5 39.5,24 24,41.5 8.5,24"
        fill="rgba(56, 189, 248, 0.14)"
        stroke="rgba(224,242,254,0.65)"
        strokeWidth="1.1"
      />
      {/* Ornate 4-point star emblem */}
      <path
        d="M24 9l3.2 11.8L39 24l-11.8 3.2L24 39l-3.2-11.8L9 24l11.8-3.2L24 9Z"
        fill="rgba(186, 230, 253, 0.25)"
        stroke="#f0f9ff"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="24" r="3.4" fill="#38e8ff" />
    </svg>
  );
}

export function GestureDiagramSvg({
  spellId,
  color,
}: {
  spellId: SpellId;
  color: string;
}) {
  return (
    <svg viewBox="0 0 64 64" className="w-14 h-14 shrink-0" fill="none" aria-hidden="true">
      <polygon
        points="10,4 54,4 60,10 60,54 54,60 10,60 4,54 4,10"
        fill="rgba(10,16,32,0.8)"
        stroke={color}
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />
      {spellId === 'kon_fox' && (
        <>
          <path d="M23 50V33l-5-17" stroke="#f0f9ff" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M41 50V33l5-17" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M27 33l5-5 5 5-5 5-5-5Z" fill="rgba(255,77,109,0.35)" stroke="#67e8f9" strokeWidth="1.8" />
          <path d="M25 50h14" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
      {spellId === 'crimson_domain' && (
        <>
          <path d="M26 52V36c0-2 1.5-4 4-4h8c2.5 0 4 2 4 4v10c0 3-2 6-6 6H26Z" stroke={color} strokeWidth="2" />
          <path d="M31 32L37 14" stroke="#fff1f2" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M36 32L29 14" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
      {spellId === 'void_purple' && (
        <>
          <path d="M26 52V38l-6-8 6-6" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M38 52V34l-5-12-7 2" stroke="#f3e8ff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="24" r="5" fill="rgba(180,105,255,0.5)" stroke="#38bdf8" strokeWidth="1.5" />
          <circle cx="24" cy="24" r="2" fill="#ffffff" />
        </>
      )}
      {spellId === 'dimensional_cleave' && (
        <>
          <path d="M24 50L34 16M30 50L40 16" stroke="#f8fafc" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M16 40C24 28 36 22 48 20" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" strokeDasharray="3 3" />
        </>
      )}
      {spellId === 'spiral_wind' && (
        <>
          <path d="M22 48c0-6 2-10 10-10s10 4 10 10" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M18 39l3 5M26 33v6M32 31v7M38 33v6M46 39l-3 5" stroke="#e0f2fe" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="32" cy="21" r="7" stroke={color} strokeWidth="2" />
          <path d="M28 21a4 4 0 0 1 8 0 2 2 0 0 1-4 0" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {spellId === 'lightning_blade' && (
        <>
          <path d="M20 48c0-8 4-14 12-14s12 6 12 14" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <path d="M18 34l6-12M25 28l3-14M32 27v-14M39 28l-2-14M46 34l-6-12" stroke="#e0f7ff" strokeWidth="2" strokeLinecap="round" />
          <path d="M33 22l-4 7h4l-2 7" stroke="#38e8ff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {spellId === 'azure_wave' && (
        <>
          <path d="M22 48c-5-6-6-16-2-26" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M42 48c5-6 6-16 2-26" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="32" cy="34" r="6.5" fill="rgba(56,232,255,0.45)" stroke="#ffffff" strokeWidth="1.6" />
        </>
      )}
      {spellId === 'spirit_bomb' && (
        <>
          <path d="M18 48L14 26M46 48l4-22" stroke="#fef08a" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="32" cy="21" r="9" fill="rgba(251,191,36,0.35)" stroke="#67e8f9" strokeWidth="1.8" />
          <circle cx="32" cy="21" r="4" fill="#ffffff" />
        </>
      )}
      {spellId === 'great_fireball' && (
        <>
          <path d="M28 50V20M36 50V20" stroke="#fef08a" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="32" cy="22" r="9" stroke={color} strokeWidth="1.8" strokeDasharray="3 2" />
        </>
      )}
      {spellId === 'shadow_clones' && (
        <>
          <path d="M18 32h28M32 18v28" stroke="#67e8f9" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M18 32h28M32 18v28" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
      {spellId === 'shadow_hounds' && (
        <>
          <path d="M20 48c2-10 8-14 12-14s10 4 12 14" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M24 35l-4-12M40 35l4-12" stroke="#a5b4fc" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="32" cy="26" r="4" fill="#312e81" stroke="#67e8f9" strokeWidth="1.6" />
        </>
      )}
      {spellId === 'aegis_armor' && (
        <>
          <path d="M23 48c0-9 2-18 9-18s9 9 9 18" fill="rgba(167,139,250,0.3)" stroke="#e9d5ff" strokeWidth="2.2" />
          <path d="M22 36h20M22 41h20" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <path d="M32 12l11 5v7c0 6-5 10-11 12-6-2-11-6-11-12v-7l11-5Z" stroke="#67e8f9" strokeWidth="1.4" strokeOpacity="0.65" />
        </>
      )}
    </svg>
  );
}
