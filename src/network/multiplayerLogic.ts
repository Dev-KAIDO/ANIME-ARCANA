import type { WorldId } from '../types/game';

export type MultiplayerMode = 'duel' | 'coop';
export type MultiplayerRole = 'host' | 'guest';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_PREFIX = 'anime-arcana-v1-';

export function generateRoomCode(rand: () => number = Math.random): string {
  let out = '';
  for (let i = 0; i < 6; i++) {
    const idx = Math.floor(rand() * CODE_ALPHABET.length) % CODE_ALPHABET.length;
    out += CODE_ALPHABET[idx];
  }
  return out;
}

export function sanitizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

export function buildPeerId(roomCode: string): string {
  const clean = sanitizeRoomCode(roomCode);
  return `${PEER_PREFIX}${clean.toLowerCase()}`;
}

export function buildInviteUrl(
  origin: string,
  pathname: string,
  roomCode: string,
  mode: MultiplayerMode,
  worldId: WorldId,
): string {
  const url = new URL(pathname || '/', origin);
  url.searchParams.set('room', sanitizeRoomCode(roomCode));
  url.searchParams.set('mp', mode);
  url.searchParams.set('world', worldId);
  return url.toString();
}

export function computeSpellPvpDamage(
  rawSpellDamage: number,
  targetAegisActive: boolean,
  attackerDomainActive: boolean,
): { damage: number; parried: boolean } {
  if (targetAegisActive) {
    return { damage: 0, parried: true };
  }
  const scaled = Math.max(8, Math.round(rawSpellDamage * 0.16));
  const boosted = attackerDomainActive ? Math.round(scaled * 1.2) : scaled;
  return { damage: Math.min(34, boosted), parried: false };
}

export function computeDuelRoundOutcome(
  myHp: number,
  peerHp: number,
  myWins: number,
  peerWins: number,
  winsNeeded = 2,
): {
  roundEnded: boolean;
  roundWinner: 'me' | 'peer' | 'draw' | null;
  matchWinner: 'me' | 'peer' | null;
  nextMyWins: number;
  nextPeerWins: number;
} {
  if (myHp > 0 && peerHp > 0) {
    return {
      roundEnded: false,
      roundWinner: null,
      matchWinner: null,
      nextMyWins: myWins,
      nextPeerWins: peerWins,
    };
  }
  let roundWinner: 'me' | 'peer' | 'draw' = 'draw';
  let nextMyWins = myWins;
  let nextPeerWins = peerWins;
  if (myHp <= 0 && peerHp > 0) {
    roundWinner = 'peer';
    nextPeerWins += 1;
  } else if (peerHp <= 0 && myHp > 0) {
    roundWinner = 'me';
    nextMyWins += 1;
  }
  const matchWinner: 'me' | 'peer' | null =
    nextMyWins >= winsNeeded ? 'me' : nextPeerWins >= winsNeeded ? 'peer' : null;
  return {
    roundEnded: true,
    roundWinner,
    matchWinner,
    nextMyWins,
    nextPeerWins,
  };
}

export function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export function interpolateTransform(
  current: { x: number; y: number; z: number; yaw: number },
  target: { x: number; y: number; z: number; yaw: number },
  alpha: number,
): { x: number; y: number; z: number; yaw: number } {
  const clamped = Math.max(0, Math.min(1, alpha));
  return {
    x: current.x + (target.x - current.x) * clamped,
    y: current.y + (target.y - current.y) * clamped,
    z: current.z + (target.z - current.z) * clamped,
    yaw: lerpAngle(current.yaw, target.yaw, clamped),
  };
}

export function shouldAcceptMessageSeq(lastSeq: number, nextSeq: number): boolean {
  return Number.isFinite(nextSeq) && nextSeq > lastSeq;
}
