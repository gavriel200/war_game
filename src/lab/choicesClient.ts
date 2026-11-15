/**
 * Loads and (debounced) saves design choices through the dev-server endpoint.
 * Saves carry the version they were based on; if the file changed meanwhile
 * (e.g. Claude archived notes), the server answers 409 with the current file
 * and `onConflict` hands it to the lab to reload instead of overwriting.
 */
import { type DesignChoices, parseChoices } from '../design/choices';

export type SaveStatus = 'loading' | 'saved' | 'saving' | 'offline' | 'reloaded';

const ENDPOINT = '/__design/choices';
const SAVE_DELAY_MS = 500;

export class ChoicesClient {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private base: string | undefined;

  constructor(
    private readonly onStatus: (status: SaveStatus) => void,
    private readonly onConflict: (fresh: DesignChoices) => void,
  ) {}

  /** True while an edit is waiting to be saved. */
  get busy(): boolean {
    return this.timer !== null;
  }

  async load(): Promise<DesignChoices> {
    this.onStatus('loading');
    try {
      const res = await fetch(ENDPOINT, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const choices = parseChoices(await res.json());
      this.base = choices.updatedAt;
      this.onStatus('saved');
      return choices;
    } catch {
      this.onStatus('offline');
      return parseChoices(null);
    }
  }

  /** Re-reads the file if it changed on disk; returns null if unchanged or busy. */
  async refresh(): Promise<DesignChoices | null> {
    if (this.busy) return null;
    try {
      const res = await fetch(ENDPOINT, { cache: 'no-store' });
      if (!res.ok) return null;
      const choices = parseChoices(await res.json());
      if (choices.updatedAt === this.base) return null;
      this.base = choices.updatedAt;
      return choices;
    } catch {
      return null;
    }
  }

  save(choices: DesignChoices): void {
    this.onStatus('saving');
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.flush(choices);
    }, SAVE_DELAY_MS);
  }

  private async flush(choices: DesignChoices): Promise<void> {
    try {
      const body = JSON.stringify({ ...choices, baseUpdatedAt: this.base });
      const res = await fetch(ENDPOINT, {
        method: 'PUT',
        body,
        headers: { 'Content-Type': 'application/json' },
      });
      if (res.status === 409) {
        const fresh = parseChoices(await res.json());
        this.base = fresh.updatedAt;
        this.onConflict(fresh);
        this.onStatus('reloaded');
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const reply = (await res.json()) as { updatedAt?: string };
      this.base = reply.updatedAt;
      this.onStatus('saved');
    } catch {
      this.onStatus('offline');
    }
  }
}
