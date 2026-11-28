/**
 * Graphics presets for weaker GPUs (Dev tab, remembered per browser,
 * `?gfx=`). Measured on the target laptop (Vega 6 iGPU, 1080p), zoomed out
 * over a siege: the 4× multisampled half-float frame buffer was the GPU's
 * whole limit (36 fps; without it 60). Shadow map size made no difference,
 * so the presets don't touch shadows.
 *
 * High is the look the user picked everything in; lower presets trade edge
 * smoothing, colour depth in the frame buffer, sharpness and where units
 * turn into far figures.
 */

export type GraphicsQuality = 'high' | 'medium' | 'low';

export interface QualitySettings {
  /** MSAA samples of the frame buffer (0: none). */
  readonly samples: number;
  /** A half-float frame buffer (smoother dark gradients) instead of 8 bits per channel. */
  readonly halfFloat: boolean;
  /** Share of the device pixel ratio the 3D view renders at. */
  readonly resolution: number;
  /** Units farther than this (m) become far figures; back nearer than `farLeave`. */
  readonly farEnter: number;
  readonly farLeave: number;
}

export const GRAPHICS_QUALITIES: readonly GraphicsQuality[] = ['high', 'medium', 'low'];

export const QUALITY_SETTINGS: Record<GraphicsQuality, QualitySettings> = {
  // Siege, max zoom, laptop: 36 fps.
  high: { samples: 4, halfFloat: true, resolution: 1, farEnter: 55, farLeave: 50 },
  // 52 fps: half the samples on a buffer half the size.
  medium: { samples: 2, halfFloat: false, resolution: 1, farEnter: 42, farLeave: 38 },
  // 60 fps (the screen's limit): no smoothing, slightly soft.
  low: { samples: 0, halfFloat: false, resolution: 0.85, farEnter: 32, farLeave: 28 },
};

export const QUALITY_LABELS: Record<GraphicsQuality, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

/** One line per preset for the game menu's settings. */
export const GRAPHICS_NOTES: Record<GraphicsQuality, string> = {
  high: 'Full look: smooth edges, people in full detail far out',
  medium: 'Lighter smoothing, far figures sooner: much faster on a laptop',
  low: 'No smoothing, slightly soft: the fastest',
};

export function isGraphicsQuality(value: string | null): value is GraphicsQuality {
  return value === 'high' || value === 'medium' || value === 'low';
}
