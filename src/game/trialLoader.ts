/**
 * Plays a defense trial (sim/trials) in the real game: `?trial=<defense>~<attack>&seed=N`, the
 * same battle the batch runner scored and the trials page replays. Speed it up with the HUD's
 * speed buttons.
 */
import { attackById, defenseById } from '../sim/trials/doctrines';
import { setupTrial } from '../sim/trials/trial';
import type { World } from '../sim/world';

export function trialWorldFromUrl(search: string): World | undefined {
  const params = new URLSearchParams(search);
  const spec = params.get('trial');
  if (!spec) return undefined;
  const [defId = '', atkId = ''] = spec.split('~');
  const d = defenseById(defId);
  const a = attackById(atkId);
  if (!d || !a) return undefined;
  return setupTrial(d, a, Number(params.get('seed') ?? 1) || 1).world;
}
