import { GamePhase } from './types';
import { SkinId } from './skins';

export const BGM_SRC =
  '/assets/aistudio/RedMountain_-_Green_and_Orange__Love__Money__RocknRoll_OST__8e5d1f29.mp3';
const BGM_VOLUME_PLAYING = 0.3;
const BGM_VOLUME_VICTORY = 0.16;

interface MaterialVoice {
  slideFreq: number;
  slideEndFreq: number;
  slideQ: number;
  slideVol: number;
  snapNoiseFreq: number;
  snapNoiseQ: number;
  snapNoiseVol: number;
  bodyOscType: OscillatorType;
  bodyStartHz: number;
  bodyEndHz: number;
  bodyVol: number;
  /** Optional delicate overtone ping (glass / metallic) */
  pingHz: number;
  pingVol: number;
  pingDecay: number;
  tickFreq: number;
  tickQ: number;
  tickVol: number;
}

const SKIN_VOICES: Record<SkinId, MaterialVoice> = {
  classic: {
    slideFreq: 1150,
    slideEndFreq: 1680,
    slideQ: 1.8,
    slideVol: 0.08,
    snapNoiseFreq: 1850,
    snapNoiseQ: 3.1,
    snapNoiseVol: 0.16,
    bodyOscType: 'triangle',
    bodyStartHz: 320,
    bodyEndHz: 112,
    bodyVol: 0.11,
    pingHz: 0,
    pingVol: 0,
    pingDecay: 0.04,
    tickFreq: 1950,
    tickQ: 3.8,
    tickVol: 0.06,
  },
  pastel: {
    slideFreq: 980,
    slideEndFreq: 1450,
    slideQ: 1.7,
    slideVol: 0.07,
    snapNoiseFreq: 1580,
    snapNoiseQ: 2.8,
    snapNoiseVol: 0.14,
    bodyOscType: 'triangle',
    bodyStartHz: 290,
    bodyEndHz: 105,
    bodyVol: 0.1,
    pingHz: 0,
    pingVol: 0,
    pingDecay: 0.04,
    tickFreq: 1700,
    tickQ: 3.5,
    tickVol: 0.055,
  },
  stickerless: {
    slideFreq: 1220,
    slideEndFreq: 1780,
    slideQ: 2.0,
    slideVol: 0.078,
    snapNoiseFreq: 2050,
    snapNoiseQ: 3.4,
    snapNoiseVol: 0.155,
    bodyOscType: 'triangle',
    bodyStartHz: 345,
    bodyEndHz: 118,
    bodyVol: 0.1,
    pingHz: 0,
    pingVol: 0,
    pingDecay: 0.04,
    tickFreq: 2150,
    tickQ: 4.0,
    tickVol: 0.058,
  },
  carbon: {
    slideFreq: 1650,
    slideEndFreq: 2350,
    slideQ: 2.3,
    slideVol: 0.088,
    snapNoiseFreq: 2550,
    snapNoiseQ: 3.8,
    snapNoiseVol: 0.165,
    bodyOscType: 'triangle',
    bodyStartHz: 390,
    bodyEndHz: 135,
    bodyVol: 0.095,
    pingHz: 980,
    pingVol: 0.022,
    pingDecay: 0.04,
    tickFreq: 2700,
    tickQ: 4.5,
    tickVol: 0.064,
  },
  wood: {
    slideFreq: 680,
    slideEndFreq: 960,
    slideQ: 1.5,
    slideVol: 0.09,
    snapNoiseFreq: 920,
    snapNoiseQ: 2.1,
    snapNoiseVol: 0.135,
    bodyOscType: 'sine',
    bodyStartHz: 215,
    bodyEndHz: 86,
    bodyVol: 0.17,
    pingHz: 460,
    pingVol: 0.045,
    pingDecay: 0.055,
    tickFreq: 860,
    tickQ: 2.8,
    tickVol: 0.065,
  },
  metallic: {
    slideFreq: 2150,
    slideEndFreq: 3100,
    slideQ: 2.8,
    slideVol: 0.072,
    snapNoiseFreq: 3200,
    snapNoiseQ: 4.2,
    snapNoiseVol: 0.145,
    bodyOscType: 'triangle',
    bodyStartHz: 420,
    bodyEndHz: 165,
    bodyVol: 0.09,
    pingHz: 1760,
    pingVol: 0.042,
    pingDecay: 0.085,
    tickFreq: 3400,
    tickQ: 5.5,
    tickVol: 0.052,
  },
  glass: {
    slideFreq: 2650,
    slideEndFreq: 3900,
    slideQ: 3.1,
    slideVol: 0.055,
    snapNoiseFreq: 3600,
    snapNoiseQ: 4.6,
    snapNoiseVol: 0.11,
    bodyOscType: 'sine',
    bodyStartHz: 680,
    bodyEndHz: 340,
    bodyVol: 0.055,
    pingHz: 2480,
    pingVol: 0.05,
    pingDecay: 0.13,
    tickFreq: 4200,
    tickQ: 6.2,
    tickVol: 0.048,
  },
  neon: {
    slideFreq: 1850,
    slideEndFreq: 2850,
    slideQ: 2.9,
    slideVol: 0.072,
    snapNoiseFreq: 2650,
    snapNoiseQ: 3.9,
    snapNoiseVol: 0.14,
    bodyOscType: 'sine',
    bodyStartHz: 520,
    bodyEndHz: 180,
    bodyVol: 0.085,
    pingHz: 1320,
    pingVol: 0.036,
    pingDecay: 0.075,
    tickFreq: 3100,
    tickQ: 5.0,
    tickVol: 0.056,
  },
};

