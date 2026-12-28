/**
 * Lab previews of 2D options (catalog media 'flat'): pieces of the HUD shown over a mock of the
 * game screen, drawn with the game's own hud.css inside a shadow root (so the lab's styles and
 * the game's never mix) and in the picked HUD theme. Each mount returns a cleanup.
 */
import fontsCss from '../ui/fonts.css?inline';
import hudCss from '../ui/hud.css?inline';
import { alertBannerNode, type AlertSide } from '../ui/alertBanner';
import { applyHudTheme, HUD_THEMES, type HudTheme } from '../render/catalog/hudThemes';
import { ALERT_BANNER_VARIANTS } from '../render/catalog/alertBanners';
import { WAIT_ICON_VARIANTS, type WaitIconVariant } from '../render/catalog/waitIcons';
import { resolveVariant } from '../design/choices';
import type { CatalogCategory } from '../render/catalog/types';
import { mountHudPreview } from './hudPreview';
import { TREE_ICON } from '../ui/icons';

/** hud.css's variables live on :root; inside a shadow root they go on the host. */
const SHADOW_CSS = hudCss.replace(/:root\b/g, ':host');

const STAGE_CSS = `
:host { display: block; }
:host { overflow: hidden; }
.screen { position: relative; width: calc(100% / var(--k, 1)); height: calc(100% / var(--k, 1)); transform: scale(var(--k, 1)); transform-origin: top left; overflow: hidden;
  background: linear-gradient(180deg, #9cc3d9 0 22%, #86a95c 22% 60%, #6f8f47 60%);
  font-family: 'Segoe UI', system-ui, sans-serif; color: var(--text); }
.screen .hud-banner { position: absolute; }
.mock-bar { position: absolute; left: 0; right: 0; top: 0; height: 26px; background: var(--frame-bg); border-bottom: 1px solid var(--brass); opacity: .9; }
.mock-hill { position: absolute; left: 8%; top: 30%; width: 40%; height: 24%; border-radius: 50% 50% 0 0; background: #7a9a50; }
.mock-hall { position: absolute; left: 42%; top: 44%; width: 16%; height: 18%; background: #8a6a48; clip-path: polygon(0 40%, 50% 0, 100% 40%, 100% 100%, 0 100%); }
.mock-arrow { position: absolute; right: 8px; top: 46%; width: 0; height: 0; border-top: 12px solid transparent; border-bottom: 12px solid transparent; border-left: 18px solid #d8452f; filter: drop-shadow(0 0 6px #d8452f); animation: mockPulse 1s infinite alternate; }
@keyframes mockPulse { to { opacity: .55; } }
.wait-big { position: absolute; left: 0; right: 0; top: 10%; display: flex; justify-content: center; }
.wait-big .hud-task { position: relative; transform: none; width: 72px; height: 72px; padding: 9px; }
.grove { position: absolute; left: 0; right: 0; bottom: 8%; display: flex; justify-content: center; align-items: flex-end; gap: 6%; }
.grove .tree svg { width: 64px; height: 64px; }
.person { position: relative; width: 26px; height: 46px; }
.person svg.body { width: 26px; height: 46px; }
.person .hud-task { position: absolute; left: 50%; top: -24px; transform: translateX(-50%); }
.caption { position: absolute; left: 8px; bottom: 6px; font-size: 11px; color: #fff; text-shadow: 0 1px 2px #000; }
`;

const PERSON = `<svg class="body" viewBox="0 0 26 46" aria-hidden="true"><circle cx="13" cy="8" r="6" fill="#e2b48c"/><path d="M5 44V24c0-6 4-9 8-9s8 3 8 9v20z" fill="#7a5a3a"/><path d="M5 26h16v5H5z" fill="#2f6fd6"/></svg>`;

