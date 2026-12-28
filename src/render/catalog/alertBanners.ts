/**
 * How "Under attack!" is announced when a fight starts out of view (user, 2026-12-28: "please
 * show examples in the lab"). A 2D piece of the HUD: ui/alertBanner.ts draws each style, the
 * game shows the picked one, the lab plays them over a mock of the game screen.
 */
import type { VariantMeta } from './types';

export type AlertStyle = 'toast' | 'ribbon' | 'scroll' | 'edge' | 'herald';

export interface AlertBannerVariant extends VariantMeta {
  readonly style: AlertStyle;
}

export const ALERT_BANNER_VARIANTS: readonly AlertBannerVariant[] = [
  {
    id: 'toast',
    name: 'Red Message',
    description:
      'What the game does now: the usual short message under the top bar, with a red edge and the warning sound. Small; easy to miss in a busy moment.',
    round: 1,
    style: 'toast',
  },
  {
    id: 'ribbon',
    name: 'War Ribbon',
    description:
      'A red cloth ribbon drops in at the top centre: gold-trimmed, folded tails, a gold fringe, a shield badge and crossed swords; the screen edges glow red on the side of the fight (from Red Edges, your note). Stays three seconds and rolls up again.',
    round: 1,
    style: 'ribbon',
  },
  {
    id: 'scroll',
    name: 'Messenger Scroll',
    description:
      'A parchment unrolls from the top with the news written in dark red ink and a horn drawn beside it, like a message brought by a rider.',
    round: 1,
    style: 'scroll',
  },
  {
    id: 'edge',
    name: 'Red Edges',
    description:
      'The edges of the screen glow red twice, strongest on the side the fight is on, with one short line of text near the top. Felt more than read.',
    round: 1,
    style: 'edge',
  },
  {
    id: 'herald',
    name: 'Herald',
    description:
      'A herald with a horn slides in at the lower left and calls it out in a speech bubble, then slides away. A person telling you, in keeping with the world.',
    round: 1,
    style: 'herald',
  },
];
