import { LevelData } from '../types/game';
import {
  AUDIO_CONFIG,
  AUDIO_STORAGE_KEY,
  DEFAULT_USER_AUDIO_SETTINGS,
  MarbleMaterialType,
  MusicIntensityState,
  PinMaterialType,
  UserAudioSettings,
} from './audioConfig';
import { AudioBusCategory } from './audioAssets';
import { clamp, createWorkshopImpulseResponse } from './audioUtils';
import { gameEvents } from './gameEvents';
import {
  MusicManager,
  MusicTrackId,
  MusicTrackOption,
  selectMusicForLevel,
  WORKSHOP_MUSIC_TRACKS,
} from './musicManager';
import { PlaySfxOptions, SfxManager } from './sfxManager';

export {
  AUDIO_CONFIG,
  AUDIO_STORAGE_KEY,
  WORKSHOP_MUSIC_TRACKS,
  selectMusicForLevel,
  gameEvents,
};
export type {
  MusicTrackId,
  MusicTrackOption,
  MarbleMaterialType,
  PinMaterialType,
  MusicIntensityState,
  UserAudioSettings,
  PlaySfxOptions,
};

class SoundEngine {
  private ctx: AudioContext | null = null;

  // Hierarchical Audio Buses (Section 5)
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicDuckGain: GainNode | null = null;
  private sfxMasterBus: GainNode | null = null;
  private physicsBus: GainNode | null = null;
  private uiBus: GainNode | null = null;
  private toolsBus: GainNode | null = null;
  private rewardsBus: GainNode | null = null;
  private ambienceBus: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;

  private settings: UserAudioSettings;
  private musicManager: MusicManager;
  private sfxManager: SfxManager;

  private initialized: boolean = false;
  private unlockAttached: boolean = false;
  private visibilityAttached: boolean = false;
  private eventsAttached: boolean = false;
  private isGamePaused: boolean = false;
  private duckTimeoutId: number | null = null;

  constructor() {
    this.settings = this.loadSettings();

    this.musicManager = new MusicManager(
      () => this.getContext(),
      () => this.musicBus
    );

    this.sfxManager = new SfxManager({
      getContext: () => this.getContext(),
      getBusNode: (bus: AudioBusCategory) => this.getBusNode(bus),
      getReverbNode: () => this.reverbNode,
      onDuckMusic: (dbAmount: number, durationMs: number) =>
        this.duckMusic(dbAmount, durationMs),
      isSoundEnabled: () => !this.settings.muted && this.settings.soundEnabled,
    });

    this.musicManager.setEnabled(!this.settings.muted && this.settings.musicEnabled);

    this.attachFirstInteractionUnlock();
    this.attachVisibilityHandler();
    this.attachGameEvents();
  }

  public init(): void {
    this.getContext();
    this.sfxManager.preloadCriticalAssets().catch(() => {});
  }

