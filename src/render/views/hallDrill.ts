/**
 * Soldiers drilling at a militia hall while someone trains there (user:
 * "show animation of training while it's training someone", then "make
 * sure the animation for training is with the right fighter type and
 * level"): one figure per person really training, dressed as what they
 * train as (a clubman, a spearman, a slinger or a javelineer), with the
 * shields once researched, at the hall's drill spots. Green recruits go
 * through the moves slowly; the better drilled, the faster and crisper.
 * Only a show: the people themselves are inside (the sim hides them).
 */
import { Group } from 'three';
import type { DrillSpot } from '../catalog/militaryHalls';
import type { MilitiaKind, MilitiaVariant } from '../catalog/militia';
import { animateHuman, attackAction } from '../models/humanAnimation';
import type { HumanModel } from '../models/humanRig';

/** Someone training at a hall: what they train as, and how far drilled (0–1). */
export interface Trainee {
  kind: MilitiaKind;
  skill: number;
}

export class HallDrill {
  readonly root = new Group();
  /** Figures per spot, built on first need, one per kind. */
  private readonly figures: Map<MilitiaKind, HumanModel>[];

  constructor(
    private readonly spots: readonly DrillSpot[],
    private readonly militia: MilitiaVariant,
    private readonly teamColor: number,
  ) {
    this.figures = spots.map(() => new Map());
  }

  /**
   * Shows the trainees drilling, one per spot (more trainees than spots:
   * the first ones); none, the yard stands empty. `shields`: melee men
   * carry their shields.
   */
  update(trainees: readonly Trainee[], time: number, shields = false): void {
    this.spots.forEach((spot, i) => {
      const who = trainees[i];
      const figures = this.figures[i];
      if (!figures) return;
      for (const [kind, m] of figures) m.root.visible = who !== undefined && kind === who.kind;
      if (!who) return;
      let m = figures.get(who.kind);
      if (!m) {
        m = this.militia.build(this.teamColor, who.kind);
        m.root.position.set(spot.x, 0, spot.z);
        m.root.rotation.y = spot.yaw;
        this.root.add(m.root);
        figures.set(who.kind, m);
      }
      m.root.visible = true;
      if (m.shield) m.shield.visible = shields;
      // A recruit takes it slowly with a long breath between goes; a drilled man is quick.
      const pace = 0.38 + 0.45 * who.skill;
      const pause = 1.45 - 0.3 * who.skill;
      animateHuman(m, {
        action: attackAction(m.tool),
        walkPhase: 0,
        swing: Math.min(1, ((time * pace + i * 0.37) % pause) / 1.0),
        time: time + i * 2.1,
        style: (i * 0.6180339887) % 1,
      });
    });
  }
}
