/**
 * The Questions page's data (questions.html): open questions Claude asks the user, each with
 * options to pick, a note box and "let Claude decide". Claude writes design/questions.json; the
 * page saves the user's answers to design/answers.json (tools/questionsPlugin.ts), and
 * `npm run questions` reads them back. Pure parsing and counting, tested.
 */

/**
 * Where the thing a question is about stands, as in the Design Lab's statuses (user, 2026-12-27:
 * keep asking about things already in the game too): in the game, being built now, planned next, or
 * a later idea.
 */
export type QuestionStage = 'built' | 'working' | 'planned' | 'later';

export const STAGES: readonly QuestionStage[] = ['built', 'working', 'planned', 'later'];

export const STAGE_LABEL: Record<QuestionStage, string> = {
  built: 'In the game',
  working: 'Being built',
  planned: 'Planned',
  later: 'Later idea',
};

const asStage = (v: unknown): QuestionStage | undefined => STAGES.find((s) => s === v);

export interface QuestionOption {
  id: string;
  label: string;
  /** What choosing it means (a sentence or two). */
  detail?: string;
}

export interface Question {
  id: string;
  /** Section id (QuestionsFile.sections). */
  section: string;
  title: string;
  /** The explanation: paragraphs split by blank lines, **bold** allowed. */
  context: string;
  options: QuestionOption[];
  /** Several options may be picked. */
  multi?: boolean;
  /** Claude's suggestion (an option id). */
  recommended?: string;
  /** Where its subject stands; unset: its section's. (Old files' `built: true` reads as 'built'.) */
  stage?: QuestionStage;
}

export interface QuestionSection {
  id: string;
  title: string;
  /** One line under the section title. */
  blurb?: string;
  /** Where the section's subject stands (its questions' default). */
  stage?: QuestionStage;
}

export interface QuestionsFile {
  version: number;
  /** Shown at the top of the page. */
  intro: string;
  sections: QuestionSection[];
  questions: Question[];
}

export interface Answer {
  picks: string[];
  note: string;
  /** "You decide": Claude chooses (the recommended option, or as it sees fit). */
  delegate: boolean;
}

export interface AnswersFile {
  version: number;
  updatedAt?: string;
  answers: Record<string, Answer>;
}

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const obj = (v: unknown): Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** Reads questions.json leniently: bad entries are skipped, never thrown on. */
export function parseQuestions(raw: unknown): QuestionsFile {
  const o = obj(raw);
  const sections = arr(o['sections'])
    .map(obj)
    .filter((s) => str(s['id']) && str(s['title']))
    .map((s): QuestionSection => {
      const section: QuestionSection = { id: str(s['id']), title: str(s['title']) };
      if (str(s['blurb'])) section.blurb = str(s['blurb']);
      const stage = asStage(s['stage']);
      if (stage) section.stage = stage;
      return section;
    });
  const questions = arr(o['questions'])
    .map(obj)
    .filter((q) => str(q['id']) && str(q['title']))
    .map((q): Question => {
      const question: Question = {
        id: str(q['id']),
        section: str(q['section'], 'other'),
        title: str(q['title']),
        context: str(q['context']),
        options: arr(q['options'])
          .map(obj)
          .filter((p) => str(p['id']) && str(p['label']))
          .map((p): QuestionOption => {
            const option: QuestionOption = { id: str(p['id']), label: str(p['label']) };
            if (str(p['detail'])) option.detail = str(p['detail']);
            return option;
          }),
      };
      if (q['multi'] === true) question.multi = true;
      const stage = asStage(q['stage']) ?? (q['built'] === true ? 'built' : undefined);
      if (stage) question.stage = stage;
      if (str(q['recommended'])) question.recommended = str(q['recommended']);
      return question;
    });
  return { version: 1, intro: str(o['intro']), sections, questions };
}

/** Where a question's subject stands: its own stage, else its section's. */
export function stageOf(q: Question, sections: readonly QuestionSection[]): QuestionStage | undefined {
  return q.stage ?? sections.find((s) => s.id === q.section)?.stage;
}

/** Reads answers.json leniently. */
export function parseAnswers(raw: unknown): AnswersFile {
  const o = obj(raw);
  const answers: Record<string, Answer> = {};
  for (const [id, value] of Object.entries(obj(o['answers']))) {
    const a = obj(value);
    answers[id] = {
      picks: arr(a['picks']).filter((p): p is string => typeof p === 'string'),
      note: str(a['note']),
      delegate: a['delegate'] === true,
    };
  }
  const file: AnswersFile = { version: 1, answers };
  if (str(o['updatedAt'])) file.updatedAt = str(o['updatedAt']);
  return file;
}

/** Answered: something picked, a note written, or left to Claude. */
export function isAnswered(a: Answer | undefined): boolean {
  return a !== undefined && (a.picks.length > 0 || a.note.trim() !== '' || a.delegate);
}

export function emptyAnswer(): Answer {
  return { picks: [], note: '', delegate: false };
}

/** Picks or unpicks `optionId`: one at a time unless the question takes several. */
export function togglePick(q: Question, a: Answer, optionId: string): Answer {
  const has = a.picks.includes(optionId);
  const picks = q.multi
    ? has
      ? a.picks.filter((p) => p !== optionId)
      : [...a.picks, optionId]
    : has
      ? []
      : [optionId];
  // Picking something yourself takes the question back from Claude.
  return { ...a, picks, delegate: picks.length > 0 ? false : a.delegate };
}

/** How many of `questions` are answered. */
export function progress(
  questions: Question[],
  answers: Record<string, Answer>,
): { done: number; total: number } {
  return { done: questions.filter((q) => isAnswered(answers[q.id])).length, total: questions.length };
}
