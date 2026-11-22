/**
 * Storehouse growth: how a store changes with its upgrades (Storehouse
 * Upgrades, then Great Storehouses). Each style adds to your chosen
 * storehouse (fitted to Palisade Yard · Detailed) and stays inside its sim
 * footprint (3.6 x 3.0 m): the yard grows up and gets sturdier rather than
 * wider. Scaffolding shows while an upgrade runs; a team board with gold
 * bars over the gate shows the level (I, II, III).
 */
import { CylinderGeometry, Group, type Object3D } from 'three';
import type { ResourceType } from '../../sim/types';
import {
  banner,
  Dressing,
  GLOW,
  GOLD,
  IRON,
  Kit,
  type LevelDressing,
  type LevelStyle,
  PLASTER,
  scaffold,
  SHINGLE,
  SLATE,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  TIMBER,
  TIMBER_DARK,
  TIMBER_FRESH,
} from './levelKit';

const THATCH = 0xcfa75a;
const PLANK = 0xa8763f;
const ROPE = 0xc9b48a;
/** The palisade runs along x = ±WALL_X and z = WALL_BACK; the gate posts stand at x = ±0.75, z = 1.3. */
const WALL_X = 1.72;
const WALL_BACK = -1.42;
const WALL_FRONT_END = 1.03;

/** A barrel standing at (x, z). */
function barrel(k: Kit, x: number, y: number, z: number): void {
  k.cyl(0.17, 0.42, 0x8a5a34, x, y + 0.21, z, undefined, 9);
  for (const dy of [0.08, 0.34]) k.cyl(0.175, 0.03, IRON, x, y + dy, z, undefined, 9);
}

function crate(k: Kit, x: number, y: number, z: number, s = 0.34): void {
  k.box(s, s, s, TIMBER_FRESH, x, y + s / 2, z);
  k.box(s + 0.02, 0.04, s + 0.02, TIMBER, x, y + s * 0.5, z);
}

/** A sloping roof slab from (x0, y0) down to (x1, y1), running along z over [z0, z1]. */
function leanTo(
  k: Kit,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  z0: number,
  z1: number,
  color: number,
): void {
  const run = x1 - x0;
  const drop = y1 - y0;
  k.box(Math.hypot(run, drop) + 0.12, 0.07, z1 - z0, color, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, [
    0,
    0,
    Math.atan2(drop, run),
  ]);
}

// ---------------------------------------------------------------- styles

/** A raised granary on staddle stones; then a loft over the gate with a hoist. */
function granaryLoft(team: number): LevelDressing {
  const d = new Dressing();
  const gx = -1.1;
  const gz = 0.45;
  d.building(2, scaffold(new Kit(), gx - 0.55, gx + 0.5, gz - 0.45, gz + 0.45, 1.7));

  const granary = new Kit();
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      granary.cyl(0.06, 0.38, STONE, gx + sx * 0.36, 0.19, gz + sz * 0.3);
      granary.cyl(0.13, 0.06, STONE_LIGHT, gx + sx * 0.36, 0.41, gz + sz * 0.3);
    }
  granary.box(0.95, 0.07, 0.8, TIMBER, gx, 0.47, gz);
  granary.box(0.82, 0.62, 0.66, PLANK, gx, 0.81, gz);
  for (let x = gx - 0.35; x <= gx + 0.36; x += 0.14) granary.box(0.02, 0.62, 0.68, TIMBER_DARK, x, 0.81, gz);
  granary.gable(1.05, 0.92, 1.12, 0.45, THATCH, gx, gz, 'x');
  granary.box(0.3, 0.42, 0.03, team, gx + 0.15, 0.78, gz + 0.34);
  for (const dx of [-0.1, 0.1])
    granary.box(0.03, 0.75, 0.03, TIMBER, gx + 0.15 + dx, 0.3, gz + 0.48, [0.35, 0, 0]);
  for (let y = 0.12; y < 0.6; y += 0.15)
    granary.box(0.22, 0.025, 0.025, TIMBER, gx + 0.15, y, gz + 0.43 + y * 0.35);
  d.from(2, granary);

  d.building(3, scaffold(new Kit(), -0.95, 0.95, 0.95, 1.4, 2.9));
  const loft = new Kit();
  loft.box(1.9, 0.08, 0.5, TIMBER, 0, 2.02, 1.15);
  loft.box(1.6, 0.6, 0.4, PLANK, 0, 2.36, 1.15);
  for (let x = -0.75; x <= 0.76; x += 0.25) loft.box(0.03, 0.6, 0.42, TIMBER_DARK, x, 2.36, 1.15);
  loft.box(0.3, 0.25, 0.03, GLOW, -0.5, 2.4, 1.36);
  loft.gable(0.75, 2.1, 2.62, 0.4, SHINGLE, 0, 1.15, 'x');
  // The hoist: a beam out over the gate with a rope and a crate.
  loft.box(0.09, 0.09, 0.75, TIMBER_DARK, 0.55, 2.55, 1.35);
  loft.box(0.015, 0.75, 0.015, 0xc9b48a, 0.55, 2.15, 1.65);
  crate(loft, 0.55, 1.58, 1.65, 0.26);
  d.from(3, loft);
  return d.done();
}

