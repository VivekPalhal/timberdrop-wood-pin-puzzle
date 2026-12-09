import {
  AUDIO_CONFIG,
  MarbleMaterialType,
  PinMaterialType,
} from './audioConfig';
import {
  AudioBusCategory,
  SFX_ASSET_REGISTRY,
  SfxAssetId,
} from './audioAssets';
import {
  clamp,
  normalizeMarbleMaterial,
  randomVariation,
  worldXToStereoPan,
} from './audioUtils';

interface ActiveVoice {
  id: SfxAssetId | string;
  priority: number;
  startTimeMs: number;
  stop: () => void;
}

export interface PlaySfxOptions {
  id: SfxAssetId;
  volume?: number;
  pitchVariation?: number;
  pitchMultiplier?: number;
  cooldown?: number;
  priority?: number;
  pan?: number;
  reverbSend?: number;
  delaySec?: number;
}

const COMBO_ASSET_IDS: SfxAssetId[] = [
  'combo_01',
  'combo_02',
  'combo_03',
  'combo_04',
  'combo_05',
  'combo_06',
  'combo_07',
  'combo_08',
];

export class SfxManager {
  private getContext: () => AudioContext | null;
  private getBusNode: (bus: AudioBusCategory) => GainNode | null;
  private getReverbNode: () => ConvolverNode | null;
  private onDuckMusic: (dbAmount: number, durationMs: number) => void;
  private isSoundEnabled: () => boolean;

  private bufferCache: Map<string, AudioBuffer> = new Map();
  private loadingPromises: Map<string, Promise<AudioBuffer | null>> = new Map();
  private uploadedAssetUrls: Map<string, string> = new Map();

  private lastPlayedMs: Map<string, number> = new Map();
  private activeVoices: ActiveVoice[] = [];
  private lastWoodKnockIndex: number = -1;
  private lastPinWoodIndex: number = -1;
  private lastTriggeredSound: string = 'none';

  // Marble Bounce & Chain Reaction Combo State (Sections 23, 41, 42)
  private bounceComboCount: number = 0;
  private lastBounceTimeMs: number = 0;
  private chainComboCount: number = 0;
  private lastChainTimeMs: number = 0;
  private gameplayAudioBlocked: boolean = false;
  private fullPreloadStarted: boolean = false;

  constructor(deps: {
    getContext: () => AudioContext | null;
    getBusNode: (bus: AudioBusCategory) => GainNode | null;
    getReverbNode: () => ConvolverNode | null;
    onDuckMusic: (dbAmount: number, durationMs: number) => void;
    isSoundEnabled: () => boolean;
  }) {
    this.getContext = deps.getContext;
    this.getBusNode = deps.getBusNode;
    this.getReverbNode = deps.getReverbNode;
    this.onDuckMusic = deps.onDuckMusic;
    this.isSoundEnabled = deps.isSoundEnabled;
  }

  public setGameplayAudioBlocked(blocked: boolean): void {
    this.gameplayAudioBlocked = blocked;
    if (blocked) {
      this.resetCombos();
    }
  }

  public resetCombos(): void {
    this.bounceComboCount = 0;
    this.chainComboCount = 0;
  }

  public getActiveVoiceCount(): number {
    return this.activeVoices.length;
  }

  public getLastTriggeredSound(): string {
    return this.lastTriggeredSound;
  }

  public getComboState(): { bounceCombo: number; chainCombo: number } {
    return {
      bounceCombo: this.bounceComboCount,
      chainCombo: this.chainComboCount,
    };
  }

  /**
   * Preloads critical gameplay AudioBuffers immediately, then warms remaining
   * studio WAV assets in the background so every sound has zero latency.
   */
  public async preloadCriticalAssets(): Promise<void> {
    if (typeof window === 'undefined') return;
    await this.refreshUploadedAssets();

    const allDefs = Object.values(SFX_ASSET_REGISTRY);
    const criticalDefs = allDefs.filter((d) => d.preload);
    await Promise.allSettled(
      criticalDefs.map((def) => this.loadBufferForAsset(def.id))
    );

    if (!this.fullPreloadStarted) {
      this.fullPreloadStarted = true;
      const secondaryDefs = allDefs.filter((d) => !d.preload);
      Promise.allSettled(
        secondaryDefs.map((def) => this.loadBufferForAsset(def.id))
      ).catch(() => {});
    }
  }

