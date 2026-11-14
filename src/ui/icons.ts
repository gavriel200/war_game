/** Inline SVG icons for the HUD. */

export const WOOD_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <rect x="2" y="7" width="17" height="10" rx="2" fill="#8a5a32"/>
  <ellipse cx="19" cy="12" rx="3.2" ry="5" fill="#dcbc8a" stroke="#8a5a32" stroke-width="1.2"/>
  <ellipse cx="19" cy="12" rx="1.4" ry="2.3" fill="none" stroke="#a9824f" stroke-width="0.9"/>
  <path d="M5 10h8M7 14h7" stroke="#6b4325" stroke-width="1.2" stroke-linecap="round"/>
</svg>`;

/** Villager bust in the team color. */
export function workerPortrait(teamColor: string): string {
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="23" fill="#3a2f24"/>
    <path d="M9 46c1-10 7-15 15-15s14 5 15 15z" fill="${teamColor}"/>
    <path d="M17 33l7 6 7-6" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="2"/>
    <circle cx="24" cy="21" r="8" fill="#e4b68e"/>
    <ellipse cx="24" cy="14" rx="13" ry="2.6" fill="#d9b765"/>
    <path d="M17 14q7-10 14 0z" fill="#d9b765"/>
  </svg>`;
}

export function townHallIcon(teamColor: string): string {
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="23" fill="#3a2f24"/>
    <path d="M8 24L24 11l16 13z" fill="#cfa75a"/>
    <rect x="11" y="24" width="26" height="14" fill="#a8733f"/>
    <rect x="21" y="29" width="6" height="9" fill="#4a2e1a"/>
    <path d="M36 8v14" stroke="#5c3b22" stroke-width="1.6"/>
    <path d="M36 9h7v5h-7z" fill="${teamColor}"/>
  </svg>`;
}

export const TREE_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true">
  <circle cx="24" cy="24" r="23" fill="#3a2f24"/>
  <rect x="22" y="30" width="4" height="10" fill="#6b4a2f"/>
  <path d="M24 7l11 14h-6l8 10H11l8-10h-6z" fill="#3a7a44"/>
</svg>`;

const ACTIVITY_PATHS: Record<string, string> = {
  idle: '<path d="M7 8h6l-6 8h6M14 4h4l-4 5h4" stroke="currentColor" stroke-width="1.8" fill="none"/>',
  moving:
    '<path d="M5 18l4-4M9 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M11 9l-2 6 4 3v4M11 9l4 3 3-1" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
  toWork:
    '<path d="M5 18l4-4M9 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M11 9l-2 6 4 3v4M11 9l4 3 3-1" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
  chopping:
    '<path d="M5 20L15 10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M13 5c4 0 7 3 7 7l-4 0-3-3z" fill="currentColor"/>',
  carrying:
    '<rect x="3" y="9" width="15" height="7" rx="2" fill="currentColor"/><ellipse cx="18" cy="12.5" rx="2.5" ry="3.5" fill="currentColor" opacity=".6"/>',
};

export function activityIcon(activity: string): string {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${ACTIVITY_PATHS[activity] ?? ''}</svg>`;
}