const SIDE_LEN = WALL_FRONT_END - WALL_BACK;
const SIDE_Z = (WALL_FRONT_END + WALL_BACK) / 2;

/** A band of stone along the palisade's back and sides, `h` high and `t` thick. */
function wallRing(k: Kit, h: number, t: number, color: number, y = h / 2): void {
  // Set in a little so the stones' jitter stays inside the footprint.
  const x = WALL_X - 0.03;
  k.box(2 * x + t, h, t, color, 0, y, WALL_BACK + 0.03);
  for (const s of [-1, 1]) k.box(t, h, SIDE_LEN, color, s * x, y, SIDE_Z);
}

/** Level II stone: a fieldstone plinth along the palisade's foot and stone gate piers. */
function stonePlinth(k: Kit): Kit {
  wallRing(k, 0.5, 0.3, STONE);
  wallRing(k, 0.04, 0.33, STONE_DARK);
  wallRing(k, 0.06, 0.34, STONE_LIGHT, 0.52);
  for (const x of [-0.75, 0.75]) k.box(0.34, 0.7, 0.34, STONE, x, 0.35, 1.3);
  return k;
}

/** Level III stone: walls that hide the palisade, with corner pillars. */
function stoneRing(k: Kit): Kit {
  wallRing(k, 1.66, 0.3, STONE);
  for (let y = 0.35; y < 1.66; y += 0.35) wallRing(k, 0.03, 0.32, STONE_DARK, y);
  wallRing(k, 0.08, 0.34, STONE_LIGHT, 1.7);
  for (const x of [-WALL_X, WALL_X])
    for (const z of [WALL_BACK, WALL_FRONT_END]) {
      k.box(0.32, 1.95, 0.32, STONE, x * 0.99, 0.97, z);
      k.box(0.36, 0.1, 0.36, STONE_LIGHT, x * 0.99, 1.98, z);
    }
  return k;
}

/** A fieldstone plinth under the palisade; then full stone walls with corner pillars and a stone gate. */
function stoneWalls(team: number): LevelDressing {
  const d = new Dressing();
  d.building(2, scaffold(new Kit(), -1.7, 1.7, -1.3, 0.9, 1.2));
  d.only(2, stonePlinth(new Kit()));

  d.building(3, scaffold(new Kit(), -1.6, 1.6, -1.3, 1.0, 2.2));
  const walls = stoneRing(new Kit());
  // The stone gate: piers, a lintel and a little slate roof.
  for (const x of [-0.75, 0.75]) walls.box(0.36, 2.05, 0.36, STONE, x, 1.02, 1.3);
  walls.box(1.9, 0.26, 0.42, STONE_LIGHT, 0, 2.03, 1.3);
  walls.gable(0.62, 2.1, 2.16, 0.32, SLATE, 0, 1.3, 'x');
  for (const x of [-0.75, 0.75]) banner(walls, team, x, 1.78, 1.47, 0.26, 0.7);
  d.from(3, walls);
  return d.done();
}

/** Where the yard keeper's cottage stands in Palisade Yard · Detailed (door +z), and its size. */
const COT = { x: -0.95, z: -0.8, w: 1.3, d: 1.0, base: 0.16, wallH: 1.05 } as const;

/**
 * The keeper's cottage, better with each level (user: "the small house
 * inside should look better each iteration"). II: a stone-clad lower wall,
 * a shingle roof over the thatch, a flower box. III: stone walls all
 * round with dressed corners, a slate roof, new team shutters and a lit
 * window. Built as a shell just outside the cottage's own walls.
 */
function cottageUpgrade(k: Kit, team: number, level: 2 | 3): Kit {
  const { x, z, w, d, base } = COT;
  const hx = w / 2 + 0.09;
  const hz = d / 2 + 0.06;
  const front = z + hz;
  const wall = (h: number, y0: number): void => {
    k.box(2 * hx, h, 0.06, STONE, x, y0 + h / 2, z - hz);
    k.box(0.06, h, 2 * hz, STONE, x - hx, y0 + h / 2, z);
    // The front, around the door.
    for (const s of [-1, 1])
      k.box(hx - 0.3, h, 0.06, STONE, x + s * (0.3 + (hx - 0.3) / 2), y0 + h / 2, front);
  };
  if (level === 2) {
    wall(0.5, base);
    k.box(0.06, 0.5, 2 * hz, STONE, x + hx, base + 0.25, z);
    k.box(2 * hx + 0.04, 0.05, 2 * hz + 0.04, STONE_LIGHT, x, base + 0.52, z);
    k.gable(1.92, 1.58, 1.03, 0.98, SHINGLE, x, z, 'z');
    // A flower box under the side window.
    k.box(0.08, 0.1, 0.36, TIMBER_DARK, x + hx + 0.05, 0.72, z + 0.05);
    for (const [i, c] of [0xe0413a, 0xf3c53e, 0xf08cb4, 0xe0413a].entries())
      k.box(0.06, 0.06, 0.06, c, x + hx + 0.06, 0.8, z - 0.1 + i * 0.1);
    return k;
  }
  const h = COT.wallH;
  wall(h, base);
  // The side wall (+x) around its window (centered at z + 0.05, y 0.65–0.91).
  const wx = x + hx;
  k.box(0.06, 0.49, 2 * hz, STONE, wx, base + 0.245, z);
  k.box(0.06, 0.3, 2 * hz, STONE, wx, 1.06, z);
  k.box(0.06, 0.26, hz - 0.1, STONE, wx, 0.78, z - (hz + 0.1) / 2);
  k.box(0.06, 0.26, hz - 0.2, STONE, wx, 0.78, z + 0.2 + (hz - 0.2) / 2);
  k.box(0.02, 0.24, 0.28, GLOW, wx - 0.03, 0.78, z + 0.05);
  for (const s of [-1, 1])
    k.box(0.03, 0.3, 0.16, team, wx + 0.06, 0.78, z + 0.05 + s * 0.24, [0, s * 0.5, 0]);
  // A lintel over the door, dressed corners, a slate roof.
  k.box(0.6, 0.23, 0.06, STONE_LIGHT, x, 1.1, front);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      for (let y = base + 0.1; y < base + h; y += 0.3)
        k.box(0.14, 0.12, 0.14, STONE_LIGHT, x + sx * hx, y, z + sz * hz);
  k.gable(1.84, 1.5, 1.05, 1.0, SLATE, x, z, 'z');
  k.box(0.08, 0.08, 1.66, STONE_DARK, x, 2.06, z);
  return k;
}

