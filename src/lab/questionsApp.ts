/**
 * The Questions page (questions.html): Claude's open questions, by section, each with options to
 * pick, a note box and "You decide". Answers save themselves (debounced) to design/answers.json
 * through the dev server (tools/questionsPlugin.ts); questions reload when the window regains
 * focus, so new ones from Claude show up without losing anything typed.
 */
import {
  type Answer,
  type AnswersFile,
  emptyAnswer,
  isAnswered,
  parseAnswers,
  parseQuestions,
  progress,
  type QuestionStage,
  STAGE_LABEL,
  STAGES,
  stageOf,
  type Question,
  type QuestionsFile,
  togglePick,
} from './questionsModel';
import { pageLinksHtml } from '../ui/pageLinks';

const SAVE_DELAY_MS = 600;

function esc(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Paragraphs split by blank lines; **bold**; lines starting "- " become a list. */
function prose(text: string): string {
  return text
    .split(/\n\s*\n/)
    .map((block) => {
      const lines = block.split('\n').map((l) => l.trim());
      const inline = (l: string): string => esc(l).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
      if (lines.every((l) => l.startsWith('- '))) {
        return `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
      }
      return `<p>${inline(lines.join(' '))}</p>`;
    })
    .join('');
}

export class QuestionsApp {
  private file: QuestionsFile = parseQuestions(null);
  private answers: Record<string, Answer> = {};
  private baseUpdatedAt: string | undefined;
  private saveTimer = 0;
  private saving = false;
  private onlyOpen = false;
  private onlyStage: QuestionStage | undefined;
  private readonly nav: HTMLElement;
  private readonly content: HTMLElement;
  private readonly status: HTMLElement;
  private readonly meter: HTMLElement;

  constructor(private readonly root: HTMLElement) {
    root.innerHTML = `
      <header class="q-top">
        <div class="q-brand">❓ Questions <span>War Game</span></div>
        <p class="q-how">Pick an answer, add a note, or press <b>You decide</b>. It saves by itself; tell Claude when you're done.</p>
        <div class="q-meter" data-ref="meter"></div>
        <select class="q-filter q-stage-filter" data-ref="stage" title="Show questions about…">
          <option value="">Everything</option>
          ${STAGES.map((s) => `<option value="${s}">${STAGE_LABEL[s]}</option>`).join('')}
        </select>
        <label class="q-filter"><input type="checkbox" data-ref="filter" /> Unanswered only</label>
        <div class="q-status" data-ref="status"></div>
        ${pageLinksHtml('questions')}
      </header>
      <nav class="q-nav" data-ref="nav"></nav>
      <main class="q-content" data-ref="content"></main>
    `;
    this.nav = this.ref('nav');
    this.content = this.ref('content');
    this.status = this.ref('status');
    this.meter = this.ref('meter');
    this.ref<HTMLInputElement>('filter').addEventListener('change', (e) => {
      this.onlyOpen = (e.target as HTMLInputElement).checked;
      this.render();
    });
    this.ref<HTMLSelectElement>('stage').addEventListener('change', (e) => {
      const v = (e.target as HTMLSelectElement).value;
      this.onlyStage = STAGES.find((s) => s === v);
      this.render();
    });
    this.content.addEventListener('click', (e) => this.onClick(e));
    this.content.addEventListener('input', (e) => this.onInput(e));
    this.nav.addEventListener('click', (e) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>('[data-goto]')?.dataset['goto'];
      if (id) this.content.querySelector(`#sec-${CSS.escape(id)}`)?.scrollIntoView({ behavior: 'smooth' });
    });
    window.addEventListener('focus', () => {
      if (!this.saveTimer && !this.saving) void this.load();
    });
    window.addEventListener('beforeunload', (e) => {
      if (this.saveTimer || this.saving) e.preventDefault();
    });
  }

  async load(): Promise<void> {
    const res = await fetch('/__questions', { cache: 'no-store' }).catch(() => null);
    if (!res?.ok) {
      this.setStatus('Run the dev server (npm run dev) to answer', 'bad');
      return;
    }
    const body = (await res.json()) as { questions: unknown; answers: unknown };
    const answers: AnswersFile = parseAnswers(body.answers);
    this.file = parseQuestions(body.questions);
    this.answers = answers.answers;
    this.baseUpdatedAt = answers.updatedAt;
    const scroll = this.content.scrollTop;
    this.render();
    this.content.scrollTop = scroll;
  }

  private ref<T extends HTMLElement = HTMLElement>(name: string): T {
    const el = this.root.querySelector<T>(`[data-ref="${name}"]`);
    if (!el) throw new Error(`missing ${name}`);
    return el;
  }

  private answer(id: string): Answer {
    return this.answers[id] ?? emptyAnswer();
  }

  private question(id: string): Question | undefined {
    return this.file.questions.find((q) => q.id === id);
  }

  private render(): void {
    const { sections, questions } = this.file;
    const known = new Set(sections.map((s) => s.id));
    const all = [...sections];
    if (questions.some((q) => !known.has(q.section))) all.push({ id: 'other', title: 'Other' });
    const inSection = (id: string): Question[] =>
      questions.filter(
        (q) =>
          (known.has(q.section) ? q.section === id : id === 'other') &&
          (!this.onlyStage || stageOf(q, sections) === this.onlyStage),
      );

    this.nav.innerHTML = all
      .map((s) => {
        const p = progress(inSection(s.id), this.answers);
        const done = p.done === p.total && p.total > 0;
        if (p.total === 0 && this.onlyStage) return '';
        const dot = s.stage ? `<i class="q-dot ${s.stage}" title="${STAGE_LABEL[s.stage]}"></i>` : '';
        return `<button class="q-nav-item${done ? ' done' : ''}" data-goto="${esc(s.id)}">
          <span>${dot}${esc(s.title)}</span><em>${p.done}/${p.total}</em></button>`;
      })
      .join('');

    const intro = this.file.intro ? `<div class="q-intro">${prose(this.file.intro)}</div>` : '';
    this.content.innerHTML =
      intro +
      all
        .map((s) => {
          const qs = inSection(s.id).filter((q) => !this.onlyOpen || !isAnswered(this.answers[q.id]));
          if (qs.length === 0 && (this.onlyOpen || this.onlyStage)) return '';
          const tag = s.stage ? ` <span class="q-tag ${s.stage}">${STAGE_LABEL[s.stage]}</span>` : '';
          return `<section class="q-section" id="sec-${esc(s.id)}">
            <h2>${esc(s.title)}${tag}</h2>${s.blurb ? `<p class="q-blurb">${esc(s.blurb)}</p>` : ''}
            ${qs.map((q) => this.card(q)).join('')}
          </section>`;
        })
        .join('');
    this.renderMeter();
  }

  private card(q: Question): string {
    const a = this.answer(q.id);
    const stage = stageOf(q, this.file.sections);
    const options = q.options
      .map((o) => {
        const on = a.picks.includes(o.id);
        const rec = q.recommended === o.id ? '<span class="q-rec">Suggested</span>' : '';
        return `<button class="q-opt${on ? ' on' : ''}" data-q="${esc(q.id)}" data-opt="${esc(o.id)}">
          <span class="q-mark">${q.multi ? (on ? '☑' : '☐') : on ? '◉' : '○'}</span>
          <span class="q-opt-text"><b>${esc(o.label)}</b>${rec}${o.detail ? `<small>${esc(o.detail)}</small>` : ''}</span>
        </button>`;
      })
      .join('');
    return `<article class="q-card${isAnswered(a) ? ' answered' : ''}" data-card="${esc(q.id)}">
      <header>
        <h3>${esc(q.title)}</h3>
        ${stage ? `<span class="q-tag ${stage}">${STAGE_LABEL[stage]}</span>` : ''}
        ${q.multi ? '<span class="q-tag">Pick any</span>' : ''}
        <span class="q-done">✓ Answered</span>
      </header>
      <div class="q-context">${prose(q.context)}</div>
      ${options ? `<div class="q-opts">${options}</div>` : ''}
      <div class="q-foot">
        <textarea data-note="${esc(q.id)}" rows="2" placeholder="Your own answer, or anything to add…">${esc(a.note)}</textarea>
        <button class="q-delegate${a.delegate ? ' on' : ''}" data-delegate="${esc(q.id)}"
          title="Claude chooses (the suggested option, or what fits best)">You decide</button>
      </div>
    </article>`;
  }

  private renderMeter(): void {
    const p = progress(this.file.questions, this.answers);
    const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
    this.meter.innerHTML = `<div class="q-bar"><i style="width:${pct}%"></i></div><span>${p.done} of ${p.total} answered</span>`;
  }

  private onClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    const opt = target.closest<HTMLElement>('[data-opt]');
    if (opt) {
      const id = opt.dataset['q'] ?? '';
      const q = this.question(id);
      if (!q) return;
      this.answers[id] = togglePick(q, this.answer(id), opt.dataset['opt'] ?? '');
      this.changed(id);
      return;
    }
    const del = target.closest<HTMLElement>('[data-delegate]');
    if (del) {
      const id = del.dataset['delegate'] ?? '';
      const a = this.answer(id);
      this.answers[id] = { ...a, delegate: !a.delegate, picks: a.delegate ? a.picks : [] };
      this.changed(id);
    }
  }

  private onInput(e: Event): void {
    const area = e.target as HTMLTextAreaElement;
    const id = area.dataset['note'];
    if (id === undefined) return;
    this.answers[id] = { ...this.answer(id), note: area.value };
    // No redraw while typing (it would lose the caret): just the answered mark and the counts.
    area.closest('.q-card')?.classList.toggle('answered', isAnswered(this.answers[id]));
    this.refreshNavOnly();
    this.renderMeter();
    this.scheduleSave();
  }

  private changed(id: string): void {
    const scroll = this.content.scrollTop;
    const q = this.question(id);
    const el = this.content.querySelector(`[data-card="${CSS.escape(id)}"]`);
    if (q && el) el.outerHTML = this.card(q);
    this.refreshNavOnly();
    this.renderMeter();
    this.content.scrollTop = scroll;
    this.scheduleSave();
  }

  private refreshNavOnly(): void {
    for (const btn of this.nav.querySelectorAll<HTMLElement>('[data-goto]')) {
      const id = btn.dataset['goto'] ?? '';
      const known = new Set(this.file.sections.map((s) => s.id));
      const qs = this.file.questions.filter((q) =>
        known.has(q.section) ? q.section === id : id === 'other',
      );
      const p = progress(qs, this.answers);
      btn.classList.toggle('done', p.done === p.total && p.total > 0);
      const em = btn.querySelector('em');
      if (em) em.textContent = `${p.done}/${p.total}`;
    }
  }

  private scheduleSave(): void {
    window.clearTimeout(this.saveTimer);
    this.setStatus('Unsaved…', '');
    this.saveTimer = window.setTimeout(() => void this.save(), SAVE_DELAY_MS);
  }

  private async save(): Promise<void> {
    this.saveTimer = 0;
    this.saving = true;
    this.setStatus('Saving…', '');
    try {
      const res = await fetch('/__questions/answers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: this.answers, baseUpdatedAt: this.baseUpdatedAt }),
      });
      if (res.status === 409) {
        // Changed elsewhere (Claude archived answers): keep what's on disk, re-apply nothing unseen.
        this.setStatus('Updated elsewhere: reloaded, please check your last change', 'bad');
        await this.load();
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const body = (await res.json()) as { updatedAt?: string };
      this.baseUpdatedAt = body.updatedAt;
      this.setStatus('Saved ✓', 'good');
    } catch {
      this.setStatus('Not saved: is the dev server running?', 'bad');
    } finally {
      this.saving = false;
    }
  }

  private setStatus(text: string, tone: '' | 'good' | 'bad'): void {
    this.status.textContent = text;
    this.status.className = `q-status ${tone}`;
  }
}
