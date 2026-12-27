import { describe, expect, it } from 'vitest';
import {
  emptyAnswer,
  isAnswered,
  parseAnswers,
  parseQuestions,
  progress,
  type Question,
  stageOf,
  togglePick,
} from './questionsModel';

const one: Question = { id: 'a', section: 's', title: 'A?', context: '', options: [] };
const many: Question = { ...one, id: 'b', multi: true };

describe('questions model', () => {
  it('parses leniently, skipping broken entries', () => {
    const file = parseQuestions({
      intro: 'Hi',
      sections: [{ id: 's', title: 'S' }, { id: '' }],
      questions: [
        {
          id: 'a',
          section: 's',
          title: 'A?',
          options: [{ id: 'x', label: 'X' }, { label: 'no id' }],
          multi: true,
        },
        { title: 'no id' },
      ],
    });
    expect(file.sections).toHaveLength(1);
    expect(file.questions).toHaveLength(1);
    expect(file.questions[0]?.options.map((o) => o.id)).toEqual(['x']);
    expect(file.questions[0]?.multi).toBe(true);
    expect(parseQuestions(null).questions).toEqual([]);
  });

  it('counts a question answered by a pick, a note or leaving it to Claude', () => {
    expect(isAnswered(undefined)).toBe(false);
    expect(isAnswered(emptyAnswer())).toBe(false);
    expect(isAnswered({ ...emptyAnswer(), note: '  ' })).toBe(false);
    expect(isAnswered({ ...emptyAnswer(), note: 'yes' })).toBe(true);
    expect(isAnswered({ ...emptyAnswer(), delegate: true })).toBe(true);
    const answers = parseAnswers({ answers: { a: { picks: ['x'] }, b: { note: '' } } }).answers;
    expect(progress([one, many], answers)).toEqual({ done: 1, total: 2 });
  });

  it('picks one at a time, or several when the question allows it', () => {
    let a = togglePick(one, emptyAnswer(), 'x');
    a = togglePick(one, a, 'y');
    expect(a.picks).toEqual(['y']);
    expect(togglePick(one, a, 'y').picks).toEqual([]);
    let b = togglePick(many, emptyAnswer(), 'x');
    b = togglePick(many, b, 'y');
    expect(b.picks).toEqual(['x', 'y']);
  });

  it('a question stands where its section does unless it says otherwise', () => {
    const file = parseQuestions({
      sections: [
        { id: 's', title: 'S', stage: 'working' },
        { id: 't', title: 'T', stage: 'nonsense' },
      ],
      questions: [
        { id: 'a', section: 's', title: 'A?' },
        { id: 'b', section: 's', title: 'B?', stage: 'built' },
        { id: 'c', section: 't', title: 'C?', built: true },
        { id: 'd', section: 't', title: 'D?' },
      ],
    });
    expect(file.questions.map((q) => stageOf(q, file.sections))).toEqual([
      'working',
      'built',
      'built',
      undefined,
    ]);
  });

  it('a pick takes the question back from Claude', () => {
    const a = togglePick(one, { ...emptyAnswer(), delegate: true }, 'x');
    expect(a.delegate).toBe(false);
  });
});