  public async refreshUploadedAssets(): Promise<void> {
    if (typeof window === 'undefined') return;
    try {
      const res = await fetch('/api/assets/sounds');
      if (!res.ok) return;
      const data = await res.json();
      const files: { name: string; relativePath: string; url: string }[] = data?.files || [];
      this.uploadedAssetUrls.clear();
      for (const file of files) {
        const baseName = file.name.replace(/\.[^/.]+$/, '').toLowerCase();
        this.uploadedAssetUrls.set(baseName, file.url);
      }
    } catch {
      // Ignore network errors silently
    }
  }

  private async loadBufferForAsset(id: SfxAssetId): Promise<AudioBuffer | null> {
    if (this.bufferCache.has(id)) {
      return this.bufferCache.get(id)!;
    }
    if (this.loadingPromises.has(id)) {
      return this.loadingPromises.get(id)!;
    }

    const def = SFX_ASSET_REGISTRY[id];
    if (!def) return null;

    const promise = (async (): Promise<AudioBuffer | null> => {
      const ctx = this.getContext();
      if (!ctx) return null;

      const uploadedUrl =
        this.uploadedAssetUrls.get(id.toLowerCase()) ||
        this.uploadedAssetUrls.get(id.replace(/_/g, '-').toLowerCase());

      // Prefer curated /audio/sfx/... first, then /assets/ overrides
      const urlsToTry = [def.path, uploadedUrl, def.fallbackAssetPath].filter(
        (u): u is string => Boolean(u)
      );

      for (const url of urlsToTry) {
        try {
          const response = await fetch(url);
          if (!response.ok) continue;
          const arrayBuffer = await response.arrayBuffer();
          const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
          this.bufferCache.set(id, decoded);
          return decoded;
        } catch {
          // Try next path or fall back to procedural WebAudio synthesis
        }
      }
      return null;
    })();

    this.loadingPromises.set(id, promise);
    const result = await promise;
    this.loadingPromises.delete(id);
    return result;
  }

  /**
   * Enforces cooldown, max per-sound instances, and global 24-voice priority limiting (Sections 35 & 36).
   */
  private canTriggerSound(id: SfxAssetId, customCooldown?: number, customPriority?: number): boolean {
    if (!this.isSoundEnabled()) return false;
    const def = SFX_ASSET_REGISTRY[id];
    const nowMs = performance.now();
    const cooldown = customCooldown ?? def.cooldownMs;
    const priority = customPriority ?? def.priority;

    const lastMs = this.lastPlayedMs.get(id) ?? -99999;
    if (nowMs - lastMs < cooldown) {
      return false;
    }

    // Prune any stale voices older than 3.5s
    this.activeVoices = this.activeVoices.filter((v) => nowMs - v.startTimeMs < 3500);

    // Check per-asset instance cap
    const sameAssetCount = this.activeVoices.filter((v) => v.id === id).length;
    if (sameAssetCount >= def.maxInstances) {
      return false;
    }

    // Check global maximum concurrent voice limit (24)
    if (this.activeVoices.length >= AUDIO_CONFIG.maximumConcurrentSounds) {
      let lowestIdx = -1;
      let lowestPriority = priority;
      for (let i = 0; i < this.activeVoices.length; i++) {
        if (this.activeVoices[i].priority < lowestPriority) {
          lowestPriority = this.activeVoices[i].priority;
          lowestIdx = i;
        }
      }
      if (lowestIdx === -1) {
        return false;
      }
      try {
        this.activeVoices[lowestIdx].stop();
      } catch {
        // ignore
      }
      this.activeVoices.splice(lowestIdx, 1);
    }

    this.lastPlayedMs.set(id, nowMs);
    this.lastTriggeredSound = id;
    return true;
  }

