/**
 * The project's pages and one strip of links between them (user, 2026-12-27: "make sure it's easy
 * to go from game to trials/lab/questions and from each one to the other too"). Every page shows
 * the same strip; the page you're on is marked. Its style is injected once, so it looks the same
 * on pages that share no stylesheet.
 */

export type PageId = 'game' | 'lab' | 'questions' | 'trials';

export const PAGES: readonly { id: PageId; href: string; label: string; tip: string }[] = [
  { id: 'game', href: '/', label: 'Game', tip: 'Play' },
  {
    id: 'lab',
    href: '/lab.html',
    label: 'Design Lab',
    tip: 'Pick the looks of buildings, people and the land',
  },
  { id: 'questions', href: '/questions.html', label: 'Questions', tip: "Claude's open questions for you" },
  {
    id: 'trials',
    href: '/trials.html',
    label: 'Trials',
    tip: 'Defense trials: every defense against every attack',
  },
];

const STYLE_ID = 'page-links-style';
const CSS = `
.page-links { display: inline-flex; gap: 4px; align-items: center; flex-wrap: nowrap; }
.page-links a {
  padding: 6px 12px; border: 1px solid rgba(214, 178, 112, 0.45); border-radius: 8px;
  color: #ffd36b; font: 600 13px 'Segoe UI', system-ui, sans-serif; text-decoration: none; white-space: nowrap;
}
.page-links a:hover { border-color: #ffd36b; }
.page-links a.here { background: rgba(255, 211, 107, 0.16); color: #f3e7cf; pointer-events: none; }
`;

/**
 * The links strip, `current` marked. From the game, the other pages open in a new tab so the game
 * keeps running; between the tool pages they open in place, and the game opens in a new tab.
 */
export function pageLinksHtml(current: PageId): string {
  if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.append(style);
  }
  const links = PAGES.map((p) => {
    const newTab = current === 'game' || p.id === 'game';
    return `<a href="${p.href}"${p.id === current ? ' class="here" aria-current="page"' : ''}${
      newTab && p.id !== current ? ' target="_blank"' : ''
    } title="${p.tip}">${p.label}</a>`;
  }).join('');
  return `<nav class="page-links">${links}</nav>`;
}
