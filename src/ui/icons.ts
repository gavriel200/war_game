/** Inline SVG icons for the HUD. */
import type { ResourceType } from '../sim/types';

export const WOOD_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <rect x="2" y="7" width="17" height="10" rx="2" fill="#8a5a32"/>
  <ellipse cx="19" cy="12" rx="3.2" ry="5" fill="#dcbc8a" stroke="#8a5a32" stroke-width="1.2"/>
  <ellipse cx="19" cy="12" rx="1.4" ry="2.3" fill="none" stroke="#a9824f" stroke-width="0.9"/>
  <path d="M5 10h8M7 14h7" stroke="#6b4325" stroke-width="1.2" stroke-linecap="round"/>
</svg>`;

export const STONE_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M3 17l3-7 5-3 6 2 4 6-2 4H5z" fill="#a9a59c"/>
  <path d="M6 10l5-3 6 2-4 4z" fill="#c8c4bb"/>
  <path d="M13 13l4-4 4 6z" fill="#8e8a82"/>
  <path d="M3 17l10-4 6 6H5z" fill="#7d7972"/>
</svg>`;

/** Big round portrait of a stone deposit for the selection panel. */
export const STONE_NODE_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true">
  <circle cx="24" cy="24" r="23" fill="#3a2f24"/>
  <path d="M8 36l5-12 9-6 10 3 8 10-3 6H11z" fill="#a9a59c"/>
  <path d="M13 24l9-6 10 3-7 7z" fill="#c8c4bb"/>
  <path d="M25 28l7-7 8 10z" fill="#8e8a82"/>
  <path d="M8 36l17-8 12 9H11z" fill="#7d7972"/>
</svg>`;

/** Hooded woodcutter bust (the chosen worker look) in the team color. */
export function workerPortrait(teamColor: string): string {
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="23" fill="#3a2f24"/>
    <path d="M10 46c1-9 6-14 14-14s13 5 14 14z" fill="#d9cdb0"/>
    <path d="M17 46l2-12h10l2 12z" fill="#5e3d24"/>
    <path d="M9 40c2-7 7-10 15-10s13 3 15 10l-5 2c-2-4-6-6-10-6s-8 2-10 6z" fill="${teamColor}"/>
    <path d="M12 26c0-9 5-15 12-15s12 6 12 15c0 3-1 5-2 6H14c-1-1-2-3-2-6z" fill="${teamColor}"/>
    <ellipse cx="24" cy="24" rx="7" ry="8" fill="#c99670"/>
    <path d="M18 26c1 5 3 7 6 7s5-2 6-7c-2 2-4 2-6 2s-4 0-6-2z" fill="#4a3020"/>
    <path d="M14 22c1-6 5-9 10-9s9 3 10 9c-2-4-6-6-10-6s-8 2-10 6z" fill="rgba(0,0,0,.18)"/>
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
  mining:
    '<path d="M6 20L16 8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M9 5c4-2 9-1 12 3-4-1-8-1-11 1z" fill="currentColor"/>',
  building:
    '<path d="M5 20l9-9" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M11 5l4-2 6 6-2 4-3-3-2 1-4-4z" fill="currentColor"/>',
  training:
    '<path d="M4 20V10l8-6 8 6v10z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 20v-6h4v6" fill="currentColor"/>',
};

export function activityIcon(activity: string): string {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${ACTIVITY_PATHS[activity] ?? ''}</svg>`;
}

export const GOLD_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M3 16l3-6 5-2 6 2 4 5-3 4H5z" fill="#8f877c"/>
  <path d="M7 11l3-2 3 1-2 3z" fill="#ffd65a"/>
  <path d="M13 13l3-2 2 2-3 2z" fill="#f2c23a"/>
  <path d="M8 16l2-1 2 1-2 2z" fill="#e8b02a"/>
  <path d="M3 16l9-1 6 4H5z" fill="#6f685e"/>
</svg>`;

/** Big round portrait of a gold deposit for the selection panel. */
export const GOLD_NODE_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true">
  <circle cx="24" cy="24" r="23" fill="#3a2f24"/>
  <path d="M8 35l5-11 9-5 10 3 8 9-3 6H11z" fill="#8f877c"/>
  <path d="M14 25l6-4 5 2-4 5z" fill="#ffd65a"/>
  <path d="M26 27l5-4 4 4-5 3z" fill="#f2c23a"/>
  <path d="M17 33l4-2 3 2-4 3z" fill="#e8b02a"/>
  <path d="M8 35l17-4 12 6H11z" fill="#6f685e"/>
</svg>`;

