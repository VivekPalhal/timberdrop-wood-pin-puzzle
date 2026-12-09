import { LevelData } from '../types/game';
import { AUDIO_CONFIG, MusicIntensityState } from './audioConfig';

export type MusicTrackId =
  | 'marimba-workshop'
  | 'clockwork-kalimba'
  | 'cozy-hearth'
  | 'master-finale'
  | 'custom-ai';

export interface MusicTrackOption {
  id: MusicTrackId;
  name: string;
  subtitle: string;
  bpm: number;
  scaleDescription: string;
}

export const WORKSHOP_MUSIC_TRACKS: MusicTrackOption[] = [
  {
    id: 'marimba-workshop',
    name: 'Artisan’s Marimba',
    subtitle: 'Warm rosewood marimba arpeggios, upright bass & soft shaker',
    bpm: 108,
    scaleDescription: 'C Major 9 Pentatonic',
  },
  {
    id: 'clockwork-kalimba',
    name: 'Clockwork Kalimba',
    subtitle: 'Playful brass-tine thumb piano with escapement ticks',
    bpm: 118,
    scaleDescription: 'G Major',
  },
  {
    id: 'cozy-hearth',
    name: 'Hearthside Lute & Flute',
    subtitle: 'Gentle acoustic fingerpicking with breathy wooden harmonics',
    bpm: 92,
    scaleDescription: 'F Lydian',
  },
  {
    id: 'master-finale',
    name: 'Grand Contraption Tempo',
    subtitle: 'Upbeat rhythmic xylophone & pizzicato strings for fast solving',
    bpm: 128,
    scaleDescription: 'A Dorian',
  },
];

interface ProceduralTrackPattern {
  stepMs: number;
  leadWave: OscillatorType;
  leadNotes: number[];
  harmonyNotes: number[];
  bassNotes: number[];
  woodblockEvery: number;
}

const TRACK_PATTERNS: Record<Exclude<MusicTrackId, 'custom-ai'>, ProceduralTrackPattern> = {
  'marimba-workshop': {
    stepMs: 277, // 108 BPM eighth notes
    leadWave: 'triangle',
    leadNotes: [
      261.63, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63,
      293.66, 349.23, 440.0, 523.25, 587.33, 523.25, 440.0, 392.0,
    ],
    harmonyNotes: [329.63, 392.0, 523.25, 659.25],
    bassNotes: [130.81, 110.0, 87.31, 98.0], // C3, A2, F2, G2 (87–165 Hz)
    woodblockEvery: 4,
  },
  'clockwork-kalimba': {
    stepMs: 254, // 118 BPM eighth notes
    leadWave: 'sine',
    leadNotes: [
      392.0, 493.88, 587.33, 659.25, 587.33, 493.88, 440.0, 392.0,
      392.0, 587.33, 659.25, 587.33, 493.88, 440.0, 392.0, 329.63,
    ],
    harmonyNotes: [493.88, 587.33, 659.25, 392.0],
    bassNotes: [98.0, 123.47, 130.81, 146.83], // G2, B2, C3, D3 (87–165 Hz)
    woodblockEvery: 2,
  },
  'cozy-hearth': {
    stepMs: 326, // 92 BPM eighth notes
    leadWave: 'sine',
    leadNotes: [
      349.23, 440.0, 523.25, 659.25, 587.33, 523.25, 440.0, 392.0,
      329.63, 392.0, 493.88, 587.33, 523.25, 440.0, 392.0, 349.23,
    ],
    harmonyNotes: [440.0, 523.25, 349.23, 392.0],
    bassNotes: [87.31, 130.81, 110.0, 98.0], // F2, C3, A2, G2 (87–165 Hz)
    woodblockEvery: 8,
  },
  'master-finale': {
    stepMs: 234, // 128 BPM eighth notes
    leadWave: 'triangle',
    leadNotes: [
      440.0, 523.25, 659.25, 587.33, 659.25, 587.33, 523.25, 493.88,
      392.0, 493.88, 587.33, 659.25, 587.33, 523.25, 493.88, 440.0,
    ],
    harmonyNotes: [523.25, 659.25, 440.0, 587.33],
    bassNotes: [110.0, 130.81, 146.83, 164.81], // A2, C3, D3, E3 (87–165 Hz)
    woodblockEvery: 2,
  },
};

