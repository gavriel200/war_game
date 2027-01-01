/**
 * The lab's picks pages (picks.html?set=…): one page showing every option for every item, so the
 * user chooses item by item instead of one look for the whole category (lab notes, 2026-12-31:
 * Topic Icons "a page where you show all of the icon options for each thing, and I choose for
 * each thing or note on it"; Base Flag "show me all the options you suggest, symbol, pattern and
 * flag type, and I'll choose"). Picks and notes save into design/choices.json under the
 * category's `itemPicks` and `variantNotes` (keyed by item), like any lab note.
 */
import { type CategoryChoice, type DesignChoices, emptyChoice } from '../design/choices';
import {
  bannerPicture,
  FLAG_PATTERNS,
  FLAG_SYMBOLS,
  FLAG_VARIANTS,
  symbolPicture,
} from '../render/catalog/flags';
import { TOPIC_ICON_VARIANTS, topicIconSvg } from '../render/catalog/topicIcons';
import type { CatalogCategory } from '../render/catalog/types';
import { BRANCHES, TECH_DEFS, type TechId } from '../sim/tech';
import { ChoicesClient, type SaveStatus } from './choicesClient';

const TEAM = 0x3a6fd8;

/** One item on a page: its key, what it is, and the options it can take. */
interface Item {
  readonly key: string;
  readonly name: string;
  readonly hint?: string;
  /** Option id → its picture (HTML). */
  readonly options: readonly { id: string; label: string; html: string }[];
  /** The option meant when nothing is picked yet. */
  readonly fallback: string;
}

interface PageSet {
  readonly category: CatalogCategory;
  readonly title: string;
  readonly intro: string;
  readonly sections: readonly { title: string; items: readonly Item[] }[];
  /** Buttons that set every item at once (option id → label). */
  readonly setAll?: readonly { id: string; label: string }[];
  /** Cards in a grid (few options each) instead of one row per item. */
  readonly grid?: boolean;
}

const img = (src: string, cls = ''): string => (src ? `<img class="${cls}" src="${src}" alt="">` : '');
const OFFER = [
  { id: 'yes', label: 'Offered' },
  { id: 'no', label: 'Left out' },
];

function topicSet(): PageSet {
  const techs = Object.keys(TECH_DEFS) as TechId[];
  return {
    category: 'topicIcon',
    title: 'Topic Icons: one per topic',
    intro:
      'Every topic in every look. Click the look you want for each topic (it shows open and being studied), or set them all at once, then change the ones you want different. Notes per topic go in the box beside it.',
    setAll: TOPIC_ICON_VARIANTS.map((v) => ({ id: v.id, label: `All ${v.name}` })),
    sections: BRANCHES.map((b) => ({
      title: b.name.replace(' (all)', ''),
      items: techs
        .filter((t) => TECH_DEFS[t].branch === b.id)
        .map((t) => ({
          key: `topic:${t}`,
          name: TECH_DEFS[t].name,
          fallback: TOPIC_ICON_VARIANTS[0]?.id ?? '',
          options: TOPIC_ICON_VARIANTS.map((v) => ({
            id: v.id,
            label: v.name,
            html: `${topicIconSvg(v, t, b.id, 'open')}${topicIconSvg(v, t, b.id, 'studying', 0.6)}`,
          })),
        })),
    })).filter((s) => s.items.length > 0),
  };
}