/** A timber lookout on posts at (cx, cz), its deck at `deck`; `stone` sets it on a stone base. */
function cornerLookout(k: Kit, team: number, cx: number, cz: number, deck: number, stone: boolean): void {
  if (stone) {
    k.box(0.62, 1.2, 0.62, STONE, cx, 0.6, cz);
    k.box(0.68, 0.08, 0.68, STONE_LIGHT, cx, 1.22, cz);
  }
  const from = stone ? 1.2 : 0;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const len = deck + 0.75 - from;
      k.cyl(0.05, len, TIMBER_DARK, cx + sx * 0.24, from + len / 2, cz + sz * 0.24);
      if (!stone) k.box(0.16, 0.14, 0.16, STONE, cx + sx * 0.24, 0.07, cz + sz * 0.24);
    }
  k.box(0.72, 0.07, 0.72, TIMBER, cx, deck, cz);
  for (const s of [-1, 1]) {
    k.box(0.68, 0.32, 0.04, TIMBER, cx, deck + 0.2, cz + s * 0.33);
    k.box(0.04, 0.32, 0.68, TIMBER, cx + s * 0.33, deck + 0.2, cz);
  }
  k.box(0.72, 0.12, 0.05, team, cx, deck + 0.4, cz + 0.35);
  k.box(0.1, 0.1, 0.1, GLOW, cx, deck + 0.25, cz);
  k.cone(0.66, 0.6, SHINGLE, cx, deck + 1.05, cz);
  k.cone(0.05, 0.2, GOLD, cx, deck + 1.45, cz);
  for (let y = from + 0.25; y < deck; y += 0.3) k.box(0.26, 0.025, 0.025, TIMBER, cx, y, cz + 0.29);
}

/** Timber steps for the keeper's cottage: a shingle roof over the thatch, a door hood, a flower box. */
function cottageTimber(k: Kit, team: number, level: 2 | 3): Kit {
  const { x, z, w, d } = COT;
  const hx = w / 2 + 0.09;
  const front = z + d / 2 + 0.06;
  k.gable(1.92, 1.58, 1.03, 0.98, SHINGLE, x, z, 'z');
  // A little hood over the door on two brackets, a plank step.
  k.box(0.7, 0.04, 0.32, SHINGLE, x, 1.02, front + 0.14, [0.3, 0, 0]);
  for (const s of [-1, 1]) k.box(0.04, 0.22, 0.04, TIMBER_DARK, x + s * 0.3, 0.9, front + 0.08, [0.6, 0, 0]);
  k.box(0.62, 0.06, 0.24, PLANK, x, 0.05, front + 0.14);
  k.box(0.08, 0.1, 0.36, TIMBER_DARK, x + hx + 0.05, 0.72, z + 0.05);
  for (const [i, c] of [0xe0413a, 0xf3c53e, 0xf08cb4, 0xe0413a].entries())
    k.box(0.06, 0.06, 0.06, c, x + hx + 0.06, 0.8, z - 0.1 + i * 0.1);
  if (level === 3) {
    // Team shutters, a lantern by the door, a bench against the front.
    for (const s of [-1, 1])
      k.box(0.03, 0.3, 0.16, team, x + hx + 0.06, 0.78, z + 0.05 + s * 0.24, [0, s * 0.5, 0]);
    k.box(0.1, 0.14, 0.1, GLOW, x + 0.42, 0.92, front + 0.06);
    k.box(0.14, 0.04, 0.14, IRON, x + 0.42, 1.0, front + 0.06);
    k.box(0.5, 0.05, 0.18, TIMBER, x - 0.45, 0.26, front + 0.12);
    for (const s of [-1, 1]) k.box(0.04, 0.24, 0.14, TIMBER_DARK, x - 0.45 + s * 0.2, 0.12, front + 0.12);
  }
  return k;
}

