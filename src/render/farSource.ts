/**
 * The full models far figures are baked from (render/farBake.ts): each far
 * role as the game would draw it in the chosen looks, at rest, riders in the
 * saddle of the chosen horse, melee men with their shields.
 */
import { Group, type Object3D } from 'three';
import type { FarRole } from './catalog/farFigures';
import { FAR_HORSE, type FarSource } from './farBake';
import { animateHuman } from './models/humanAnimation';
import { buildUnitModel, type UnitLooks } from './views/unitView';

const RIDERS: ReadonlySet<FarRole> = new Set([
  'rider',
  'horseSpearman',
  'horseSlinger',
  'horseJavelineer',
  'mountedScout',
]);

/** A source that builds each far role from `looks`. */
export function farSource(looks: UnitLooks): FarSource {
  return (role, team): Object3D | null => {
    const root = new Group();
    const riding = RIDERS.has(role);
    if (role === 'horse' || riding) {
      const horse = looks.horse.build(team, 0);
      horse.animate(0, false);
      // Named so the far figure can draw it as a horse shape in its colours (render/farBake.ts).
      horse.root.name = FAR_HORSE;
      root.add(horse.root);
      if (role === 'horse') return root;
      const man = buildUnitModel(looks, role, team);
      animateHuman(man, { action: 'idle', walkPhase: 0, swing: 0, time: 0, mounted: true });
      if (man.shield) man.shield.visible = true;
      man.root.position.y = horse.saddle - man.hipHeight;
      root.add(man.root);
      return root;
    }
    const man = buildUnitModel(looks, role, team);
    animateHuman(man, { action: 'idle', walkPhase: 0, swing: 0, time: 0 });
    // Far away the melee men show their shields (the team colour reads from far).
    if (man.shield) man.shield.visible = true;
    root.add(man.root);
    return root;
  };
}
