/**
 * The sign over a worker waiting for a free tree or deposit (user, 2026-12-28: "show several
 * options in the lab, I'll choose there"). A small 2D icon in the HUD's task-icon bubble; each
 * look can move (a CSS animation in ui/hud.css, class `wait-anim-<anim>`).
 */
import type { VariantMeta } from './types';

export type WaitAnim = 'none' | 'flip' | 'bob' | 'pulse' | 'drift';

export interface WaitIconVariant extends VariantMeta {
  /** SVG content on a 24×24 view box, drawn in currentColor. */
  readonly svg: string;
  readonly anim: WaitAnim;
}

const HOURGLASS =
  '<path d="M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M10 19h4l-2-2z" fill="currentColor"/>';

export const WAIT_ICON_VARIANTS: readonly WaitIconVariant[] = [
  {
    id: 'hourglass',
    name: 'Hourglass',
    description: 'The sign in the game now: a still hourglass with a little sand at the bottom.',
    round: 1,
    svg: HOURGLASS,
    anim: 'none',
  },
  {
    id: 'turning-glass',
    name: 'Turning Hourglass',
    description: 'The same hourglass, turned over every two seconds, so a waiting worker catches the eye.',
    round: 1,
    svg: HOURGLASS,
    anim: 'flip',
  },
  {
    id: 'speech-dots',
    name: 'Speech Dots',
    description: 'A little speech bubble with three dots that light one after another: "…waiting".',
    round: 1,
    svg: '<path d="M4 5h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-9l-4 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle class="wd wd1" cx="8" cy="10.5" r="1.5" fill="currentColor"/><circle class="wd wd2" cx="12" cy="10.5" r="1.5" fill="currentColor"/><circle class="wd wd3" cx="16" cy="10.5" r="1.5" fill="currentColor"/>',
    anim: 'pulse',
  },
  {
    id: 'sleepy-z',
    name: 'Sleepy Z',
    description: 'Small z’s drifting up: the worker is idling about until a place frees up.',
    round: 1,
    // Each z fades in and out in turn, bottom to top, so the loop has no jump (user, 2026-12-28:
    // "make the animation loop better").
    svg: '<path class="wz wz1" d="M4 15h6l-6 6h6" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path class="wz wz2" d="M12 8h5l-5 5h5" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path class="wz wz3" d="M17 2h4l-4 4h4" stroke="currentColor" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    anim: 'drift',
  },
  {
    id: 'queue',
    name: 'Queue',
    description: 'Three little heads in a row, the last one yours: "in line for a place". Bobs gently.',
    round: 1,
    svg: '<circle cx="5" cy="9" r="2.4" fill="currentColor" opacity=".45"/><path d="M1.5 19c0-3 1.6-5 3.5-5s3.5 2 3.5 5" fill="currentColor" opacity=".45"/><circle cx="12" cy="9" r="2.4" fill="currentColor" opacity=".7"/><path d="M8.5 19c0-3 1.6-5 3.5-5s3.5 2 3.5 5" fill="currentColor" opacity=".7"/><circle cx="19" cy="9" r="2.4" fill="currentColor"/><path d="M15.5 19c0-3 1.6-5 3.5-5s3.5 2 3.5 5" fill="currentColor"/>',
    anim: 'bob',
  },
  {
    id: 'sundial',
    name: 'Clock Face',
    description: 'A round clock with its hand going round: plain "time is passing".',
    round: 1,
    svg: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 6v1.6M18 12h-1.6M12 18v-1.6M6 12h1.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path class="wait-hand" d="M12 12V7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>',
    anim: 'none',
  },
];
