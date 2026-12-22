import { afterEach, describe, expect, it } from 'vitest';
import { PEOPLE_STYLES } from '../catalog/peopleStyles';
import { createHumanRig } from './humanRig';
import { setPeopleShape, TRUE_SHAPE } from './peopleShape';

describe('People Style', () => {
  afterEach(() => setPeopleShape(TRUE_SHAPE));

  it('builds people true to life by default', () => {
    const m = createHumanRig();
    expect(m.root.scale.x).toBe(1);
    expect(m.joints.neck.scale.x).toBe(1);
  });

  it('gives every rig built after a pick its head, hand and body size', () => {
    const storybook = PEOPLE_STYLES.find((p) => p.id === 'storybook');
    expect(storybook).toBeDefined();
    setPeopleShape(storybook!.shape);
    const m = createHumanRig();
    expect(m.joints.neck.scale.x).toBeCloseTo(storybook!.shape.head);
    expect(m.rHand.scale.x).toBeCloseTo(storybook!.shape.hands);
    expect(m.root.scale.x).toBeCloseTo(storybook!.shape.scale);
  });
});
