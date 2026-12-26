/**
 * Reads the user's answers from the Questions page (questions.html). Runs on Node 24:
 *
 *   npm run questions -- status          answered / open per section
 *   npm run questions -- answers         every answered question: picks, notes, "You decide"
 *   npm run questions -- open            the questions still unanswered
 *   npm run questions -- done <id>...    handled: moves the question and its answer to
 *                                        design/questions-history.json (off the page)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  type Answer,
  isAnswered,
  parseAnswers,
  parseQuestions,
  progress,
  type Question,
} from '../src/lab/questionsModel.ts';

const DIR = resolve(import.meta.dirname, '..', 'design');
const QUESTIONS = resolve(DIR, 'questions.json');
const ANSWERS = resolve(DIR, 'answers.json');
const HISTORY = resolve(DIR, 'questions-history.json');

const readJson = (file: string): unknown =>
  existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as unknown) : null;
const writeJson = (file: string, value: unknown): void =>
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
const out = (line = ''): void => void process.stdout.write(`${line}\n`);

const rawQuestions = (readJson(QUESTIONS) ?? {}) as Record<string, unknown>;
const file = parseQuestions(rawQuestions);
const answers = parseAnswers(readJson(ANSWERS)).answers;

function describe(q: Question, a: Answer): string[] {
  const lines = [`■ ${q.id}: ${q.title}`];
  const labels = a.picks.map((p) => q.options.find((o) => o.id === p)?.label ?? p);
  if (labels.length > 0) lines.push(`  picked: ${labels.join(' | ')}`);
  if (a.delegate) lines.push(`  YOU DECIDE${q.recommended ? ` (suggested: ${q.recommended})` : ''}`);
  if (a.note.trim()) lines.push(`  note: ${a.note.trim().replace(/\n/g, '\n        ')}`);
  return lines;
}

const [cmd = 'status', ...args] = process.argv.slice(2);

if (cmd === 'status') {
  const p = progress(file.questions, answers);
  out(`${p.done} of ${p.total} answered`);
  for (const s of file.sections) {
    const sp = progress(
      file.questions.filter((q) => q.section === s.id),
      answers,
    );
    out(`  ${sp.done === sp.total ? '✓' : ' '} ${s.title}: ${sp.done}/${sp.total}`);
  }
} else if (cmd === 'answers' || cmd === 'open') {
  for (const s of file.sections) {
    const qs = file.questions.filter(
      (q) => q.section === s.id && isAnswered(answers[q.id]) === (cmd === 'answers'),
    );
    if (qs.length === 0) continue;
    out(`\n== ${s.title}`);
    for (const q of qs) {
      const a = answers[q.id];
      for (const line of a ? describe(q, a) : [`□ ${q.id}: ${q.title}`]) out(line);
    }
  }
} else if (cmd === 'done') {
  const ids = new Set(args);
  const history = (readJson(HISTORY) ?? { handled: [] }) as { handled: unknown[] };
  const handledAt = new Date().toISOString();
  for (const q of file.questions.filter((x) => ids.has(x.id))) {
    history.handled.push({ question: q, answer: answers[q.id] ?? null, handledAt });
  }
  const rest = (Array.isArray(rawQuestions['questions']) ? rawQuestions['questions'] : []).filter(
    (q) => !ids.has(String((q as { id?: unknown }).id)),
  );
  writeJson(QUESTIONS, { ...rawQuestions, questions: rest });
  // A new stamp: the page refuses to save over it and reloads (no answer overwritten unseen).
  const kept = Object.fromEntries(Object.entries(answers).filter(([id]) => !ids.has(id)));
  writeJson(ANSWERS, { version: 1, updatedAt: handledAt, answers: kept });
  writeJson(HISTORY, history);
  out(`moved ${ids.size} to questions-history.json`);
} else {
  out('usage: npm run questions -- status | answers | open | done <id>...');
}