/** A timber gate tower: posts up from the gate, a plank room and a team roof. */
function timberGate(k: Kit, team: number): Kit {
  for (const x of [-0.75, 0.75]) k.cyl(0.1, 1.4, TIMBER_DARK, x, 2.7, 1.3);
  k.box(1.75, 0.08, 0.6, TIMBER, 0, 2.48, 1.25);
  for (const s of [-1, 1]) k.box(0.04, 0.4, 0.6, TIMBER_DARK, s * 0.85, 2.72, 1.25);
  k.box(1.75, 0.4, 0.04, PLANK, 0, 2.72, 1.0);
  k.box(1.75, 0.4, 0.04, PLANK, 0, 2.72, 1.5);
  for (let x = -0.75; x <= 0.76; x += 0.3) k.box(0.04, 0.4, 0.05, TIMBER_DARK, x, 2.72, 1.53);
  k.box(0.12, 0.14, 0.12, GLOW, 0.5, 2.82, 1.45);
  k.cone(1.25, 0.65, team, 0, 3.55, 1.25);
  k.cone(0.07, 0.25, GOLD, 0, 3.98, 1.25);
  return k;
}

/**
 * Watch Corners turning to stone, in five steps (the user's pick, with
 * wood first): II a timber lookout on the back corner and a better
 * cottage; III a timber gate tower and a second lookout; IV a stone
 * plinth, both lookouts on stone pads, a stone-clad cottage; V stone
 * walls, a stone gate tower, lookouts on stone bases, a stone cottage.
 */
function watchCornersStone(team: number): LevelDressing {
  const d = new Dressing();
  d.building(2, scaffold(new Kit(), 1.15, 1.7, -1.4, -0.85, 2.6));
  const two = new Kit();
  cornerLookout(two, team, 1.45, -1.15, 2.0, false);
  cottageTimber(two, team, 2);
  d.only(2, two);

  d.building(3, scaffold(new Kit(), -0.95, 0.95, 1.05, 1.45, 3.2));
  const three = new Kit();
  cornerLookout(three, team, 1.45, -1.15, 2.0, false);
  cornerLookout(three, team, -1.45, -1.15, 2.3, false);
  cottageTimber(three, team, 3);
  timberGate(three, team);
  d.only(3, three);

  d.building(4, scaffold(new Kit(), -1.7, 1.7, -1.35, 0.95, 2.4));
  const four = stonePlinth(new Kit());
  cornerLookout(four, team, 1.45, -1.15, 2.0, false);
  cornerLookout(four, team, -1.45, -1.15, 2.3, false);
  cottageUpgrade(four, team, 2);
  timberGate(four, team);
  d.only(4, four);

  d.building(5, scaffold(new Kit(), -1.6, 1.6, -1.3, 1.45, 3.0));
  const five = stoneRing(new Kit());
  cornerLookout(five, team, 1.45, -1.15, 2.3, true);
  cornerLookout(five, team, -1.45, -1.15, 2.5, true);
  cottageUpgrade(five, team, 3);
  // The gate tower: stone piers carry a timber room under a team roof.
  for (const x of [-0.75, 0.75]) {
    five.box(0.38, 2.45, 0.38, STONE, x, 1.22, 1.3);
    for (let y = 0.3; y < 2.4; y += 0.5) five.box(0.4, 0.03, 0.4, STONE_DARK, x, y, 1.3);
  }
  five.box(1.9, 0.12, 0.62, STONE_LIGHT, 0, 2.5, 1.25);
  five.box(1.7, 0.5, 0.5, PLANK, 0, 2.81, 1.22);
  for (let x = -0.75; x <= 0.76; x += 0.3) five.box(0.04, 0.5, 0.52, TIMBER_DARK, x, 2.81, 1.22);
  five.box(0.5, 0.2, 0.03, GLOW, 0, 2.86, 1.48);
  five.cone(1.3, 0.7, team, 0, 3.4, 1.22);
  five.cone(0.07, 0.25, GOLD, 0, 3.85, 1.22);
  for (const x of [-0.75, 0.75]) banner(five, team, x, 2.25, 1.5, 0.26, 0.7);
  d.from(5, five);
  return d.done();
}