export type SnapWeight = 'turn' | 'undo' | 'hint' | 'scramble' | 'cancel';

/**
 * Procedural Web Audio synthesizer for material-aware Rubik's cube movement foley
 * (drag ticks, slice friction slides, magnetic detent snaps) + looped background music.
 */
export class CubeAudio {
  private ctx: AudioContext | null = null;
  private shortNoise: AudioBuffer | null = null;
  private slideNoise: AudioBuffer | null = null;
  private bgm: HTMLAudioElement | null = null;
  private bgmActive = false;
  private bgmPendingUnlock = false;
  private _muted = false;
  private skinId: SkinId = 'classic';
  private lastTickMs = 0;
  private lastSlideMs = 0;
  private unlockHandler: (() => void) | null = null;

  constructor(muted = false) {
    this._muted = muted;
    this.initBgm();
  }

  public get muted(): boolean {
    return this._muted;
  }

  public set muted(value: boolean) {
    this._muted = value;
    if (this.bgm) {
      this.bgm.muted = value;
      if (value) {
        this.bgm.pause();
      } else if (this.bgmActive) {
        this.tryPlayBgm();
      }
    }
  }

  public setSkin(skinId: SkinId): void {
    this.skinId = skinId;
  }

  private initBgm(): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    const audio = document.createElement('audio');
    audio.src = BGM_SRC;
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = BGM_VOLUME_PLAYING;
    audio.muted = this._muted;
    audio.hidden = true;
    audio.setAttribute('aria-hidden', 'true');
    audio.dataset.testid = 'bgm-audio';
    document.body.appendChild(audio);
    this.bgm = audio;