function flagSet(): PageSet {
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
    grid: true,
    title: 'Base Flag: what players can choose',
    intro:
      'A player builds their banner from three choices: its shape, its pattern and its symbol (or none), then the symbol’s colour, place and size. Here is every one I suggest. Mark each Offered or Left out, and write a note on any you want changed; I’ll add more where you ask.',
    sections: [
      {
        title: 'Flag shapes',
        items: FLAG_VARIANTS.map((f) =>
          offer(`shape:${f.id}`, f.name, img(bannerPicture(f, TEAM, 'own'), 'flag'), 'with its own pattern'),
        ),
      },
      {
        title: 'Patterns (shown on a plain banner)',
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

const SETS: Record<string, () => PageSet> = { topicIcon: topicSet, baseFlag: flagSet };

class PicksApp {
  private choices: DesignChoices = { version: 1, categories: {} };
  private readonly client = new ChoicesClient(
    (s) => this.status(s),
    (fresh) => {
      this.choices = fresh;
      this.render();
    },
  );

  constructor(
    private readonly root: HTMLElement,
    private readonly set: PageSet,
  ) {}

  async start(): Promise<void> {
    this.choices = await this.client.load();
    this.render();
    // Back from the lab or an edit by Claude: pick up the newer file.
    window.addEventListener('focus', () => {
      void this.client.refresh().then((fresh) => {
        if (!fresh) return;
        this.choices = fresh;
        this.render();
      });
    });
  }

  private choice(): CategoryChoice {
    const c = this.choices.categories[this.set.category] ?? emptyChoice();
    this.choices.categories[this.set.category] = c;
    return c;
  }

  private status(s: SaveStatus): void {
    const el = this.root.querySelector<HTMLElement>('[data-status]');
    if (el)
      el.textContent = {
        loading: 'Loading…',
        saved: 'Saved',
        saving: 'Saving…',
        offline: 'Not saved (offline)',
        reloaded: 'Reloaded newer picks',
      }[s];
  }

  private render(): void {
    const c = this.choice();
    const picks = c.itemPicks ?? {};
    const sections = this.set.sections
      .map((sec) => {
        const rows = sec.items
          .map((it) => {
            const chosen = picks[it.key] ?? it.fallback;
            const opts = it.options
              .map(
                (o) =>
                  `<button class="opt ${o.id === chosen ? 'on' : ''}" data-pick="${it.key}" data-opt="${o.id}" title="${o.label}">${o.html}<small>${o.label}</small></button>`,
              )
              .join('');
            const note = c.variantNotes[it.key] ?? '';
            return `<div class="item ${picks[it.key] ? 'picked' : ''}"><div class="name"><b>${it.name}</b>${it.hint ? `<small>${it.hint}</small>` : ''}</div><div class="opts">${opts}</div><textarea data-note="${it.key}" rows="1" placeholder="Note on ${it.name}…">${note}</textarea></div>`;
          })
          .join('');
        return `<section class="${this.set.grid ? 'grid' : ''}"><h2>${sec.title}</h2><div class="items">${rows}</div></section>`;
      })
      .join('');
    const all = (this.set.setAll ?? [])
      .map((a) => `<button class="chip" data-all="${a.id}">${a.label}</button>`)
      .join('');
    this.root.innerHTML = `<style>${CSS}</style>
      <header><a href="/lab.html#${this.set.category}">← Lab</a><h1>${this.set.title}</h1><span data-status></span></header>
      <p class="intro">${this.set.intro}</p>
      ${all ? `<div class="all">${all}</div>` : ''}
      <label class="overall">Notes on the whole page<textarea data-overall rows="2">${c.notes}</textarea></label>
      ${sections}`;
    this.status('saved');
    this.root.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) =>
      b.addEventListener('click', () => {
        const key = b.dataset['pick'] ?? '';
        const opt = b.dataset['opt'] ?? '';
        this.edit((ch) => {
          ch.itemPicks = { ...(ch.itemPicks ?? {}), [key]: opt };
        });
      }),
    );
    this.root.querySelectorAll<HTMLButtonElement>('[data-all]').forEach((b) =>
      b.addEventListener('click', () => {
        const opt = b.dataset['all'] ?? '';
        this.edit((ch) => {
          const next = { ...(ch.itemPicks ?? {}) };
          for (const sec of this.set.sections) for (const it of sec.items) next[it.key] = opt;
          ch.itemPicks = next;
        });
      }),
    );
    this.root.querySelectorAll<HTMLTextAreaElement>('[data-note]').forEach((t) =>
      t.addEventListener('input', () => {
        const key = t.dataset['note'] ?? '';
        this.edit((ch) => {
          if (t.value.trim()) ch.variantNotes[key] = t.value;
          else
            ch.variantNotes = Object.fromEntries(Object.entries(ch.variantNotes).filter(([k]) => k !== key));
        }, false);
      }),
    );
    this.root.querySelector<HTMLTextAreaElement>('[data-overall]')?.addEventListener('input', (e) => {
      const v = (e.target as HTMLTextAreaElement).value;
      this.edit((ch) => {
        ch.notes = v;
      }, false);
    });
  }

  /** Changes the category's choice and saves; redraws unless typing (the caret stays put). */
  private edit(fn: (c: CategoryChoice) => void, redraw = true): void {
    const c = this.choice();
    fn(c);
    const now = new Date().toISOString();
    c.updatedAt = now;
    if (c.status === 'review' || c.status === 'final') c.status = 'open';
    this.choices.updatedAt = now;
    this.client.save(this.choices);
    if (redraw) {
      const y = window.scrollY;
      this.render();
      window.scrollTo(0, y);
    }
  }
}

const CSS = `
:root { color-scheme: dark; }
body { margin: 0; background: #1d1813; color: #f3e7cf; font: 14px/1.45 'Palatino Linotype', Georgia, serif; }
#picks { max-width: 1240px; margin: 0 auto; padding: 0 20px 80px; }
header { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; gap: 18px; padding: 12px 0; background: #1d1813; border-bottom: 1px solid rgba(214,178,112,.3); }
header a { color: #ffd36b; text-decoration: none; }
header h1 { margin: 0; font-size: 20px; flex: 1; }
header [data-status] { color: #b9a888; font-size: 12px; }
.intro { color: #d8c8a8; max-width: 860px; }
.all { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0 14px; }
.chip { background: #312820; color: #f3e7cf; border: 1px solid rgba(214,178,112,.45); border-radius: 14px; padding: 5px 12px; cursor: pointer; font: inherit; }
.chip:hover { border-color: #ffd36b; }
.overall { display: grid; gap: 4px; margin-bottom: 10px; color: #b9a888; }
textarea { background: #28211a; color: #f3e7cf; border: 1px solid rgba(214,178,112,.25); border-radius: 6px; padding: 5px 8px; font-family: inherit; font-size: 13px; line-height: 1.35; resize: vertical; }
section h2 { font-size: 16px; color: #ffd36b; border-bottom: 1px solid rgba(214,178,112,.22); padding-bottom: 4px; margin: 22px 0 6px; }
.item { display: grid; grid-template-columns: 180px 1fr 240px; gap: 12px; align-items: center; padding: 6px 4px; border-bottom: 1px solid rgba(214,178,112,.08); }
.item.picked .name b::after { content: ' ✓'; color: #7ddc5a; }
.name { display: grid; }
.name small { color: #b9a888; }
.opts { display: flex; flex-wrap: wrap; gap: 8px; }
.opt { display: grid; justify-items: center; gap: 2px; background: #28211a; border: 2px solid transparent; border-radius: 8px; padding: 4px 6px; cursor: pointer; color: #b9a888; font-family: inherit; font-size: 11px; }
.grid .items { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 10px; }
.grid .item { grid-template-columns: 1fr; align-items: start; background: #231d17; border: 1px solid rgba(214,178,112,.12); border-radius: 8px; padding: 8px; }
.grid .opts { justify-content: center; }
.opt:hover { border-color: rgba(214,178,112,.5); }
.opt.on { border-color: #ffd36b; background: #3a2f22; color: #ffd36b; }
.opt svg { width: 40px; height: 40px; }
.opt .flag { height: 48px; max-width: 96px; object-fit: contain; }
.opt .sym { width: 44px; height: 44px; }
.opt .none { display: grid; place-items: center; width: 52px; height: 44px; border: 1px dashed rgba(214,178,112,.4); border-radius: 4px; font-size: 11px; }
`;

const root = document.getElementById('picks');
const setId = new URLSearchParams(window.location.search).get('set') ?? 'topicIcon';
const make = SETS[setId] ?? topicSet;
if (root) void new PicksApp(root, make()).start();
