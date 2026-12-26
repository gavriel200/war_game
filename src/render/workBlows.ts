/**
 * Work blows as they land in the animations (user, 2026-12-26: "the chop sounds should be
 * synchronized to the animations, as all the other stuff too"). People in the field (unit views)
 * and in the yards (yard people) report each blow at its impact; the game plays its sound.
 */

/**
 * An axe in wood, a pick in stone, a hammer; and soldiers at drill: a club on the post, a spear
 * thrust, a javelin or a sling stone thrown.
 */
export type WorkBlow = 'chop' | 'mine' | 'hammer' | 'strike' | 'thrust' | 'throw' | 'sling';

export const workBlows: { listener: ((blow: WorkBlow, x: number, z: number) => void) | null } = {
  listener: null,
};