/** A lookout on the back corner; then a gate tower and a second lookout. */
function watchCorners(team: number): LevelDressing {
  const d = new Dressing();
  const lookout = (k: Kit, cx: number, cz: number, deck: number): void => {
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        k.cyl(0.05, deck + 0.75, TIMBER_DARK, cx + sx * 0.24, (deck + 0.75) / 2, cz + sz * 0.24);
    k.box(0.68, 0.07, 0.68, TIMBER, cx, deck, cz);
    for (const s of [-1, 1]) {
      k.box(0.64, 0.05, 0.04, TIMBER_DARK, cx, deck + 0.42, cz + s * 0.3);
      k.box(0.04, 0.05, 0.64, TIMBER_DARK, cx + s * 0.3, deck + 0.42, cz);
    }
    k.box(0.7, 0.14, 0.05, team, cx, deck + 0.3, cz + 0.33);
    k.cone(0.62, 0.55, SHINGLE, cx, deck + 1.0, cz);
    for (let y = 0.25; y < deck; y += 0.3) k.box(0.26, 0.025, 0.025, TIMBER, cx, y, cz + 0.29);
  };
  d.building(2, scaffold(new Kit(), 1.15, 1.7, -1.4, -0.85, 2.6));
  const back = new Kit();
  lookout(back, 1.45, -1.15, 2.0);
  d.from(2, back);

  d.building(3, scaffold(new Kit(), -0.95, 0.95, 1.05, 1.45, 3.2));
  const gate = new Kit();
  for (const x of [-0.75, 0.75]) gate.cyl(0.1, 1.4, TIMBER_DARK, x, 2.7, 1.3);
  gate.box(1.75, 0.08, 0.6, TIMBER, 0, 2.48, 1.25);
  for (const s of [-1, 1]) gate.box(0.04, 0.4, 0.6, TIMBER_DARK, s * 0.85, 2.72, 1.25);
  gate.box(1.75, 0.4, 0.04, PLANK, 0, 2.72, 1.0);
  gate.box(0.12, 0.14, 0.12, GLOW, 0.5, 2.82, 1.45);
  gate.cone(1.25, 0.65, team, 0, 3.55, 1.25);
  gate.cone(0.07, 0.25, GOLD, 0, 3.98, 1.25);
  lookout(gate, -1.45, -1.15, 2.3);
  d.from(3, gate);
  return d.done();
}

/** A lean-to shed along the right wall; then a covered gate and a second shed with goods stacked high. */
function shedsAndRacks(team: number): LevelDressing {
  const d = new Dressing();
  d.building(2, scaffold(new Kit(), 0.4, 1.6, -1.3, 0.9, 1.7));

  const shed = new Kit();
  for (const z of [-1.25, -0.2, 0.85]) shed.cyl(0.05, 1.3, TIMBER_DARK, 0.42, 0.65, z);
  leanTo(shed, 1.78, 1.62, 0.35, 1.3, -1.35, 0.95, SHINGLE);
  for (let i = 0; i < 8; i++) shed.box(0.04, 0.16, 0.29, i % 2 ? 0xf1ece0 : team, 0.32, 1.2, -1.2 + i * 0.29);
  // Tools hung on the inside of the wall.
  for (const z of [-0.6, -0.3]) shed.box(0.03, 0.7, 0.03, TIMBER, WALL_X - 0.12, 0.9, z, [0.2, 0, 0]);
  shed.box(0.03, 0.1, 0.16, 0xa3abb2, WALL_X - 0.12, 1.25, -0.52);
  d.from(2, shed);

  d.building(3, scaffold(new Kit(), -1.6, -0.5, 0.0, 0.95, 1.9));
  const more = new Kit();
  for (const z of [0.05, 0.9]) more.cyl(0.05, 1.3, TIMBER_DARK, -0.6, 0.65, z);
  leanTo(more, -1.78, 1.62, -0.52, 1.3, -0.05, 1.0, SHINGLE);
  barrel(more, -1.4, 0, 0.25);
  barrel(more, -1.4, 0.42, 0.25);
  barrel(more, -1.05, 0, 0.3);
  crate(more, -1.3, 0, 0.75);
  crate(more, -1.3, 0.34, 0.75, 0.3);
  crate(more, -0.92, 0, 0.78, 0.3);
  // The gate gets a roof.
  more.gable(0.72, 2.05, 2.02, 0.42, SHINGLE, 0, 1.3, 'x');
  more.box(1.95, 0.06, 0.06, team, 0, 2.0, 1.66);
  d.from(3, more);
  return d.done();
}

// ---------------------------------------------------------------- round 3: the store itself grows

/*
 * Round 3 (user on Watch Corners · Stone: "the small shed should get
 * bigger and store more, not just change type; not sure about the small
 * watchtower on top; a sign in front easily understood as storage, and
 * below it, clean, which resource it keeps"). The keeper's cottage turns
 * into a store barn that grows every level; a big storage sign over the
 * gate (a crate and a barrel) with a plaque below for what it keeps; a
 * tidy gate apron that gets finer. One option without any lookout, one
 * with a watch room over the gate only at the stone levels.
 */

const BARN = { x0: -1.68, x1: -0.2, z0: -1.38, z1: -0.22 } as const;

/** Barn walls: planks, or stone (`stone`) up to `h` from `y0`, round the barn's box. */
function barnWalls(k: Kit, y0: number, h: number, stone: boolean): void {
  const { x0, x1, z0, z1 } = BARN;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const w = x1 - x0;
  const d = z1 - z0;
  const c = stone ? STONE : PLANK;
  k.box(w, h, 0.07, c, cx, y0 + h / 2, z0);
  for (const x of [x0, x1]) k.box(0.07, h, d, c, x, y0 + h / 2, cz);
  // The front around wide double doors (0.8 m).
  for (const s of [-1, 1]) k.box((w - 0.8) / 2, h, 0.07, c, cx + s * (0.4 + (w - 0.8) / 4), y0 + h / 2, z1);
  if (y0 > 0.01) k.box(0.8, h, 0.07, c, cx, y0 + h / 2, z1);
  if (stone) {
    for (let y = y0 + 0.3; y < y0 + h; y += 0.3) k.box(w + 0.02, 0.025, d + 0.02, STONE_DARK, cx, y, cz);
    for (const x of [x0, x1])
      for (const z of [z0, z1])
        for (let y = y0 + 0.12; y < y0 + h; y += 0.3) k.box(0.14, 0.12, 0.14, STONE_LIGHT, x, y, z);
  } else {
    for (let x = x0 + 0.2; x < x1; x += 0.2) {
      k.box(0.02, h, 0.08, TIMBER_DARK, x, y0 + h / 2, z0);
      if (Math.abs(x - cx) > 0.42) k.box(0.02, h, 0.08, TIMBER_DARK, x, y0 + h / 2, z1);
    }
    for (const x of [x0, x1]) for (const z of [z0, z1]) k.box(0.1, h, 0.1, TIMBER_DARK, x, y0 + h / 2, z);
  }
}