export function selectMusicForLevel(levelData: LevelData): MusicTrackId {
  const id = levelData.id;
  const pinCount = (levelData.pins || []).length;
  const hasExtraBalls = (levelData.extraBalls || []).length > 0;
  const hasHazard = (levelData.cups || []).some((c) => c.type === 'hazard');

  if (id >= 9 || (levelData.timeLimit && levelData.timeLimit <= 135)) {
    return 'master-finale';
  }
  if (hasExtraBalls || pinCount >= 4) {
    return 'clockwork-kalimba';
  }
  if (hasHazard && id >= 5) {
    return 'cozy-hearth';
  }
  return 'marimba-workshop';
}

export class MusicManager {
  private getContext: () => AudioContext | null;
  private getMusicBus: () => GainNode | null;
  private currentTrackId: MusicTrackId = 'marimba-workshop';
  private intensityState: MusicIntensityState = 'NORMAL';
  private enabled: boolean = true;
  private userLockedTrack: boolean = false;
  private step: number = 0;
  private loopTimer: number | null = null;
  private crossfadeEnvelope: number = 1.0;
  private crossfadeTimer: number | null = null;
  private customAudioEl: HTMLAudioElement | null = null;
  private customTrackUrl: string | null = null;
  private customTrackTitle: string = 'Uploaded Workshop Soundtrack';

