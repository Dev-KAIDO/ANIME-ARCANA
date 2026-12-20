import Peer, { type DataConnection } from 'peerjs';
import type { MultiplayerStatus, SpellId, WorldId } from '../types/game';
import {
  buildPeerId,
  generateRoomCode,
  sanitizeRoomCode,
  shouldAcceptMessageSeq,
  type MultiplayerMode,
  type MultiplayerRole,
} from './multiplayerLogic';

export interface NetStatePayload {
  type: 'state';
  seq: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  spellId: SpellId;
  charging: number;
  aegis: boolean;
  wallRunning: boolean;
}

export type NetMessage =
  | {
      type: 'hello';
      name: string;
      mode: MultiplayerMode;
      worldId: WorldId;
    }
  | NetStatePayload
  | {
      type: 'spell';
      seq: number;
      spellId: SpellId;
      ox: number;
      oy: number;
      oz: number;
      dx: number;
      dy: number;
      dz: number;
    }
  | {
      type: 'pillar_hit';
      seq: number;
      ox: number;
      oy: number;
      oz: number;
      radius: number;
      damage: number;
      accentHex: number;
    }
  | {
      type: 'duel_hit';
      seq: number;
      damage: number;
      spellId: SpellId;
    }
  | {
      type: 'duel_parry';
      seq: number;
    }
  | {
      type: 'boss_dmg';
      seq: number;
      ox: number;
      oy: number;
      oz: number;
      radius: number;
      damage: number;
    }
  | {
      type: 'boss_sync';
      seq: number;
      hp: number;
      maxHp: number;
      phase: 1 | 2;
      alive: boolean;
      x: number;
      y: number;
      z: number;
    }
  | {
      type: 'round_sync';
      seq: number;
      hostWins: number;
      guestWins: number;
      roundNumber: number;
      matchWinner: 'host' | 'guest' | null;
      resetRound: boolean;
    }
  | {
      type: 'world_sync';
      worldId: WorldId;
      mode: MultiplayerMode;
    }
  | {
      type: 'destruct_sync';
      seq: number;
      worldId: WorldId;
      destroyedIds: string[];
    }
  | {
      type: 'rematch';
    }
  | {
      type: 'ping';
      t: number;
    }
  | {
      type: 'pong';
      t: number;
    };

export interface PeerMultiplayerCallbacks {
  onStatusChange: (status: MultiplayerStatus, error: string | null) => void;
  onPeerConnected: (role: MultiplayerRole) => void;
  onPeerDisconnected: () => void;
  onMessage: (msg: NetMessage) => void;
  onRttUpdate: (rttMs: number) => void;
}

const PEER_ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

export class PeerMultiplayer {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private callbacks: PeerMultiplayerCallbacks;
  private role: MultiplayerRole | null = null;
  private mode: MultiplayerMode = 'duel';
  private roomCode = '';
  private status: MultiplayerStatus = 'offline';
  private sendSeq = 1;
  private lastRecvSeq = 0;
  private lastStateSeq = 0;
  private pingTimer = 0;
  private connectTimeout = 0;