/** Hooded miner bust with a pickaxe, in the team color. */
export function minerPortrait(teamColor: string): string {
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="23" fill="#3a2f24"/>
    <path d="M36 8l-4 30" stroke="#6b4a2f" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M27 9c5-3 11-3 15 1-5-1-10-1-15 2z" fill="#8e969c"/>
    <path d="M10 46c1-9 6-14 14-14s13 5 14 14z" fill="#6a4428"/>
    <path d="M9 40c2-7 7-10 15-10s13 3 15 10l-5 2c-2-4-6-6-10-6s-8 2-10 6z" fill="${teamColor}"/>
    <path d="M12 26c0-9 5-15 12-15s12 6 12 15c0 3-1 5-2 6H14c-1-1-2-3-2-6z" fill="${teamColor}"/>
    <ellipse cx="24" cy="24" rx="7" ry="8" fill="#c99670"/>
    <path d="M18 26c1 5 3 7 6 7s5-2 6-7c-2 2-4 2-6 2s-4 0-6-2z" fill="#4a3020"/>
    <path d="M14 22c1-6 5-9 10-9s9 3 10 9c-2-4-6-6-10-6s-8 2-10 6z" fill="rgba(0,0,0,.18)"/>
  </svg>`;
}

export function workshopIcon(teamColor: string): string {
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="23" fill="#3a2f24"/>
    <path d="M9 25L24 13l15 12z" fill="#6e4a2e"/>
    <rect x="12" y="25" width="24" height="13" fill="#8a5e36"/>
    <rect x="21" y="29" width="6" height="9" fill="#3e2a1a"/>
    <rect x="18" y="19" width="12" height="7" fill="${teamColor}"/>
    <path d="M20 20l8 5M28 20l-8 5" stroke="#d8dde0" stroke-width="1.6"/>
  </svg>`;
}

/** A lodge with a young tree beside it. */
export function foresterIcon(teamColor: string): string {
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="23" fill="#3a2f24"/>
    <path d="M6 27L19 16l13 11z" fill="#6a4a30"/>
    <rect x="9" y="27" width="20" height="11" fill="#7a5232"/>
    <rect x="16" y="30" width="5" height="8" fill="#3e2a1a"/>
    <rect x="23" y="29" width="4" height="4" fill="${teamColor}"/>
    <path d="M37 10l-7 12h4l-5 8h16l-5-8h4z" fill="#4f8238"/>
    <rect x="36" y="30" width="2" height="8" fill="#5a3b24"/>
  </svg>`;
}

/** A house of learning: arched window, open book. */
export function scriptoriumIcon(teamColor: string): string {
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="23" fill="#3a2f24"/>
    <path d="M8 24L24 12l16 12z" fill="#56606a"/>
    <rect x="11" y="24" width="26" height="14" fill="#a39d92"/>
    <path d="M17 38v-8a3 3 0 0 1 6 0v8z" fill="#2c3a4a"/>
    <rect x="26" y="29" width="8" height="9" fill="${teamColor}"/>
    <path d="M14 18h8l2 2 2-2h8" stroke="#e8d9b0" stroke-width="1.6" fill="none"/>
  </svg>`;
}

/** A scroll with a quill: the Rules tab. */
export const RULES_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <rect x="5" y="4" width="13" height="16" rx="2" fill="#e8d9b0"/>
  <path d="M8 8h7M8 11h7M8 14h5" stroke="#7a5a38" stroke-width="1.4"/>
  <path d="M15 19l5-9" stroke="#c98d4a" stroke-width="1.6" stroke-linecap="round"/>
</svg>`;

/** Hammer, for the Build tab. */
export const HAMMER_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M5 20l9-9" stroke="#c98d4a" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M11 5l4-2 6 6-2 4-3-3-2 1-4-4z" fill="#b8c0c6"/>
</svg>`;

export const RESOURCE_ICONS: Record<ResourceType, string> = {
  wood: WOOD_ICON,
  stone: STONE_ICON,
  gold: GOLD_ICON,
};

/** Two little people: population. */
export const POP_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <circle cx="9" cy="7" r="3" fill="#e2c9a0"/>
  <path d="M3 20c0-4 3-7 6-7s6 3 6 7z" fill="#c9a46a"/>
  <circle cx="16.5" cy="8.5" r="2.5" fill="#d8bd92"/>
  <path d="M12 20c.4-3.4 2.4-5.8 4.5-5.8S20.6 16.6 21 20z" fill="#a8844f"/>
</svg>`;

export function storehouseIcon(teamColor: string): string {
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="23" fill="#3a2f24"/>
    <path d="M8 24L24 12l16 12z" fill="#6e4a2e"/>
    <rect x="11" y="24" width="26" height="14" fill="#a8763f"/>
    <rect x="18" y="27" width="12" height="11" fill="#5c3b22"/>
    <path d="M18 27l12 11M30 27L18 38" stroke="${teamColor}" stroke-width="2"/>
    <rect x="7" y="33" width="6" height="5" fill="#b4afa5"/>
    <circle cx="40" cy="35" r="3" fill="#c9b48a"/>
  </svg>`;
}

