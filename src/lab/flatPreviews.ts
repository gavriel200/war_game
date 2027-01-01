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
import { TOPIC_ICON_VARIANTS, topicIconSvg, type TopicState } from '../render/catalog/topicIcons';
import { STUDY_DISPLAY_VARIANTS } from '../render/catalog/studyDisplays';
import { BRANCHES, TECH_DEFS, type TechId } from '../sim/tech';
import {
  type StudyItem,
  studyLedgerHtml,
  studyMarkHtml,
  studyStripHtml,
  workButtonHtml,
  workButtonReadyHtml,
  readyToastHtml,
  doneMarkHtml,
  type ReadyItem,
  workEdgeHtml,
  workLedgerHtml,
  workTrayHtml,
} from '../ui/studyDisplay';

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
.topics { position: absolute; inset: 0; padding: 10px; overflow: auto; background: #1d1610; }
.topics h4 { margin: 8px 0 3px; color: var(--brass-hi); font: 700 11px var(--serif); letter-spacing: 1px; text-transform: uppercase; }
.topics .row { display: flex; flex-wrap: wrap; gap: 4px; }
.topics .ti { width: var(--ti, 34px); height: var(--ti, 34px); }
.topics .states { display: flex; gap: 14px; margin-bottom: 6px; }
.topics .states figure { margin: 0; display: flex; flex-direction: column; align-items: center; gap: 3px; color: var(--text); font: 11px var(--serif); }
.topics .states .big { width: 64px; height: 64px; }
.mock-b { position: absolute; width: 13%; height: 15%; background: #8a6a48; clip-path: polygon(0 40%, 50% 0, 100% 40%, 100% 100%, 0 100%); }
.mock-name { position: absolute; transform: translateX(-50%); color: #fff; font: 12px var(--serif); white-space: nowrap; text-shadow: 0 1px 2px #000; }
.mock-goals { position: absolute; left: 14px; top: 40px; width: 250px; height: 70px; background: var(--frame-bg); opacity: .75; }
.mock-dock { position: absolute; left: 0; right: 0; bottom: 0; height: 70px; background: var(--frame-bg); border-top: 1px solid var(--brass); opacity: .9; }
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
  return (
    category === 'hudTheme' ||
    category === 'waitIcon' ||
    category === 'alertBanner' ||
    category === 'topicIcon' ||
    category === 'studyDisplay'
  );
}

const STATES: readonly { state: TopicState; label: string; progress: number }[] = [
  { state: 'open', label: 'Open', progress: 0 },
  { state: 'studying', label: 'Studying', progress: 0.62 },
  { state: 'paused', label: 'Paused', progress: 0.35 },
  { state: 'done', label: 'Done', progress: 1 },
  { state: 'locked', label: 'Locked', progress: 0 },
];

/** Every topic in the look, by field, and its five states big (the studying one filling). */
function mountTopicIcons(host: HTMLElement, id: string, theme: HudTheme, big: boolean): () => void {
  const look = resolveVariant(TOPIC_ICON_VARIANTS, id);
  const techs = Object.keys(TECH_DEFS) as TechId[];
  const fields = BRANCHES.map((b) => {
    const icons = techs
      .filter((t) => TECH_DEFS[t].branch === b.id)
      .map(
        (t) => `<span class="ti" title="${TECH_DEFS[t].name}">${topicIconSvg(look, t, b.id, 'open')}</span>`,
      )
      .join('');
    return icons ? `<h4>${b.name.replace(' (all)', '')}</h4><div class="row">${icons}</div>` : '';
  }).join('');
  const states = (p: number): string =>
    STATES.map(
      (s) =>
        `<figure><span class="big">${topicIconSvg(look, 'sharpAxes', 'woodcraft', s.state, s.state === 'studying' ? p : s.progress)}</span>${s.label}</figure>`,
    ).join('');
  const screen = stage(
    host,
    theme,
    `<div class="topics" style="--ti:${big ? 44 : 30}px"><div class="states"></div>${fields}</div>`,
  );
  const row = screen?.querySelector<HTMLElement>('.states');
  if (!row) return () => undefined;
  let p = 0;
  const tick = (): void => {
    p = (p + 0.04) % 1;
    row.innerHTML = states(p);
  };
  tick();
  const timer = setInterval(tick, 250);
  return () => clearInterval(timer);
}

const MOCK_STUDIES: readonly (StudyItem & { at: readonly [number, number] })[] = [
  {
    tech: 'sharpAxes',
    branch: 'woodcraft',
    name: 'Sharp Axes',
    where: "Woodcutters' Hall",
    progress: 0.45,
    secondsLeft: 84,
    learners: 2,
    at: [18, 52],
  },
  {
    tech: 'hallCellar',
    branch: 'civic',
    name: 'Store Cellars',
    where: 'Town Hall',
    progress: 0.3,
    secondsLeft: null,
    learners: 0,
    at: [44, 40],
  },
  {
    tech: 'militia',
    branch: 'melee',
    name: 'Militia',
    where: 'Training Yard',
    progress: 0.8,
    secondsLeft: 25,
    learners: 3,
    at: [70, 56],
  },
];

/** More going on for round 2's lists: a building going up and people in training, and two out of view. */
const MOCK_WORK: readonly (StudyItem & {
  at: readonly [number, number] | null;
  edge?: readonly [number, number, number];
})[] = [
  {
    kind: 'build',
    tech: 'sharpAxes',
    branch: 'building',
    name: 'Stone Store',
    where: 'by the quarry',
    progress: 0.62,
    secondsLeft: 48,
    learners: 3,
    at: null,
    edge: [96, 46, 0],
  },
  {
    kind: 'train',
    tech: 'militia',
    branch: 'melee',
    name: 'Spearmen ×2',
    where: 'Hiring Hall',
    progress: 0.35,
    secondsLeft: 31,
    learners: 2,
    at: [76, 24],
  },
  {
    kind: 'study',
    tech: 'quarrying',
    branch: 'mining',
    name: 'Quarrying',
    where: "Miners' Lodge",
    progress: 0.2,
    secondsLeft: 140,
    learners: 1,
    at: null,
    edge: [40, 88, Math.PI / 2],
  },
];

/** What is done and waiting in the mock (round 3), with where its mark sits. */
const MOCK_READY: readonly (ReadyItem & { at: readonly [number, number] })[] = [
  { kind: 'learnt', name: 'Sharp Axes', where: "Woodcutters' Hall", at: [18, 52] },
  { kind: 'trained', name: '2 Spearmen', where: 'Hiring Hall', at: [66, 22] },
  { kind: 'built', name: 'Stone Store', where: 'by the quarry', at: [44, 74] },
  { kind: 'idle', name: '3 workers', where: 'by the Town Hall', at: [30, 74] },
];

/** A mock game screen with studies (one paused), and in round 2 builds and training too, shown the option's way. */
function mountStudyDisplay(host: HTMLElement, id: string, theme: HudTheme, scale: number): () => void {
  const show = resolveVariant(STUDY_DISPLAY_VARIANTS, id);
  const look = TOPIC_ICON_VARIANTS[0];
  const screen = stage(host, theme, '', scale);
  if (!screen || !look) return () => undefined;
  let t = 0;
  const draw = (): void => {
    const all = [
      ...MOCK_STUDIES.map((m) => ({ ...m, at: m.at as readonly [number, number] | null })),
      ...(show.list ? MOCK_WORK : []),
    ];
    const items = all.map((m) =>
      m.secondsLeft === null
        ? m
        : { ...m, progress: Math.min(1, m.progress + t * 0.01), secondsLeft: Math.max(0, m.secondsLeft - t) },
    );
    const buildings = items
      .map((m) => {
        if (!m.at) return '';
        if (show.ready && m.tech === 'sharpAxes' && m.kind === undefined)
          return `<div class="mock-b" style="left:${m.at[0]}%;top:${m.at[1]}%"></div><span class="mock-name" style="left:${m.at[0] + 6.5}%;top:${m.at[1] + 16}%">${m.where}</span>`;
        return `<div class="mock-b" style="left:${m.at[0]}%;top:${m.at[1]}%"></div><span class="mock-name" style="left:${m.at[0] + 6.5}%;top:${m.at[1] + 16}%">${m.where}</span>${
          show.marks
            ? `<div style="position:absolute;left:${m.at[0] + 6.5}%;top:${m.at[1] - 11}%;transform:translateX(-50%)">${studyMarkHtml(look, m, show.list !== undefined)}</div>`
            : ''
        }`;
      })
      .join('');
    const list =
      show.list === 'ledger'
        ? workLedgerHtml(look, items).replace(
            'class="study-ledger work-ledger frame"',
            'class="study-ledger work-ledger frame" style="top:120px"',
          )
        : show.list === 'button'
          ? show.ready
            ? workButtonReadyHtml(
                look,
                items.filter((m) => m.tech !== 'sharpAxes'),
                MOCK_READY,
                true,
              )
            : workButtonHtml(look, items, true)
          : show.list === 'tray'
            ? workTrayHtml(look, items)
            : show.list === 'edges'
              ? items
                  .map((m) =>
                    'edge' in m && m.edge ? workEdgeHtml(look, m, m.edge[0], m.edge[1], m.edge[2]) : '',
                  )
                  .join('')
              : '';
    const readyExtra =
      show.ready === 'toasts'
        ? `<div class="ready-toasts">${MOCK_READY.slice(1, 3).map(readyToastHtml).join('')}</div>`
        : show.ready === 'marks'
          ? MOCK_READY.map(
              (r) =>
                `<div style="position:absolute;left:${r.at[0] + 6.5}%;top:${r.at[1] - 11}%;transform:translateX(-50%)">${doneMarkHtml(r)}</div>`,
            ).join('')
          : '';
    const caption = show.ready
      ? 'Going on: two studies, Store Cellars paused, Spearmen training. Ready: Sharp Axes learnt, 2 Spearmen waiting, a Stone Store built, 3 workers idle'
      : show.list
        ? 'Three studies (Store Cellars paused), a Stone Store going up, two Spearmen in training; two of them out of view'
        : 'Three studies: Sharp Axes and Militia going, Store Cellars paused (no learners)';
    screen.innerHTML = `<div class="mock-bar"></div><div class="mock-goals"></div>${show.list === 'tray' ? '<div class="mock-dock"></div>' : ''}${buildings}${
      show.strip
        ? studyStripHtml(look, items).replace('class="study-strip"', 'class="study-strip" style="top:34px"')
        : ''
    }${show.ledger ? studyLedgerHtml(look, items).replace('class="study-ledger frame"', 'class="study-ledger frame" style="top:120px"') : ''}${list}${readyExtra}
      <span class="caption">${caption}</span>`;
  };
  draw();
  const timer = setInterval(() => {
    t = (t + 1) % 25;
    draw();
  }, 1000);
  return () => clearInterval(timer);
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
    case 'topicIcon':
      return mountTopicIcons(host, id, theme, big);
    case 'studyDisplay':
      return mountStudyDisplay(host, id, theme, big ? 1 : 0.5);
    case 'alertBanner':
      // Drawn at a game screen's size and shrunk to the card, so the banner sits as it would.
      return mountAlertBanner(host, id, theme, big ? 1 : 0.5);
    default:
      return () => undefined;
  }
}
