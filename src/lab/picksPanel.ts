/**
 * Picks: every option for every item, chosen item by item instead of one look for the whole
 * category (lab notes, 2026-12-31: Topic Icons "a page where you show all of the icon options for
 * each thing, and I choose for each thing or note on it"; Base Flag "show me all the options you
 * suggest, symbol, pattern and flag type, and I'll choose"; then "make it part of the lab, not a
 * page we need to open", and for research "two: one of loading and one of the icons"). Shown in
 * the lab's category (labApp) and on picks.html. Picks save to the category's `itemPicks`, notes to
 * its `variantNotes`, both keyed by item.
 */
import type { CategoryChoice } from '../design/choices';
import {
  bannerPicture,
  FLAG_PATTERNS,
  FLAG_SYMBOLS,
  FLAG_VARIANTS,
  symbolPicture,
} from '../render/catalog/flags';
import {
  TOPIC_ICON_VARIANTS,
  TOPIC_PROGRESS,
  topicIconSvg,
  topicIconWithGlyph,
  type TopicProgress,
} from '../render/catalog/topicIcons';
import { TOPIC_GLYPHS } from '../render/catalog/topicGlyphs';
import { GLYPH_PATHS, TOPIC_GLYPH_OPTIONS } from './topicGlyphOptions';
import type { CatalogCategory } from '../render/catalog/types';
import { BRANCHES, researchedAt, TECH_DEFS, type TechId } from '../sim/tech';
import { buildingName } from '../ui/describe';
import { TOPIC_LEVELS } from '../render/catalog/topicGlyphs';

const TEAM = 0x3a6fd8;

/** One item: its key, what it is, and the options it can take. */
interface Item {
  readonly key: string;
  readonly name: string;
  readonly hint?: string;
  /** What it does, under its name. */
  readonly detail?: string;
  readonly options: readonly { id: string; label: string; html: string }[];
  /** The option meant when nothing is picked yet. */
  readonly fallback: string;
}

interface Section {
  readonly title: string;
  readonly intro?: string;
  readonly items: readonly Item[];
  /** Buttons that set every item of this section at once. */
  readonly setAll?: readonly { id: string; label: string }[];
  /** Cards in a grid (few options each) instead of one row per item. */
  readonly grid?: boolean;
}

export interface PickSet {
  readonly category: CatalogCategory;
  readonly title: string;
  readonly intro: string;
  readonly sections: readonly Section[];
}

const img = (src: string, cls = ''): string => (src ? `<img class="${cls}" src="${src}" alt="">` : '');
const OFFER = [
  { id: 'yes', label: 'Offered' },
  { id: 'no', label: 'Left out' },
];

/** The item key of the research "loading" choice (one for every topic). */
export const TOPIC_LOADING_KEY = 'loading';

function topicSet(picks: Record<string, string>, frame: string | null): PickSet {
  const techs = Object.keys(TECH_DEFS) as TechId[];
  const loading = (TOPIC_PROGRESS.find((p) => p.id === picks[TOPIC_LOADING_KEY])?.id ??
    'ring') as TopicProgress;
  const sample = TOPIC_ICON_VARIANTS[0];
  // The look picked (the medallion) for every picture.
  const look = TOPIC_ICON_VARIANTS.find((v) => v.id === frame) ?? sample;
  return {
    category: 'topicIcon',
    title: 'Research: loading and icons',
    intro:
      'The medallion with the ring is chosen. Now the picture for each topic: several choices each (and what the topic is beside them).',
    sections: [
      {
        title: 'Loading: how a topic being studied shows its progress',
        intro: 'One way for every topic. Each shows being studied (60%) and paused (30%).',
        grid: true,
        items: [
          {
            key: TOPIC_LOADING_KEY,
            name: 'Progress on the icon',
            fallback: 'ring',
            options: TOPIC_PROGRESS.map((p) => ({
              id: p.id,
              label: p.name,
              html: sample
                ? `${topicIconSvg(sample, 'sharpAxes', 'woodcraft', 'studying', 0.6, p.id)}${topicIconSvg(sample, 'quarrying', 'mining', 'paused', 0.3, p.id)}`
                : '',
            })),
          },
        ],
      },
      ...BRANCHES.map((b) => ({
        title: `Pictures: ${b.name.replace(' (all)', '')}`,
        intro: 'Click the picture you want for each topic; "Now" is the one it has today.',
        items: techs
          .filter((t) => TECH_DEFS[t].branch === b.id)
          .map((t) => ({
            key: `glyph:${t}`,
            name: TECH_DEFS[t].name,
            // What it is, so the picture can be judged against it (lab note, 2026-12-31: "on the
            // icons I need to know what it's related to: the text, effect, building").
            hint: `${TOPIC_LEVELS[t] ? `Level ${TOPIC_LEVELS[t]} · ` : ''}studied at the ${buildingName(researchedAt(t))}`,
            detail: TECH_DEFS[t].description,
            fallback: 'now',
            options: [
              { id: 'now', label: 'Now', art: TOPIC_GLYPHS[t] },
              ...(TOPIC_GLYPH_OPTIONS[t] ?? [])
                .filter((g) => GLYPH_PATHS[g] !== TOPIC_GLYPHS[t])
                .map((g) => ({
                  id: g,
                  label: g.split('/')[1]?.replace(/-/g, ' ') ?? g,
                  art: GLYPH_PATHS[g] ?? '',
                })),
            ].map((o) => ({
              id: o.id,
              label: o.label,
              html: look ? topicIconWithGlyph(look, o.art, TOPIC_LEVELS[t], b.id, 'open', 0, loading) : '',
            })),
          })),
      })).filter((s) => s.items.length > 0),
    ],
  };
}

