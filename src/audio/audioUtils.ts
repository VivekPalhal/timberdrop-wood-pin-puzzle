import { MarbleMaterialType } from './audioConfig';

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function randomVariation(base: number, variationRatio: number): number {
  if (variationRatio <= 0) return base;
  const delta = (Math.random() * 2 - 1) * variationRatio;
  return base * (1 + delta);
}

/**
 * Maps a canvas X coordinate (0..800) to a subtle stereo pan (-0.32..+0.32)
 * so left/right board events have spatial presence without exaggerating panning.
 */
export function worldXToStereoPan(x?: number, boardWidth = 800): number {
  if (x === undefined || !Number.isFinite(x)) return 0;
  const normalized = (x / boardWidth) * 2 - 1; // -1 to +1
  return clamp(normalized * 0.32, -0.35, 0.35);
}

/**
 * Normalizes skin materialTag or direct material string into MarbleMaterialType.
 */
export function normalizeMarbleMaterial(material?: string): MarbleMaterialType {
  if (!material) return 'crimson';
  const lower = material.toLowerCase();
  if (lower === 'glass' || lower === 'sea-glass') return 'glass';
  if (lower === 'metallic' || lower === 'steel' || lower === 'chrome-steel' || lower === 'royal-brass') {
    return 'steel';
  }
  if (lower === 'wooden' || lower === 'wood' || lower === 'carved-wood') return 'wood';
  if (lower === 'glowing' || lower === 'ember-glow' || lower === 'emerald' || lower === 'solar') {
    return 'glowing';
  }
  return 'crimson';
}

/**
 * Generates a subtle warm wooden workshop room impulse response for WebAudio ConvolverNode.
 */
export function createWorkshopImpulseResponse(
  ctx: AudioContext,
  durationSec = 0.28,
  decay = 3.6
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const impulse = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const channelData = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env = Math.pow(1 - t, decay);
      const white = Math.random() * 2 - 1;
      // Warm one-pole lowpass so the room reflections sound like timber walls, not metal
      lp = lp * 0.68 + white * 0.32;
      channelData[i] = lp * env * 0.35;
    }
  }

  return impulse;
}