  private registerVoice(id: SfxAssetId | string, priority: number, durationSec: number, stopFn: () => void): void {
    const voice: ActiveVoice = {
      id,
      priority,
      startTimeMs: performance.now(),
      stop: stopFn,
    };
    this.activeVoices.push(voice);

    window.setTimeout(() => {
      const idx = this.activeVoices.indexOf(voice);
      if (idx !== -1) {
        this.activeVoices.splice(idx, 1);
      }
    }, Math.ceil(durationSec * 1000) + 40);
  }

  /**
   * Creates a spatial output node with optional StereoPannerNode and Workshop Reverb send.
   */
  private createSpatialOutput(
    ctx: AudioContext,
    bus: AudioBusCategory,
    pan = 0,
    reverbSend = 0
  ): AudioNode {
    const busNode = this.getBusNode(bus) || ctx.destination;
    let targetNode: AudioNode = busNode;

    if (typeof ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.01) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(clamp(pan, -0.5, 0.5), ctx.currentTime);
      panner.connect(busNode);
      targetNode = panner;
    }

    if (reverbSend > 0.01) {
      const reverb = this.getReverbNode();
      if (reverb) {
        const sendGain = ctx.createGain();
        sendGain.gain.setValueAtTime(reverbSend, ctx.currentTime);
        targetNode.connect(sendGain);
        sendGain.connect(reverb);
      }
    }

