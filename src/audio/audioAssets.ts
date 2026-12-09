import { AUDIO_CONFIG } from './audioConfig';

export type SfxAssetId =
  | 'pin_hover'
  | 'pin_wood_pop'
  | 'pin_wood_pop_02'
  | 'pin_wood_pop_03'
  | 'pin_brass_pop'
  | 'pin_crimson_pop'
  | 'plank_swing'
  | 'wood_knock_01'
  | 'wood_knock_02'
  | 'wood_knock_03'
  | 'wood_knock_heavy'
  | 'wood_skid'
  | 'wood_creak'
  | 'marble_crimson_impact'
  | 'marble_glass_impact'
  | 'marble_steel_impact'
  | 'marble_wood_impact'
  | 'marble_glow_impact'
  | 'marble_roll'
  | 'marble_bounce'
  | 'marble_drop'
  | 'hammer_smash'
  | 'drill_insert'
  | 'undo_rewind'
  | 'hint_chime'
  | 'cup_capture'
  | 'confetti_burst'
  | 'win_fanfare'
  | 'gem_collect'
  | 'combo_01'
  | 'combo_02'
  | 'combo_03'
  | 'combo_04'
  | 'combo_05'
  | 'combo_06'
  | 'combo_07'
  | 'combo_08'
  | 'timer_tick'
  | 'timer_urgent'
  | 'lose'
  | 'hazard'
  | 'button_hover'
  | 'button_click'
  | 'menu_open'
  | 'menu_close'
  | 'level_select'
  | 'toggle'
  | 'toggle_off'
  | 'shutter_wipe'
  | 'ui_error';

export type AudioBusCategory = 'PHYSICS' | 'UI' | 'TOOLS' | 'REWARDS' | 'AMBIENCE';

export interface SfxAssetDefinition {
  id: SfxAssetId;
  path: string;
  fallbackAssetPath: string;
  bus: AudioBusCategory;
  defaultVolume: number;
  cooldownMs: number;
  priority: number;
  pitchVariation: number;
  maxInstances: number;
  preload: boolean;
}