function flagSet(): PickSet {
  const plain = FLAG_VARIANTS.find((f) => f.id === 'waving-banner') ?? FLAG_VARIANTS[0];
  const offer = (key: string, name: string, picture: string, hint?: string): Item => ({
    key,
    name,
    ...(hint ? { hint } : {}),
    fallback: 'yes',
    options: OFFER.map((o) => ({ id: o.id, label: o.label, html: o.id === 'yes' ? picture : '' })),
  });
  return {
    category: 'baseFlag',
    title: 'Base Flag: what players can choose',
    intro:
      'A player builds their banner from three choices: its shape, its pattern and its symbol (or none), then the symbol’s colour, place and size. Mark each Offered or Left out, and write a note on any you want changed.',
    sections: [
      {
        title: 'Flag shapes',
        grid: true,
        items: FLAG_VARIANTS.map((f) =>
          offer(`shape:${f.id}`, f.name, img(bannerPicture(f, TEAM, 'own'), 'flag'), 'with its own pattern'),
        ),
      },
      {
        title: 'Patterns (shown on a plain banner)',
        grid: true,
        items: plain
          ? FLAG_PATTERNS.map((p) =>
              offer(
                `pattern:${p.id}`,
                p.name,
                img(bannerPicture(plain, TEAM, 'none', { pattern: p.id }), 'flag'),
              ),
            )
          : [],
      },
      {
        title: 'Symbols',
        grid: true,
        items: FLAG_SYMBOLS.flatMap(({ id, name }) =>
          id === 'own'
            ? []
            : [
                offer(
                  `symbol:${id}`,
                  name,
                  id === 'none' ? '<span class="none">No symbol</span>' : img(symbolPicture(id, TEAM), 'sym'),
                ),
              ],
        ),
      },
    ],
  };
}

/** The categories picked item by item, and how to make their page from the current picks. */
export const PICK_SETS: Partial<
  Record<CatalogCategory, (picks: Record<string, string>, selected: string | null) => PickSet>
> = {
  topicIcon: topicSet,
  baseFlag: flagSet,
};

/** The picks for `set`, drawn from `choice` (no page header; the lab and the page add their own). */
export function picksHtml(set: PickSet, choice: CategoryChoice): string {
  const picks = choice.itemPicks ?? {};
  const sections = set.sections
    .map((sec, si) => {
      const rows = sec.items
        .map((it) => {
          const chosen = picks[it.key] ?? it.fallback;
          const opts = it.options
            .map(
              (o) =>
                `<button class="opt ${o.id === chosen ? 'on' : ''}" data-pick="${it.key}" data-opt="${o.id}" title="${o.label}">${o.html}<small>${o.label}</small></button>`,
            )
            .join('');
          const note = (choice.variantNotes[it.key] ?? '').replace(/</g, '&lt;');
          return `<div class="item ${picks[it.key] ? 'picked' : ''}"><div class="name"><b>${it.name}</b>${it.hint ? `<small>${it.hint}</small>` : ''}${it.detail ? `<span class="detail">${it.detail}</span>` : ''}</div><div class="opts">${opts}</div><textarea data-pick-note="${it.key}" rows="1" placeholder="Note on ${it.name}…">${note}</textarea></div>`;
        })
        .join('');
      const all = (sec.setAll ?? [])
        .map((a) => `<button class="chip" data-pick-all="${si}" data-opt="${a.id}">${a.label}</button>`)
        .join('');
      return `<section class="${sec.grid ? 'grid-items' : ''}"><h2>${sec.title}</h2>${sec.intro ? `<p class="sec-intro">${sec.intro}</p>` : ''}${all ? `<div class="all">${all}</div>` : ''}<div class="items">${rows}</div></section>`;
    })
    .join('');
  return `<div class="picks-panel"><style>${PICKS_CSS}</style><p class="intro">${set.intro}</p>${sections}</div>`;
}

