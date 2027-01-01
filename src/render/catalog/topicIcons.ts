/**
 * How a research topic's icon looks (playtest, 2026-12-30: "add icon to everything that can be
 * researched, and then its icon when researching it; put all this in the lab for me to choose").
 * Every look frames the topic's glyph (topicGlyphs.ts) in its field's color and shows its state:
 * open to study, being studied (with how far along), paused (no one studying it), done, locked.
 * Pure SVG strings, drawn the same in the lab and the game.
 */
import type { TechBranch, TechId } from '../../sim/tech';
import { TOPIC_GLYPHS, TOPIC_LEVELS } from './topicGlyphs';
import type { VariantMeta } from './types';

export type TopicState = 'open' | 'studying' | 'paused' | 'done' | 'locked';

export type TopicFrame = 'medallion' | 'shield' | 'tile' | 'seal';

/**
 * How a topic being studied shows how far along it is (lab note, 2026-12-31: research needs two
 * choices, "one of loading and one of the icons"): a ring round it, a bar under it, the icon
 * filling from the bottom, a clock sweep over it, or the share written on it.
 */
export type TopicProgress = 'ring' | 'bar' | 'fill' | 'clock' | 'number';

export const TOPIC_PROGRESS: readonly { id: TopicProgress; name: string }[] = [
  { id: 'ring', name: 'Ring round it' },
  { id: 'bar', name: 'Bar under it' },
  { id: 'fill', name: 'Fills from the bottom' },
  { id: 'clock', name: 'Clock sweep' },
  { id: 'number', name: 'Share written on it' },
];

export interface TopicIconVariant extends VariantMeta {
  readonly frame: TopicFrame;
}

/** Each field of research has its own color, so a topic's home reads at a glance. */
export const BRANCH_COLORS: Record<TechBranch, string> = {
  civic: '#a8792a',
  woodcraft: '#4f7a34',
  workers: '#8a5a32',
  building: '#9a6436',
  defenses: '#5c6470',
  mining: '#6e6152',
  learning: '#6e4a8a',
  melee: '#9a3628',
  ranged: '#2f6488',
  horses: '#87602f',
  tactics: '#4c5f34',
};

const BRASS = '#d4b061';
const PALE = '#f4e8c8';
const INK = '#3a2a1a';
const GREY = '#77736b';

/** The glyph, 512 grid, placed in a `size` box at (x, y). */
function glyph(g: string, x: number, y: number, size: number, fill: string): string {
  const k = (size / 512).toFixed(4);
  if (g.startsWith('<'))
    return `<g transform="translate(${x} ${y}) scale(${k})" fill="${fill}" stroke="${fill}">${g}</g>`;
  return `<path transform="translate(${x} ${y}) scale(${k})" fill="${fill}" d="${g}"/>`;
}