/** Mounts the shadow stage with `body` and the picked HUD theme; returns its screen element. */
function stage(host: HTMLElement, theme: HudTheme, body: string, scale = 1): HTMLElement | null {
  if (!document.getElementById('hud-fonts')) {
    const style = document.createElement('style');
    style.id = 'hud-fonts';
    style.textContent = fontsCss;
    document.head.append(style);
  }
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${SHADOW_CSS}${STAGE_CSS}</style><div class="screen">${body}</div>`;
  applyHudTheme(host, theme);
  const screen = root.querySelector<HTMLElement>('.screen');
  screen?.style.setProperty('--k', String(scale));
  return screen;
}

function waitTask(icon: WaitIconVariant): string {
  return `<div class="hud-task wait-anim-${icon.anim}"><svg viewBox="0 0 24 24" aria-hidden="true">${icon.svg}</svg></div>`;
}

function mountWaitIcon(host: HTMLElement, id: string, theme: HudTheme): () => void {
  const icon = resolveVariant(WAIT_ICON_VARIANTS, id);
  const crowd = [0, 1, 2, 3].map((i) => `<div class="person">${i > 0 ? waitTask(icon) : ''}${PERSON}</div>`);
  stage(
    host,
    theme,
    `<div class="wait-big">${waitTask(icon)}</div>
     <div class="grove"><span class="person">${PERSON}</span><span class="tree">${TREE_ICON}</span>${crowd.join('')}</div>
     <span class="caption">One chops, three wait for a place (game size)</span>`,
  );
  return () => undefined;
}

const ALERT_LINES: readonly { title: string; side: AlertSide }[] = [
  { title: 'You are under attack!', side: 'right' },
  { title: 'Your wall is breached!', side: 'right' },
  { title: 'Under attack: losses!', side: 'right' },
];

function mountAlertBanner(host: HTMLElement, id: string, theme: HudTheme, scale: number): () => void {
  const { style } = resolveVariant(ALERT_BANNER_VARIANTS, id);
  const screen = stage(
    host,
    theme,
    `<div class="mock-hill"></div><div class="mock-hall"></div><div class="mock-bar"></div><div class="mock-arrow"></div>
     ${style === 'toast' ? '<div class="hud-toasts"></div>' : ''}`,
    scale,
  );
  if (!screen) return () => undefined;
  let n = 0;
  const fire = (): void => {
    const line = ALERT_LINES[n++ % ALERT_LINES.length];
    if (!line) return;
    const detail = 'Follow the red arrow, or click it to go there';
    if (style === 'toast') {
      // The game's own toast (Hud.notify), as it shows today.
      const box = screen.querySelector('.hud-toasts');
      const node = document.createElement('div');
      node.className = 'hud-toast toast-warn';
      node.innerHTML = alertBannerNode('toast', line.title, detail).innerHTML;
      node.addEventListener('animationend', () => node.remove());
      box?.replaceChildren(node);
      return;
    }
    screen.querySelectorAll('.hud-banner').forEach((b) => b.remove());
    screen.appendChild(alertBannerNode(style, line.title, detail, line.side));
  };
  fire();
  const timer = setInterval(fire, 5000);
  return () => clearInterval(timer);
}

/** Whether `category` is shown by mountFlat. */
export function isFlat(category: CatalogCategory): boolean {
  return category === 'hudTheme' || category === 'waitIcon' || category === 'alertBanner';
}

/**
 * Shows option `id` of a flat category in `host` (`big`: the full-screen inspector);
 * `theme` is the picked HUD theme. Returns a cleanup (stops its timers).
 */
export function mountFlat(
  category: CatalogCategory,
  host: HTMLElement,
  id: string,
  theme: HudTheme,
  big: boolean,
): () => void {
  switch (category) {
    case 'hudTheme':
      mountHudPreview(host, resolveVariant(HUD_THEMES, id), big ? 1.25 : 0.62);
      return () => undefined;
    case 'waitIcon':
      return mountWaitIcon(host, id, theme);
    case 'alertBanner':
      // Drawn at a game screen's size and shrunk to the card, so the banner sits as it would.
      return mountAlertBanner(host, id, theme, big ? 1 : 0.5);
    default:
      return () => undefined;
  }
}
