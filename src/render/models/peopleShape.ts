/**
 * How everyone is proportioned (the People Style pick, catalog/peopleStyles.ts):
 * head and hand size and overall height, applied to every human rig when it
 * is built (createHumanRig). Big heads and hands make jobs and soldiers read
 * at RTS zoom (user's reference art). The game sets it once before building
 * any unit; the lab around each preview. Nothing per frame.
 */

export interface PeopleShape {
  /** Head (and everything worn on it) scale, about the neck. */
  readonly head: number;
  /** Hand (and the tool held) scale. */
  readonly hands: number;
  /** Whole-body scale. */
  readonly scale: number;
}

export const TRUE_SHAPE: PeopleShape = { head: 1, hands: 1, scale: 1 };

let current: PeopleShape = TRUE_SHAPE;

export function setPeopleShape(shape: PeopleShape): void {
  current = shape;
}

export function currentPeopleShape(): PeopleShape {
  return current;
}