/** Open book, for the Research tab. */
export const BOOK_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M3 5c3-1 6-1 9 1v14c-3-2-6-2-9-1z" fill="#e8dcc0"/>
  <path d="M21 5c-3-1-6-1-9 1v14c3-2 6-2 9-1z" fill="#d6c7a4"/>
  <path d="M12 6v14" stroke="#8a6a3e" stroke-width="1.2"/>
  <path d="M5 9h5M5 12h5M14 9h5M14 12h5" stroke="#a88a5a" stroke-width="0.9"/>
</svg>`;

/** Builder bust with a hammer and a straw hat, in the team color. */
export function builderPortrait(teamColor: string): string {
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="23" fill="#3a2f24"/>
    <path d="M37 10l-5 26" stroke="#6b4a2f" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="32" y="6" width="10" height="5" rx="1" fill="#6e757a" transform="rotate(12 37 8)"/>
    <path d="M10 46c1-9 6-14 14-14s13 5 14 14z" fill="#6a4428"/>
    <path d="M12 46c1-7 5-11 12-11s11 4 12 11z" fill="${teamColor}"/>
    <ellipse cx="24" cy="24" rx="7" ry="8" fill="#e2b48c"/>
    <ellipse cx="24" cy="16.5" rx="12" ry="3" fill="#d9b765"/>
    <path d="M17 16c0-5 3-8 7-8s7 3 7 8z" fill="#d9b765"/>
    <path d="M17 15h14" stroke="${teamColor}" stroke-width="1.6"/>
  </svg>`;
}

/** A road winding into the distance, in the road's color. */
export function roadIcon(color: string): string {
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="23" fill="#3a2f24"/>
    <path d="M6 30c8-3 14 2 22-2s10-8 16-8v10c-6 0-9 4-16 7s-14-1-22 2z" fill="#4f7a3a"/>
    <path d="M10 40c6-6 10-6 14-12s6-10 10-14h4c-3 4-5 9-9 15s-9 7-13 11z" fill="${color}"/>
  </svg>`;
}

/** Route switch icons: a winding (fastest, via roads) or a straight arrow (direct). */
export const ROUTE_FAST_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20c4-1 4-6 8-7s4-6 8-9" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M17 3h4v4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
export const ROUTE_DIRECT_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20L20 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M14 4h6v6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;

export function fenceIcon(): string {
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="23" fill="#3a2f24"/>
    <path d="M8 34h32" stroke="#4f7a3a" stroke-width="4"/>
    <path d="M12 16v18M24 14v20M36 16v18" stroke="#5c3b22" stroke-width="3" stroke-linecap="round"/>
    <path d="M10 21h28M10 29h28" stroke="#a8763f" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`;
}

export const LOCK_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" class="ico-lock">
  <rect x="5" y="10" width="14" height="10" rx="2" fill="#c9b896"/>
  <path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="#c9b896" stroke-width="2.2" fill="none"/>
  <circle cx="12" cy="15" r="1.6" fill="#3a2f24"/>
</svg>`;

const branchIcon = (body: string): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" class="ico-branch">${body}</svg>`;

/** One small emblem per research branch. */
export const BRANCH_ICONS: Record<string, string> = {
  woodcraft: branchIcon(
    '<path d="M5 20L15 10" stroke="#c98d4a" stroke-width="2.4" stroke-linecap="round"/><path d="M13 5c4 0 7 3 7 7h-4l-3-3z" fill="#b8c0c6"/>',
  ),
  workers: branchIcon(
    '<circle cx="12" cy="12" r="7.5" fill="none" stroke="#8a5e36" stroke-width="2"/><path d="M12 4.5v15M4.5 12h15M6.7 6.7l10.6 10.6M17.3 6.7L6.7 17.3" stroke="#c98d4a" stroke-width="1.3"/><circle cx="12" cy="12" r="2" fill="#b8c0c6"/>',
  ),
  mining: branchIcon(
    '<path d="M6 20L16 8" stroke="#c98d4a" stroke-width="2.4" stroke-linecap="round"/><path d="M8 6c4-3 10-2 13 2-4-1-9-1-12 1z" fill="#b8c0c6"/>',
  ),
  building: branchIcon(
    '<path d="M5 20l9-9" stroke="#c98d4a" stroke-width="2.6" stroke-linecap="round"/><path d="M11 5l4-2 6 6-2 4-3-3-2 1-4-4z" fill="#b8c0c6"/>',
  ),
  civic: branchIcon(
    '<path d="M3 11L12 4l9 7" fill="none" stroke="#d6b070" stroke-width="2"/><rect x="6" y="11" width="12" height="9" fill="#a8763f"/><rect x="10" y="14" width="4" height="6" fill="#5c3b22"/>',
  ),
  roads: branchIcon(
    '<path d="M8 21c2-6 3-12 2-18h4c1 6 0 12 2 18z" fill="#b8864e"/><path d="M12 5v3M12 11v3M12 17v3" stroke="#f0dcb4" stroke-width="1.4"/>',
  ),
  learning: branchIcon(
    '<path d="M3 6c3-1 6-1 9 1v13c-3-2-6-2-9-1z" fill="#e8d9b0"/><path d="M21 6c-3-1-6-1-9 1v13c3-2 6-2 9-1z" fill="#d6c494"/><path d="M12 7v13" stroke="#8a5e36" stroke-width="1.2"/>',
  ),
  defense: branchIcon(
    '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z" fill="#8a5e36" stroke="#d6b070" stroke-width="1.4"/><path d="M12 7v10M8 11h8" stroke="#f0dcb4" stroke-width="1.6"/>',
  ),
};

