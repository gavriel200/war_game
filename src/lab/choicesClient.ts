/** Loads and (debounced) saves design choices through the dev-server endpoint. */
import { type DesignChoices, parseChoices } from '../design/choices';

export type SaveStatus = 'loading' | 'saved' | 'saving' | 'offline';

const ENDPOINT = '/__design/choices';
const SAVE_DELAY_MS = 500;

export class ChoicesClient {
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly onStatus: (status: SaveStatus) => void) {}

  async load(): Promise<DesignChoices> {
    this.onStatus('loading');
    try {
      const res = await fetch(ENDPOINT);
      if (!res.ok) throw new Error(String(res.status));
      const choices = parseChoices(await res.json());
      this.onStatus('saved');
      return choices;
    } catch {
      this.onStatus('offline');
      return parseChoices(null);
    }
  }

  save(choices: DesignChoices): void {
    this.onStatus('saving');
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(choices), SAVE_DELAY_MS);
  }

  private async flush(choices: DesignChoices): Promise<void> {
    try {
      const body = JSON.stringify({ ...choices, updatedAt: new Date().toISOString() });
      const res = await fetch(ENDPOINT, {
        method: 'PUT',
        body,
        headers: { 'Content-Type': 'application/json' },
      });
      this.onStatus(res.ok ? 'saved' : 'offline');
    } catch {
      this.onStatus('offline');
    }
  }
}