/**
 * Wires the picks drawn by `picksHtml` in `root`: `edit` changes the choice and saves, then
 * redraws (unless typing a note, so the caret stays).
 */
export function wirePicks(
  root: HTMLElement,
  set: PickSet,
  edit: (fn: (c: CategoryChoice) => void, redraw: boolean) => void,
): void {
  root.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) =>
    b.addEventListener('click', () => {
      const key = b.dataset['pick'] ?? '';
      const opt = b.dataset['opt'] ?? '';
      edit((c) => {
        c.itemPicks = { ...(c.itemPicks ?? {}), [key]: opt };
      }, true);
    }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-pick-all]').forEach((b) =>
    b.addEventListener('click', () => {
      const sec = set.sections[Number(b.dataset['pickAll'])];
      const opt = b.dataset['opt'] ?? '';
      if (!sec) return;
      edit((c) => {
        const next = { ...(c.itemPicks ?? {}) };
        for (const it of sec.items) next[it.key] = opt;
        c.itemPicks = next;
      }, true);
    }),
  );
  root.querySelectorAll<HTMLTextAreaElement>('[data-pick-note]').forEach((t) =>
    t.addEventListener('input', () => {
      const key = t.dataset['pickNote'] ?? '';
      edit((c) => {
        if (t.value.trim()) c.variantNotes[key] = t.value;
        else c.variantNotes = Object.fromEntries(Object.entries(c.variantNotes).filter(([k]) => k !== key));
      }, false);
    }),
  );
}

const PICKS_CSS = `
.picks-panel { color: #f3e7cf; font-family: 'Palatino Linotype', Georgia, serif; }
.picks-panel .intro, .picks-panel .sec-intro { color: #d8c8a8; max-width: 860px; margin: 4px 0 8px; }
.picks-panel .all { display: flex; flex-wrap: wrap; gap: 8px; margin: 6px 0 8px; }
.picks-panel .chip { background: #312820; color: #f3e7cf; border: 1px solid rgba(214,178,112,.45); border-radius: 14px; padding: 4px 11px; cursor: pointer; font: inherit; font-size: 12.5px; }
.picks-panel .chip:hover { border-color: #ffd36b; }
.picks-panel textarea { background: #28211a; color: #f3e7cf; border: 1px solid rgba(214,178,112,.25); border-radius: 6px; padding: 5px 8px; font-family: inherit; font-size: 13px; line-height: 1.35; resize: vertical; }
.picks-panel h2 { font-size: 16px; color: #ffd36b; border-bottom: 1px solid rgba(214,178,112,.22); padding-bottom: 4px; margin: 20px 0 6px; }
.picks-panel .item { display: grid; grid-template-columns: 290px 1fr 200px; gap: 12px; align-items: center; padding: 6px 4px; border-bottom: 1px solid rgba(214,178,112,.08); }
.picks-panel .item.picked .name b::after { content: ' ✓'; color: #7ddc5a; }
.picks-panel .name { display: grid; }
.picks-panel .name small { color: #ffd36b; opacity: .8; }
.picks-panel .name .detail { color: #cdbd9c; font-size: 12.5px; line-height: 1.3; margin-top: 2px; }
.picks-panel .opts { display: flex; flex-wrap: wrap; gap: 8px; }
.picks-panel .opt { display: grid; grid-auto-flow: row; justify-items: center; gap: 2px; background: #28211a; border: 2px solid transparent; border-radius: 8px; padding: 4px 6px; cursor: pointer; color: #b9a888; font-family: inherit; font-size: 11px; }
.picks-panel .opt:hover { border-color: rgba(214,178,112,.5); }
.picks-panel .opt.on { border-color: #ffd36b; background: #3a2f22; color: #ffd36b; }
.picks-panel .opt svg { width: 52px; height: 52px; }
.picks-panel .opt small { max-width: 70px; text-align: center; line-height: 1.1; }
.picks-panel .opt .flag { height: 48px; max-width: 96px; object-fit: contain; }
.picks-panel .opt .sym { width: 44px; height: 44px; }
.picks-panel .opt .none { display: grid; place-items: center; width: 52px; height: 44px; border: 1px dashed rgba(214,178,112,.4); border-radius: 4px; font-size: 11px; }
.picks-panel .grid-items .items { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 10px; }
.picks-panel .grid-items .item { grid-template-columns: 1fr; align-items: start; background: #231d17; border: 1px solid rgba(214,178,112,.12); border-radius: 8px; padding: 8px; }
.picks-panel .grid-items .opts { justify-content: center; }
.picks-panel .grid-items .item:only-child { grid-column: 1 / -1; }
.picks-panel .grid-items .item:only-child .opt svg { width: 54px; height: 54px; }
`;