/** A ring arc from 12 o'clock, `p` of the way round (0–1). */
function arc(cx: number, cy: number, r: number, p: number, color: string, width: number): string {
  const len = 2 * Math.PI * r;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="${width}" stroke-dasharray="${(len * p).toFixed(1)} ${len.toFixed(1)}" transform="rotate(-90 ${cx} ${cy})" stroke-linecap="round"/>`;
}

/** The small round badge in the bottom right: a quill (studying), pause bars, a tick, a lock. */
function badge(state: TopicState): string {
  const at = (inner: string, bg: string): string =>
    `<circle cx="52" cy="52" r="11" fill="${bg}" stroke="#1d150e" stroke-width="2"/>${inner}`;
  switch (state) {
    case 'studying':
      return at(
        '<path d="M46 58l9-12c2-3 5-4 6-3s0 4-3 6l-11 9z" fill="#2b1d10"/><path d="M45 59l2-3" stroke="#2b1d10" stroke-width="1.6"/>',
        '#f1c75b',
      );
    case 'paused':
      return at(
        '<rect x="47" y="46" width="3.6" height="12" rx="1" fill="#fff"/><rect x="53.4" y="46" width="3.6" height="12" rx="1" fill="#fff"/>',
        '#c9772c',
      );
    case 'done':
      return at(
        '<path d="M46 52l4 4 8-9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
        '#4f8a3a',
      );
    case 'locked':
      return at(
        '<rect x="46.5" y="51" width="11" height="8" rx="1.5" fill="#d8d2c4"/><path d="M48.5 51v-2.5a3.5 3.5 0 0 1 7 0V51" fill="none" stroke="#d8d2c4" stroke-width="2"/>',
        '#4a463f',
      );
    default:
      return '';
  }
}

/** The look's frame around the glyph, in the field's color (grey while locked). */
function framed(
  frame: TopicFrame,
  art: string,
  color: string,
  state: TopicState,
  progress: number,
  own: boolean,
): string {
  const locked = state === 'locked';
  const field = locked ? GREY : color;
  const showProgress = own && (state === 'studying' || state === 'paused');
  const track = state === 'paused' ? '#b9a88a' : '#ffd76a';
  switch (frame) {
    case 'medallion':
      return `<circle cx="32" cy="32" r="27" fill="${field}" stroke="${locked ? '#9a958c' : BRASS}" stroke-width="4"/>
        <circle cx="32" cy="32" r="22" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="1.5"/>
        ${glyph(art, 15, 15, 34, locked ? '#cfcac0' : PALE)}
        ${showProgress ? arc(32, 32, 30.5, progress, track, 3.4) : ''}`;
    case 'shield':
      return `<path d="M8 6h48v22c0 18-11 28-24 33C19 56 8 46 8 28z" fill="${field}" stroke="${locked ? '#9a958c' : BRASS}" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M8 6h48v7H8z" fill="rgba(255,255,255,.14)"/>
        ${glyph(art, 16, 12, 32, locked ? '#cfcac0' : PALE)}
        ${showProgress ? `<rect x="10" y="61" width="44" height="3" rx="1.5" fill="rgba(0,0,0,.5)"/><rect x="10" y="61" width="${(44 * progress).toFixed(1)}" height="3" rx="1.5" fill="${track}"/>` : ''}`;
    case 'tile':
      return `<rect x="5" y="5" width="54" height="54" rx="6" fill="${locked ? '#cbc5b8' : '#eadcb6'}" stroke="${INK}" stroke-width="2.5"/>
        <rect x="5" y="5" width="54" height="9" rx="6" fill="${field}"/><rect x="5" y="10" width="54" height="4" fill="${field}"/>
        ${glyph(art, 16, 17, 32, locked ? '#8a8478' : INK)}
        ${showProgress ? `<rect x="9" y="61" width="46" height="3" rx="1.5" fill="rgba(0,0,0,.45)"/><rect x="9" y="61" width="${(46 * progress).toFixed(1)}" height="3" rx="1.5" fill="${track}"/>` : ''}`;
    case 'seal':
      // A wax seal: a lumpy disc with a raised rim; the glyph pressed in, lighter.
      return `<path d="M32 4c5 0 7 3 11 4s8 0 10 4-1 8 1 12 4 6 2 11-6 4-8 8-1 9-5 11-8-1-11 1-6 3-11 1-5-6-9-8-9-1-10-5 1-7-1-11-4-7-1-11 7-3 9-7 2-8 6-10 8 1 13-2 5-4 10-4z" fill="${locked ? GREY : color}"/>
        <circle cx="32" cy="32" r="20" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="2"/>
        <circle cx="32" cy="32" r="22.5" fill="none" stroke="rgba(0,0,0,.3)" stroke-width="1.5"/>
        ${glyph(art, 18, 18, 28, 'rgba(0,0,0,.35)')}${glyph(art, 17, 17, 28, locked ? '#d0cbc2' : 'rgba(255,240,215,.92)')}
        ${showProgress ? arc(32, 32, 30, progress, track, 3.2) : ''}`;
  }
}

/** The progress drawn the `style` way over any frame. */
function progressMark(style: TopicProgress, state: TopicState, p: number): string {
  const track = state === 'paused' ? '#b9a88a' : '#ffd76a';
  switch (style) {
    case 'ring':
      return `<circle cx="32" cy="32" r="30.5" fill="none" stroke="rgba(0,0,0,.45)" stroke-width="3.4"/>${arc(32, 32, 30.5, p, track, 3.4)}`;
    case 'bar':
      return `<rect x="8" y="60" width="48" height="4" rx="2" fill="rgba(0,0,0,.55)"/><rect x="8" y="60" width="${(48 * p).toFixed(1)}" height="4" rx="2" fill="${track}"/>`;
    case 'fill': {
      // A golden wash rising over the icon as it is learnt.
      const h = 52 * p;
      return `<clipPath id="f${Math.round(p * 1000)}"><rect x="6" y="${(58 - h).toFixed(1)}" width="52" height="${h.toFixed(1)}"/></clipPath><circle cx="32" cy="32" r="26" fill="${track}" opacity="0.38" clip-path="url(#f${Math.round(p * 1000)})"/><line x1="8" x2="56" y1="${(58 - h).toFixed(1)}" y2="${(58 - h).toFixed(1)}" stroke="${track}" stroke-width="1.6"/>`;
    }
    case 'clock': {
      // A dark veil over what is still to learn, swept away clockwise.
      if (p >= 1) return '';
      const a = p * Math.PI * 2;
      const x = 32 + Math.sin(a) * 40;
      const y = 32 - Math.cos(a) * 40;
      const big = p < 0.5 ? 1 : 0;
      return `<path d="M32 32L${x.toFixed(1)} ${y.toFixed(1)}A40 40 0 ${big} 1 32 -8Z" fill="rgba(10,6,2,.5)" clip-path="circle(27px at 32px 32px)"/><line x1="32" y1="32" x2="${(32 + Math.sin(a) * 27).toFixed(1)}" y2="${(32 - Math.cos(a) * 27).toFixed(1)}" stroke="${track}" stroke-width="2"/>`;
    }
    case 'number':
      // Left of the state badge (bottom right), so both read.
      return `<rect x="4" y="45" width="34" height="15" rx="5" fill="rgba(20,14,8,.85)" stroke="${track}" stroke-width="1.2"/><text x="21" y="56.5" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="11" fill="${track}">${Math.round(p * 100)}%</text>`;
  }
}

/**
 * A topic's icon in `look`: its glyph framed in its field's color, with its state; `style` the
 * picked way of showing progress (else the look's own).
 */
export function topicIconSvg(
  look: TopicIconVariant,
  tech: TechId,
  branch: TechBranch,
  state: TopicState,
  progress = 0,
  style?: TopicProgress,
): string {
  return topicIconWithGlyph(look, TOPIC_GLYPHS[tech], TOPIC_LEVELS[tech], branch, state, progress, style);
}

/** A topic icon with any glyph (path data or 512-grid markup) and level numeral: the lab's picture choices. */
export function topicIconWithGlyph(
  look: TopicIconVariant,
  art: string,
  level: string | undefined,
  branch: TechBranch,
  state: TopicState,
  progress = 0,
  style?: TopicProgress,
): string {
  const p = Math.max(0, Math.min(1, progress));
  const dim = state === 'paused' ? ' opacity="0.82"' : '';
  const going = state === 'studying' || state === 'paused';
  const mark = style && going ? progressMark(style, state, p) : '';
  const numeral = level
    ? `<circle cx="11" cy="11" r="10" fill="#2b1d10" stroke="#d4b061" stroke-width="1.8"/><text x="11" y="15" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="${level.length > 2 ? 8.5 : 11}" fill="#f1c75b">${level}</text>`
    : '';
  return `<svg class="topic-icon topic-${state}" viewBox="0 0 64 64" aria-hidden="true"><g${dim}>${framed(look.frame, art, BRANCH_COLORS[branch], state, p, style === undefined)}</g>${mark}${badge(state)}${numeral}</svg>`;
}

export const TOPIC_ICON_VARIANTS: readonly TopicIconVariant[] = [
  {
    id: 'brass-medallion',
    name: 'Brass Medallion',
    description:
      "A round medallion in the field's color with a brass rim, the topic's picture in pale. Being studied, a gold ring fills round it; paused, the ring stays where it stopped with a pause badge.",
    round: 1,
    frame: 'medallion',
  },
  {
    id: 'heraldic-shield',
    name: 'Heraldic Shield',
    description:
      'A small shield in the field’s color, brass-edged, the picture in pale. Progress is a gold bar under it.',
    round: 1,
    frame: 'shield',
  },
  {
    id: 'parchment-tile',
    name: 'Parchment Tile',
    description:
      'A square of parchment with the picture in ink and a band of the field’s color across the top, like a page of the research book. Progress is a bar under it.',
    round: 1,
    frame: 'tile',
  },
  {
    id: 'wax-seal',
    name: 'Wax Seal',
    description:
      'A seal of wax in the field’s color with the picture pressed into it. Being studied, a gold ring fills round it.',
    round: 1,
    frame: 'seal',
  },
];
