import type { SpellId, WorldId } from '../types/game';

/**
 * Procedural Web Audio API synthesizer for ANIME ARCANA.
 * Zero external audio assets — covers all 12 anime abilities, foley, glass shatter,
 * and per-world ambient soundscapes with independent SFX / Music mix buses.
 */
export class AudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private chargeOsc: OscillatorNode | null = null;
  private chargeGain: GainNode | null = null;
  private ambientTimer = 0;
  private ambientWorld: WorldId = 'meadow';
  private ambientEnabled = true;
  private sfxVolume = 0.85;
  private musicVolume = 0.45;
  private ambientStep = 0;
  private muted = false;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.ambientEnabled ? this.musicVolume * 0.5 : 0;
      this.musicGain.connect(this.masterGain);

      this.buildNoiseBuffer();
      this.startAmbientLoop();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMix(sfxVolume: number, musicVolume: number, musicEnabled: boolean): void {
    this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
    this.musicVolume = Math.max(0, Math.min(1, musicVolume));
    this.ambientEnabled = musicEnabled;
    if (this.ctx) {
      if (this.sfxGain) {
        this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.04);
      }
      if (this.musicGain) {
        this.musicGain.gain.setTargetAtTime(
          musicEnabled ? this.musicVolume * 0.5 : 0,
          this.ctx.currentTime,
          0.12,
        );
      }
    }
  }

  public setAmbientWorld(worldId: WorldId): void {
    this.ambientWorld = worldId;
    this.ambientStep = 0;
  }

  private startAmbientLoop(): void {
    if (typeof window === 'undefined') return;
    window.clearInterval(this.ambientTimer);
    this.ambientTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.muted || !this.ambientEnabled) return;
      if (this.ctx.state !== 'running') return;
      this.playAmbientPulse();
    }, 2600);
  }

  private playAmbientPulse(): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const step = this.ambientStep++;

    if (this.ambientWorld === 'meadow') {
      // Serene pentatonic breeze chimes (F4, G4, A4, C5, D5)
      const notes = [349.23, 392.0, 440.0, 523.25, 587.33];
      const freq = notes[step % notes.length];
      this.playPadTone(freq * 0.5, 'sine', 2.9, 0.085, now);
      if (step % 2 === 0) {
        this.playPadTone(freq, 'triangle', 1.8, 0.055, now + 0.12);
      }
    } else if (this.ambientWorld === 'shibuya') {
      // Nostalgic twilight lo-fi Dm7 <-> Am7 warm pad + subtle rain bed
      const roots = step % 2 === 0 ? [146.83, 220.0, 261.63] : [110.0, 164.81, 246.94];
      for (const f of roots) {
        this.playPadTone(f, 'triangle', 2.8, 0.048, now);
      }
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1800;
        bp.Q.value = 0.7;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.025, now + 0.4);
        g.gain.linearRampToValueAtTime(0.001, now + 1.45);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.musicGain);
        src.start(now);
        src.stop(now + 1.5);
      }
    } else {
      // Celestial Peaks: ethereal fifths choir pad + soft temple bell
      const chord = step % 2 === 0 ? [261.63, 392.0] : [293.66, 440.0];
      for (const f of chord) {
        this.playPadTone(f, 'sine', 3.2, 0.06, now);
      }
      if (step % 3 === 0) {
        this.playPadTone(783.99, 'sine', 2.4, 0.045, now + 0.25);
      }
    }
  }

  private playPadTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    peak: number,
    startTime: number,
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1150;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    g.gain.setValueAtTime(0.0008, startTime);
    g.gain.linearRampToValueAtTime(peak, startTime + duration * 0.28);
    g.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.musicGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.04);
    }
    if (muted) this.stopCharge();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private buildNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.5;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  public startCharge(spellId: SpellId): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    this.stopCharge();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    if (spellId === 'crimson_domain' || spellId === 'kon_fox') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(72, now);
      osc.frequency.exponentialRampToValueAtTime(125, now + 0.5);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(380, now);
    } else if (spellId === 'void_purple' || spellId === 'shadow_hounds') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.65);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(600, now);
    } else if (spellId === 'spirit_bomb' || spellId === 'great_fireball') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.65);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1100, now);
    } else if (spellId === 'azure_wave' || spellId === 'lightning_blade') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.55);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1500, now);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.35);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, now);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.14);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain ?? this.masterGain);
    osc.start(now);

    this.chargeOsc = osc;
    this.chargeGain = gain;
  }

  public stopCharge(): void {
    if (this.chargeOsc && this.chargeGain && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        this.chargeGain.gain.cancelScheduledValues(now);
        this.chargeGain.gain.setTargetAtTime(0.0001, now, 0.03);
        this.chargeOsc.stop(now + 0.08);
      } catch {
        // oscillator already stopped
      }
    }
    this.chargeOsc = null;
    this.chargeGain = null;
  }

  public playSpellCast(spellId: SpellId): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    this.stopCharge();
    const now = this.ctx.currentTime;

    if (spellId === 'kon_fox') {
      // Deep portal rip + spirit fox roar/growl + chomp snap at +0.62s
      const roar = this.ctx.createOscillator();
      const rg = this.ctx.createGain();
      const lp = this.ctx.createBiquadFilter();
      roar.type = 'sawtooth';
      roar.frequency.setValueAtTime(165, now);
      roar.frequency.exponentialRampToValueAtTime(68, now + 0.65);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(980, now);
      lp.frequency.exponentialRampToValueAtTime(220, now + 0.65);
      rg.gain.setValueAtTime(0.02, now);
      rg.gain.exponentialRampToValueAtTime(0.42, now + 0.08);
      rg.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      roar.connect(lp);
      lp.connect(rg);
      rg.connect(this.masterGain);
      roar.start(now);
      roar.stop(now + 0.75);
      this.playNoiseBurst(0.45, 780, 0.34);
      this.playSlash(0.58);
      return;
    }

    if (spellId === 'crimson_domain') {
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(140, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 0.85);
      subGain.gain.setValueAtTime(0.65, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
      sub.connect(subGain);
      subGain.connect(this.masterGain);
      sub.start(now);
      sub.stop(now + 1.15);
      this.playSlash(0.05);
      this.playSlash(0.22);
      this.playSlash(0.42);
      return;
    }

    if (spellId === 'void_purple') {
      const boom = this.ctx.createOscillator();
      const boomGain = this.ctx.createGain();
      boom.type = 'sawtooth';
      boom.frequency.setValueAtTime(220, now);
      boom.frequency.exponentialRampToValueAtTime(42, now + 0.65);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, now);
      lp.frequency.exponentialRampToValueAtTime(160, now + 0.65);
      boomGain.gain.setValueAtTime(0.45, now);
      boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      boom.connect(lp);
      lp.connect(boomGain);
      boomGain.connect(this.masterGain);
      boom.start(now);
      boom.stop(now + 0.72);
      this.playNoiseBurst(0.28, 1200, 0.25);
      return;
    }

    if (spellId === 'dimensional_cleave') {
      this.playSlash(0);
      this.playSlash(0.06);
      this.playNoiseBurst(0.22, 3100, 0.28);
      return;
    }

    if (spellId === 'lightning_blade') {
      // High-voltage electric crackle + piercing chirp
      for (let i = 0; i < 4; i++) {
        this.playNoiseBurst(0.09, 3400 + i * 600, 0.22);
      }
      const zap = this.ctx.createOscillator();
      const zg = this.ctx.createGain();
      zap.type = 'square';
      zap.frequency.setValueAtTime(920, now);
      zap.frequency.exponentialRampToValueAtTime(180, now + 0.26);
      zg.gain.setValueAtTime(0.2, now);
      zg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      zap.connect(zg);
      zg.connect(this.masterGain);
      zap.start(now);
      zap.stop(now + 0.3);
      return;
    }

    if (spellId === 'azure_wave') {
      const beam = this.ctx.createOscillator();
      const beamGain = this.ctx.createGain();
      beam.type = 'sawtooth';
      beam.frequency.setValueAtTime(160, now);
      beam.frequency.linearRampToValueAtTime(135, now + 0.9);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(720, now);
      bp.Q.value = 1.8;
      beamGain.gain.setValueAtTime(0.01, now);
      beamGain.gain.exponentialRampToValueAtTime(0.4, now + 0.08);
      beamGain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
      beam.connect(bp);
      bp.connect(beamGain);
      beamGain.connect(this.masterGain);
      beam.start(now);
      beam.stop(now + 1.08);
      this.playNoiseBurst(0.95, 1900, 0.22);
      return;
    }

    if (spellId === 'spirit_bomb') {
      const sun = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sun.type = 'sine';
      sun.frequency.setValueAtTime(220, now);
      sun.frequency.exponentialRampToValueAtTime(88, now + 0.9);
      sg.gain.setValueAtTime(0.48, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      sun.connect(sg);
      sg.connect(this.masterGain);
      sun.start(now);
      sun.stop(now + 0.98);
      this.playNoiseBurst(0.65, 900, 0.28);
      return;
    }

    if (spellId === 'great_fireball') {
      this.playNoiseBurst(0.55, 620, 0.36);
      const f = this.ctx.createOscillator();
      const fg = this.ctx.createGain();
      f.type = 'sawtooth';
      f.frequency.setValueAtTime(180, now);
      f.frequency.exponentialRampToValueAtTime(55, now + 0.42);
      fg.gain.setValueAtTime(0.24, now);
      fg.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      f.connect(fg);
      fg.connect(this.masterGain);
      f.start(now);
      f.stop(now + 0.46);
      return;
    }

    if (spellId === 'shadow_clones') {
      this.playNoiseBurst(0.32, 1100, 0.34);
      return;
    }

    if (spellId === 'shadow_hounds') {
      this.playNoiseBurst(0.28, 860, 0.26);
      const howl = this.ctx.createOscillator();
      const hg = this.ctx.createGain();
      howl.type = 'triangle';
      howl.frequency.setValueAtTime(240, now);
      howl.frequency.exponentialRampToValueAtTime(420, now + 0.2);
      howl.frequency.exponentialRampToValueAtTime(160, now + 0.48);
      hg.gain.setValueAtTime(0.2, now);
      hg.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      howl.connect(hg);
      hg.connect(this.masterGain);
      howl.start(now);
      howl.stop(now + 0.52);
      return;
    }

    if (spellId === 'aegis_armor') {
      // Crystalline harmonic barrier chord
      [330, 495, 660].forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.04);
        g.gain.setValueAtTime(0.001, now + idx * 0.04);
        g.gain.exponentialRampToValueAtTime(0.16, now + idx * 0.04 + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.8);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(now + idx * 0.04);
        osc.stop(now + idx * 0.04 + 0.82);
      });
      return;
    }

    // spiral_wind
    this.playNoiseBurst(0.32, 1600, 0.3);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.32);
    g.gain.setValueAtTime(0.25, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playSlash(delaySec = 0): void {
    if (this.muted || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime + delaySec;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2800 + Math.random() * 900, now);
    filter.frequency.exponentialRampToValueAtTime(600, now + 0.14);
    filter.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.28, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.18);
  }

  public playImpactBoom(intensity = 1): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const clamped = Math.min(1.4, Math.max(0.3, intensity));

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115 * clamped, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.45);
    g.gain.setValueAtTime(0.45 * clamped, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.52);

    this.playNoiseBurst(0.35, 520, 0.34 * clamped);
    if (clamped >= 0.8) this.playGlassShatter();
  }

  public playGlassShatter(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const bus = this.sfxGain ?? this.masterGain;
    [2200, 3150, 4280].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      const t = now + i * 0.028;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + 0.14);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  public playJump(isDouble = false): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = isDouble ? 300 : 190;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.9, now + 0.14);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain ?? this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playDash(): void {
    this.playNoiseBurst(0.18, 1300, 0.2);
  }

  public playParry(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const bus = this.sfxGain ?? this.masterGain;
    [660, 990, 1320].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.025);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + i * 0.025 + 0.22);
      g.gain.setValueAtTime(0.001, now + i * 0.025);
      g.gain.exponentialRampToValueAtTime(0.24, now + i * 0.025 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.025 + 0.34);
      osc.connect(g);
      g.connect(bus);
      osc.start(now + i * 0.025);
      osc.stop(now + i * 0.025 + 0.36);
    });
  }

  public playPlayerHit(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.24);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.sfxGain ?? this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
    this.playNoiseBurst(0.16, 420, 0.25);
  }

  public playBossAttack(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.36);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(this.sfxGain ?? this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playBossPhase2(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(95, now);
    sub.frequency.exponentialRampToValueAtTime(280, now + 0.5);
    sub.frequency.exponentialRampToValueAtTime(48, now + 1.05);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(640, now);
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    sub.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain ?? this.masterGain);
    sub.start(now);
    sub.stop(now + 1.12);
    this.playNoiseBurst(0.75, 920, 0.3);
  }

  public playVictory(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const bus = this.sfxGain ?? this.masterGain;
    [392, 523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.1;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.24, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.76);
    });
  }

  private playNoiseBurst(duration: number, freq: number, peak: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.25), now + duration);
    filter.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain ?? this.masterGain);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  public dispose(): void {
    window.clearInterval(this.ambientTimer);
    this.stopCharge();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
