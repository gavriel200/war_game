/**
 * Animation (user: "most important I want better animations… see if you find
 * that, take parts of already done work and add ours"): how people move.
 * Hand-keyed is our own animation; Motion Library plays motion-captured style
 * clips from the Quaternius Universal Animation Library (CC0, retargeted onto
 * our rig) for walking, carrying, chopping, building, watering, picking up,
 * resting and the club and javelin, and keeps ours where it has nothing
 * better (the spear lunge, the sling, the pickaxe, riding).
 */
import { CLIPS } from '../models/clips/ual';
import type { MotionSet } from '../models/motionClips';
import type { VariantMeta } from './types';

export interface MotionStyle extends VariantMeta {
  readonly set: MotionSet | null;
}

const LIBRARY: MotionSet = {
  library: CLIPS,
  actions: {
    walk: { clip: 'Walk_Loop' },
    carry: { clip: 'Walk_Carry_Loop' },
    idle: { clip: 'Idle_Loop' },
    chop: { clip: 'TreeChopping_Loop', impact: 0.45, tool: [-Math.PI / 2, 0, 0] },
    chopLow: { clip: 'TreeChopping_Loop', impact: 0.45, tool: [-Math.PI / 2, 0, 0] },
    hammer: { clip: 'Fixing_Kneeling', tool: [-Math.PI / 2, 0, 0] },
    pickup: { clip: 'PickUp_Table' },
    tend: { clip: 'Farm_Watering' },
    strike: { clip: 'Sword_Regular_A', impact: 0.5, tool: [-Math.PI / 2, 0, 0] },
    throw: { clip: 'OverhandThrow', impact: 0.55, tool: [-Math.PI / 2, 0, 0] },
  },
  idles: [{ clip: 'Idle_Loop' }, { clip: 'Idle_FoldArms_Loop' }, { clip: 'Idle_Talking_Loop' }],
  guard: { clip: 'Sword_Idle', tool: [-Math.PI / 2, 0, 0] },
  posture: 0.45,
  mirror: true,
  // Blows in turn (user: "2–3 animations for attack… more live"): three club blows, the throw
  // from the library and ours.
  variants: {
    strike: [
      { clip: 'Sword_Regular_A', impact: 0.5, tool: [-Math.PI / 2, 0, 0] },
      { clip: 'Sword_Regular_B', impact: 0.5, tool: [-Math.PI / 2, 0, 0] },
      { clip: 'Sword_Attack', impact: 0.45, tool: [-Math.PI / 2, 0, 0] },
    ],
    throw: [{ clip: 'OverhandThrow', impact: 0.55, tool: [-Math.PI / 2, 0, 0] }, null],
  },
};

/** The library for work, rest and fighting; our own walk (each person's gait) on the move. */
const MIXED: MotionSet = {
  ...LIBRARY,
  actions: Object.fromEntries(Object.entries(LIBRARY.actions).filter(([a]) => a !== 'walk' && a !== 'carry')),
};

export const MOTION_STYLES: readonly MotionStyle[] = [
  {
    id: 'hand-keyed',
    name: 'Hand-keyed',
    description:
      'Our own animation as it is now: keyed poses for every action, with follow-through and each person’s own gait and stance.',
    round: 1,
    set: null,
  },
  {
    id: 'motion-library',
    name: 'Motion Library',
    description:
      'Motion-captured style clips (Quaternius Universal Animation Library, free CC0) on our own skeleton. The preview shows every unit doing each action, labelled. Walk: Walk_Loop, a natural stride, tool on the shoulder. Carry: Walk_Carry_Loop, the load held in both arms. Chop: TreeChopping_Loop, a full two-handed swing at the trunk. Pick up: PickUp_Table, bending to lift. Rest: Idle_Loop, arms folded or talking, a different one per person. Build: Fixing_Kneeling, kneeling and working at the wall. Forester: Farm_Watering. Clubman: Sword_Regular_A, a slashing blow. Javelineer: OverhandThrow. Spear, club and sling soldiers at rest: Sword_Idle (on guard). Ours (yellow label) where the library has nothing better: the miner’s pickaxe, the spear lunge, the sling whirl and riding.',
    round: 1,
    set: LIBRARY,
  },
  {
    id: 'library-work-our-walk',
    name: 'Library Work, Our Walk',
    description:
      'The Motion Library for chopping, building, watering, picking up, resting and fighting, and our own walk on the move (each person with their own gait, the tool on the shoulder).',
    round: 1,
    set: MIXED,
  },
];