/** The barn's double doors, braced in the team color, open a crack. */
function barnDoors(k: Kit, team: number, h: number): void {
  const cx = (BARN.x0 + BARN.x1) / 2;
  for (const s of [-1, 1]) {
    k.box(0.38, h, 0.05, 0x5a3b26, cx + s * 0.2, h / 2, BARN.z1 + 0.04, [0, s * 0.12, 0]);
    k.box(0.36, 0.06, 0.06, team, cx + s * 0.2, h * 0.3, BARN.z1 + 0.07, [0, 0, s * 0.6]);
  }
  k.box(0.9, 0.1, 0.1, TIMBER_DARK, cx, h + 0.04, BARN.z1 + 0.04);
}

/** A framed loft storey on the barn, its hoist beam and loft door with a sack swinging. */
function barnLoft(k: Kit, y0: number, team: number): void {
  const { x0, x1, z0, z1 } = BARN;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  k.box(x1 - x0 + 0.12, 0.1, z1 - z0 + 0.16, TIMBER_DARK, cx, y0, cz + 0.04);
  k.box(x1 - x0 + 0.08, 0.85, z1 - z0 + 0.12, PLASTER, cx, y0 + 0.47, cz + 0.04);
  for (const x of [x0, cx - 0.35, cx + 0.35, x1])
    k.box(0.08, 0.87, z1 - z0 + 0.14, TIMBER_DARK, x, y0 + 0.47, cz + 0.04);
  k.box(0.5, 0.55, 0.05, 0x2a1d12, cx, y0 + 0.45, z1 + 0.11);
  k.box(0.08, 0.08, 0.7, TIMBER_DARK, cx, y0 + 0.95, z1 + 0.35);
  k.box(0.015, 0.45, 0.015, ROPE, cx, y0 + 0.72, z1 + 0.62);
  k.box(0.2, 0.26, 0.16, 0xc8b490, cx, y0 + 0.38, z1 + 0.62);
  k.box(0.5, 0.08, 0.04, team, cx, y0 + 0.82, z1 + 0.12);
}

/** A lean-to on the back wall's right end, open at the front: crates and barrels under it. */
function backLeanTo(k: Kit, stone: boolean): void {
  if (stone) k.box(0.9, 0.35, 0.5, STONE, 1.18, 0.17, -1.13);
  for (const x of [0.78, 1.58]) k.cyl(0.05, 1.3, TIMBER_DARK, x, 0.65, -0.9);
  k.box(1.0, 0.06, 0.62, stone ? SLATE : SHINGLE, 1.18, 1.32, -1.12, [0.35, 0, 0]);
  const y = stone ? 0.35 : 0;
  crate(k, 0.95, y, -1.15, 0.32);
  crate(k, 0.95, y + 0.32, -1.15, 0.3);
  barrel(k, 1.35, y, -1.15);
}

/** The storage sign over the gate: a crate and a barrel painted on a board, on posts up from the gate. */
function storageSign(k: Kit, team: number, stone: boolean): void {
  for (const x of [-0.75, 0.75]) k.box(0.1, 0.8, 0.1, stone ? STONE : TIMBER_DARK, x, 2.3, 1.36);
  k.box(1.3, 0.5, 0.06, stone ? STONE_LIGHT : 0xd9c39a, 0, 2.38, 1.4);
  k.box(1.36, 0.06, 0.08, team, 0, 2.66, 1.4);
  k.box(1.36, 0.06, 0.08, team, 0, 2.11, 1.4);
  // The crate: a box with a cross brace.
  k.box(0.32, 0.3, 0.03, 0xa8763f, -0.22, 2.38, 1.44);
  k.box(0.32, 0.03, 0.035, TIMBER_DARK, -0.22, 2.38, 1.45, [0, 0, 0.75]);
  k.box(0.32, 0.03, 0.035, TIMBER_DARK, -0.22, 2.38, 1.45, [0, 0, -0.75]);
  // The barrel: a rounded body with hoops.
  k.add(new CylinderGeometry(0.13, 0.13, 0.03, 10), 0x8a5a34, [0.25, 2.38, 1.44], [Math.PI / 2, 0, 0]);
  k.box(0.28, 0.025, 0.035, IRON, 0.25, 2.3, 1.45);
  k.box(0.28, 0.025, 0.035, IRON, 0.25, 2.46, 1.45);
}

