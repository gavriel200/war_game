/**
 * picks.html?set=<category>: the lab's picks (picksPanel.ts) on a page of their own. The lab shows
 * the same picks inside the category; this page stays for a wider view.
 */
import { type CategoryChoice, type DesignChoices, emptyChoice } from '../design/choices';
import type { CatalogCategory } from '../render/catalog/types';
import { ChoicesClient, type SaveStatus } from './choicesClient';
import { PICK_SETS, picksHtml, wirePicks } from './picksPanel';

const STATUS: Record<SaveStatus, string> = {
  loading: 'Loading…',
  saved: 'Saved',
  saving: 'Saving…',
  offline: 'Not saved (offline)',
  reloaded: 'Reloaded newer picks',
};

class PicksPage {
  private choices: DesignChoices = { version: 1, categories: {} };
  private readonly client = new ChoicesClient(
    (s) => {
      const el = this.root.querySelector<HTMLElement>('[data-status]');
      if (el) el.textContent = STATUS[s];
    },
    (fresh) => {
      this.choices = fresh;
      this.render();
    },
  );

  constructor(
    private readonly root: HTMLElement,
    private readonly category: CatalogCategory,
  ) {}

  async start(): Promise<void> {
    this.choices = await this.client.load();
    this.render();
    window.addEventListener('focus', () => {
      void this.client.refresh().then((fresh) => {
        if (!fresh) return;
        this.choices = fresh;
        this.render();
      });
    });
  }

  private choice(): CategoryChoice {
    const c = this.choices.categories[this.category] ?? emptyChoice();
    this.choices.categories[this.category] = c;
    return c;
  }

  private render(): void {
    const make = PICK_SETS[this.category];
    if (!make) return;
    const c = this.choice();
    const set = make(c.itemPicks ?? {}, c.selected);
    this.root.innerHTML = `<header style="display:flex;gap:18px;align-items:center;padding:12px 0;border-bottom:1px solid rgba(214,178,112,.3)"><a href="/lab.html#${this.category}" style="color:#ffd36b;text-decoration:none">← Lab</a><h1 style="margin:0;font-size:20px;flex:1">${set.title}</h1><span data-status style="color:#b9a888;font-size:12px">Saved</span></header>${picksHtml(set, c)}`;
    wirePicks(this.root, set, (fn, redraw) => {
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
    });
  }
}

document.body.style.cssText = 'margin:0;background:#1d1813';
const root = document.getElementById('picks');
if (root) {
  root.style.cssText = 'max-width:1240px;margin:0 auto;padding:0 20px 80px';
  const set = new URLSearchParams(window.location.search).get('set') ?? 'topicIcon';
  void new PicksPage(root, set as CatalogCategory).start();
}
