/**
 * Design-iteration helper for design/choices.json (used by the
 * /design-review skill). Runs directly on Node 24 (type stripping):
 *
 *   npm run design -- list                      overview of every category
 *   npm run design -- pending                   new notes + picks changed since the last commit
 *   npm run design -- resolve <cat> "<summary>" [--keep-status]
 *        archive <cat>'s notes as handled (with what was done), clear them,
 *        and mark it 'review' (or keep its status, e.g. already approved)
 */
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { archiveFeedback, type DesignChoices, hasPendingNotes, parseChoices } from '../src/design/choices.ts';

const FILE = resolve(import.meta.dirname, '..', 'design', 'choices.json');

function load(): DesignChoices {
  return parseChoices(JSON.parse(readFileSync(FILE, 'utf8')));
}

function save(choices: DesignChoices): void {
  writeFileSync(
    FILE,
    `${JSON.stringify({ ...choices, updatedAt: new Date().toISOString() }, null, 2)}\n`,
    'utf8',
  );
}

/** The committed version (HEAD), to spot picks the user changed since. */
function committed(): DesignChoices {
  try {
    return parseChoices(JSON.parse(execSync('git show HEAD:design/choices.json', { encoding: 'utf8' })));
  } catch {
    return parseChoices(null);
  }
}

const out = (line = ''): void => void process.stdout.write(`${line}\n`);

function list(): void {
  const choices = load();
  out('category    status   selected                        notes  history');
  for (const [cat, c] of Object.entries(choices.categories)) {
    out(
      `${cat.padEnd(11)} ${c.status.padEnd(8)} ${(c.selected ?? '-').padEnd(31)} ${(hasPendingNotes(c) ? 'yes' : '-').padEnd(6)} ${c.history.length}`,
    );
  }
}

function pending(): void {
  const now = load();
  const before = committed();
  let any = false;
  for (const [cat, c] of Object.entries(now.categories)) {
    const prev = before.categories[cat as keyof typeof before.categories];
    const pickChanged = (prev?.selected ?? null) !== c.selected;
    const statusChanged = (prev?.status ?? 'open') !== c.status;
    // Item picks made on a picks page (picks.html) since the last commit.
    const itemChanges = Object.entries(c.itemPicks ?? {}).filter(([k, v]) => prev?.itemPicks?.[k] !== v);
    if (!hasPendingNotes(c) && !pickChanged && !statusChanged && itemChanges.length === 0) continue;
    any = true;
    out(`■ ${cat}  [${c.status}]  selected: ${c.selected ?? '(none)'}`);
    if (pickChanged) out(`    pick changed: ${prev?.selected ?? '(none)'} → ${c.selected ?? '(none)'}`);
    if (statusChanged) out(`    status changed: ${prev?.status ?? 'open'} → ${c.status}`);
    if (itemChanges.length > 0)
      out(`    item picks (${itemChanges.length}): ${itemChanges.map(([k, v]) => `${k}=${v}`).join(', ')}`);
    if (c.notes.trim()) out(`    notes: ${c.notes.trim()}`);
    for (const [variant, note] of Object.entries(c.variantNotes)) {
      if (note.trim()) out(`    on ${variant}: ${note.trim().replace(/\n/g, ' / ')}`);
    }
  }
  if (!any) out('No new design feedback.');
}

function resolveCategory(args: string[]): void {
  const keep = args.includes('--keep-status');
  const [cat, ...rest] = args.filter((a) => a !== '--keep-status');
  const summary = rest.join(' ').trim();
  if (!cat || !summary) throw new Error('usage: resolve <category> "<what was done>" [--keep-status]');
  const choices = load();
  const c = choices.categories[cat as keyof typeof choices.categories];
  if (!c) throw new Error(`unknown category in choices.json: ${cat}`);
  archiveFeedback(c, summary, new Date().toISOString(), keep);
  save(choices);
  out(`✓ ${cat}: notes archived${keep ? '' : ', marked for review'}`);
}

const [command, ...args] = process.argv.slice(2);
switch (command) {
  case 'list':
    list();
    break;
  case 'pending':
    pending();
    break;
  case 'resolve':
    resolveCategory(args);
    break;
  default:
    out('usage: npm run design -- list | pending | resolve <category> "<summary>" [--keep-status]');
    process.exitCode = 1;
}