/** The plaque under the storage sign: what the store keeps (a log end, a cut block, a coin). */
function resourcePlaques(): { root: Object3D; setFocus(resources: readonly ResourceType[]): void } {
  const make = (draw: (k: Kit) => void): Object3D => {
    const k = new Kit();
    k.box(0.36, 0.3, 0.05, 0xece2c8, 0, 0, 0);
    k.box(0.4, 0.04, 0.06, TIMBER_DARK, 0, 0.16, 0);
    k.box(0.4, 0.04, 0.06, TIMBER_DARK, 0, -0.16, 0);
    draw(k);
    return k.mesh();
  };
  const icons: Record<ResourceType, Object3D> = {
    wood: make((k) => {
      k.add(new CylinderGeometry(0.1, 0.1, 0.03, 10), 0xdcbc8a, [0, 0, 0.03], [Math.PI / 2, 0, 0]);
      k.add(new CylinderGeometry(0.045, 0.045, 0.035, 8), 0x8a5e36, [0, 0, 0.035], [Math.PI / 2, 0, 0]);
    }),
    stone: make((k) => {
      k.box(0.22, 0.14, 0.03, 0xb4afa5, 0, 0, 0.03);
      k.box(0.22, 0.02, 0.035, 0x7d786f, 0, 0, 0.035);
    }),
    gold: make((k) => {
      k.add(new CylinderGeometry(0.09, 0.09, 0.03, 12), GOLD, [0, 0, 0.03], [Math.PI / 2, 0, 0]);
    }),
  };
  const root = new Group();
  for (const o of Object.values(icons)) root.add(o);
  // Hung just under the storage sign, over the gate's own emblem board.
  root.position.set(0, 1.9, 1.48);
  const setFocus = (resources: readonly ResourceType[]): void => {
    const shown = resources.length > 0 ? resources : (['wood'] as const);
    let i = 0;
    for (const r of ['wood', 'stone', 'gold'] as const) {
      const o = icons[r];
      o.visible = shown.includes(r);
      if (o.visible) o.position.x = (i++ - (shown.length - 1) / 2) * 0.42;
    }
  };
  setFocus(['wood']);
  return { root, setFocus };
}

/** A tidy apron inside the gate: boards (II–III), then flagstones with a kerb (IV–V). */
function gateApron(k: Kit, stone: boolean): void {
  if (!stone) {
    for (let i = 0; i < 5; i++) k.box(1.3, 0.035, 0.2, i % 2 ? PLANK : 0x96683a, 0, 0.05, 1.2 - i * 0.22);
    return;
  }
  for (let i = 0; i < 3; i++)
    for (const s of [-1, 1])
      k.box(0.62, 0.05, 0.3, i % 2 ? STONE_LIGHT : STONE, s * 0.32, 0.05, 1.18 - i * 0.32);
  for (const s of [-1, 1]) k.box(0.08, 0.1, 1.0, STONE_DARK, s * 0.68, 0.06, 0.85);
}

