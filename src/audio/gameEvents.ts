import { LevelData } from '../types/game';
import { MarbleMaterialType, PinMaterialType } from './audioConfig';

export interface GameEventMap {
  'pin:hover': { x?: number };
  'pin:removed': { color?: PinMaterialType; x?: number };
  'plank:swing': { angularVelocity?: number; x?: number };
  'plank:collision': { intensity: number; x?: number };
  'marble:impact': { material?: string | MarbleMaterialType; velocity: number; x?: number };
  'marble:roll': { material?: string | MarbleMaterialType; speedRatio?: number; x?: number };
  'marble:drop': { material?: string | MarbleMaterialType; x?: number };
  'marble:bounce': { material?: string | MarbleMaterialType; velocity?: number; x?: number };
  'marble:skid': { intensity: number; x?: number };
  'marble:captured': { isFinalMarble?: boolean; totalMarbles?: number; x?: number };
  'tool:hammer': { x?: number };
  'tool:drill': { x?: number };
  'tool:undo': Record<string, never>;
  'hint:shown': Record<string, never>;
  'level:start': { level: LevelData };
  'level:complete': { stars?: number };
  'level:failed': { reason: 'OUT_OF_BOUNDS' | 'HAZARD_CUP' | 'TIMEOUT' };
  'timer:tick': { secondsRemaining: number };
  'ui:hover': Record<string, never>;
  'ui:click': Record<string, never>;
}

type EventListener<K extends keyof GameEventMap> = (payload: GameEventMap[K]) => void;

class GameEventEmitter {
  private listeners = new Map<keyof GameEventMap, Set<(payload: unknown) => void>>();

  public on<K extends keyof GameEventMap>(event: K, listener: EventListener<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as (payload: unknown) => void);
    return () => this.off(event, listener);
  }

  public off<K extends keyof GameEventMap>(event: K, listener: EventListener<K>): void {
    this.listeners.get(event)?.delete(listener as (payload: unknown) => void);
  }

  public emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    set.forEach((fn) => {
      try {
        fn(payload);
      } catch {
        // Never allow an event subscriber error to interrupt physics or gameplay
      }
    });
  }
}

export const gameEvents = new GameEventEmitter();