    return targetNode;
  }

  /**
   * Plays a decoded WAV buffer from cache. Returns true if played, false if not cached yet.
   * Does not enforce cooldown itself so callers can coordinate primary + layered voices cleanly.
   */
  private playBufferedAsset(options: PlaySfxOptions): boolean {
    const def = SFX_ASSET_REGISTRY[options.id];
    if (!def) return false;

    const ctx = this.getContext();
    if (!ctx) return false;

    const cachedBuffer = this.bufferCache.get(options.id);
    if (!cachedBuffer) {
      this.loadBufferForAsset(options.id).catch(() => {});
      return false;
    }

    try {
      const delay = Math.max(0, options.delaySec ?? 0);
      const startAt = ctx.currentTime + delay;
      const source = ctx.createBufferSource();
      source.buffer = cachedBuffer;

      const baseRate = options.pitchMultiplier ?? 1.0;
      const pitchVar = options.pitchVariation ?? def.pitchVariation;
      const rate = clamp(randomVariation(baseRate, pitchVar), 0.5, 2.0);
      source.playbackRate.setValueAtTime(rate, startAt);

      const gain = ctx.createGain();
      const baseVol = (options.volume ?? 1.0) * def.defaultVolume;
      const finalVol = clamp(randomVariation(baseVol, 0.04), 0.01, 1.0);
      gain.gain.setValueAtTime(finalVol, startAt);

      const out = this.createSpatialOutput(
        ctx,
        def.bus,
        options.pan ?? 0,
        options.reverbSend ?? 0
      );
      source.connect(gain);
      gain.connect(out);
      source.start(startAt);

      this.registerVoice(
        options.id,
        options.priority ?? def.priority,
        cachedBuffer.duration / rate + delay,
        () => {
          try {
            source.stop();
          } catch {
            // ignore
          }
        }
      );
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Generic configurable SFX player supporting cached AudioBuffers with pitch/volume randomization (Section 36).
   */
  public playSFX(options: PlaySfxOptions): boolean {
    const def = SFX_ASSET_REGISTRY[options.id];
    if (!def) return false;
    if (!this.canTriggerSound(options.id, options.cooldown, options.priority)) {
      return false;
    }
    return this.playBufferedAsset(options);
  }

  // ===========================================================================
  // CHAIN REACTION COMBO TRACKER (Sections 41 & 42)
  // ===========================================================================

  public advanceChainCombo(x?: number, emitSparkle = true): number {
    const nowMs = performance.now();
    if (nowMs - this.lastChainTimeMs <= 1600) {
      this.chainComboCount = Math.min(8, this.chainComboCount + 1);
    } else {
      this.chainComboCount = 1;
    }
    this.lastChainTimeMs = nowMs;

    if (emitSparkle && this.chainComboCount >= 3 && this.isSoundEnabled()) {
      const comboId = COMBO_ASSET_IDS[Math.min(COMBO_ASSET_IDS.length - 1, this.chainComboCount - 3)];
      this.playBufferedAsset({
        id: comboId,
        volume: 0.36,
        pan: worldXToStereoPan(x),
        reverbSend: 0.2,
      });
    }

    return this.chainComboCount;
  }

  // ===========================================================================
  // 10. PIN HOVER
  // ===========================================================================

  public playPinHover(x?: number): void {
    if (this.gameplayAudioBlocked) return;
    if (!this.canTriggerSound('pin_hover')) return;

    const pan = worldXToStereoPan(x);
    if (this.playBufferedAsset({ id: 'pin_hover', pan, reverbSend: 0.04 })) {
      return;
    }

    // Procedural fallback before buffer finishes loading
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialOutput(ctx, 'UI', pan, 0.04);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(randomVariation(580, 0.04), now);
    osc.frequency.exponentialRampToValueAtTime(randomVariation(340, 0.04), now + 0.025);
    gain.gain.setValueAtTime(randomVariation(0.085, 0.05), now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.028);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.03);
    this.registerVoice('pin_hover', AUDIO_CONFIG.priorities.HOVER, 0.03, () => {
      try { osc.stop(); } catch { /* ignore */ }
    });
  }

  // ===========================================================================
  // 11–13. WOOD, BRASS & CRIMSON PIN POP
  // ===========================================================================

  public playPinPop(pinColor: PinMaterialType = 'wood', x?: number): void {
    if (this.gameplayAudioBlocked) return;

    let sfxId: SfxAssetId;
    if (pinColor === 'brass') {
      sfxId = 'pin_brass_pop';
    } else if (pinColor === 'crimson') {
      sfxId = 'pin_crimson_pop';
    } else {
      const woodVariants: SfxAssetId[] = ['pin_wood_pop', 'pin_wood_pop_02', 'pin_wood_pop_03'];
      let pick = Math.floor(Math.random() * woodVariants.length);
      if (pick === this.lastPinWoodIndex) {
        pick = (pick + 1) % woodVariants.length;
      }
      this.lastPinWoodIndex = pick;
      sfxId = woodVariants[pick];
    }

    if (!this.canTriggerSound(sfxId)) return;

    this.onDuckMusic(2.5, 180);
    this.advanceChainCombo(x, false);

    const pan = worldXToStereoPan(x);
    if (this.playBufferedAsset({ id: sfxId, pan, reverbSend: 0.14 })) {
      // Layer subtle hollow wood socket pop under brass/crimson lock pins for tactile depth
      if (pinColor === 'brass') {
        this.playBufferedAsset({
          id: 'pin_wood_pop',
          volume: 0.45,
          pitchMultiplier: 1.12,
          pan,
          reverbSend: 0.12,
          delaySec: 0.02,
        });
      } else if (pinColor === 'crimson') {
        this.playBufferedAsset({
          id: 'pin_wood_pop_02',
          volume: 0.45,
          pitchMultiplier: 0.85,
          pan,
          reverbSend: 0.12,
        });
      }
      return;
    }

    // Procedural fallback
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialOutput(ctx, 'PHYSICS', pan, 0.14);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(530, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.16);
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.3, now + 0.016);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.165);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.175);
  }

  // ===========================================================================
  // 14. PLANK HINGE SWING
  // ===========================================================================

  public playPlankSwing(angularVelocity = 0.04, x?: number): void {
    if (this.gameplayAudioBlocked) return;
    if (!this.canTriggerSound('plank_swing')) return;

    const pan = worldXToStereoPan(x);
    const velFactor = clamp(Math.abs(angularVelocity) / 0.06, 0.55, 1.15);

    if (
      this.playBufferedAsset({
        id: 'plank_swing',
        volume: clamp(velFactor * 0.8, 0.4, 1.0),
        pitchMultiplier: clamp(0.92 + velFactor * 0.12, 0.85, 1.15),
        pan,
        reverbSend: 0.12,
      })
    ) {
      return;
    }

    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialOutput(ctx, 'PHYSICS', pan, 0.1);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.18);
    gain.gain.setValueAtTime(0.1 * velFactor, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  // ===========================================================================
  // 15. PLANK IMPACT / WOOD KNOCK (4 Variations + Velocity Scaling)
  // ===========================================================================

  public playWoodKnock(intensity = 0.5, x?: number): void {
    if (this.gameplayAudioBlocked) return;

    const clampedIntensity = clamp(intensity, 0.15, 1.0);
    const variations: SfxAssetId[] =
      clampedIntensity >= 0.82
        ? ['wood_knock_heavy', 'wood_knock_01', 'wood_knock_02', 'wood_knock_03']
        : ['wood_knock_01', 'wood_knock_02', 'wood_knock_03'];

    let pickIdx = Math.floor(Math.random() * variations.length);
    if (pickIdx === this.lastWoodKnockIndex) {
      pickIdx = (pickIdx + 1) % variations.length;
    }
    this.lastWoodKnockIndex = pickIdx;
    const selectedId = variations[pickIdx];

    if (!this.canTriggerSound(selectedId)) return;

    const pan = worldXToStereoPan(x);
    if (
      this.playBufferedAsset({
        id: selectedId,
        volume: clamp(0.32 + clampedIntensity * 0.68, 0.25, 1.0),
        pitchMultiplier: 0.94 + clampedIntensity * 0.1,
        pan,
        reverbSend: 0.14,
      })
    ) {
      return;
    }

    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialOutput(ctx, 'PHYSICS', pan, 0.14);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.08);
    gain.gain.setValueAtTime(clamp(clampedIntensity * 0.26, 0.04, 0.28), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  // ===========================================================================
  // 16–23. MATERIAL-AWARE MARBLE AUDIO & XYLOPHONE BOUNCE ESCALATION
  // ===========================================================================

  public playMarbleImpact(
    materialOrSpeed: string | number = 'crimson',
    velocityOrMaterial: number | string = 1.0,
    x?: number
  ): void {
    if (this.gameplayAudioBlocked) return;

    let materialStr: string;
    let rawVelocity: number;
    if (typeof materialOrSpeed === 'number') {
      rawVelocity = materialOrSpeed * 3.5;
      materialStr = typeof velocityOrMaterial === 'string' ? velocityOrMaterial : 'crimson';
    } else {
      materialStr = materialOrSpeed;
      rawVelocity = typeof velocityOrMaterial === 'number' ? velocityOrMaterial : 2.0;
    }

    const mat: MarbleMaterialType = normalizeMarbleMaterial(materialStr);
    const minThreshold = AUDIO_CONFIG.marbleImpactThresholds[mat] ?? 0.45;
    if (rawVelocity < minThreshold) {
      return;
    }

    const sfxMap: Record<MarbleMaterialType, SfxAssetId> = {
      crimson: 'marble_crimson_impact',
      glass: 'marble_glass_impact',
      steel: 'marble_steel_impact',
      wood: 'marble_wood_impact',
      glowing: 'marble_glow_impact',
    };
    const sfxId = sfxMap[mat];

    if (!this.canTriggerSound(sfxId)) return;

    // Track consecutive bounce combo within 600 ms window (Section 23)
    const nowMs = performance.now();
    if (nowMs - this.lastBounceTimeMs <= AUDIO_CONFIG.marbleBounceWindow) {
      this.bounceComboCount = Math.min(7, this.bounceComboCount + 1);
    } else {
      this.bounceComboCount = 0;
    }
    this.lastBounceTimeMs = nowMs;

    const comboPitchMultiplier = 1.0 + Math.min(0.24, this.bounceComboCount * 0.04);
    this.advanceChainCombo(x, false);

    const normalizedVel = clamp(rawVelocity / 5.5, 0.22, 1.0);
    if (normalizedVel > 0.65) {
      this.onDuckMusic(2.0, 150);
    }

    const pan = worldXToStereoPan(x);
    const reverbSend = mat === 'glass' ? 0.28 : mat === 'glowing' ? 0.26 : 0.14;

    // Layer subtle wood plank thud beneath the marble impact
    this.playBufferedAsset({
      id: 'wood_knock_01',
      volume: normalizedVel * 0.45,
      pitchMultiplier: 0.92 + normalizedVel * 0.14,
      pan,
      reverbSend: 0.1,
    });

    // Musical wooden xylophone combo escalation on consecutive bounces!
    if (this.bounceComboCount >= 1) {
      const comboId = COMBO_ASSET_IDS[Math.min(COMBO_ASSET_IDS.length - 1, this.bounceComboCount - 1)];
      this.playBufferedAsset({
        id: comboId,
        volume: clamp(0.24 + normalizedVel * 0.25, 0.2, 0.48),
        pan,
        reverbSend: 0.24,
      });
    }

    if (
      this.playBufferedAsset({
        id: sfxId,
        volume: clamp(0.38 + normalizedVel * 0.62, 0.3, 1.0),
        pitchMultiplier: comboPitchMultiplier,
        pan,
        reverbSend,
      })
    ) {
      return;
    }

    // Procedural fallback
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialOutput(ctx, 'PHYSICS', pan, reverbSend);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = mat === 'steel' || mat === 'wood' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(740 * comboPitchMultiplier, now);
    osc.frequency.exponentialRampToValueAtTime(360 * comboPitchMultiplier, now + 0.055);
    gain.gain.setValueAtTime(clamp(normalizedVel * 0.22, 0.04, 0.24), now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.06);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playMarbleBounce(
    material: string | MarbleMaterialType = 'crimson',
    velocity = 2.4,
    x?: number
  ): void {
    this.playMarbleImpact(material, velocity, x);
  }

  public playMarbleDrop(
    material: string | MarbleMaterialType = 'crimson',
    x?: number
  ): void {
    if (this.gameplayAudioBlocked) return;
    if (!this.canTriggerSound('marble_drop')) return;
    const pan = worldXToStereoPan(x);
    this.playBufferedAsset({ id: 'marble_drop', volume: 0.72, pan, reverbSend: 0.14 });
    this.playMarbleImpact(material, 2.8, x);
  }

  public playMarbleRollTick(
    speedOrMaterial: number | string = 0.5,
    materialTag = 'crimson',
    x?: number
  ): void {
    if (this.gameplayAudioBlocked) return;
    if (!this.canTriggerSound('marble_roll')) return;

    let speedRatio = 0.55;
    let matStr = materialTag;
    if (typeof speedOrMaterial === 'string') {
      matStr = speedOrMaterial;
    } else {
      speedRatio = clamp(speedOrMaterial, 0.15, 1.0);
    }

    const mat = normalizeMarbleMaterial(matStr);
    const matPitch =
      mat === 'glass'
        ? 1.24
        : mat === 'glowing'
          ? 1.3
          : mat === 'steel'
            ? 0.92
            : mat === 'wood'
              ? 0.86
              : 1.0;

    const pan = worldXToStereoPan(x);
    if (
      this.playBufferedAsset({
        id: 'marble_roll',
        volume: clamp(0.28 + speedRatio * 0.45, 0.24, 0.72),
        pitchMultiplier: clamp(matPitch + speedRatio * 0.16, 0.75, 1.55),
        pan,
        reverbSend: mat === 'glass' ? 0.12 : 0.04,
      })
    ) {
      return;
    }

    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialOutput(ctx, 'PHYSICS', pan, 0.04);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180 * matPitch, now);
    osc.frequency.exponentialRampToValueAtTime(110 * matPitch, now + 0.028);
    gain.gain.setValueAtTime(clamp(speedRatio * 0.05, 0.012, 0.06), now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.032);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  // ===========================================================================
  // 24. SKID / SLIDE
  // ===========================================================================

  public playWoodSkid(intensity = 0.5, x?: number): void {
    if (this.gameplayAudioBlocked) return;
    if (!this.canTriggerSound('wood_skid')) return;

    const clamped = clamp(intensity, 0.2, 1.0);
    const pan = worldXToStereoPan(x);
    if (
      this.playBufferedAsset({
        id: 'wood_skid',
        volume: clamp(0.35 + clamped * 0.65, 0.3, 1.0),
        pitchMultiplier: 0.92 + clamped * 0.18,
        pan,
        reverbSend: 0.08,
      })
    ) {
      return;
    }
  }

  // ===========================================================================
  // 25–28. CARPENTER POWER TOOLS (HAMMER, DRILL, UNDO, HINT)
  // ===========================================================================

  public playHammerSmash(x?: number): void {
    if (!this.canTriggerSound('hammer_smash')) return;
    this.onDuckMusic(4.0, 320);
    this.advanceChainCombo(x, false);

    const pan = worldXToStereoPan(x);
    this.playBufferedAsset({
      id: 'wood_knock_heavy',
      volume: 0.8,
      pan,
      reverbSend: 0.16,
    });
    if (this.playBufferedAsset({ id: 'hammer_smash', pan, reverbSend: 0.24 })) {
      return;
    }
  }

  public playDrillInsert(x?: number): void {
    if (!this.canTriggerSound('drill_insert')) return;
    this.onDuckMusic(2.5, 280);

    const pan = worldXToStereoPan(x);
    if (this.playBufferedAsset({ id: 'drill_insert', pan, reverbSend: 0.14 })) {
      // Crisp lock click as the new brass pin seats into the plank
      this.playBufferedAsset({
        id: 'toggle',
        volume: 0.65,
        pan,
        reverbSend: 0.1,
        delaySec: 0.26,
      });
      return;
    }
  }

  public playUndoRewind(): void {
    if (!this.canTriggerSound('undo_rewind')) return;
    if (this.playBufferedAsset({ id: 'undo_rewind', reverbSend: 0.12 })) {
      return;
    }
  }

  public playHintChime(): void {
    if (!this.canTriggerSound('hint_chime')) return;
    this.onDuckMusic(2.5, 340);
    if (this.playBufferedAsset({ id: 'hint_chime', reverbSend: 0.24 })) {
      return;
    }
  }

  // ===========================================================================
  // 29–31. CUP CAPTURE, CONFETTI BURST, GEMS, STARS & WIN FANFARE
  // ===========================================================================

  public playCupCapture(options?: {
    isFinalMarble?: boolean;
    totalMarbles?: number;
    x?: number;
  }): void {
    if (!this.canTriggerSound('cup_capture')) return;

    this.onDuckMusic(3.5, 360);
    this.advanceChainCombo(options?.x, false);

    const isFinal = options?.isFinalMarble ?? true;
    const totalMarbles = options?.totalMarbles ?? 1;
    const pan = worldXToStereoPan(options?.x);

    // Layer 1: Hollow barrel thump
    this.playBufferedAsset({
      id: 'marble_wood_impact',
      volume: 0.85,
      pitchMultiplier: 0.86,
      pan,
      reverbSend: 0.16,
    });

    // Layer 2: Ascending celebratory xylophone chime (shifted higher on final marble!)
    const pitchBoost = totalMarbles > 1 && !isFinal ? 0.94 : totalMarbles > 1 && isFinal ? 1.12 : 1.02;
    this.playBufferedAsset({
      id: 'cup_capture',
      pitchMultiplier: pitchBoost,
      pan,
      reverbSend: 0.24,
      delaySec: 0.05,
    });
  }

  public playConfettiBurst(): void {
    if (!this.canTriggerSound('confetti_burst')) return;
    this.playBufferedAsset({ id: 'confetti_burst', reverbSend: 0.18 });
    this.playBufferedAsset({
      id: 'combo_08',
      volume: 0.55,
      reverbSend: 0.26,
      delaySec: 0.045,
    });
  }

  public playWinFanfare(): void {
    if (!this.canTriggerSound('win_fanfare')) return;
    this.onDuckMusic(5.0, 1200);
    this.playBufferedAsset({ id: 'win_fanfare', reverbSend: 0.22 });
  }

  public playGemCollect(): void {
    if (!this.canTriggerSound('gem_collect')) return;
    this.onDuckMusic(2.0, 260);
    this.playBufferedAsset({ id: 'gem_collect', reverbSend: 0.22 });
  }

  public playStarPop(starIndex: number): void {
    const idx = clamp(Math.floor(starIndex) - 1, 0, 2);
    const starIds: SfxAssetId[] = ['combo_02', 'combo_04', 'combo_06'];
    const id = starIds[idx];
    if (!this.canTriggerSound(id, 30)) return;
    this.playBufferedAsset({ id, volume: 0.72, reverbSend: 0.2 });
  }

  // ===========================================================================
  // 32 & 33. TIMER & FAILURE AUDIO
  // ===========================================================================

  public playTimerTick(urgent = false): void {
    const id: SfxAssetId = urgent ? 'timer_urgent' : 'timer_tick';
    if (!this.canTriggerSound(id)) return;
    if (urgent) {
      this.onDuckMusic(2.0, 220);
    }
    this.playBufferedAsset({
      id,
      pitchMultiplier: urgent ? 1.08 : 1.0,
      reverbSend: 0.08,
    });
  }

  public playTimerUrgent(): void {
    this.playTimerTick(true);
  }

  public playLoseSound(reason: 'OUT_OF_BOUNDS' | 'HAZARD_CUP' | 'TIMEOUT' = 'OUT_OF_BOUNDS'): void {
    const id: SfxAssetId = reason === 'HAZARD_CUP' ? 'hazard' : 'lose';
    if (!this.canTriggerSound(id)) return;

    this.setGameplayAudioBlocked(true);
    this.onDuckMusic(4.5, 700);
    this.playBufferedAsset({ id, reverbSend: 0.18 });
  }

  public playHazardSound(): void {
    this.playLoseSound('HAZARD_CUP');
  }

  // ===========================================================================
  // 34. DISTINCT UI SOUNDS
  // ===========================================================================

  public playUIHover(): void {
    if (!this.canTriggerSound('button_hover')) return;
    this.playBufferedAsset({ id: 'button_hover' });
  }

  public playUIClick(): void {
    if (!this.canTriggerSound('button_click')) return;
    this.playBufferedAsset({ id: 'button_click', reverbSend: 0.04 });
  }

  public playUIError(): void {
    if (!this.canTriggerSound('ui_error')) return;
    this.playBufferedAsset({ id: 'ui_error', reverbSend: 0.05 });
  }

  public playLevelSelect(): void {
    if (!this.canTriggerSound('level_select')) return;
    this.onDuckMusic(2.5, 450);
    this.playBufferedAsset({ id: 'level_select', reverbSend: 0.18 });
  }

  public playMenuOpen(): void {
    if (!this.canTriggerSound('menu_open')) return;
    this.playBufferedAsset({ id: 'menu_open', reverbSend: 0.08 });
  }

  public playMenuClose(): void {
    if (!this.canTriggerSound('menu_close')) return;
    this.playBufferedAsset({ id: 'menu_close', reverbSend: 0.08 });
  }

  public playToggle(on = true): void {
    const id: SfxAssetId = on ? 'toggle' : 'toggle_off';
    if (!this.canTriggerSound(id)) return;
    this.playBufferedAsset({ id, reverbSend: 0.05 });
  }

  public playShutterWipe(): void {
    if (!this.canTriggerSound('shutter_wipe')) return;
    this.playBufferedAsset({ id: 'shutter_wipe', reverbSend: 0.14 });
  }
}