function growingStore(team: number, gateTower: boolean): LevelDressing {
  const d = new Dressing();
  const cx = (BARN.x0 + BARN.x1) / 2;
  const cz = (BARN.z0 + BARN.z1) / 2;
  // The sign at every level: plank board on timber posts, then on stone posts from IV.
  const sign = new Kit();
  storageSign(sign, team, false);
  d.when((l) => l <= 3, sign);
  const stoneSign = new Kit();
  storageSign(stoneSign, team, true);
  d.from(4, stoneSign);
  // II: a plank barn round the cottage with wide doors, the apron.
  const two = new Kit();
  barnWalls(two, 0, 1.4, false);
  barnDoors(two, team, 1.2);
  // Steep enough to cover the cottage's thatch and gable horns inside.
  two.gable(BARN.z1 - BARN.z0 + 0.4, BARN.x1 - BARN.x0 + 0.3, 1.4, 1.1, SHINGLE, cx, cz, 'x');
  gateApron(two, false);
  d.only(2, two);
  // III: a loft storey with a hoist, and the lean-to along the back.
  const three = new Kit();
  barnWalls(three, 0, 1.4, false);
  barnDoors(three, team, 1.2);
  barnLoft(three, 1.4, team);
  three.gable(BARN.z1 - BARN.z0 + 0.45, BARN.x1 - BARN.x0 + 0.35, 2.32, 0.85, SHINGLE, cx, cz + 0.04, 'x');
  backLeanTo(three, false);
  gateApron(three, false);
  d.only(3, three);
  // IV: the ground floor in stone under the loft, slate roofs, a flagged apron.
  const four = new Kit();
  barnWalls(four, 0, 1.4, true);
  barnDoors(four, team, 1.2);
  barnLoft(four, 1.4, team);
  four.gable(BARN.z1 - BARN.z0 + 0.45, BARN.x1 - BARN.x0 + 0.35, 2.32, 0.85, SLATE, cx, cz + 0.04, 'x');
  backLeanTo(four, true);
  gateApron(four, true);
  d.only(4, four);
  // V: all stone, two storeys, a dressed front and a banner.
  const five = new Kit();
  barnWalls(five, 0, 1.4, true);
  barnWalls(five, 1.4, 0.9, true);
  barnDoors(five, team, 1.2);
  five.window(cx - 0.4, 1.85, BARN.z1 + 0.04, 'z+', 0.4, STONE_DARK);
  five.window(cx + 0.4, 1.85, BARN.z1 + 0.04, 'z+', 0.4, STONE_DARK);
  five.gable(BARN.z1 - BARN.z0 + 0.4, BARN.x1 - BARN.x0 + 0.3, 2.3, 0.85, SLATE, cx, cz, 'x');
  banner(five, team, BARN.x1 - 0.15, 2.2, BARN.z1 + 0.05, 0.24, 0.7);
  backLeanTo(five, true);
  gateApron(five, true);
  d.from(5, five);
  if (gateTower) {
    // A watch room over the gate only once it's stone (no little towers on the corners).
    const tower = new Kit();
    for (const x of [-0.75, 0.75]) {
      tower.box(0.36, 2.0, 0.36, STONE, x, 1.0, 1.3);
      for (let y = 0.3; y < 2.0; y += 0.4) tower.box(0.38, 0.03, 0.38, STONE_DARK, x, y, 1.3);
    }
    tower.box(1.8, 0.1, 0.6, STONE_LIGHT, 0, 2.72, 1.2);
    tower.box(1.6, 0.5, 0.5, PLANK, 0, 3.0, 1.18);
    for (let x = -0.7; x <= 0.71; x += 0.28) tower.box(0.04, 0.5, 0.52, TIMBER_DARK, x, 3.0, 1.18);
    tower.box(0.4, 0.18, 0.03, GLOW, 0, 3.05, 1.44);
    tower.cone(1.2, 0.6, team, 0, 3.55, 1.18);
    tower.cone(0.06, 0.22, GOLD, 0, 3.95, 1.18);
    d.from(4, tower);
  }
  d.building(2, scaffold(new Kit(), BARN.x0 - 0.05, BARN.x1 + 0.05, BARN.z0, BARN.z1 + 0.1, 2.0));
  d.building(3, scaffold(new Kit(), BARN.x0 - 0.05, BARN.x1 + 0.05, BARN.z0, BARN.z1 + 0.1, 2.8));
  d.building(4, scaffold(new Kit(), BARN.x0 - 0.05, BARN.x1 + 0.05, BARN.z0, BARN.z1 + 0.1, 1.6));
  d.building(5, scaffold(new Kit(), BARN.x0 - 0.05, BARN.x1 + 0.05, BARN.z0, BARN.z1 + 0.1, 2.6));
  const plaques = resourcePlaques();
  d.from(1, plaques.root);
  const done = d.done();
  return { ...done, setFocus: plaques.setFocus };
}

export const STOREHOUSE_LEVEL_STYLES: readonly LevelStyle[] = [
  {
    id: 'store-granary-loft',
    name: 'Granary & Gate Loft',
    description:
      'II: a raised granary on staddle stones with a ladder. III: a plank loft over the gate with a hoist and a hanging crate.',
    round: 1,
    build: granaryLoft,
  },
  {
    id: 'store-stone-walls',
    name: 'Stone Walls',
    description:
      'II: a fieldstone plinth under the palisade and stone gate piers. III: full stone walls, corner pillars and a stone gate with team banners.',
    round: 1,
    build: stoneWalls,
  },
  {
    id: 'store-watch-corners',
    name: 'Watch Corners',
    description:
      'II: a lookout on the back corner. III: a gate tower with a team-colored roof and a second lookout over the cottage.',
    round: 1,
    build: watchCorners,
  },
  {
    id: 'store-sheds',
    name: 'Sheds & Racks',
    description:
      'II: a lean-to shed with a striped valance along the right wall. III: a second shed with barrels and crates stacked high, and a roofed gate.',
    round: 1,
    build: shedsAndRacks,
  },
  {
    id: 'store-watch-corners-stone',
    name: 'Watch Corners · Stone',
    description:
      'Your Watch Corners, wood first, then stone (five levels). II: a timber lookout on the back corner; the cottage gets a shingle roof, a door hood and flowers. III: a timber gate tower and a second lookout; shutters, a lantern and a bench at the cottage. IV: a stone plinth under the palisade and a stone-clad cottage. V: stone walls, a stone gate tower under a team roof, lookouts on stone bases and a stone cottage with a slate roof.',
    round: 2,
    levels: 5,
    build: watchCornersStone,
  },
  {
    id: 'store-growing-barn',
    name: 'Growing Barn',
    description:
      'No lookouts: the store itself grows. II the cottage becomes a plank barn with wide team-braced doors; III a loft storey with a hoist and a lean-to of crates along the back; IV a stone ground floor, slate roofs; V a two-storey stone barn. A storage sign (crate and barrel) over the gate at every level, with a plaque below for what it keeps; a tidy apron inside the gate, boards then flagstones.',
    round: 3,
    levels: 5,
    build: (team) => growingStore(team, false),
  },
  {
    id: 'store-growing-barn-gate',
    name: 'Growing Barn · Gate Tower',
    description:
      'The Growing Barn, with one watch room over the gate once it turns to stone (IV, V) instead of little towers on the corners.',
    round: 3,
    levels: 5,
    build: (team) => growingStore(team, true),
  },
];
