/**
 * Dev-server endpoint that lets the Design Lab (lab.html) read and save the
 * user's model choices to design/choices.json, so they live in the repo and
 * the game picks them up immediately.
 *
 *   GET  /__design/choices   → current JSON
 *   PUT  /__design/choices   → replace JSON (validated, pretty-printed)
 *
 * The file is excluded from Vite's watcher (see vite.config.ts): otherwise
 * every autosave would trigger a full reload of every open page, including
 * the lab while the user is typing.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const ROUTE = '/__design/choices';
const MAX_BODY_BYTES = 1_000_000;
/** Custom HMR event sent when a pick (not just notes) changed. Keep in sync with src/main.ts. */
export const DESIGN_CHANGED_EVENT = 'design:selection-changed';

/** Stable string of { category: selectedId } for change detection. */
function selectionsOf(choices: unknown): string {
  const categories = (choices as { categories?: Record<string, { selected?: unknown }> }).categories ?? {};
  const picks = Object.keys(categories)
    .sort()
    .map((key) => [key, categories[key]?.selected ?? null]);
  return JSON.stringify(picks);
}

export function designChoicesPlugin(): Plugin {
  let file = '';
  return {
    name: 'design-choices',
    apply: 'serve',
    configResolved(config) {
      file = resolve(config.root, 'design/choices.json');
    },
    configureServer(server) {
      server.middlewares.use(ROUTE, (req, res) => {
        const send = (status: number, body: string): void => {
          res.statusCode = status;
          res.setHeader('Content-Type', 'application/json');
          res.end(body);
        };

        if (req.method === 'GET') {
          readFile(file, 'utf8').then(
            (text) => send(200, text),
            () => send(200, JSON.stringify({ version: 1, categories: {} })),
          );
          return;
        }

        if (req.method === 'PUT') {
          let body = '';
          req.setEncoding('utf8');
          req.on('data', (chunk: string) => {
            body += chunk;
            if (body.length > MAX_BODY_BYTES) req.destroy();
          });
          req.on('end', () => {
            let parsed: unknown;
            try {
              parsed = JSON.parse(body);
            } catch {
              send(400, '{"error":"invalid JSON"}');
              return;
            }
            if (typeof parsed !== 'object' || parsed === null || !('categories' in parsed)) {
              send(400, '{"error":"expected { version, categories }"}');
              return;
            }
            void (async () => {
              try {
                const current: unknown = await readFile(file, 'utf8').then(
                  (text) => JSON.parse(text) as unknown,
                  () => null,
                );
                const before = current ? selectionsOf(current) : '';
                // Optimistic concurrency: the lab sends the version it based its
                // edit on. If the file changed meanwhile (e.g. Claude archived
                // notes with `npm run design`), reject and return the current file.
                const { baseUpdatedAt, ...next } = parsed as Record<string, unknown>;
                const currentStamp = (current as { updatedAt?: unknown } | null)?.updatedAt;
                if (
                  typeof baseUpdatedAt === 'string' &&
                  typeof currentStamp === 'string' &&
                  baseUpdatedAt !== currentStamp
                ) {
                  send(409, JSON.stringify(current));
                  return;
                }
                const updatedAt = new Date().toISOString();
                await writeFile(file, `${JSON.stringify({ ...next, updatedAt }, null, 2)}\n`, 'utf8');
                send(200, JSON.stringify({ ok: true, updatedAt }));
                // Only picks change the game's look; notes don't. The game (not
                // the lab) listens for this and reloads itself.
                if (selectionsOf(parsed) !== before) {
                  server.ws.send({ type: 'custom', event: DESIGN_CHANGED_EVENT });
                }
              } catch (err) {
                send(500, JSON.stringify({ error: String(err) }));
              }
            })();
          });
          return;
        }

        send(405, '{"error":"method not allowed"}');
      });
    },
  };
}
