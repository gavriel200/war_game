/**
 * The look the game uses: the variants chosen in design/choices.json.
 *
 * In dev the game fetches the file fresh from the dev server (the file is not
 * watched by Vite, so Lab autosaves don't reload pages). Production builds use
 * the copy bundled at build time. Only the game imports this module.
 */
import bundledChoices from '../../design/choices.json';
import { parseChoices } from './choices';
import { type ActiveDesign, designFromChoices } from './design';

export type { ActiveDesign } from './design';

export async function loadActiveDesign(): Promise<ActiveDesign> {
  if (import.meta.env.DEV) {
    try {
      const res = await fetch('/__design/choices', { cache: 'no-store' });
      if (res.ok) return designFromChoices(parseChoices(await res.json()));
    } catch {
      // Fall through to the bundled copy.
    }
  }
  return designFromChoices(parseChoices(bundledChoices));
}