  private loadSettings(): UserAudioSettings {
    if (typeof window === 'undefined') {
      return { ...DEFAULT_USER_AUDIO_SETTINGS };
    }
    try {
      const raw = localStorage.getItem(AUDIO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_USER_AUDIO_SETTINGS,
          ...parsed,
        };
      }
    } catch {
      // ignore storage errors
    }
    return { ...DEFAULT_USER_AUDIO_SETTINGS };
  }

  private persistSettings(): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore storage errors
    }
  }

  private attachFirstInteractionUnlock(): void {
    if (typeof window === 'undefined' || this.unlockAttached) return;
    this.unlockAttached = true;

    const unlock = () => {
      const ctx = this.getContext();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if (!this.initialized) {
        this.initialized = true;
        this.sfxManager.preloadCriticalAssets().catch(() => {});
      }
      if (!this.settings.muted && this.settings.musicEnabled) {
        this.musicManager.start();
      }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  /**
   * Section 59: Smoothly duck/pause BGM when browser tab is hidden and restore when visible.
   */
  private attachVisibilityHandler(): void {
    if (typeof document === 'undefined' || this.visibilityAttached) return;
    this.visibilityAttached = true;

    document.addEventListener('visibilitychange', () => {
      const ctx = this.ctx;
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      if (document.hidden) {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
      } else {
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const target = this.settings.muted ? 0 : this.settings.masterVolume;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(target, now, 0.12);
      }
    });
  }

  /**
   * Section 51: Automatic Game Event Integration.
   */
  private attachGameEvents(): void {
    if (this.eventsAttached) return;
    this.eventsAttached = true;

    gameEvents.on('pin:hover', ({ x }) => this.playPinHover(x));
    gameEvents.on('pin:removed', ({ color, x }) => this.playPinPop(color ?? 'wood', x));
    gameEvents.on('plank:swing', ({ angularVelocity, x }) =>
      this.playPlankSwing(angularVelocity, x)
    );
    gameEvents.on('plank:collision', ({ intensity, x }) =>
      this.playWoodKnock(intensity, x)
    );
    gameEvents.on('marble:impact', ({ material, velocity, x }) =>
      this.playMarbleImpact(material ?? 'crimson', velocity, x)
    );
    gameEvents.on('marble:roll', ({ material, speedRatio, x }) =>
      this.playMarbleRollTick(speedRatio ?? 0.55, material ?? 'crimson', x)
    );
    gameEvents.on('marble:drop', ({ material, x }) =>
      this.playMarbleDrop(material ?? 'crimson', x)
    );
    gameEvents.on('marble:bounce', ({ material, velocity, x }) =>
      this.playMarbleBounce(material ?? 'crimson', velocity ?? 2.4, x)
    );
    gameEvents.on('marble:skid', ({ intensity, x }) =>
      this.playWoodSkid(intensity, x)
    );
    gameEvents.on('marble:captured', ({ isFinalMarble, totalMarbles, x }) =>
      this.playCupCapture({ isFinalMarble, totalMarbles, x })
    );
    gameEvents.on('tool:hammer', ({ x }) => this.playHammerSmash(x));
    gameEvents.on('tool:drill', ({ x }) => this.playDrillInsert(x));
    gameEvents.on('tool:undo', () => this.playUndoRewind());
    gameEvents.on('hint:shown', () => this.playHintChime());
    gameEvents.on('level:start', ({ level }) => {
      this.sfxManager.setGameplayAudioBlocked(false);
      this.sfxManager.resetCombos();
      this.musicManager.applyLevelMusic(level);
    });
    gameEvents.on('level:complete', () => {
      this.triggerVictorySequence();
    });
    gameEvents.on('level:failed', ({ reason }) => {
      this.musicManager.setIntensityState('FAILURE');
      this.playLoseSound(reason);
    });
    gameEvents.on('timer:tick', ({ secondsRemaining }) => {
      if (secondsRemaining <= 5) {
        this.musicManager.setIntensityState('INTENSE');
      }
      this.playTimerTick(secondsRemaining <= 6);
    });
    gameEvents.on('ui:hover', () => this.playUIHover());
    gameEvents.on('ui:click', () => this.playUIClick());
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Build Hierarchical Bus Graph (Section 5)
      this.masterGain = ctx.createGain();
      this.musicBus = ctx.createGain();
      this.musicDuckGain = ctx.createGain();
      this.sfxMasterBus = ctx.createGain();
      this.physicsBus = ctx.createGain();
      this.uiBus = ctx.createGain();
      this.toolsBus = ctx.createGain();
      this.rewardsBus = ctx.createGain();
      this.ambienceBus = ctx.createGain();

      // Connect Music -> Ducking Gain -> Master
      this.musicBus.connect(this.musicDuckGain);
      this.musicDuckGain.connect(this.masterGain);

      // Connect SFX Sub-buses -> SFX Master -> Master
      this.physicsBus.connect(this.sfxMasterBus);
      this.toolsBus.connect(this.sfxMasterBus);
      this.rewardsBus.connect(this.sfxMasterBus);
      this.sfxMasterBus.connect(this.masterGain);

      // Connect UI & Ambience -> Master
      this.uiBus.connect(this.masterGain);
      this.ambienceBus.connect(this.masterGain);

      // Subtle Workshop Room Reverb Bus (Section 56)
      try {
        const convolver = ctx.createConvolver();
        convolver.buffer = createWorkshopImpulseResponse(ctx, 0.28, 3.6);
        const reverbReturnGain = ctx.createGain();
        reverbReturnGain.gain.setValueAtTime(0.24, ctx.currentTime);
        convolver.connect(reverbReturnGain);
        reverbReturnGain.connect(this.sfxMasterBus);
        this.reverbNode = convolver;
      } catch {
        this.reverbNode = null;
      }

      this.masterGain.connect(ctx.destination);
      this.syncBusGains();
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getBusNode(bus: AudioBusCategory): GainNode | null {
    switch (bus) {
      case 'PHYSICS':
        return this.physicsBus;
      case 'UI':
        return this.uiBus;
      case 'TOOLS':
        return this.toolsBus;
      case 'REWARDS':
        return this.rewardsBus;
      case 'AMBIENCE':
        return this.ambienceBus;
      default:
        return this.sfxMasterBus;
    }
  }

  private syncBusGains(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const effectiveMaster = this.settings.muted ? 0 : this.settings.masterVolume;
    const effectiveMusic =
      !this.settings.muted && this.settings.musicEnabled ? this.settings.musicVolume : 0;
    const effectiveSfx =
      !this.settings.muted && this.settings.soundEnabled ? this.settings.sfxVolume : 0;
    const effectiveUi =
      !this.settings.muted && this.settings.soundEnabled
        ? this.settings.uiVolume * this.settings.sfxVolume
        : 0;

    this.masterGain.gain.setTargetAtTime(effectiveMaster, now, 0.02);
    this.musicBus?.gain.setTargetAtTime(effectiveMusic, now, 0.04);
    this.sfxMasterBus?.gain.setTargetAtTime(effectiveSfx, now, 0.02);
    this.uiBus?.gain.setTargetAtTime(effectiveUi, now, 0.02);
    this.ambienceBus?.gain.setTargetAtTime(this.settings.ambienceVolume, now, 0.04);

    this.musicManager.syncCustomAudioVolume(effectiveMaster * effectiveMusic);
  }

  /**
   * Section 40: Dynamic Music Ducking (ducks BGM by 2–5 dB for 150–400 ms on key foreground events).
   */
  public duckMusic(dbAmount = 3.0, durationMs = 240): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicDuckGain) return;

    const linearRatio = Math.pow(10, -Math.abs(dbAmount) / 20);
    const now = ctx.currentTime;
    this.musicDuckGain.gain.cancelScheduledValues(now);
    this.musicDuckGain.gain.setTargetAtTime(linearRatio, now, 0.015);

    if (this.duckTimeoutId !== null) {
      window.clearTimeout(this.duckTimeoutId);
    }
    this.duckTimeoutId = window.setTimeout(() => {
      if (this.ctx && this.musicDuckGain) {
        const restoreTarget = this.isGamePaused ? 0.45 : 1.0;
        this.musicDuckGain.gain.setTargetAtTime(
          restoreTarget,
          this.ctx.currentTime,
          0.08
        );
      }
      this.duckTimeoutId = null;
    }, durationMs);
  }

  // ===========================================================================
  // SETTINGS & VOLUME CONTROLS (Sections 6, 50, 53, 58)
  // ===========================================================================

  public getSettings(): UserAudioSettings {
    return { ...this.settings };
  }

  public setMasterVolume(vol: number): void {
    this.settings.masterVolume = clamp(vol, 0, 1);
    if (this.settings.masterVolume > 0 && this.settings.muted) {
      this.settings.muted = false;
    }
    this.persistSettings();
    this.syncBusGains();
  }

  public getMasterVolume(): number {
    return this.settings.masterVolume;
  }

  public setSfxVolume(vol: number): void {
    this.settings.sfxVolume = clamp(vol, 0, 1);
    this.persistSettings();
    this.syncBusGains();
  }

  public setSFXVolume(vol: number): void {
    this.setSfxVolume(vol);
  }

  public getSfxVolume(): number {
    return this.settings.sfxVolume;
  }

  public setMusicVolume(vol: number): void {
    this.settings.musicVolume = clamp(vol, 0, 1);
    this.persistSettings();
    this.syncBusGains();
  }

  public getMusicVolume(): number {
    return this.settings.musicVolume;
  }

  public setUiVolume(vol: number): void {
    this.settings.uiVolume = clamp(vol, 0, 1);
    this.persistSettings();
    this.syncBusGains();
  }

  public getUiVolume(): number {
    return this.settings.uiVolume;
  }

  public setSoundEnabled(enabled: boolean): void {
    this.settings.soundEnabled = enabled;
    this.persistSettings();
    this.syncBusGains();
  }

  public setMusicEnabled(enabled: boolean): void {
    this.settings.musicEnabled = enabled;
    this.persistSettings();
    this.musicManager.setEnabled(!this.settings.muted && enabled);
    this.syncBusGains();
  }

  public mute(): void {
    this.settings.muted = true;
    this.persistSettings();
    this.musicManager.setEnabled(false);
    this.syncBusGains();
  }

  public unmute(): void {
    this.settings.muted = false;
    this.persistSettings();
    this.musicManager.setEnabled(this.settings.musicEnabled);
    this.syncBusGains();
  }

  public setMuted(muted: boolean): void {
    if (muted) {
      this.mute();
    } else {
      this.unmute();
    }
  }

  public isMuted(): boolean {
    return this.settings.muted;
  }

  /**
   * Section 58: Pause behavior — smoothly duck BGM when game pauses and restore when resumed.
   */
  public setGamePaused(paused: boolean): void {
    if (this.isGamePaused === paused) return;
    this.isGamePaused = paused;
    const ctx = this.ctx;
    if (!ctx || !this.musicDuckGain) return;
    const now = ctx.currentTime;
    this.musicDuckGain.gain.cancelScheduledValues(now);
    this.musicDuckGain.gain.setTargetAtTime(paused ? 0.42 : 1.0, now, 0.08);
  }

  // ===========================================================================
  // BGM & LEVEL MUSIC SELECTION API (Sections 7, 8, 9, 50, 52)
  // ===========================================================================

  public playMusic(trackId?: MusicTrackId): void {
    if (trackId) {
      this.musicManager.changeMusic(trackId, true);
    } else {
      this.musicManager.start();
    }
  }

  public changeMusic(trackId: MusicTrackId): void {
    this.musicManager.changeMusic(trackId, true);
  }

  public setMusicTrack(trackId: MusicTrackId): void {
    this.musicManager.changeMusic(trackId, true);
  }

  public getMusicTrack(): MusicTrackId {
    return this.musicManager.getCurrentTrack();
  }

  public selectMusicForLevel(levelData: LevelData): MusicTrackId {
    return this.musicManager.applyLevelMusic(levelData);
  }

  public setMusicIntensity(state: MusicIntensityState): void {
    this.musicManager.setIntensityState(state);
  }

  public setCustomMusicTrack(audioUrl: string, title?: string): void {
    this.musicManager.setCustomMusicTrack(audioUrl, title);
  }

  public getCustomTrackInfo(): { url: string | null; title: string } {
    return this.musicManager.getCustomTrackInfo();
  }

  public async refreshUploadedAssets(): Promise<void> {
    await this.sfxManager.refreshUploadedAssets();
  }

  // ===========================================================================
  // GAMEPLAY & UI SFX DELEGATION API (Section 50)
  // ===========================================================================

  public playSFX(options: PlaySfxOptions): boolean {
    return this.sfxManager.playSFX(options);
  }

  public playPinHover(x?: number): void {
    this.sfxManager.playPinHover(x);
  }

  public playPinPop(pinColor: PinMaterialType = 'wood', x?: number): void {
    this.musicManager.setIntensityState('ACTIVE');
    this.sfxManager.playPinPop(pinColor, x);
  }

  public playPlankSwing(angularVelocity?: number, x?: number): void {
    this.sfxManager.playPlankSwing(angularVelocity, x);
  }

  public playWoodKnock(intensity = 0.5, x?: number): void {
    this.sfxManager.playWoodKnock(intensity, x);
  }

  public playMarbleImpact(
    materialOrIntensity: string | number = 'crimson',
    velocityOrMaterial: number | string = 1.0,
    x?: number
  ): void {
    this.sfxManager.playMarbleImpact(materialOrIntensity, velocityOrMaterial, x);
  }

  public playMarbleRollTick(
    speedOrMaterial: number | string = 0.5,
    materialTag = 'crimson',
    x?: number
  ): void {
    this.sfxManager.playMarbleRollTick(speedOrMaterial, materialTag, x);
  }

  public playMarbleDrop(material: string | MarbleMaterialType = 'crimson', x?: number): void {
    this.sfxManager.playMarbleDrop(material, x);
  }

  public playMarbleBounce(
    material: string | MarbleMaterialType = 'crimson',
    velocity = 2.4,
    x?: number
  ): void {
    this.sfxManager.playMarbleBounce(material, velocity, x);
  }

  public playWoodSkid(intensity = 0.5, x?: number): void {
    this.sfxManager.playWoodSkid(intensity, x);
  }

  public playHammerSmash(x?: number): void {
    this.sfxManager.playHammerSmash(x);
  }

  public playDrillInsert(x?: number): void {
    this.sfxManager.playDrillInsert(x);
  }

  public playUndoRewind(): void {
    this.sfxManager.setGameplayAudioBlocked(false);
    this.sfxManager.playUndoRewind();
  }

  public playHintChime(): void {
    this.sfxManager.playHintChime();
  }

  public playCupCapture(options?: {
    isFinalMarble?: boolean;
    totalMarbles?: number;
    x?: number;
  }): void {
    this.sfxManager.playCupCapture(options);
  }

  public playConfettiBurst(): void {
    this.sfxManager.playConfettiBurst();
  }

  public playGemCollect(): void {
    this.sfxManager.playGemCollect();
  }

  public playStarPop(starIndex: number): void {
    this.sfxManager.playStarPop(starIndex);
  }

  public playWinFanfare(): void {
    this.musicManager.setIntensityState('VICTORY');
    this.sfxManager.playWinFanfare();
    window.setTimeout(() => {
      this.musicManager.setIntensityState('CALM');
    }, 1200);
  }

  /**
   * Section 43: Timed Victory Audio Sequence
   * (1. Final cup impact -> 2. 65ms pause -> 3. Capture arpeggio -> 4. Confetti pop -> 5. Sparkle -> 6. Victory fanfare -> 7. Music transitions to CALM)
   */
  public triggerVictorySequence(): void {
    this.musicManager.setIntensityState('VICTORY');
    this.duckMusic(5.0, 900);
    this.sfxManager.playWinFanfare();
    window.setTimeout(() => {
      this.musicManager.setIntensityState('CALM');
    }, 1400);
  }

  public playTimerTick(urgent = false): void {
    if (urgent) {
      this.musicManager.setIntensityState('INTENSE');
    }
    this.sfxManager.playTimerTick(urgent);
  }

  public playTimerUrgent(): void {
    this.musicManager.setIntensityState('INTENSE');
    this.sfxManager.playTimerUrgent();
  }

  public playLoseSound(
    reason: 'OUT_OF_BOUNDS' | 'HAZARD_CUP' | 'TIMEOUT' = 'OUT_OF_BOUNDS'
  ): void {
    this.musicManager.setIntensityState('FAILURE');
    this.sfxManager.playLoseSound(reason);
  }

  public playHazardSound(): void {
    this.musicManager.setIntensityState('FAILURE');
    this.sfxManager.playHazardSound();
  }

  public playUIHover(): void {
    this.sfxManager.playUIHover();
  }

  public playUIClick(): void {
    this.sfxManager.playUIClick();
  }

  public playButtonClick(): void {
    this.sfxManager.playUIClick();
  }

  public playUIError(): void {
    this.sfxManager.playUIError();
  }

  public playLevelSelect(): void {
    this.sfxManager.playLevelSelect();
  }

  public playMenuOpen(): void {
    this.sfxManager.playMenuOpen();
  }

  public playMenuClose(): void {
    this.sfxManager.playMenuClose();
  }

  public playToggle(on = true): void {
    this.sfxManager.playToggle(on);
  }

  public playShutterWipe(): void {
    this.sfxManager.playShutterWipe();
  }

  public resetLevelAudioState(levelData?: LevelData): void {
    this.sfxManager.setGameplayAudioBlocked(false);
    this.sfxManager.resetCombos();
    if (levelData) {
      this.musicManager.applyLevelMusic(levelData);
    } else {
      this.musicManager.setIntensityState('NORMAL');
    }
  }

  // ===========================================================================
  // 49. AUDIO DEBUG DIAGNOSTICS
  // ===========================================================================

  public getDebugState() {
    return {
      debugEnabled: AUDIO_CONFIG.AUDIO_DEBUG,
      currentBgm: this.musicManager.getCurrentTrack(),
      intensityState: this.musicManager.getIntensityState(),
      activeSfxCount: this.sfxManager.getActiveVoiceCount(),
      masterVolume: this.settings.masterVolume,
      musicVolume: this.settings.musicVolume,
      sfxVolume: this.settings.sfxVolume,
      uiVolume: this.settings.uiVolume,
      muted: this.settings.muted,
      audioContextState: this.ctx?.state ?? 'uninitialized',
      lastTriggeredSound: this.sfxManager.getLastTriggeredSound(),
      combos: this.sfxManager.getComboState(),
    };
  }
}

export const soundEngine = new SoundEngine();
export const AudioManager = soundEngine;
