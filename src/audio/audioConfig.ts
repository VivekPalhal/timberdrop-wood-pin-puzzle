export const AUDIO_STORAGE_KEY = 'timberdrop_audio_settings';

export type MarbleMaterialType = 'crimson' | 'glass' | 'steel' | 'wood' | 'glowing';
export type PinMaterialType = 'wood' | 'brass' | 'crimson';

export type MusicIntensityState =
  | 'CALM'
  | 'NORMAL'
  | 'ACTIVE'
  | 'INTENSE'
  | 'VICTORY'
  | 'FAILURE';

export interface UserAudioSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  uiVolume: number;
  ambienceVolume: number;
  muted: boolean;
  soundEnabled: boolean;
  musicEnabled: boolean;
}

export const AUDIO_CONFIG = {
  masterVolume: 1.0,
  sfxVolume: 0.85,
  musicVolume: 0.55,
  uiVolume: 0.65,
  ambienceVolume: 0.35,

  // Cooldowns & Gating
  pinHoverCooldown: 70,          // ms between pin hover ticks
  marbleRollDistance: 38,        // px of rolling before next grain tick
  marbleBounceWindow: 600,       // ms window for consecutive bounce pitch escalation
  comboResetTime: 600,           // ms window before bounce/chain combo resets
  maximumConcurrentSounds: 24,   // hard voice limit for mobile/browser performance
  crossfadeDurationMs: 750,      // smooth BGM crossfade duration (600-1000ms)

  // Material-specific minimum impact velocity thresholds (Section 39 & 61)
  marbleImpactThresholds: {
    wood: 0.52,
    crimson: 0.48,
    glass: 0.38,
    steel: 0.44,
    glowing: 0.40,
  } as Record<MarbleMaterialType, number>,

  // Gameplay Music Intensity Multipliers (Section 9)
  musicIntensityVolumes: {
    CALM: 0.45,
    NORMAL: 0.55,
    ACTIVE: 0.60,
    INTENSE: 0.65,
    VICTORY: 0.35,
    FAILURE: 0.40,
  } as Record<MusicIntensityState, number>,

  // Sound Priority Ranking (Section 35)
  priorities: {
    VICTORY: 10,
    CUP_CAPTURE: 9,
    MAJOR_MARBLE_COMBO: 8,
    HAMMER: 7,
    PIN_POP: 6,
    MARBLE_IMPACT: 5,
    WOOD_KNOCK: 4,
    UI: 3,
    MARBLE_ROLL: 2,
    HOVER: 1,
  },

  // Optional debug flag (Section 49)
  AUDIO_DEBUG: false,
};

export const DEFAULT_USER_AUDIO_SETTINGS: UserAudioSettings = {
  masterVolume: AUDIO_CONFIG.masterVolume,
  musicVolume: AUDIO_CONFIG.musicVolume,
  sfxVolume: AUDIO_CONFIG.sfxVolume,
  uiVolume: AUDIO_CONFIG.uiVolume,
  ambienceVolume: AUDIO_CONFIG.ambienceVolume,
  muted: false,
  soundEnabled: true,
  musicEnabled: true,
};
