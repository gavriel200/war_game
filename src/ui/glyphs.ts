/**
 * Engraved glyphs for the HUD's small symbols (user: "this all still looks
 * very web AI style"): colored OS emoji are the surest tell of a web page.
 * Each symbol is written with `glyph()`, which emits both the old emoji and
 * a one-color SVG; the HUD theme picks which shows (`--glyph-svg`,
 * `--glyph-emoji` in hud.css), so the older themes keep their look.
 */

import { gameIcon, type GameIconName } from './gameIcons';

const svg = (body: string): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${body}</svg>`;

/** Two copies of `body` crossed at ±45° (crossed hammers, swords). */
const crossed = (body: string): string =>
  `<g transform="rotate(45 12 12)">${body}</g><g transform="rotate(-45 12 12)">${body}</g>`;

const GLYPHS: Record<string, string> = {
  // Guard: a heater shield, parted per pale.
  '🛡': svg(
    '<path fill-rule="evenodd" d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5zm0 3.2V19.6c3-1.7 5.5-4.8 5.5-8.6V6.6z"/>',
  ),
  // Patrol: two arrows chasing round.
  '🔁': svg(
    '<path d="M4 11a7 7 0 0112.5-4.3L18.5 5v6h-6l2.3-2.3A4.6 4.6 0 006.4 11z"/><path d="M20 13a7 7 0 01-12.5 4.3L5.5 19v-6h6l-2.3 2.3a4.6 4.6 0 008.4-2.3z"/>',
  ),
  // Stop: a raised palm.
  '✋': svg(
    '<path d="M7.5 12.5V6a1.5 1.5 0 013 0v5h.6V4a1.5 1.5 0 013 0v7h.6V5a1.5 1.5 0 013 0v7.5h.6V9a1.4 1.4 0 012.8 0v6.2c0 4-3 6.8-6.8 6.8h-1c-2.6 0-4-1.2-5.4-3.4L4.3 14.5a1.4 1.4 0 012.3-1.6z"/>',
  ),
  // To storage: an iron-bound chest.
  '📦': svg(
    '<path fill-rule="evenodd" d="M3 10h18v10H3zM3 9V7.5A3.5 3.5 0 016.5 4h11A3.5 3.5 0 0121 7.5V9zm8 2v3.5h2V11z"/><path d="M7 4h1.6v16H7zM15.4 4H17v16h-1.6z" opacity=".55"/>',
  ),
  // Put down: an arrow onto the ground.
  '⬇': svg('<path d="M10.8 3h2.4v9.6l3.6-3.6 1.7 1.7L12 17.2l-6.5-6.5L7.2 9l3.6 3.6zM4 19.5h16V22H4z"/>'),
  // Upgrade: a tall chevron over courses of stone.
  '⬆': svg('<path d="M12 2.5l8 8h-4.8v4H8.8v-4H4zM8.8 16h6.4v2.2H8.8zM8.8 19.5h6.4v2.2H8.8z"/>'),
  // Woodcutting: an axe.
  '🪓': svg(
    '<path d="M4.3 21.2L2.8 19.7 13.6 8.9l1.5 1.5z"/><path d="M12.2 5.2c2.8-2 6.6-2.2 9.3-.2-1.5 1.4-2 3.6-1.2 6.2l-3 .9-5.1-5.1z"/>',
  ),
  // Plant: a sapling.
  '🌱': svg(
    '<path d="M11 22v-8.5h2V22z"/><path d="M12 14.2C11.5 9.5 8 6.5 2.8 7.2c.2 4.8 3.8 7.3 9.2 7z"/><path d="M12 12.2c.4-4.2 3.6-7 9.2-6.8-.3 4.8-3.8 7.1-9.2 6.8z"/>',
  ),
  // Learning: a scroll.
  '📜': svg(
    '<path fill-rule="evenodd" d="M6.5 3H18a3 3 0 013 3v1.5h-3V18a3 3 0 01-3 3H5a3 3 0 01-3-3v-1.5h3.5V5A2 2 0 016.5 3zm2 5.5v1.6h7V8.5zm0 3.3v1.6h7v-1.6zm0 3.3v1.6h5v-1.6z"/>',
  ),
  // The hawk: a bird with spread wings.
  '🦅': svg(
    '<path d="M12 8.5C10.8 6.2 7.8 4.3 1.5 4.3c2 2 3.2 3.8 6 4.8-2 .2-3.2 1-4 2.1 3.2-.2 5.2.2 6.5 1.3l1 4.6 1 3.4 1-3.4 1-4.6c1.3-1.1 3.3-1.5 6.5-1.3-.8-1.1-2-1.9-4-2.1 2.8-1 4-2.8 6-4.8-6.3 0-9.3 1.9-10.5 4.2z"/>',
  ),
  // Sledge: slats on curled runners.
  '🛷': svg(
    '<path d="M2 16.2h16.8c1.4 0 2.3-.9 2.8-2.6l1.6.5c-.6 2.6-2.2 4-4.4 4H2zM4.5 9.5h13v3h-13zM6 12.5h1.6v3.7H6zM14.4 12.5H16v3.7h-1.6z"/>',
  ),
  // Build / demolish: crossed hammers.
  '⚒': svg(
    crossed(
      '<rect x="11" y="6" width="2" height="15.5"/><rect x="7" y="2.5" width="10" height="4.2" rx=".6"/>',
    ),
  ),
  // War: crossed swords.
  '⚔': svg(
    crossed(
      '<path d="M11 2.5h2V16h-2z"/><path d="M8 15.5h8v1.8H8zM11.1 17.3h1.8v3h-1.8z"/><circle cx="12" cy="21" r="1.3"/>',
    ),
  ),
  // Research: a quill.
  '✎': svg(
    '<path d="M3 21l1.4-5.2L16.1 4.1a2 2 0 012.8 0l1 1a2 2 0 010 2.8L8.2 19.6zm2.6-2.6l1.8-.5-1.3-1.3z"/>',
  ),
  // People: head and shoulders.
  '☺': svg('<circle cx="12" cy="7.5" r="4.2"/><path d="M3.8 21.5c0-5 3.7-8.2 8.2-8.2s8.2 3.2 8.2 8.2z"/>'),
  // Notice: a four-point star.
  '✦': svg('<path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z"/>'),
  // Settings: a cog.
  '⚙': svg(
    `<circle cx="12" cy="12" r="5.4" fill="none" stroke="currentColor" stroke-width="3.4"/>${[0, 45, 90, 135]
      .map((a) => `<rect x="10.6" y="1.8" width="2.8" height="20.4" rx=".5" transform="rotate(${a} 12 12)"/>`)
      .join('')}<circle cx="12" cy="12" r="2.6" fill="var(--glyph-hole, #2a1e14)"/>`,
  ),
  // Close.
  '✕': svg(crossed('<rect x="10.8" y="3" width="2.4" height="18" rx=".4"/>')),
  // Done.
  '✔': svg('<path d="M3.5 12.6l2-2 4.4 4.4 8.6-8.6 2 2L9.9 19z"/>'),
  // Unlock: an open padlock.
  '🔓': svg(
    '<path d="M4 11h13v10.5H4z"/><path d="M14 11V7.2a4.5 4.5 0 019 0V9h-2.2V7.2a2.3 2.3 0 00-4.6 0V11z"/>',
  ),
  // Fog: drifting bands.
  '🌫': svg(
    '<path d="M2 7.5c3-2 6 2 10 0s7-2 10 0" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M2 12.5c3-2 6 2 10 0s7-2 10 0" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M2 17.5c3-2 6 2 10 0s7-2 10 0" fill="none" stroke="currentColor" stroke-width="2.2"/>',
  ),
  // Map: a mountain with a snow cap.
  '⛰': svg('<path fill-rule="evenodd" d="M1.5 20.5L9 7l4 6.2L16 9l6.5 11.5zM9 10.4l-1.7 3 1.7-1 1.6 1z"/>'),
  // Menu.
  '☰': svg('<path d="M3 5h18v2.6H3zM3 10.7h18v2.6H3zM3 16.4h18V19H3z"/>'),
};

// The game-icons.net drawings (user: "better icons") take over where they have one; ours stay for
// the rest (put down, sledge, close, check, menu).
const GAME: Readonly<Record<string, GameIconName>> = {
  '🛡': 'shield',
  '🔁': 'patrol',
  '✋': 'stop',
  '📦': 'storage',
  '⬆': 'upgrade',
  '🪓': 'axe',
  '🌱': 'sprout',
  '📜': 'scroll',
  '🦅': 'hawk',
  '⚒': 'hammers',
  '⚔': 'swords',
  '✎': 'quill',
  '☺': 'person',
  '✦': 'spark',
  '⚙': 'cog',
  '🔓': 'unlock',
  '🌫': 'fog',
  '⛰': 'mountain',
};
for (const [emoji, name] of Object.entries(GAME)) GLYPHS[emoji] = gameIcon(name);

/** A HUD symbol: the emoji and its engraved glyph; the theme shows one (see the module comment). */
export function glyph(emoji: string): string {
  const icon = GLYPHS[emoji];
  if (!icon) return emoji;
  return `<span class="gl"><span class="gl-e">${emoji}</span><span class="gl-s">${icon}</span></span>`;
}

/** Every symbol with a glyph (for tests). */
export const GLYPH_SYMBOLS: readonly string[] = Object.keys(GLYPHS);
