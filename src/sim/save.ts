/**
 * Saved games (user, 2026-12-26: "make a concept of saves in the game"): the whole World as text
 * and back. The World is plain data (maps, typed arrays, numbers), so a generic encoding keeps
 * every system's state without each one knowing about saves; a loaded world plays on exactly as
 * the saved one would have (save.test.ts). Pure: no DOM; the game stores the text (game/saves.ts).
 */
import type { World } from './world';

/** Bumped when a change makes older saves unreadable. */
export const SAVE_VERSION = 2;

type Tagged =
  | { $map: [unknown, unknown][] }
  | { $set: unknown[] }
  | { $typed: string; data: number[] }
  | { $num: 'Infinity' | '-Infinity' | 'NaN' };

const TYPED = {
  Float32Array,
  Float64Array,
  Int8Array,
  Uint8Array,
  Int16Array,
  Uint16Array,
  Int32Array,
  Uint32Array,
} as const;
type TypedName = keyof typeof TYPED;

function encode(value: unknown): unknown {
  if (typeof value === 'number') {
    if (Number.isFinite(value)) return value;
    return { $num: Number.isNaN(value) ? 'NaN' : value > 0 ? 'Infinity' : '-Infinity' } satisfies Tagged;
  }
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Map)
    return { $map: [...value].map(([k, v]) => [encode(k), encode(v)]) } satisfies Tagged;
  if (value instanceof Set) return { $set: [...value].map(encode) } satisfies Tagged;
  if (ArrayBuffer.isView(value) && !(value instanceof DataView)) {
    const name = value.constructor.name;
    if (!(name in TYPED)) throw new Error(`Can't save a ${name}`);
    return { $typed: name, data: Array.from(value as unknown as ArrayLike<number>) } satisfies Tagged;
  }
  if (Array.isArray(value)) return value.map(encode);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) if (v !== undefined) out[k] = encode(v);
  return out;
}

function decode(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(decode);
  const o = value as Record<string, unknown>;
  if ('$num' in o) return o['$num'] === 'NaN' ? NaN : o['$num'] === 'Infinity' ? Infinity : -Infinity;
  if ('$map' in o)
    return new Map((o['$map'] as [unknown, unknown][]).map(([k, v]) => [decode(k), decode(v)]));
  if ('$set' in o) return new Set((o['$set'] as unknown[]).map(decode));
  if ('$typed' in o) {
    const Ctor = TYPED[o['$typed'] as TypedName];
    return Ctor.from(o['data'] as number[]);
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) out[k] = decode(v);
  return out;
}

/** The World as text (what a save file holds), with what else the game keeps (`extra`). */
export function saveWorld(world: World, extra: Record<string, unknown> = {}): string {
  // Events are feedback for the last tick only; they are not part of the game.
  return JSON.stringify({
    version: SAVE_VERSION,
    world: encode({ ...world, events: [] }),
    extra: encode(extra),
  });
}

/** A World (and the extra data) back from `saveWorld` text; throws on another version. */
export function loadWorld(text: string): { world: World; extra: Record<string, unknown> } {
  const parsed = JSON.parse(text) as { version: number; world: unknown; extra: unknown };
  if (parsed.version !== SAVE_VERSION) throw new Error(`A save from another version (${parsed.version})`);
  return {
    world: decode(parsed.world) as World,
    extra: (decode(parsed.extra) ?? {}) as Record<string, unknown>,
  };
}