/** A storehouse medallion with the kept resource's icon on it. */
export function storeIcon(resource: ResourceType): string {
  const inner = RESOURCE_ICONS[resource].replace('<svg ', '<svg x="15" y="20" width="18" height="18" ');
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="23" fill="#3a2f24"/>
    <path d="M7 22L24 9l17 13z" fill="#6e4a2e"/>
    <rect x="10" y="22" width="28" height="17" fill="#8a5e36"/>
    <rect x="12" y="19" width="24" height="3" fill="#5c3b22"/>
    ${inner}
  </svg>`;
}

/** People tab: two villagers. */
export const PEOPLE_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="7" r="3" fill="#d6b070"/><circle cx="16" cy="7" r="3" fill="#c9a24a"/><path d="M2 20c0-4 3-7 6-7s6 3 6 7z" fill="#a8763f"/><path d="M10 20c0-4 3-7 6-7s6 3 6 7z" fill="#8a5e36"/></svg>';

/** What a soldier or scout holds in its portrait (drawn over the bust's right shoulder). */
type PortraitProp = 'club' | 'spear' | 'sling' | 'javelin' | 'staff' | null;

/**
 * A fighter's or scout's bust: bare head with a cap or helmet, a team tunic,
 * the weapon over the shoulder, and a horse's head beside riders, so a group
 * reads at a glance (user: the selection UI should be far better).
 */
export function fighterPortrait(
  teamColor: string,
  prop: PortraitProp,
  mounted: boolean,
  helmet: boolean,
): string {
  const weapon =
    prop === 'club'
      ? '<path d="M34 10l3 1-5 22-3-1z" fill="#7a5532"/><ellipse cx="35.5" cy="10.5" rx="3" ry="4.5" fill="#8a6038"/>'
      : prop === 'spear'
        ? '<path d="M35 4l1.6 0.4-5 34-1.6-0.4z" fill="#8a6a45"/><path d="M35.8 1l2.2 6-3.4-0.6z" fill="#b8bcc0"/>'
        : prop === 'javelin'
          ? '<path d="M38 6l1.4 0.8-9 26-1.4-0.8z" fill="#8a6a45"/><path d="M39.6 3l1.2 5-3-1.2z" fill="#b8bcc0"/>'
          : prop === 'sling'
            ? '<path d="M33 12c3 6 3 12 0 18" stroke="#4a3020" stroke-width="1.6" fill="none"/><circle cx="33" cy="31" r="2.4" fill="#8e8a82"/>'
            : prop === 'staff'
              ? '<path d="M35 6l1.6 0.3-3 36-1.6-0.3z" fill="#8a6a45"/>'
              : '';
  const horse = mounted
    ? '<path d="M4 44c0-10 3-18 8-22l3-6 3 4c2 3 2 8 0 12l-4 12z" fill="#7a5233"/><path d="M8 24l-2-5 4 1z" fill="#4a3220"/><circle cx="9.5" cy="27" r="1" fill="#1a1410"/>'
    : '';
  const head = helmet
    ? `<path d="M15 22c0-7 4-11 9-11s9 4 9 11z" fill="#8a8e92"/><path d="M14 22h20v2H14z" fill="#5e6266"/>`
    : `<path d="M15 21c1-6 4-9 9-9s8 3 9 9c-3-2-6-3-9-3s-6 1-9 3z" fill="#5a3e28"/>`;
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="23" fill="#3a2f24"/>
    ${horse}
    <path d="M10 46c1-9 6-14 14-14s13 5 14 14z" fill="${teamColor}"/>
    <path d="M18 34l6 4 6-4" stroke="rgba(0,0,0,.35)" stroke-width="1.4" fill="none"/>
    <ellipse cx="24" cy="25" rx="7" ry="8" fill="#c99670"/>
    ${head}
    ${weapon}
  </svg>`;
}