  constructor(callbacks: PeerMultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  public getStatus(): MultiplayerStatus {
    return this.status;
  }

  public getRole(): MultiplayerRole | null {
    return this.role;
  }

  public getMode(): MultiplayerMode {
    return this.mode;
  }

  public getRoomCode(): string {
    return this.roomCode;
  }

  public isConnected(): boolean {
    return this.conn !== null && this.conn.open && this.status === 'connected';
  }

  private setStatus(status: MultiplayerStatus, error: string | null = null): void {
    this.status = status;
    this.callbacks.onStatusChange(status, error);
  }

  public createRoom(mode: MultiplayerMode, worldId: WorldId): string {
    this.disconnect();
    this.role = 'host';
    this.mode = mode;
    this.roomCode = generateRoomCode();
    this.setStatus('creating', null);

    const peer = new Peer(buildPeerId(this.roomCode), {
      debug: 0,
      config: PEER_ICE_CONFIG,
    });
    this.peer = peer;

    peer.on('open', () => {
      if (this.peer !== peer) return;
      this.setStatus('waiting', null);
    });

    peer.on('connection', (incoming) => {
      if (this.peer !== peer) {
        incoming.close();
        return;
      }
      if (this.conn && this.conn.open) {
        incoming.close();
        return;
      }
      this.attachConnection(incoming, worldId);
    });

    peer.on('error', (err) => {
      if (this.peer !== peer) return;
      const msg =
        err.type === 'unavailable-id'
          ? 'Room code taken. Try creating again.'
          : err.type === 'network'
            ? 'Network unavailable for WebRTC signaling.'
            : 'Connection error. Please retry.';
      this.setStatus('error', msg);
    });

    return this.roomCode;
  }

  public joinRoom(rawCode: string, mode: MultiplayerMode, worldId: WorldId): void {
    const code = sanitizeRoomCode(rawCode);
    if (code.length < 4) {
      this.setStatus('error', 'Enter a valid 6-character room code.');
      return;
    }

    this.disconnect();
    this.role = 'guest';
    this.mode = mode;
    this.roomCode = code;
    this.setStatus('connecting', null);

    const peer = new Peer({
      debug: 0,
      config: PEER_ICE_CONFIG,
    });
    this.peer = peer;

    this.connectTimeout = window.setTimeout(() => {
      if (this.status === 'connecting') {
        this.disconnect();
        this.setStatus('error', 'Room not found or host offline.');
      }
    }, 12000);

    peer.on('open', () => {
      if (this.peer !== peer) return;
      const conn = peer.connect(buildPeerId(code), {
        reliable: true,
      });
      this.attachConnection(conn, worldId);
    });

    peer.on('error', (err) => {
      if (this.peer !== peer) return;
      window.clearTimeout(this.connectTimeout);
      const msg =
        err.type === 'peer-unavailable'
          ? `Room ${code} was not found.`
          : 'Could not reach room host.';
      this.setStatus('error', msg);
    });
  }

  private attachConnection(conn: DataConnection, worldId: WorldId): void {
    this.conn = conn;
    this.lastRecvSeq = 0;
    this.lastStateSeq = 0;

    conn.on('open', () => {
      if (this.conn !== conn) return;
      window.clearTimeout(this.connectTimeout);
      this.setStatus('connected', null);
      this.sendRaw({
        type: 'hello',
        name: this.role === 'host' ? 'Host' : 'Rival',
        mode: this.mode,
        worldId,
      });
      if (this.role) {
        this.callbacks.onPeerConnected(this.role);
      }
      window.clearInterval(this.pingTimer);
      this.pingTimer = window.setInterval(() => {
        if (this.conn?.open) {
          this.sendRaw({ type: 'ping', t: performance.now() });
        }
      }, 2500);
    });

    conn.on('data', (raw) => {
      if (!raw || typeof raw !== 'object') return;
      const msg = raw as NetMessage;
      if (msg.type === 'ping') {
        this.sendRaw({ type: 'pong', t: msg.t });
        return;
      }
      if (msg.type === 'pong') {
        const rtt = Math.max(1, Math.round(performance.now() - msg.t));
        this.callbacks.onRttUpdate(rtt);
        return;
      }
      if (msg.type === 'state') {
        if (!shouldAcceptMessageSeq(this.lastStateSeq, msg.seq)) return;
        this.lastStateSeq = msg.seq;
      } else if ('seq' in msg && typeof msg.seq === 'number') {
        if (!shouldAcceptMessageSeq(this.lastRecvSeq, msg.seq)) return;
        this.lastRecvSeq = msg.seq;
      }
      this.callbacks.onMessage(msg);
    });

    conn.on('close', () => {
      if (this.conn !== conn) return;
      this.conn = null;
      window.clearInterval(this.pingTimer);
      this.callbacks.onPeerDisconnected();
      if (this.status === 'connected') {
        this.setStatus('waiting', 'Peer disconnected.');
      }
    });

    conn.on('error', () => {
      if (this.conn !== conn) return;
      window.clearTimeout(this.connectTimeout);
      this.setStatus('error', 'Data channel error.');
    });
  }

  public nextSeq(): number {
    this.sendSeq += 1;
    return this.sendSeq;
  }

  public send(msg: NetMessage): void {
    if (!this.isConnected()) return;
    this.sendRaw(msg);
  }

  private sendRaw(msg: NetMessage): void {
    try {
      if (this.conn?.open) {
        this.conn.send(msg);
      }
    } catch {
      // Ignore transient send failures during teardown
    }
  }

  public disconnect(): void {
    window.clearTimeout(this.connectTimeout);
    window.clearInterval(this.pingTimer);
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // noop
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // noop
      }
      this.peer = null;
    }
    this.role = null;
    this.roomCode = '';
    this.lastRecvSeq = 0;
    this.lastStateSeq = 0;
    this.setStatus('offline', null);
  }
}
