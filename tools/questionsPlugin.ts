/**
 * Dev-server endpoints for the Questions page (questions.html):
 *
 *   GET /__questions          → { questions, answers }  (design/questions.json + design/answers.json)
 *   PUT /__questions/answers  → replace answers.json ({ answers, baseUpdatedAt })
 *
 * Claude writes questions.json; the page only ever writes answers.json. Like the lab's choices,
 * a save based on an older answers file (changed meanwhile by `npm run questions`) is refused
 * with 409 and the current file, so nothing is overwritten unseen.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const MAX_BODY_BYTES = 1_000_000;

async function readJson(file: string, fallback: unknown): Promise<unknown> {
  return readFile(file, 'utf8').then(
    (text) => JSON.parse(text) as unknown,
    () => fallback,
  );
}

export function questionsPlugin(): Plugin {
  let questionsFile = '';
  let answersFile = '';
  return {
    name: 'questions',
    apply: 'serve',
    configResolved(config) {
      questionsFile = resolve(config.root, 'design/questions.json');
      answersFile = resolve(config.root, 'design/answers.json');
    },
    configureServer(server) {
      server.middlewares.use('/__questions', (req, res) => {
        const send = (status: number, body: unknown): void => {
          res.statusCode = status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(body));
        };
        const path = (req.url ?? '/').split('?')[0];

        if (req.method === 'GET' && (path === '/' || path === '')) {
          void Promise.all([
            readJson(questionsFile, { questions: [] }),
            readJson(answersFile, { version: 1, answers: {} }),
          ]).then(([questions, answers]) => send(200, { questions, answers }));
          return;
        }

        if (req.method === 'PUT' && path === '/answers') {
          let body = '';
          req.setEncoding('utf8');
          req.on('data', (chunk: string) => {
            body += chunk;
            if (body.length > MAX_BODY_BYTES) req.destroy();
          });
          req.on('end', () => {
            let parsed: Record<string, unknown>;
            try {
              parsed = JSON.parse(body) as Record<string, unknown>;
            } catch {
              send(400, { error: 'invalid JSON' });
              return;
            }
            if (typeof parsed !== 'object' || parsed === null || typeof parsed['answers'] !== 'object') {
              send(400, { error: 'expected { answers }' });
              return;
            }
            void (async () => {
              try {
                const current = (await readJson(answersFile, null)) as { updatedAt?: unknown } | null;
                const base = parsed['baseUpdatedAt'];
                if (
                  typeof base === 'string' &&
                  typeof current?.updatedAt === 'string' &&
                  base !== current.updatedAt
                ) {
                  send(409, current);
                  return;
                }
                const updatedAt = new Date().toISOString();
                const next = { version: 1, updatedAt, answers: parsed['answers'] };
                await writeFile(answersFile, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
                send(200, { ok: true, updatedAt });
              } catch (err) {
                send(500, { error: String(err) });
              }
            })();
          });
          return;
        }

        send(405, { error: 'method not allowed' });
      });
    },
  };
}