export const SFX_ASSET_REGISTRY: Record<SfxAssetId, SfxAssetDefinition> = {
  // Pins
  pin_hover: {
    id: 'pin_hover',
    path: '/audio/sfx/pins/pin_hover.wav',
    fallbackAssetPath: '/assets/pin_hover.wav',
    bus: 'UI',
    defaultVolume: 0.44,
    cooldownMs: AUDIO_CONFIG.pinHoverCooldown,
    priority: AUDIO_CONFIG.priorities.HOVER,
    pitchVariation: 0.05,
    maxInstances: 3,
    preload: true,
  },
  pin_wood_pop: {
    id: 'pin_wood_pop',
    path: '/audio/sfx/pins/pin_wood_pop.wav',
    fallbackAssetPath: '/assets/pin_wood_pop.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.88,
    cooldownMs: 35,
    priority: AUDIO_CONFIG.priorities.PIN_POP,
    pitchVariation: 0.06,
    maxInstances: 4,
    preload: true,
  },
  pin_wood_pop_02: {
    id: 'pin_wood_pop_02',
    path: '/audio/sfx/pins/pin_wood_pop_02.wav',
    fallbackAssetPath: '/assets/pin_wood_pop_02.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.86,
    cooldownMs: 35,
    priority: AUDIO_CONFIG.priorities.PIN_POP,
    pitchVariation: 0.06,
    maxInstances: 4,
    preload: true,
  },
  pin_wood_pop_03: {
    id: 'pin_wood_pop_03',
    path: '/audio/sfx/pins/pin_wood_pop_03.wav',
    fallbackAssetPath: '/assets/pin_wood_pop_03.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.86,
    cooldownMs: 35,
    priority: AUDIO_CONFIG.priorities.PIN_POP,
    pitchVariation: 0.06,
    maxInstances: 4,
    preload: true,
  },
  pin_brass_pop: {
    id: 'pin_brass_pop',
    path: '/audio/sfx/pins/pin_brass_pop.wav',
    fallbackAssetPath: '/assets/pin_brass_pop.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.9,
    cooldownMs: 35,
    priority: AUDIO_CONFIG.priorities.PIN_POP,
    pitchVariation: 0.04,
    maxInstances: 4,
    preload: true,
  },
  pin_crimson_pop: {
    id: 'pin_crimson_pop',
    path: '/audio/sfx/pins/pin_crimson_pop.wav',
    fallbackAssetPath: '/assets/pin_crimson_pop.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.9,
    cooldownMs: 35,
    priority: AUDIO_CONFIG.priorities.PIN_POP,
    pitchVariation: 0.04,
    maxInstances: 4,
    preload: true,
  },

  // Wood & Planks
  plank_swing: {
    id: 'plank_swing',
    path: '/audio/sfx/wood/plank_swing.wav',
    fallbackAssetPath: '/assets/plank_swing.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.56,
    cooldownMs: 70,
    priority: AUDIO_CONFIG.priorities.WOOD_KNOCK,
    pitchVariation: 0.07,
    maxInstances: 3,
    preload: true,
  },
  wood_knock_01: {
    id: 'wood_knock_01',
    path: '/audio/sfx/wood/wood_knock_01.wav',
    fallbackAssetPath: '/assets/wood_knock_01.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.78,
    cooldownMs: 38,
    priority: AUDIO_CONFIG.priorities.WOOD_KNOCK,
    pitchVariation: 0.1,
    maxInstances: 5,
    preload: true,
  },
  wood_knock_02: {
    id: 'wood_knock_02',
    path: '/audio/sfx/wood/wood_knock_02.wav',
    fallbackAssetPath: '/assets/wood_knock_02.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.78,
    cooldownMs: 38,
    priority: AUDIO_CONFIG.priorities.WOOD_KNOCK,
    pitchVariation: 0.1,
    maxInstances: 5,
    preload: true,
  },
  wood_knock_03: {
    id: 'wood_knock_03',
    path: '/audio/sfx/wood/wood_knock_03.wav',
    fallbackAssetPath: '/assets/wood_knock_03.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.78,
    cooldownMs: 38,
    priority: AUDIO_CONFIG.priorities.WOOD_KNOCK,
    pitchVariation: 0.1,
    maxInstances: 5,
    preload: true,
  },
  wood_knock_heavy: {
    id: 'wood_knock_heavy',
    path: '/audio/sfx/wood/wood_knock_heavy.wav',
    fallbackAssetPath: '/assets/wood_knock_heavy.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.85,
    cooldownMs: 45,
    priority: AUDIO_CONFIG.priorities.WOOD_KNOCK + 1,
    pitchVariation: 0.08,
    maxInstances: 3,
    preload: true,
  },
  wood_skid: {
    id: 'wood_skid',
    path: '/audio/sfx/wood/wood_skid.wav',
    fallbackAssetPath: '/assets/wood_skid.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.42,
    cooldownMs: 95,
    priority: AUDIO_CONFIG.priorities.MARBLE_ROLL,
    pitchVariation: 0.07,
    maxInstances: 2,
    preload: false,
  },
  wood_creak: {
    id: 'wood_creak',
    path: '/audio/sfx/wood/wood_creak.wav',
    fallbackAssetPath: '/assets/wood_creak.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.5,
    cooldownMs: 110,
    priority: AUDIO_CONFIG.priorities.WOOD_KNOCK,
    pitchVariation: 0.06,
    maxInstances: 2,
    preload: false,
  },

  // Marbles
  marble_crimson_impact: {
    id: 'marble_crimson_impact',
    path: '/audio/sfx/marble/marble_crimson_impact.wav',
    fallbackAssetPath: '/assets/marble_crimson_impact.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.82,
    cooldownMs: 32,
    priority: AUDIO_CONFIG.priorities.MARBLE_IMPACT,
    pitchVariation: 0.06,
    maxInstances: 6,
    preload: true,
  },
  marble_glass_impact: {
    id: 'marble_glass_impact',
    path: '/audio/sfx/marble/marble_glass_impact.wav',
    fallbackAssetPath: '/assets/marble_glass_impact.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.82,
    cooldownMs: 32,
    priority: AUDIO_CONFIG.priorities.MARBLE_IMPACT,
    pitchVariation: 0.06,
    maxInstances: 6,
    preload: false,
  },
  marble_steel_impact: {
    id: 'marble_steel_impact',
    path: '/audio/sfx/marble/marble_steel_impact.wav',
    fallbackAssetPath: '/assets/marble_steel_impact.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.86,
    cooldownMs: 32,
    priority: AUDIO_CONFIG.priorities.MARBLE_IMPACT,
    pitchVariation: 0.05,
    maxInstances: 6,
    preload: false,
  },
  marble_wood_impact: {
    id: 'marble_wood_impact',
    path: '/audio/sfx/marble/marble_wood_impact.wav',
    fallbackAssetPath: '/assets/marble_wood_impact.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.8,
    cooldownMs: 32,
    priority: AUDIO_CONFIG.priorities.MARBLE_IMPACT,
    pitchVariation: 0.07,
    maxInstances: 6,
    preload: false,
  },
  marble_glow_impact: {
    id: 'marble_glow_impact',
    path: '/audio/sfx/marble/marble_glow_impact.wav',
    fallbackAssetPath: '/assets/marble_glow_impact.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.82,
    cooldownMs: 32,
    priority: AUDIO_CONFIG.priorities.MARBLE_IMPACT,
    pitchVariation: 0.05,
    maxInstances: 6,
    preload: false,
  },
  marble_roll: {
    id: 'marble_roll',
    path: '/audio/sfx/marble/marble_roll.wav',
    fallbackAssetPath: '/assets/marble_roll.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.34,
    cooldownMs: 26,
    priority: AUDIO_CONFIG.priorities.MARBLE_ROLL,
    pitchVariation: 0.08,
    maxInstances: 5,
    preload: true,
  },
  marble_bounce: {
    id: 'marble_bounce',
    path: '/audio/sfx/marble/marble_bounce.wav',
    fallbackAssetPath: '/assets/marble_bounce.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.78,
    cooldownMs: 28,
    priority: AUDIO_CONFIG.priorities.MAJOR_MARBLE_COMBO,
    pitchVariation: 0.05,
    maxInstances: 6,
    preload: true,
  },
  marble_drop: {
    id: 'marble_drop',
    path: '/audio/sfx/marble/marble_drop.wav',
    fallbackAssetPath: '/assets/marble_drop.wav',
    bus: 'PHYSICS',
    defaultVolume: 0.78,
    cooldownMs: 45,
    priority: AUDIO_CONFIG.priorities.MARBLE_IMPACT,
    pitchVariation: 0.06,
    maxInstances: 4,
    preload: false,
  },

  // Tools
  hammer_smash: {
    id: 'hammer_smash',
    path: '/audio/sfx/tools/hammer_smash.wav',
    fallbackAssetPath: '/assets/hammer_smash.wav',
    bus: 'TOOLS',
    defaultVolume: 0.95,
    cooldownMs: 90,
    priority: AUDIO_CONFIG.priorities.HAMMER,
    pitchVariation: 0.05,
    maxInstances: 3,
    preload: false,
  },
  drill_insert: {
    id: 'drill_insert',
    path: '/audio/sfx/tools/drill_insert.wav',
    fallbackAssetPath: '/assets/drill_insert.wav',
    bus: 'TOOLS',
    defaultVolume: 0.85,
    cooldownMs: 90,
    priority: AUDIO_CONFIG.priorities.PIN_POP,
    pitchVariation: 0.04,
    maxInstances: 3,
    preload: false,
  },
  undo_rewind: {
    id: 'undo_rewind',
    path: '/audio/sfx/tools/undo_rewind.wav',
    fallbackAssetPath: '/assets/undo_rewind.wav',
    bus: 'TOOLS',
    defaultVolume: 0.82,
    cooldownMs: 80,
    priority: AUDIO_CONFIG.priorities.PIN_POP,
    pitchVariation: 0.03,
    maxInstances: 2,
    preload: false,
  },
  hint_chime: {
    id: 'hint_chime',
    path: '/audio/sfx/tools/hint_chime.wav',
    fallbackAssetPath: '/assets/hint_chime.wav',
    bus: 'REWARDS',
    defaultVolume: 0.84,
    cooldownMs: 120,
    priority: AUDIO_CONFIG.priorities.PIN_POP,
    pitchVariation: 0.02,
    maxInstances: 2,
    preload: false,
  },

  // Goals, Rewards & Combos
  cup_capture: {
    id: 'cup_capture',
    path: '/audio/sfx/goals/cup_capture.wav',
    fallbackAssetPath: '/assets/cup_capture.wav',
    bus: 'REWARDS',
    defaultVolume: 0.92,
    cooldownMs: 80,
    priority: AUDIO_CONFIG.priorities.CUP_CAPTURE,
    pitchVariation: 0.02,
    maxInstances: 3,
    preload: true,
  },
  confetti_burst: {
    id: 'confetti_burst',
    path: '/audio/sfx/goals/confetti_burst.wav',
    fallbackAssetPath: '/assets/confetti_burst.wav',
    bus: 'REWARDS',
    defaultVolume: 0.88,
    cooldownMs: 90,
    priority: AUDIO_CONFIG.priorities.CUP_CAPTURE,
    pitchVariation: 0.05,
    maxInstances: 4,
    preload: true,
  },
  win_fanfare: {
    id: 'win_fanfare',
    path: '/audio/sfx/goals/win_fanfare.wav',
    fallbackAssetPath: '/assets/win_fanfare.wav',
    bus: 'REWARDS',
    defaultVolume: 0.95,
    cooldownMs: 250,
    priority: AUDIO_CONFIG.priorities.VICTORY,
    pitchVariation: 0.0,
    maxInstances: 2,
    preload: true,
  },
  gem_collect: {
    id: 'gem_collect',
    path: '/audio/sfx/goals/gem_collect.wav',
    fallbackAssetPath: '/assets/gem_collect.wav',
    bus: 'REWARDS',
    defaultVolume: 0.86,
    cooldownMs: 90,
    priority: AUDIO_CONFIG.priorities.CUP_CAPTURE,
    pitchVariation: 0.03,
    maxInstances: 3,
    preload: false,
  },
  combo_01: {
    id: 'combo_01',
    path: '/audio/sfx/goals/combo_01.wav',
    fallbackAssetPath: '/assets/combo_01.wav',
    bus: 'REWARDS',
    defaultVolume: 0.65,
    cooldownMs: 45,
    priority: AUDIO_CONFIG.priorities.MAJOR_MARBLE_COMBO,
    pitchVariation: 0.01,
    maxInstances: 4,
    preload: true,
  },
  combo_02: {
    id: 'combo_02',
    path: '/audio/sfx/goals/combo_02.wav',
    fallbackAssetPath: '/assets/combo_02.wav',
    bus: 'REWARDS',
    defaultVolume: 0.68,
    cooldownMs: 45,
    priority: AUDIO_CONFIG.priorities.MAJOR_MARBLE_COMBO,
    pitchVariation: 0.01,
    maxInstances: 4,
    preload: false,
  },
  combo_03: {
    id: 'combo_03',
    path: '/audio/sfx/goals/combo_03.wav',
    fallbackAssetPath: '/assets/combo_03.wav',
    bus: 'REWARDS',
    defaultVolume: 0.7,
    cooldownMs: 45,
    priority: AUDIO_CONFIG.priorities.MAJOR_MARBLE_COMBO,
    pitchVariation: 0.01,
    maxInstances: 4,
    preload: false,
  },
  combo_04: {
    id: 'combo_04',
    path: '/audio/sfx/goals/combo_04.wav',
    fallbackAssetPath: '/assets/combo_04.wav',
    bus: 'REWARDS',
    defaultVolume: 0.72,
    cooldownMs: 45,
    priority: AUDIO_CONFIG.priorities.MAJOR_MARBLE_COMBO,
    pitchVariation: 0.01,
    maxInstances: 4,
    preload: false,
  },
  combo_05: {
    id: 'combo_05',
    path: '/audio/sfx/goals/combo_05.wav',
    fallbackAssetPath: '/assets/combo_05.wav',
    bus: 'REWARDS',
    defaultVolume: 0.74,
    cooldownMs: 45,
    priority: AUDIO_CONFIG.priorities.MAJOR_MARBLE_COMBO,
    pitchVariation: 0.01,
    maxInstances: 4,
    preload: false,
  },
  combo_06: {
    id: 'combo_06',
    path: '/audio/sfx/goals/combo_06.wav',
    fallbackAssetPath: '/assets/combo_06.wav',
    bus: 'REWARDS',
    defaultVolume: 0.76,
    cooldownMs: 45,
    priority: AUDIO_CONFIG.priorities.MAJOR_MARBLE_COMBO,
    pitchVariation: 0.01,
    maxInstances: 4,
    preload: false,
  },
  combo_07: {
    id: 'combo_07',
    path: '/audio/sfx/goals/combo_07.wav',
    fallbackAssetPath: '/assets/combo_07.wav',
    bus: 'REWARDS',
    defaultVolume: 0.78,
    cooldownMs: 45,
    priority: AUDIO_CONFIG.priorities.MAJOR_MARBLE_COMBO,
    pitchVariation: 0.01,
    maxInstances: 4,
    preload: false,
  },
  combo_08: {
    id: 'combo_08',
    path: '/audio/sfx/goals/combo_08.wav',
    fallbackAssetPath: '/assets/combo_08.wav',
    bus: 'REWARDS',
    defaultVolume: 0.82,
    cooldownMs: 45,
    priority: AUDIO_CONFIG.priorities.MAJOR_MARBLE_COMBO,
    pitchVariation: 0.0,
    maxInstances: 4,
    preload: false,
  },

  // Timer
  timer_tick: {
    id: 'timer_tick',
    path: '/audio/sfx/timer/timer_tick.wav',
    fallbackAssetPath: '/assets/timer_tick.wav',
    bus: 'UI',
    defaultVolume: 0.58,
    cooldownMs: 250,
    priority: AUDIO_CONFIG.priorities.UI,
    pitchVariation: 0.02,
    maxInstances: 2,
    preload: true,
  },
  timer_urgent: {
    id: 'timer_urgent',
    path: '/audio/sfx/timer/timer_urgent.wav',
    fallbackAssetPath: '/assets/timer_urgent.wav',
    bus: 'UI',
    defaultVolume: 0.82,
    cooldownMs: 200,
    priority: AUDIO_CONFIG.priorities.PIN_POP,
    pitchVariation: 0.02,
    maxInstances: 2,
    preload: true,
  },

  // Failure
  lose: {
    id: 'lose',
    path: '/audio/sfx/failure/lose.wav',
    fallbackAssetPath: '/assets/lose.wav',
    bus: 'REWARDS',
    defaultVolume: 0.84,
    cooldownMs: 200,
    priority: AUDIO_CONFIG.priorities.CUP_CAPTURE,
    pitchVariation: 0.0,
    maxInstances: 2,
    preload: true,
  },
  hazard: {
    id: 'hazard',
    path: '/audio/sfx/failure/hazard.wav',
    fallbackAssetPath: '/assets/hazard.wav',
    bus: 'REWARDS',
    defaultVolume: 0.88,
    cooldownMs: 200,
    priority: AUDIO_CONFIG.priorities.CUP_CAPTURE,
    pitchVariation: 0.0,
    maxInstances: 2,
    preload: true,
  },

  // UI
  button_hover: {
    id: 'button_hover',
    path: '/audio/sfx/ui/button_hover.wav',
    fallbackAssetPath: '/assets/button_hover.wav',
    bus: 'UI',
    defaultVolume: 0.36,
    cooldownMs: 65,
    priority: AUDIO_CONFIG.priorities.HOVER,
    pitchVariation: 0.04,
    maxInstances: 3,
    preload: true,
  },
  button_click: {
    id: 'button_click',
    path: '/audio/sfx/ui/button_click.wav',
    fallbackAssetPath: '/assets/button_click.wav',
    bus: 'UI',
    defaultVolume: 0.68,
    cooldownMs: 35,
    priority: AUDIO_CONFIG.priorities.UI,
    pitchVariation: 0.04,
    maxInstances: 4,
    preload: true,
  },
  menu_open: {
    id: 'menu_open',
    path: '/audio/sfx/ui/menu_open.wav',
    fallbackAssetPath: '/assets/menu_open.wav',
    bus: 'UI',
    defaultVolume: 0.65,
    cooldownMs: 60,
    priority: AUDIO_CONFIG.priorities.UI,
    pitchVariation: 0.03,
    maxInstances: 2,
    preload: false,
  },
  menu_close: {
    id: 'menu_close',
    path: '/audio/sfx/ui/menu_close.wav',
    fallbackAssetPath: '/assets/menu_close.wav',
    bus: 'UI',
    defaultVolume: 0.62,
    cooldownMs: 60,
    priority: AUDIO_CONFIG.priorities.UI,
    pitchVariation: 0.03,
    maxInstances: 2,
    preload: false,
  },
  level_select: {
    id: 'level_select',
    path: '/audio/sfx/ui/level_select.wav',
    fallbackAssetPath: '/assets/level_select.wav',
    bus: 'UI',
    defaultVolume: 0.78,
    cooldownMs: 60,
    priority: AUDIO_CONFIG.priorities.UI,
    pitchVariation: 0.02,
    maxInstances: 2,
    preload: true,
  },
  toggle: {
    id: 'toggle',
    path: '/audio/sfx/ui/toggle.wav',
    fallbackAssetPath: '/assets/toggle.wav',
    bus: 'UI',
    defaultVolume: 0.62,
    cooldownMs: 45,
    priority: AUDIO_CONFIG.priorities.UI,
    pitchVariation: 0.04,
    maxInstances: 3,
    preload: false,
  },
  toggle_off: {
    id: 'toggle_off',
    path: '/audio/sfx/ui/toggle_off.wav',
    fallbackAssetPath: '/assets/toggle_off.wav',
    bus: 'UI',
    defaultVolume: 0.62,
    cooldownMs: 45,
    priority: AUDIO_CONFIG.priorities.UI,
    pitchVariation: 0.04,
    maxInstances: 3,
    preload: false,
  },
  shutter_wipe: {
    id: 'shutter_wipe',
    path: '/audio/sfx/ui/shutter_wipe.wav',
    fallbackAssetPath: '/assets/shutter_wipe.wav',
    bus: 'UI',
    defaultVolume: 0.56,
    cooldownMs: 120,
    priority: AUDIO_CONFIG.priorities.UI,
    pitchVariation: 0.04,
    maxInstances: 2,
    preload: true,
  },
  ui_error: {
    id: 'ui_error',
    path: '/audio/sfx/ui/ui_error.wav',
    fallbackAssetPath: '/assets/ui_error.wav',
    bus: 'UI',
    defaultVolume: 0.68,
    cooldownMs: 120,
    priority: AUDIO_CONFIG.priorities.UI,
    pitchVariation: 0.02,
    maxInstances: 2,
    preload: false,
  },
};

export const MUSIC_ASSET_PATHS = {
  'marimba-workshop': '/audio/music/artisans_marimba.mp3',
  'clockwork-kalimba': '/audio/music/clockwork_kalimba.mp3',
  'cozy-hearth': '/audio/music/hearthside_lute.mp3',
  'master-finale': '/audio/music/grand_contraption.mp3',
} as const;
