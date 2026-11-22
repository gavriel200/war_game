/**
 * Soldiers drilling at a militia hall while someone trains there (user:
 * "show animation of training while it's training someone"): figures in
 * your militia look stand at the hall's drill spots and swing, thrust,
 * throw or sling at its posts and targets. They're only a show: the people
 * really training are inside (the sim hides them).
 */
import { Group } from 'three';
import type { DrillSpot } from '../catalog/militaryHalls';
import type { MilitiaVariant } from '../catalog/militia';
import { animateHuman, attackAction } from '../models/humanAnimation';
import type { HumanModel } from '../models/humanRig';

export class HallDrill {
  readonly root = new Group();
  private readonly figures: HumanModel[];

  constructor(spots: readonly DrillSpot[], militia: MilitiaVariant, teamColor: number) {
    this.figures = spots.map((s) => {
      const m = militia.build(teamColor, s.kind);
      m.root.position.set(s.x, 0, s.z);
      m.root.rotation.y = s.yaw;
      m.root.visible = false;
      this.root.add(m.root);
      return m;
    });
  }

  /** Shows `count` figures drilling (none: the yard stands empty). */
  update(count: number, time: number): void {
    this.figures.forEach((m, i) => {
      m.root.visible = i < count;
      if (!m.root.visible) return;
      animateHuman(m, {
        action: attackAction(m.tool),
        walkPhase: 0,
        // Each at its own pace, with a breath between goes.
        swing: Math.min(1, ((time * 0.55 + i * 0.37) % 1.25) / 1.0),
        time: time + i * 2.1,
      });
    });
  }
}
