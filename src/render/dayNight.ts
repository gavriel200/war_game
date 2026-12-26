/**
 * Day and night (from the user's `todos`: "add night and day cycles"). Render only: the sim keeps
 * no time of day, so nothing in the game changes but the light. Over a cycle (`DAY_SECONDS` of game
 * time) the sun climbs from the east and sets in the west, warms to orange at dawn and dusk, and
 * the night is a cool, dim blue (still readable: this is a strategy game). Off unless the player
 * turns it on in the settings; then everything starts from the World Colors pick's daylight.
 */
import {
  Color,
  type DirectionalLight,
  type Fog,
  type HemisphereLight,
  type Mesh,
  type Scene,
  type ShaderMaterial,
} from 'three';
import type { Daylight } from './catalog/worldColors';

/** One day and night, in game seconds. */
export const DAY_SECONDS = 16 * 60;

const DUSK = new Color(0xffa860);
const NIGHT_SKY = new Color(0x1c2a48);
const NIGHT_HORIZON = new Color(0x34405e);
const NIGHT_HEMI = new Color(0x5a6a98);
const tmp = new Color();

export interface DayNightState {
  /** 0–1: how much daylight (1 full day, 0 deepest night). */
  light: number;
  /** The sun's direction offset from the camera focus (x, y, z), for updateSun. */
  offset: { x: number; y: number; z: number };
}

/** The light at `seconds` of game time (the game starts in the morning). */
export function dayNightAt(seconds: number): DayNightState {
  const phase = (((seconds / DAY_SECONDS + 0.3) % 1) + 1) % 1; // 0 midnight, 0.5 noon
  const height = -Math.cos(phase * Math.PI * 2); // -1 midnight … 1 noon
  const light = Math.min(1, Math.max(0, (height + 0.25) / 0.75));
  const a = phase * Math.PI * 2 - Math.PI / 2; // east at dawn, west at dusk
  return {
    light,
    offset: { x: Math.cos(a) * 70, y: 20 + Math.max(0.15, height) * 60, z: 18 },
  };
}

export class DayNight {
  enabled = false;
  constructor(
    private readonly scene: Scene,
    private readonly sun: DirectionalLight,
    private readonly hemi: HemisphereLight | undefined,
    private readonly sky: Mesh,
    private readonly day: Daylight,
  ) {}

  /** Sets the light for `seconds` of game time; returns the sun offset (null: the usual sun). */
  update(seconds: number): DayNightState['offset'] | null {
    const day = this.day;
    if (!this.enabled) {
      this.apply(1, 0);
      return null;
    }
    const s = dayNightAt(seconds);
    // Dusk and dawn: most orange when the light is half.
    const warm = Math.max(0, 1 - Math.abs(s.light - 0.5) * 2.2);
    this.apply(s.light, warm);
    void day;
    return s.offset;
  }

  private apply(light: number, warm: number): void {
    const d = this.day;
    this.sun.intensity = d.sunIntensity * (0.35 + 0.65 * light);
    this.sun.color.setHex(d.sun).lerp(DUSK, warm * 0.7);
    if (this.hemi) {
      this.hemi.intensity = d.hemiIntensity * (0.7 + 0.3 * light);
      this.hemi.color.setHex(d.hemiSky).lerp(NIGHT_HEMI, (1 - light) * 0.7);
    }
    const mat = this.sky.material as ShaderMaterial;
    const top = mat.uniforms['topColor']?.value as Color | undefined;
    const horizon = mat.uniforms['horizonColor']?.value as Color | undefined;
    top?.setHex(d.skyTop).lerp(NIGHT_SKY, 1 - light);
    horizon
      ?.setHex(d.skyHorizon)
      .lerp(NIGHT_HORIZON, 1 - light)
      .lerp(DUSK, warm * 0.35);
    const fog = this.scene.fog as Fog | null;
    if (fog) fog.color.copy(horizon ?? tmp.setHex(d.skyHorizon));
    if (this.scene.background instanceof Color)
      this.scene.background.copy(horizon ?? tmp.setHex(d.skyHorizon));
  }
}