    this.unlockHandler = () => {
      if (this.bgmPendingUnlock && this.bgmActive && !this._muted) {
        this.tryPlayBgm();
      }
      if (!this._muted && this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', this.unlockHandler, { passive: true });
    window.addEventListener('keydown', this.unlockHandler, { passive: true });
  }

  private tryPlayBgm(): void {
    if (!this.bgm || this._muted || !this.bgmActive) return;
    const playPromise = this.bgm.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          this.bgmPendingUnlock = false;
        })
        .catch(() => {
          this.bgmPendingUnlock = true;
        });
    }
  }

  /** Syncs looped background music playback and volume with the current game phase. */
  public setPhase(phase: GamePhase): void {
    const shouldPlay = phase === 'playing' || phase === 'gameover';
    this.bgmActive = shouldPlay;
    if (!this.bgm) return;

    this.bgm.volume = phase === 'gameover' ? BGM_VOLUME_VICTORY : BGM_VOLUME_PLAYING;

    if (!shouldPlay) {
      this.bgmPendingUnlock = false;
      this.bgm.pause();
      return;
    }

    if (!this._muted) {
      this.tryPlayBgm();
    }
  }

  private ensureContext(): AudioContext | null {
    if (this._muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.shortNoise && this.ctx) {
      const length = Math.floor(this.ctx.sampleRate * 0.085);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.22));
      }
      this.shortNoise = buffer;
    }
    if (!this.slideNoise && this.ctx) {
      // Smooth filtered pink-ish friction noise buffer for continuous gliding turns
      const length = Math.floor(this.ctx.sampleRate * 0.45);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = last * 0.58 + white * 0.42;
        data[i] = last * 1.45;
      }
      this.slideNoise = buffer;
    }
    return this.ctx;
  }

  /** Smooth frictional glide played as a face begins rotating. */
  public playSlide(durationSec: number, weight: SnapWeight = 'turn'): void {
    const nowMs = performance.now();
    if (weight === 'scramble' && nowMs - this.lastSlideMs < 48) return;
    this.lastSlideMs = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.slideNoise) return;

    const voice = SKIN_VOICES[this.skinId];
    const now = ctx.currentTime;
    const dur = Math.max(0.055, Math.min(0.32, durationSec * 0.92));
    const jitter = 0.92 + Math.random() * 0.16;

    const src = ctx.createBufferSource();
    src.buffer = this.slideNoise;
    src.loop = false;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(voice.slideFreq * jitter, now);
    filter.frequency.exponentialRampToValueAtTime(voice.slideEndFreq * jitter, now + dur * 0.55);
    filter.frequency.exponentialRampToValueAtTime(voice.slideFreq * 0.88 * jitter, now + dur);
    filter.Q.setValueAtTime(voice.slideQ, now);

    const scale =
      weight === 'scramble' ? 0.55 : weight === 'cancel' ? 0.5 : weight === 'undo' ? 0.82 : 1.0;
    const peak = voice.slideVol * scale;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + dur * 0.28);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, Math.random() * 0.1);
    src.stop(now + dur + 0.02);
  }

  /** Soft magnetic detent release when a pointer drag locks onto a slice axis. */
  public playDragEngage(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.shortNoise) return;

    const voice = SKIN_VOICES[this.skinId];
    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    const src = ctx.createBufferSource();
    src.buffer = this.shortNoise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(voice.tickFreq * 0.82 * jitter, now);
    filter.Q.setValueAtTime(voice.tickQ, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(voice.tickVol * 0.85, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.04);
  }

  /** Velocity-scaled mechanical ratchet tick emitted as the player drags a layer. */
  public playDragTick(speed01: number, crossedThreshold = false): void {
    const nowMs = performance.now();
    if (!crossedThreshold && nowMs - this.lastTickMs < 34) return;
    this.lastTickMs = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.shortNoise) return;

    const voice = SKIN_VOICES[this.skinId];
    const now = ctx.currentTime;
    const jitter = 0.9 + Math.random() * 0.2;
    const energy = 0.55 + Math.min(1, Math.max(0, speed01)) * 0.65;

    const src = ctx.createBufferSource();
    src.buffer = this.shortNoise;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(
      voice.tickFreq * (crossedThreshold ? 1.24 : 1.0) * jitter,
      now,
    );
    filter.Q.setValueAtTime(voice.tickQ, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(voice.tickVol * energy * (crossedThreshold ? 1.45 : 1.0), now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + (crossedThreshold ? 0.042 : 0.026));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.05);

    if (crossedThreshold && voice.pingHz > 0) {
      const ping = ctx.createOscillator();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(voice.pingHz * 1.15 * jitter, now);
      const pGain = ctx.createGain();
      pGain.gain.setValueAtTime(voice.pingVol * 0.45, now);
      pGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.05);
      ping.connect(pGain);
      pGain.connect(ctx.destination);
      ping.start(now);
      ping.stop(now + 0.055);
    }
  }

  /** Crisp material-aware detent snap played when a face finishes aligning. */
  public playSnap(weight: SnapWeight = 'turn'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.shortNoise) return;

    const voice = SKIN_VOICES[this.skinId];
    const now = ctx.currentTime;
    const pitchJitter = 0.92 + Math.random() * 0.16;
    const volScale =
      weight === 'scramble'
        ? 0.48
        : weight === 'cancel'
          ? 0.52
          : weight === 'undo'
            ? 0.85
            : 1.0;

    // 1. Mechanical material friction click (bandpass filtered noise burst)
    const noise = ctx.createBufferSource();
    noise.buffer = this.shortNoise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const freqShift = weight === 'undo' ? 0.86 : weight === 'scramble' ? 1.12 : 1.0;
    filter.frequency.setValueAtTime(voice.snapNoiseFreq * freqShift * pitchJitter, now);
    filter.Q.setValueAtTime(voice.snapNoiseQ, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(voice.snapNoiseVol * volScale, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.058);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);

    // 2. Magnetic detent body thud / resonance
    const osc = ctx.createOscillator();
    osc.type = voice.bodyOscType;
    const startHz = voice.bodyStartHz * freqShift * pitchJitter;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(voice.bodyEndHz * pitchJitter, now + 0.05);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(voice.bodyVol * volScale, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.056);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);

    // 3. Characteristic material overtone (glass crystal clink, metal ping, woody knock)
    if (voice.pingHz > 0 && weight !== 'scramble') {
      const ping = ctx.createOscillator();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(voice.pingHz * pitchJitter, now);

      const pingGain = ctx.createGain();
      pingGain.gain.setValueAtTime(voice.pingVol * volScale, now);
      pingGain.gain.exponentialRampToValueAtTime(0.0005, now + voice.pingDecay);

      ping.connect(pingGain);
      pingGain.connect(ctx.destination);
      ping.start(now);
      ping.stop(now + voice.pingDecay + 0.01);
    }
  }

  /** Warm ascending harmonic chime played when the cube is solved. */
  public playSolvedFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((freq, i) => {
      const t = now + i * 0.085;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.65);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.7);
    });
  }

  public dispose(): void {
    if (this.unlockHandler) {
      window.removeEventListener('pointerdown', this.unlockHandler);
      window.removeEventListener('keydown', this.unlockHandler);
      this.unlockHandler = null;
    }
    if (this.bgm) {
      this.bgm.pause();
      this.bgm.removeAttribute('src');
      this.bgm.load();
      this.bgm.remove();
      this.bgm = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.shortNoise = null;
      this.slideNoise = null;
    }
  }
}
