/**
 * The "Under attack!" announcement in each look of catalog/alertBanners.ts, as one element that
 * plays once and removes itself (styles in hud.css, `.hud-banner`). Used by the HUD and by the
 * lab's preview of the options.
 */
import type { AlertStyle } from '../render/catalog/alertBanners';
import { glyph } from './glyphs';

export type AlertSide = 'left' | 'right' | 'top' | 'bottom';

const HORN = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10v4l3 .5L19 20V4L6 9.5z" fill="currentColor"/><path d="M6 14.5l1.5 5h2.5l-1.2-4.6" fill="currentColor" opacity=".75"/></svg>`;

const HERALD = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="23" fill="#3a2f24"/><path d="M10 44c1-9 7-13 14-13s13 4 14 13z" fill="#a8322a"/><path d="M17 31l7 6 7-6" fill="none" stroke="#e8c46a" stroke-width="2"/><circle cx="24" cy="20" r="8" fill="#e9b98f"/><path d="M15 17c1-7 17-7 18 0l-2-1c-3-3-11-3-14 0z" fill="#5a3a22"/><path d="M14 13l20 0-2-4H16z" fill="#a8322a"/><path d="M30 22l10-6v10z" fill="#e8c46a"/><circle cx="21" cy="20" r="1" fill="#2a1d14"/><circle cx="27" cy="20" r="1" fill="#2a1d14"/></svg>`;

/** The announcement element for `style` (it removes itself when its animation ends). */
export function alertBannerNode(
  style: AlertStyle,
  title: string,
  detail: string,
  side: AlertSide = 'right',
): HTMLElement {
  const node = document.createElement('div');
  node.className = `hud-banner banner-${style}`;
  node.dataset['side'] = side;
  const swords = `<span class="banner-swords">${glyph('⚔')}</span>`;
  switch (style) {
    case 'toast':
      node.innerHTML = `<span class="banner-icon">${glyph('⚔')}</span><span><b>${title}</b> ${detail}</span>`;
      break;
    case 'ribbon':
      node.innerHTML = `${swords}<span class="banner-text"><b>${title}</b><small>${detail}</small></span>${swords}`;
      break;
    case 'scroll':
      node.innerHTML = `<span class="banner-roll"></span><span class="banner-sheet"><span class="banner-horn">${HORN}</span><span class="banner-text"><b>${title}</b><small>${detail}</small></span></span><span class="banner-roll"></span>`;
      break;
    case 'edge':
      node.innerHTML = `<span class="banner-glow"></span><span class="banner-line"><b>${title}</b> ${detail}</span>`;
      break;
    case 'herald':
      node.innerHTML = `<span class="banner-face">${HERALD}</span><span class="banner-bubble"><b>${title}</b><small>${detail}</small></span>`;
      break;
  }
  node.addEventListener('animationend', (e) => {
    if (e.target === node) node.remove();
  });
  return node;
}
