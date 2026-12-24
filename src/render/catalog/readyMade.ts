/**
 * Ready-made buildings (user: "check out prebuilt models… keep our style;
 * take a prebuilt model and edit it"): KayKit Medieval Hexagon models (CC0,
 * Kay Lousberg; render/prebuilt/) repainted in our palette (roofs in our
 * roof colours, the team on our banners), with our level dressing on top so
 * they still grow, and their moving parts turning. Each is one more option in
 * its building's lab category, next to the hand-built ones.
 */
import type { Group, Object3D } from 'three';
import type { Motion } from '../models/moving';
import { DATA as ARCHERY } from '../prebuilt/data/archeryrange';
import { DATA as BARRACKS } from '../prebuilt/data/barracks';
import { DATA as BARREL } from '../prebuilt/data/barrel';
import { DATA as CRATE } from '../prebuilt/data/crateBig';
import { DATA as LUMBER } from '../prebuilt/data/lumber';
import { DATA as MINE } from '../prebuilt/data/mine';
import { DATA as SACK } from '../prebuilt/data/sack';
import { DATA as STONE_PILE } from '../prebuilt/data/stonePile';
import { DATA as TARGET } from '../prebuilt/data/target';
import { DATA as TOWER } from '../prebuilt/data/towerA';
import { DATA as WEAPON_RACK } from '../prebuilt/data/weaponrack';
import { DATA as WHEELBARROW } from '../prebuilt/data/wheelbarrow';
import { type PrebuiltData, prebuiltModel, roofedSwatches } from '../prebuilt/prebuilt';
import { banner, Dressing, Kit, scaffold, SHINGLE, SLATE, STONE, TIMBER, TIMBER_DARK } from './levelKit';

const ROPE = 0xc9b48a;

/** Roofs: dark wood shingle, slate on stone-built higher levels. */
export const SHINGLE_ROOFS = roofedSwatches(SHINGLE);
export const SLATE_ROOFS = roofedSwatches(SLATE);

/** A ready-made model set down at (x, z), turned by `yaw`, at `scale` (props). */
export function readyProp(
  data: PrebuiltData,
  team: number,
  x: number,
  z: number,
  yaw = 0,
  scale = 1.5,
): Object3D {
  const o = prebuiltModel(data, team, { scale, yaw, swatches: SHINGLE_ROOFS });
  o.position.set(x, 0, z);
  return o;
}

/** A ready-made building fitted to `w` x `d` with our roofs. */
export function readyBody(
  data: PrebuiltData,
  team: number,
  w: number,
  d: number,
  o: { yaw?: number; roof?: readonly number[]; motions?: Readonly<Record<string, Motion>> } = {},
): Object3D {
  return prebuiltModel(
    data,
    team,
    { fit: { w, d }, yaw: o.yaw ?? 0, swatches: o.roof ?? SHINGLE_ROOFS },
    o.motions,
  );
}

interface Leveled {
  root: Group;
  setLevel(level: number, upgrading: boolean): void;
}

/** The body at levels I–III with shingle, slate from IV; extras by level; scaffolding while upgrading. */
function leveled(
  body: (roof: readonly number[]) => Object3D,
  extras: (d: Dressing) => void,
  site: [number, number, number, number, number],
): Leveled {
  const d = new Dressing();
  d.when((l) => l < 4, body(SHINGLE_ROOFS));
  d.when((l) => l >= 4, body(SLATE_ROOFS));
  extras(d);
  for (let lv = 2; lv <= 5; lv++) d.building(lv, scaffold(new Kit(), ...site));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

/** Training Yard: KayKit's barracks with a weapon rack, barrels and the banner as it grows. */
export function readyBarracks(team: number): Leveled {
  return leveled(
    (roof) => readyBody(BARRACKS, team, 3.9, 3.3, { roof }),
    (d) => {
      d.from(1, banner(new Kit(), team, 1.75, 1.5, 1.45, 0.24, 0.6));
      d.from(2, readyProp(WEAPON_RACK, team, -1.6, 1.3, 0.4));
      d.from(3, readyProp(BARREL, team, 1.55, -1.35, 0, 1.3));
      d.from(5, readyProp(CRATE, team, -1.6, -1.35, 0.3, 1.2));
    },
    [-1.9, 1.9, -1.6, 1.4, 2.6],
  );
}

/** Throwing Range: KayKit's archery range, its targets standing out front, more with the levels. */
export function readyArcheryRange(team: number): Leveled {
  return leveled(
    (roof) => readyBody(ARCHERY, team, 3.9, 3.3, { roof }),
    (d) => {
      d.from(1, banner(new Kit(), team, -1.8, 1.5, 1.45, 0.24, 0.6));
      d.from(2, readyProp(TARGET, team, 1.55, 1.35, -0.3, 1.4));
      d.from(4, readyProp(SACK, team, -1.55, 1.3, 0.5, 1.4));
    },
    [-1.9, 1.9, -1.6, 1.4, 2.6],
  );
}

/** Watchtower: KayKit's tower, the banner from II, a stone footing at IV. */
export function readyTower(team: number): Leveled {
  return leveled(
    (roof) => readyBody(TOWER, team, 1.7, 1.7, { roof }),
    (d) => {
      d.from(2, banner(new Kit(), team, 0.75, 1.6, 0.8, 0.18, 0.45));
      const footing = new Kit();
      footing.box(1.75, 0.18, 1.75, STONE, 0, 0.09, 0);
      d.from(4, footing);
    },
    [-0.85, 0.85, -0.85, 0.85, 3.2],
  );
}

/** Mining Workshop: KayKit's mine entrance, ore and stone piled beside it. */
export function readyMine(team: number): { root: Group } {
  const d = new Dressing();
  d.from(1, readyBody(MINE, team, 3.0, 2.8));
  d.from(1, readyProp(STONE_PILE, team, 1.4, 1.2, 0.4, 1.5));
  d.from(1, readyProp(WHEELBARROW, team, -1.4, 1.25, -0.5, 1.4));
  d.from(1, readyProp(LUMBER, team, -1.45, -1.2, 0.2, 1.3));
  d.from(1, banner(new Kit(), team, -1.6, 1.4, -0.9, 0.2, 0.5));
  // Our mine's signature (STYLE_PROMPT.md): a windlass over the shaft, its drum turning.
  const windlass = new Kit();
  for (const s of [-1, 1]) {
    windlass.cyl(0.06, 2.3, TIMBER_DARK, 1.35 + s * 0.4, 1.15, -1.1, [0, 0, s * 0.12], 6);
  }
  windlass.box(1.0, 0.1, 0.1, TIMBER_DARK, 1.35, 2.25, -1.1);
  windlass.cyl(0.012, 1.3, ROPE, 1.35, 1.0, -1.05, undefined, 4);
  windlass.moving(1.35, 1.65, -1.1, { kind: 'spin', axis: 'x', speed: 1.2 }, (k) => {
    k.cyl(0.1, 0.62, TIMBER, 0, 0, 0, [0, 0, Math.PI / 2], 8);
    k.box(0.05, 0.36, 0.05, TIMBER_DARK, 0.36, 0, 0);
  });
  d.from(1, windlass);
  return { root: d.done().root as Group };
}