  constructor(getContext: () => AudioContext | null, getMusicBus: () => GainNode | null) {
    this.getContext = getContext;
    this.getMusicBus = getMusicBus;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) {
      this.start();
    } else {
      this.stop();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getCurrentTrack(): MusicTrackId {
    return this.currentTrackId;
  }

  public getIntensityState(): MusicIntensityState {
    return this.intensityState;
  }

  public setIntensityState(state: MusicIntensityState): void {
    this.intensityState = state;
  }

  /**
   * Automatically selects and crossfades to the level's optimal soundtrack
   * unless the player explicitly locked a specific track in Settings.
   */
  public applyLevelMusic(levelData: LevelData): MusicTrackId {
    if (this.userLockedTrack || this.currentTrackId === 'custom-ai') {
      this.setIntensityState('NORMAL');
      return this.currentTrackId;
    }
    const targetTrack = selectMusicForLevel(levelData);
    this.setIntensityState('NORMAL');
    if (targetTrack !== this.currentTrackId) {
      this.changeMusic(targetTrack, false);
    } else if (this.enabled && this.loopTimer === null) {
      this.start();
    }
    return targetTrack;
  }

  /**
   * Smoothly crossfades from current track to next track over 600–1000 ms (Section 8).
   */
  public changeMusic(trackId: MusicTrackId, manualSelection = true): void {
    if (manualSelection) {
      this.userLockedTrack = true;
    }
    if (trackId === this.currentTrackId && this.loopTimer !== null) {
      return;
    }

    if (!this.enabled) {
      this.currentTrackId = trackId;
      return;
    }

    if (this.crossfadeTimer !== null) {
      window.clearInterval(this.crossfadeTimer);
      this.crossfadeTimer = null;
    }

    const halfFadeMs = AUDIO_CONFIG.crossfadeDurationMs / 2;
    const stepMs = 35;
    const steps = Math.max(4, Math.floor(halfFadeMs / stepMs));
    let currentStep = 0;

    // Phase 1: Fade current track down to 0
    this.crossfadeTimer = window.setInterval(() => {
      currentStep++;
      this.crossfadeEnvelope = Math.max(0, 1 - currentStep / steps);
      if (this.customAudioEl) {
        this.customAudioEl.volume = Math.max(0, this.crossfadeEnvelope * 0.55);
      }
      if (currentStep >= steps) {
        if (this.crossfadeTimer !== null) {
          window.clearInterval(this.crossfadeTimer);
          this.crossfadeTimer = null;
        }
        // Switch track at 0 volume
        this.currentTrackId = trackId;
        this.step = 0;
        this.startLoopTimerOnly();

        // Phase 2: Fade new track up from 0 to 1
        let fadeUpStep = 0;
        this.crossfadeTimer = window.setInterval(() => {
          fadeUpStep++;
          this.crossfadeEnvelope = Math.min(1, fadeUpStep / steps);
          if (fadeUpStep >= steps && this.crossfadeTimer !== null) {
            this.crossfadeEnvelope = 1.0;
            window.clearInterval(this.crossfadeTimer);
            this.crossfadeTimer = null;
          }
        }, stepMs);
      }
    }, stepMs);
  }

  public setCustomMusicTrack(audioUrl: string, title?: string): void {
    if (this.customAudioEl) {
      this.customAudioEl.pause();
    }
    this.customTrackUrl = audioUrl;
    if (title) this.customTrackTitle = title;

    if (typeof window !== 'undefined') {
      const audio = new Audio(audioUrl);
      audio.loop = true;
      audio.volume = AUDIO_CONFIG.musicVolume;
      this.customAudioEl = audio;
    }

    this.currentTrackId = 'custom-ai';
    if (this.enabled && this.customAudioEl) {
      this.stopLoopTimer();
      this.customAudioEl.play().catch(() => {});
    }
  }

  public getCustomTrackInfo(): { url: string | null; title: string } {
    return { url: this.customTrackUrl, title: this.customTrackTitle };
  }

  public syncCustomAudioVolume(effectiveMusicGain: number): void {
    if (this.customAudioEl) {
      this.customAudioEl.volume = Math.min(1, Math.max(0, effectiveMusicGain * this.crossfadeEnvelope));
    }
  }

  public start(): void {
    if (!this.enabled) return;
    if (this.currentTrackId === 'custom-ai' && this.customAudioEl) {
      this.stopLoopTimer();
      this.customAudioEl.play().catch(() => {});
      return;
    }
    this.crossfadeEnvelope = 1.0;
    this.startLoopTimerOnly();
  }

  private startLoopTimerOnly(): void {
    this.stopLoopTimer();
    if (!this.enabled) return;

    if (this.currentTrackId === 'custom-ai' && this.customAudioEl) {
      this.customAudioEl.currentTime = 0;
      this.customAudioEl.play().catch(() => {});
      return;
    }

    if (this.customAudioEl) {
      this.customAudioEl.pause();
    }

    const pattern =
      TRACK_PATTERNS[this.currentTrackId as Exclude<MusicTrackId, 'custom-ai'>] ||
      TRACK_PATTERNS['marimba-workshop'];

    this.loopTimer = window.setInterval(() => {
      if (!this.enabled) return;
      const ctx = this.getContext();
      const musicBus = this.getMusicBus();
      if (!ctx || !musicBus || ctx.state !== 'running') return;

      const now = ctx.currentTime;
      const idx = this.step;
      this.step++;

      const intensityScale =
        AUDIO_CONFIG.musicIntensityVolumes[this.intensityState] / AUDIO_CONFIG.musicVolume;
      const envGain = this.crossfadeEnvelope * intensityScale;
      if (envGain <= 0.01) return;

      // 1. Marimba / Kalimba Lead Note (kept cleanly inside 261–659 Hz band per Section 55)
      const freq = pattern.leadNotes[idx % pattern.leadNotes.length];
      const leadOsc = ctx.createOscillator();
      const leadFilter = ctx.createBiquadFilter();
      const leadGain = ctx.createGain();

      leadOsc.type = pattern.leadWave;
      leadOsc.frequency.setValueAtTime(freq, now);

      // Dynamic filter brightness based on gameplay intensity (Section 9 & 55)
      leadFilter.type = 'lowpass';
      const cutoffHz =
        this.intensityState === 'INTENSE'
          ? 1450
          : this.intensityState === 'ACTIVE'
            ? 1200
            : this.intensityState === 'CALM' || this.intensityState === 'VICTORY'
              ? 780
              : 980;
      leadFilter.frequency.setValueAtTime(cutoffHz, now);

      const noteVol = 0.088 * envGain * (idx % 2 === 0 ? 1.0 : 0.72);
      leadGain.gain.setValueAtTime(0.0008, now);
      leadGain.gain.linearRampToValueAtTime(noteVol, now + 0.008);
      leadGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.42);

      leadOsc.connect(leadFilter);
      leadFilter.connect(leadGain);
      leadGain.connect(musicBus);
      leadOsc.start(now);
      leadOsc.stop(now + 0.45);

      // Warm wooden marimba 4th-harmonic bar mallet transient
      const malletOsc = ctx.createOscillator();
      const malletGain = ctx.createGain();
      malletOsc.type = 'sine';
      malletOsc.frequency.setValueAtTime(freq * 4, now);
      malletGain.gain.setValueAtTime(0.0004, now);
      malletGain.gain.linearRampToValueAtTime(noteVol * 0.22, now + 0.003);
      malletGain.gain.exponentialRampToValueAtTime(0.0004, now + 0.045);
      malletOsc.connect(malletGain);
      malletGain.connect(musicBus);
      malletOsc.start(now);
      malletOsc.stop(now + 0.05);

      // 2. Subtle Harmony Pluck on ACTIVE / INTENSE states (Section 9)
      if ((this.intensityState === 'ACTIVE' || this.intensityState === 'INTENSE') && idx % 4 === 2) {
        const harmFreq = pattern.harmonyNotes[Math.floor(idx / 4) % pattern.harmonyNotes.length];
        const harmOsc = ctx.createOscillator();
        const harmGain = ctx.createGain();
        harmOsc.type = 'sine';
        harmOsc.frequency.setValueAtTime(harmFreq, now);
        harmGain.gain.setValueAtTime(0.0005, now);
        harmGain.gain.linearRampToValueAtTime(0.042 * envGain, now + 0.015);
        harmGain.gain.exponentialRampToValueAtTime(0.0004, now + 0.32);
        harmOsc.connect(harmGain);
        harmGain.connect(musicBus);
        harmOsc.start(now);
        harmOsc.stop(now + 0.35);
      }

      // 3. Warm Upright Acoustic Bass on Every 4th Step (87–165 Hz band per Section 55)
      if (idx % 4 === 0) {
        const bassFreq = pattern.bassNotes[Math.floor(idx / 4) % pattern.bassNotes.length];
        const bassOsc = ctx.createOscillator();
        const bassGain = ctx.createGain();
        bassOsc.type = 'sine';
        bassOsc.frequency.setValueAtTime(bassFreq, now);

        bassGain.gain.setValueAtTime(0.0008, now);
        bassGain.gain.linearRampToValueAtTime(0.12 * envGain, now + 0.024);
        bassGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.82);

        bassOsc.connect(bassGain);
        bassGain.connect(musicBus);
        bassOsc.start(now);
        bassOsc.stop(now + 0.86);
      }

      // 4. Workshop Woodblock / Escapement Rhythm (increases density during INTENSE state)
      const effectiveWoodblockModulo =
        this.intensityState === 'INTENSE'
          ? Math.max(1, Math.floor(pattern.woodblockEvery / 2))
          : pattern.woodblockEvery;

      if (idx % effectiveWoodblockModulo === 0 && this.intensityState !== 'FAILURE') {
        const tickOsc = ctx.createOscillator();
        const tickGain = ctx.createGain();
        tickOsc.type = 'sine';
        tickOsc.frequency.setValueAtTime(
          idx % (effectiveWoodblockModulo * 2) === 0 ? 740 : 560,
          now
        );
        tickOsc.frequency.exponentialRampToValueAtTime(270, now + 0.022);

        tickGain.gain.setValueAtTime(0.024 * envGain, now);
        tickGain.gain.exponentialRampToValueAtTime(0.0004, now + 0.026);

        tickOsc.connect(tickGain);
        tickGain.connect(musicBus);
        tickOsc.start(now);
        tickOsc.stop(now + 0.03);
      }
    }, pattern.stepMs);
  }

  private stopLoopTimer(): void {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }

  public stop(): void {
    this.stopLoopTimer();
    if (this.crossfadeTimer !== null) {
      window.clearInterval(this.crossfadeTimer);
      this.crossfadeTimer = null;
    }
    if (this.customAudioEl) {
      this.customAudioEl.pause();
    }
  }
}
