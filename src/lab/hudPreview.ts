/**
 * Lab preview of a HUD theme: a small mock of the game's HUD (resource
 * ribbon, a selected soldier's panel with orders, a build card) built from
 * the real hud.css inside a shadow root, so the lab's own styles and the
 * game's never mix. The game itself is one click away for the real thing.
 */
import fontsCss from '../ui/fonts.css?inline';
import hudCss from '../ui/hud.css?inline';
import { glyph } from '../ui/glyphs';
import { applyHudTheme, type HudTheme } from '../render/catalog/hudThemes';
import { fighterPortrait, STONE_ICON, WOOD_ICON } from '../ui/icons';

/** hud.css's variables live on :root; inside a shadow root they go on the host. */
const SHADOW_CSS = hudCss.replace(/:root\b/g, ':host');

const MOCK = `
<div class="stage"><div class="mock">
  <div class="ribbon mock-ribbon">
    <div class="res"><span class="res-icon">${WOOD_ICON}</span><span class="res-text"><b>325</b><small>/760</small><em class="res-rate">+120/min</em></span><i class="res-bar"><i style="width:43%"></i></i></div>
    <div class="res"><span class="res-icon">${STONE_ICON}</span><span class="res-text"><b>360</b><small>/450</small></span><i class="res-bar"><i style="width:80%"></i></i></div>
  </div>
  <div class="sel mock-sel">
    <div class="sel-sheet">
      <div class="sel-big-portrait">${fighterPortrait('#2f6fd6', 'spear', false, true)}</div>
      <div class="sel-body">
        <div class="sel-title"><h3>Wulfric</h3><span class="sel-role">Spearman</span></div>
        <div class="sel-health warn" style="--hp:0.52"><span class="sel-health-fill"></span><span class="sel-health-text">52 / 100</span></div>
        <div class="sel-activity act-fighting"><span>Fighting a raider</span></div>
        <div class="sel-actions">
          <button class="sel-action">${glyph('✋')} Stop<kbd>X</kbd></button>
          <button class="sel-action">${glyph('🛡')} Guard<kbd>K</kbd></button>
          <button class="sel-action">${glyph('🔁')} Patrol<kbd>J</kbd></button>
        </div>
        <div class="sel-stats"><span class="sel-stat"><small>Damage</small><b>9</b></span><span class="sel-stat"><small>Reach</small><b>2.2 m</b></span><span class="sel-stat"><small>Armor</small><b>1</b></span></div>
      </div>
    </div>
  </div>
  <div class="mock-card">
    <button class="menu-card"><span class="menu-card-text"><span class="menu-card-name">Training Yard</span><span class="menu-card-desc">Trains clubmen and spearmen; soldiers drill here.</span><span class="menu-card-cost">${WOOD_ICON}140</span></span></button>
  </div>
</div></div>`;

const MOCK_CSS = `
.stage { position: relative; width: 100%; height: 100%; min-height: 200px; overflow: hidden; background: radial-gradient(ellipse at 40% 30%, #7d9a55, #3c5229); font-family: 'Segoe UI', system-ui, sans-serif; color: var(--text); }
.mock { position: absolute; inset: 0; padding: 10px; transform-origin: top left; }
.mock-ribbon { position: absolute; left: 10px; top: 10px; display: flex; }
.mock-sel { position: absolute; left: 10px; right: auto; bottom: 10px; transform: none; width: 340px; max-width: none; }
.mock-card { position: absolute; right: 10px; top: 58px; width: 230px; }
.mock-card .menu-card { width: 100%; }
.res-icon svg, .menu-card-cost svg { width: 18px; height: 18px; vertical-align: middle; }
`;

/** Renders the mock for `theme` into `host` (created once; re-themed on later calls). */
export function mountHudPreview(host: HTMLElement, theme: HudTheme, scale = 1): void {
  // Fonts declared inside a shadow root are ignored: they go on the page, once.
  if (!document.getElementById('hud-fonts')) {
    const style = document.createElement('style');
    style.id = 'hud-fonts';
    style.textContent = fontsCss;
    document.head.append(style);
  }
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  if (!root.querySelector('.mock')) {
    root.innerHTML = `<style>${SHADOW_CSS}${MOCK_CSS}</style>${MOCK}`;
  }
  const mock = root.querySelector<HTMLElement>('.mock');
  if (mock) {
    mock.style.transform = `scale(${scale})`;
    mock.style.width = `${100 / scale}%`;
    mock.style.height = `${100 / scale}%`;
  }
  applyHudTheme(host, theme);
}
