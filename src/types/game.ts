export interface PinDef {
  id?: number;
  x: number;
  y: number;
  label?: string;
  color?: 'wood' | 'brass' | 'crimson';
}

export interface PlankDef {
  points: [[number, number], [number, number]];
  pinIds: number[];
  thickness?: number;
  variant?: 'oak' | 'maple' | 'walnut';
  isObstacle?: boolean;
}

export interface StaticBlockDef {
  points: [[number, number], [number, number]];
  thickness?: number;
}

export interface BallDef {
  x: number;
  y: number;
  radius?: number;
  color?: 'crimson' | 'gold' | 'cobalt';
}

export interface CupDef {
  x: number;
  y: number;
  radius: number;
  type?: 'win' | 'hazard';
}

export interface LevelData {
  id: number;
  title: string;
  subtitle: string;
  timeLimit: number;
  pins: PinDef[];
  planks: PlankDef[];
  staticBlocks?: StaticBlockDef[];
  ball: BallDef;
  extraBalls?: BallDef[];
  cups: CupDef[];
  drillSockets?: { x: number; y: number }[];
  solutionOrder: number[];
  hintText: string;
  starThresholds?: {
    threeStars: number; // seconds elapsed max for 3 stars
    twoStars: number;   // seconds elapsed max for 2 stars
  };
}

export type GameState =
  | 'LEVEL_SELECT'
  | 'PLAYING'
  | 'PAUSED'
  | 'ROUND_SUMMARY'
  | 'GAME_OVER'
  | 'LEVEL_EDITOR';

export type ActiveTool = 'NONE' | 'REMOVE_OBSTACLE' | 'HAMMER' | 'DRILL';

export type MarbleSkinId =
  | 'classic'
  | 'carved-wood'
  | 'chrome-steel'
  | 'sea-glass'
  | 'ember-glow'
  | 'royal-brass';

export interface MarbleSkinDef {
  id: MarbleSkinId;
  name: string;
  materialTag: 'Lacquer' | 'Wooden' | 'Metallic' | 'Glass' | 'Glowing';
  description: string;
  cost: number;
  colors: {
    highlight: string;
    mid: string;
    shadow: string;
    rim: string;
    stripe: string;
    trailRgb: string;
    motePalette: string[];
    glowHex?: string;
  };
}

export interface LevelProgress {
  stars: number;
  bestTimeSpent: number;
}

export interface PlayerSaveData {
  gems: number;
  unlockedLevel: number;
  levelProgress: Record<number, LevelProgress>;
  soundEnabled: boolean;
  musicEnabled: boolean;
  unlockedSkins?: MarbleSkinId[];
  selectedSkin?: MarbleSkinId;
}

export interface PhysicsSnapshot {
  pulledPinIndices: number[];
  smashedPlankIndices: number[];
  drilledPins: { x: number; y: number; id: number }[];
  plankStates: {
    index: number;
    x: number;
    y: number;
    angle: number;
    vx: number;
    vy: number;
    angularVelocity: number;
  }[];
  ballStates: {
    index: number;
    x: number;
    y: number;
    angle: number;
    vx: number;
    vy: number;
    angularVelocity: number;
    capturedInCup: boolean;
  }[];
}
