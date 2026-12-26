/**
 * Where saved games are kept (user, 2026-12-26: "make a concept of saves in the game"): this
 * browser's IndexedDB, each save gzipped (sim/save.ts makes the text). Saves you name, a quick
 * save (F6) and an autosave every few minutes; loading reloads the page into the saved world.
 */

export type SaveKind = 'manual' | 'quick' | 'auto';

export interface SaveSummary {
  id: string;
  kind: SaveKind;
  name: string;
  /** Real time it was saved (ms since 1970). */
  savedAt: number;
  /** Game time (s). */
  gameSeconds: number;
  /** Size stored (bytes, compressed). */
  bytes: number;
}

interface SaveRecord {
  summary: SaveSummary;
  data: Blob;
}

const DB = 'war-game-saves';
const STORE = 'saves';
const PENDING_KEY = 'war-game:load';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Saves could not be opened'));
  });
}

async function withStore<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Save storage failed'));
    });
  } finally {
    db.close();
  }
}

async function gzip(text: string): Promise<Blob> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Response(stream).blob();
}

async function gunzip(data: Blob): Promise<string> {
  return new Response(data.stream().pipeThrough(new DecompressionStream('gzip'))).text();
}

/** Every save, newest first. */
export async function listSaves(): Promise<SaveSummary[]> {
  const all = await withStore<SaveRecord[]>('readonly', (s) => s.getAll() as IDBRequest<SaveRecord[]>);
  return all.map((r) => r.summary).sort((a, b) => b.savedAt - a.savedAt);
}

/** Stores `text` under `summary.id` (replacing what was there). */
export async function writeSave(summary: Omit<SaveSummary, 'bytes'>, text: string): Promise<SaveSummary> {
  const data = await gzip(text);
  const full: SaveSummary = { ...summary, bytes: data.size };
  await withStore('readwrite', (s) => s.put({ summary: full, data } satisfies SaveRecord, full.id));
  return full;
}

/** The save's text, or null if it is gone. */
export async function readSave(id: string): Promise<string | null> {
  const rec = await withStore<SaveRecord | undefined>(
    'readonly',
    (s) => s.get(id) as IDBRequest<SaveRecord | undefined>,
  );
  return rec ? gunzip(rec.data) : null;
}

export async function deleteSave(id: string): Promise<void> {
  await withStore('readwrite', (s) => s.delete(id));
}

/** Loads a save: remembered for the page about to reload (the game starts from it). */
export function loadOnReload(id: string): void {
  sessionStorage.setItem(PENDING_KEY, id);
  window.location.reload();
}

/** The save to start from, if a load was asked for (taken once). */
export function takePendingLoad(): string | null {
  try {
    const id = sessionStorage.getItem(PENDING_KEY);
    sessionStorage.removeItem(PENDING_KEY);
    return id;
  } catch {
    return null;
  }
}
