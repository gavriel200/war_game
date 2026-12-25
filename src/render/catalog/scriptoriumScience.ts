/**
 * Scriptorium round 4: houses of science (user: "needs to be more science
 * like; number 12 is nice at III with the globe"). Five levels each, wood
 * first: I–III timber, IV a stone ground floor, V stone. Every level adds
 * an instrument of learning: sundial, armillary sphere, telescope,
 * quadrant, star charts, an alchemist's still, a copper dome. Walls stay
 * inside the sim footprint (4.0 x 3.4 m); door on +z.
 */
import { CylinderGeometry, Group, SphereGeometry, TorusGeometry } from 'three';
import {
  banner,
  Dressing,
  GLOW,
  GOLD,
  IRON,
  Kit,
  LOGS,
  PLASTER,
  scaffold,
  SHINGLE,
  SLATE,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  TIMBER,
  TIMBER_DARK,
} from './levelKit';
import type { ScriptoriumModel, ScriptoriumVariant } from './scriptoria';
import { enclosure, fenceFor } from './yardKit';
import { type YardJob, type YardLook, yardPerson } from './yardPeople';

const BRASS = 0xc9a24a;
const COPPER = 0xb8693a;
const VERDIGRIS = 0x5f9e8a;
const PLANKS = 0x8f6a42;
const NIGHT = 0x1f2c4a;
export const GLASS = [0x5fc48a, 0x6aa8e0, 0xd86ad0, 0xe8c45a] as const;

/** An armillary sphere on a stand: three brass rings round a gold ball. */
function armillary(k: Kit, x: number, y: number, z: number, r: number): void {
  k.add(new CylinderGeometry(r * 0.12, r * 0.22, y - 0.02, 6), BRASS, [x, y / 2, z]);
  for (const rot of [
    [0, 0, 0],
    [Math.PI / 2, 0, 0],
    [0, Math.PI / 2, 0.4],
    [Math.PI / 2, 0.41, 0],
  ] as [number, number, number][])
    k.add(new TorusGeometry(r, r * 0.06, 5, 24), BRASS, [x, y + r, z], rot);
  k.add(new SphereGeometry(r * 0.25, 10, 8), GOLD, [x, y + r, z]);
}

/** An armillary standing on a roof or terrace at height `base`. */
export function armillaryOn(k: Kit, x: number, base: number, z: number, r: number): void {
  k.add(new CylinderGeometry(r * 0.12, r * 0.25, 0.5, 6), BRASS, [x, base + 0.25, z]);
  for (const rot of [
    [0, 0, 0],
    [Math.PI / 2, 0, 0],
    [0, Math.PI / 2, 0.4],
    [Math.PI / 2, 0.41, 0],
  ] as [number, number, number][])
    k.add(new TorusGeometry(r, r * 0.06, 5, 24), BRASS, [x, base + 0.5 + r, z], rot);
  k.add(new SphereGeometry(r * 0.25, 10, 8), GOLD, [x, base + 0.5 + r, z]);
}

/** A sundial: a low stone drum with a bronze gnomon. */
function sundial(k: Kit, x: number, z: number): void {
  k.add(new CylinderGeometry(0.28, 0.32, 0.5, 10), STONE_LIGHT, [x, 0.25, z]);
  k.add(new CylinderGeometry(0.3, 0.3, 0.04, 14), BRASS, [x, 0.52, z]);
  k.box(0.02, 0.18, 0.2, BRASS, x, 0.62, z, [0, 0, 0]);
}

/** A telescope on a tripod, aimed up toward +z / -x at (x, base, z). */
export function telescope(k: Kit, x: number, base: number, z: number, s = 1): void {
  for (const a of [0, 2.1, 4.2])
    k.box(
      0.04,
      0.9 * s,
      0.04,
      TIMBER_DARK,
      x + Math.cos(a) * 0.15 * s,
      base + 0.42 * s,
      z + Math.sin(a) * 0.15 * s,
      [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3],
    );
  k.add(new CylinderGeometry(0.06 * s, 0.09 * s, 1.1 * s, 8), BRASS, [x, base + 1.0 * s, z], [0.75, 0, 0.35]);
  k.add(
    new CylinderGeometry(0.1 * s, 0.1 * s, 0.06, 8),
    IRON,
    [x + 0.19 * s, base + 1.4 * s, z + 0.34 * s],
    [0.75, 0, 0.35],
  );
}

/** A dark-blue star chart board with gold stars, on a wall facing +z. */
export function starChart(k: Kit, x: number, y: number, z: number, w = 0.7, h = 0.5): void {
  k.box(w + 0.08, h + 0.08, 0.03, TIMBER_DARK, x, y, z);
  k.box(w, h, 0.04, NIGHT, x, y, z + 0.01);
  const stars = [
    [-0.3, 0.15],
    [-0.12, -0.1],
    [0.05, 0.18],
    [0.22, 0.02],
    [0.3, -0.16],
    [-0.25, -0.18],
    [0.1, -0.05],
  ];
  for (const [sx = 0, sy = 0] of stars)
    k.box(0.035, 0.035, 0.05, GOLD, x + sx * w, y + sy * h * 1.6, z + 0.02);
}

/** A table with glass flasks of coloured brews (alchemy). */
export function flaskTable(k: Kit, x: number, z: number): void {
  k.box(0.8, 0.05, 0.42, TIMBER, x, 0.62, z);
  for (const dx of [-0.34, 0.34])
    for (const dz of [-0.16, 0.16]) k.box(0.05, 0.6, 0.05, TIMBER_DARK, x + dx, 0.3, z + dz);
  GLASS.forEach((c, i) => {
    const fx = x - 0.27 + i * 0.18;
    k.add(new SphereGeometry(0.07, 8, 6), c, [fx, 0.72, z]);
    k.add(new CylinderGeometry(0.02, 0.025, 0.12, 6), c, [fx, 0.82, z]);
  });
}

/** A copper still: a pot on a brick hearth, a domed head and a coiled pipe to a barrel. */
export function still(k: Kit, x: number, z: number): void {
  k.box(0.6, 0.35, 0.6, 0x9a5a40, x, 0.17, z);
  k.box(0.2, 0.12, 0.05, 0xff8a3a, x, 0.15, z + 0.3);
  k.add(new CylinderGeometry(0.26, 0.24, 0.45, 12), COPPER, [x, 0.58, z]);
  k.add(new SphereGeometry(0.26, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), COPPER, [x, 0.8, z]);
  k.add(new CylinderGeometry(0.03, 0.03, 0.6, 6), COPPER, [x + 0.3, 1.0, z], [0, 0, 1.2]);
  k.add(new TorusGeometry(0.14, 0.025, 5, 14), COPPER, [x + 0.62, 0.55, z], [Math.PI / 2, 0, 0]);
  k.add(new TorusGeometry(0.14, 0.025, 5, 14), COPPER, [x + 0.62, 0.42, z], [Math.PI / 2, 0, 0]);
  k.cyl(0.15, 0.36, 0x8a5a34, x + 0.62, 0.18, z, undefined, 9);
}

/** A plank door facing +z with iron straps and a team lintel. */
export function door(k: Kit, team: number, x: number, z: number, h = 1.15): void {
  k.box(0.62, h, 0.06, 0x3a2616, x, h / 2, z);
  for (const y of [0.35, h - 0.25]) k.box(0.6, 0.05, 0.08, IRON, x, y, z + 0.01);
  k.box(0.8, 0.12, 0.12, team, x, h + 0.1, z + 0.02);
}

// ---------------------------------------------------------------- 1: stargazer's tower

/**
 * A round tower that grows a storey a level: plank storeys, then a stone
 * ground floor, then all stone. Each level adds an instrument: a sundial
 * and a small armillary in the yard (I), a study with star charts (II), a
 * deck with a telescope (III, IV), a walled terrace with a great armillary
 * and the telescope (V).
 */
function stargazersTower(team: number): ScriptoriumModel {
  const d = new Dressing();
  const cx = -0.55;
  const cz = -0.35;
  const r = 1.15;
  const h = 1.6;
  const storey = (k: Kit, i: number, stone: boolean): void => {
    const y = i * h;
    if (stone) {
      k.add(new CylinderGeometry(r, r + 0.03, h, 16), STONE, [cx, y + h / 2, cz]);
      for (const q of [0.55, 1.1])
        k.add(new CylinderGeometry(r + 0.02, r + 0.02, 0.03, 16), STONE_DARK, [cx, y + q, cz]);
    } else {
      k.add(new CylinderGeometry(r - 0.02, r, h, 16), PLANKS, [cx, y + h / 2, cz]);
      for (let a = 0; a < 16; a++) {
        const t = (a / 16) * Math.PI * 2 + Math.PI / 16;
        k.box(0.03, h, 0.05, 0x5a3b26, cx + Math.cos(t) * r, y + h / 2, cz + Math.sin(t) * r, [0, -t, 0]);
      }
      for (const q of [0.25, h - 0.2])
        k.add(new CylinderGeometry(r + 0.03, r + 0.03, 0.06, 16), IRON, [cx, y + q, cz]);
    }
    k.add(new CylinderGeometry(r + 0.06, r + 0.06, 0.08, 16), stone ? STONE_LIGHT : 0x3e2817, [
      cx,
      y + h,
      cz,
    ]);
    const frame = stone ? STONE_DARK : TIMBER_DARK;
    if (i === 0) door(k, team, cx, cz + r + 0.02, 1.15);
    else {
      k.window(cx, y + 0.85, cz + r + 0.02, 'z+', 0.55, frame);
      k.window(cx + r + 0.02, y + 0.85, cz, 'x+', 0.55, frame);
    }
  };
  const roof = (k: Kit, y: number): void => {
    k.add(new CylinderGeometry(0, r + 0.3, 1.7, 16), SHINGLE, [cx, y + 0.85, cz]);
    // A star-pointer on the roof tip.
    k.add(new CylinderGeometry(0.015, 0.015, 0.5, 4), BRASS, [cx, y + 1.9, cz]);
    k.add(new SphereGeometry(0.08, 8, 6), GOLD, [cx, y + 2.15, cz]);
  };
  const deck = (k: Kit, y: number): void => {
    k.add(new CylinderGeometry(r + 0.25, r + 0.25, 0.1, 16), TIMBER, [cx, y + 0.05, cz]);
    for (let a = 0; a < 14; a++) {
      const t = (a / 14) * Math.PI * 2;
      k.box(
        0.05,
        0.6,
        0.05,
        TIMBER_DARK,
        cx + Math.cos(t) * (r + 0.2),
        y + 0.35,
        cz + Math.sin(t) * (r + 0.2),
      );
    }
    k.add(new TorusGeometry(r + 0.2, 0.03, 4, 24), TIMBER_DARK, [cx, y + 0.65, cz], [Math.PI / 2, 0, 0]);
    telescope(k, cx + 0.2, y + 0.1, cz + 0.2);
    // A little roofed hatch to climb out by.
    k.box(0.5, 0.45, 0.5, PLANKS, cx - 0.5, y + 0.32, cz - 0.45);
    k.gable(0.62, 0.62, y + 0.55, 0.22, SHINGLE, cx - 0.5, cz - 0.45, 'x');
  };

  // The study beside the tower: a lean-to with a lit window and a star chart, from II.
  const study = (stone: boolean): Kit => {
    const k = new Kit();
    const sx = 1.15;
    const sz = 0.1;
    k.box(1.4, 1.2, 1.6, stone ? STONE : PLASTER, sx, 0.6, sz);
    if (!stone)
      for (const dx of [-0.68, 0.68])
        for (const dz of [-0.78, 0.78]) k.box(0.08, 1.22, 0.08, TIMBER_DARK, sx + dx, 0.6, sz + dz);
    k.gable(1.8, 1.6, 1.2, 0.55, stone ? SLATE : SHINGLE, sx, sz, 'x');
    k.window(sx + 0.71, 0.75, sz, 'x+', 0.5, stone ? STONE_DARK : TIMBER_DARK);
    starChart(k, sx, 0.8, sz + 0.81, 0.7, 0.45);
    return k;
  };

  d.from(
    1,
    (() => {
      const k = new Kit();
      storey(k, 0, false);
      sundial(k, 1.35, 1.25);
      return k;
    })(),
  );
  d.when(
    (l) => l <= 3,
    (() => {
      const k = new Kit();
      armillary(k, 1.55, 0.55, -1.25, 0.22);
      return k;
    })(),
  );
  d.only(
    1,
    (() => {
      const k = new Kit();
      roof(k, h);
      return k;
    })(),
  );
  // Storeys: plank up to III; IV puts a stone ground floor under two plank ones; V all stone.
  d.when((l) => l >= 2 && l <= 3, study(false));
  d.from(4, study(true));
  const plank = (i: number): Kit => {
    const k = new Kit();
    storey(k, i, false);
    return k;
  };
  const stone = (i: number): Kit => {
    const k = new Kit();
    storey(k, i, true);
    return k;
  };
  d.when((l) => l >= 2 && l <= 4, plank(1));
  d.only(
    2,
    (() => {
      const k = new Kit();
      roof(k, 2 * h);
      return k;
    })(),
  );
  d.when((l) => l === 3 || l === 4, plank(2));
  d.when(
    (l) => l === 3 || l === 4,
    (() => {
      const k = new Kit();
      deck(k, 3 * h);
      return k;
    })(),
  );
  d.from(4, stone(0));
  d.from(5, stone(1));
  d.from(5, stone(2));
  // V: a walled terrace with the great armillary and the telescope; a stair turret.
  d.from(
    5,
    (() => {
      const k = new Kit();
      const y = 3 * h;
      k.add(new CylinderGeometry(r + 0.1, r + 0.1, 0.1, 16), STONE_LIGHT, [cx, y + 0.05, cz]);
      for (let a = 0; a < 16; a++) {
        const t = (a / 16) * Math.PI * 2;
        k.box(
          0.26,
          a % 2 ? 0.45 : 0.3,
          0.18,
          STONE,
          cx + Math.cos(t) * (r - 0.02),
          y + 0.25,
          cz + Math.sin(t) * (r - 0.02),
          [0, -t, 0],
        );
      }
      k.add(new CylinderGeometry(0.36, 0.38, 1.8, 10), STONE_LIGHT, [cx + 0.62, y + 0.9, cz - 0.5]);
      k.add(new CylinderGeometry(0, 0.48, 0.8, 10), SLATE, [cx + 0.62, y + 2.2, cz - 0.5]);
      k.cone(0.05, 0.2, GOLD, cx + 0.62, y + 2.7, cz - 0.5);
      armillaryOn(k, cx - 0.25, y + 0.1, cz + 0.2, 0.42);
      telescope(k, cx - 0.55, y + 0.1, cz - 0.45, 0.8);
      banner(k, team, cx, y - 0.05, cz + r + 0.05, 0.4, 1.1);
      return k;
    })(),
  );
  d.building(2, scaffold(new Kit(), cx - r - 0.1, cx + r + 0.1, cz - r - 0.1, cz + r + 0.1, 2 * h + 0.3));
  d.building(3, scaffold(new Kit(), cx - r - 0.1, cx + r + 0.1, cz - r - 0.1, cz + r + 0.1, 3 * h + 0.3));
  d.building(4, scaffold(new Kit(), cx - r - 0.1, cx + r + 0.1, cz - r - 0.1, cz + r + 0.1, h + 0.3));
  d.building(5, scaffold(new Kit(), cx - r - 0.1, cx + r + 0.1, cz - r - 0.1, cz + r + 0.1, 3 * h + 0.6));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

// ---------------------------------------------------------------- 2: alchemist's house

/**
 * A long workshop of learning with a hearth: flasks and a copper still. I a
 * log workshop with a stone hearth chimney breathing green; II a plank loft
 * and the still; III a timber-framed upper floor with a bay of flasks and a
 * second chimney; IV a stone ground floor and a tall stone chimney with a
 * copper alembic on the ridge; V all stone with a glass lantern and a
 * brass orrery on the roof.
 */
function alchemistsHouse(team: number): ScriptoriumModel {
  const d = new Dressing();
  const W = 3.2;
  const D = 2.2;
  const cx = -0.2;
  const cz = -0.45;
  const front = cz + D / 2;
  const logWalls = (k: Kit, rows: number, y0: number): void => {
    for (let row = 0; row < rows; row++) {
      const y = y0 + 0.11 + row * 0.2;
      const c = LOGS[row % 3] ?? TIMBER;
      for (const s of [-1, 1]) k.log('z', cz - D / 2 - 0.15, cz + D / 2 + 0.15, y, cx + s * (W / 2), 0.11, c);
      k.log('x', cx - W / 2 - 0.15, cx + W / 2 + 0.15, y + 0.1, cz - D / 2, 0.11, c);
      if (y0 > 0 || y > 1.3) k.log('x', cx - W / 2 - 0.15, cx + W / 2 + 0.15, y + 0.1, front, 0.11, c);
      else {
        k.log('x', cx - W / 2 - 0.15, cx - 0.4, y + 0.1, front, 0.11, c);
        k.log('x', cx + 0.4, cx + W / 2 + 0.15, y + 0.1, front, 0.11, c);
      }
    }
  };
  const ground = (stone: boolean): Kit => {
    const k = new Kit();
    if (stone) {
      k.box(W, 1.5, D, STONE, cx, 0.75, cz);
      for (let y = 0.35; y < 1.5; y += 0.35) k.box(W + 0.02, 0.03, D + 0.02, STONE_DARK, cx, y, cz);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          for (let y = 0.15; y < 1.5; y += 0.4)
            k.box(0.26, 0.2, 0.26, STONE_LIGHT, cx + sx * (W / 2 - 0.1), y, cz + sz * (D / 2 - 0.1));
      joints(k, 0, 1.5);
    } else logWalls(k, 7, 0);
    door(k, team, cx, front + (stone ? 0.02 : 0.1));
    k.window(cx + 1.0, 0.85, front + (stone ? 0.02 : 0.12), 'z+', 0.5, stone ? STONE_DARK : TIMBER_DARK);
    k.window(cx - 1.0, 0.85, front + (stone ? 0.02 : 0.12), 'z+', 0.5, stone ? STONE_DARK : TIMBER_DARK);
    return k;
  };
  const chimney = (k: Kit, x: number, z: number, top: number, color: number): void => {
    k.box(0.5, top, 0.5, color, x, top / 2, z);
    // Mortar courses and a wider hearth base.
    for (let y = 0.25; y < top; y += 0.25) k.box(0.52, 0.025, 0.52, STONE_DARK, x, y, z);
    k.box(0.64, 0.6, 0.64, color, x, 0.3, z);
    k.box(0.58, 0.12, 0.58, STONE_DARK, x, top + 0.06, z);
    // A green glow of the brews at the top, and green smoke rising (user: "animation for the chimney clouds").
    k.box(0.3, 0.06, 0.3, GLASS[0], x, top + 0.13, z);
    k.smoke(x, top + 0.2, z, color === STONE ? 0x9ad8b0 : 0xb8d8c0);
  };
  // Stone walls: vertical joints, offset each course.
  const joints = (k: Kit, y0: number, y1: number): void => {
    for (let y = y0, row = 0; y < y1 - 0.05; y += 0.35, row++)
      for (let x = -W / 2 + 0.3 + (row % 2) * 0.25; x < W / 2 - 0.1; x += 0.5)
        k.box(0.025, 0.3, 0.03, STONE_DARK, cx + x, y + 0.17, front + 0.015);
  };
  // Detail at every level (user: "add more detail and texture").
  d.from(
    1,
    (() => {
      const k = new Kit();
      // Herb bundles drying under the front eave.
      for (let i = 0; i < 6; i++) {
        const hx = cx - 1.35 + i * 0.22 + (i > 2 ? 1.25 : 0);
        k.box(0.01, 0.12, 0.01, 0xc9b48a, hx, 1.36, front + 0.3);
        k.add(new CylinderGeometry(0.05, 0.02, 0.18, 5), i % 2 ? 0x6a8a3a : 0x8a6a3a, [hx, 1.2, front + 0.3]);
      }
      // A hanging sign: a bracket with a flask-shaped board.
      k.box(0.5, 0.04, 0.04, IRON, cx + 0.6, 1.25, front + 0.35);
      k.box(0.02, 0.3, 0.02, IRON, cx + 0.8, 1.12, front + 0.35);
      k.box(0.3, 0.36, 0.04, TIMBER, cx + 0.8, 0.88, front + 0.35);
      k.add(new SphereGeometry(0.1, 8, 6), GLASS[0], [cx + 0.8, 0.84, front + 0.38]);
      k.box(0.05, 0.1, 0.03, GLASS[0], cx + 0.8, 0.98, front + 0.38);
      // A step stone at the door.
      k.box(0.8, 0.08, 0.35, STONE_LIGHT, cx, 0.04, front + 0.3);
      // A cauldron bubbling over a fire pit in the yard.
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        k.stone(0.08, 0.4 + Math.cos(a) * 0.26, 0.05, front + 0.62 + Math.sin(a) * 0.26, STONE_DARK);
      }
      k.box(0.2, 0.08, 0.2, 0xff8a3a, 0.4, 0.06, front + 0.62);
      for (const s of [-1, 1])
        k.box(0.04, 0.8, 0.04, IRON, 0.4 + s * 0.33, 0.4, front + 0.62, [0, 0, s * 0.15]);
      k.box(0.7, 0.03, 0.03, IRON, 0.4, 0.78, front + 0.62);
      k.add(new SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), IRON, [
        0.4,
        0.45,
        front + 0.62,
      ]);
      k.add(new CylinderGeometry(0.18, 0.18, 0.02, 10), GLASS[0], [0.4, 0.44, front + 0.62]);
      k.add(new SphereGeometry(0.06, 6, 4), 0x9ad8b0, [0.45, 0.5, front + 0.82]);
      // A woodpile against the east wall, and books and a mortar on the flask table.
      for (let layer = 0; layer < 3; layer++)
        for (let i = 0; i < 4 - layer; i++)
          k.log(
            'z',
            cz - 0.8,
            cz + 0.4,
            0.09 + layer * 0.16,
            cx + W / 2 + 0.25,
            0.08,
            LOGS[(i + layer) % 3] ?? TIMBER,
          );
      k.box(0.2, 0.05, 0.14, 0x8a2a2a, 1.05, 0.68, front + 0.6);
      k.box(0.18, 0.05, 0.13, 0x2a4a7a, 1.05, 0.73, front + 0.6);
      k.add(new CylinderGeometry(0.06, 0.04, 0.08, 7), STONE_LIGHT, [1.6, 0.69, front + 0.62]);
      k.box(0.02, 0.14, 0.02, TIMBER, 1.62, 0.75, front + 0.62, [0, 0, 0.4]);
      return k;
    })(),
  );
  // I: log workshop, a gable roof, the hearth chimney.
  d.from(
    1,
    (() => {
      const k = new Kit();
      flaskTable(k, 1.3, front + 0.75);
      return k;
    })(),
  );
  d.when((l) => l <= 3, ground(false));
  d.from(4, ground(true));
  d.only(
    1,
    (() => {
      const k = new Kit();
      k.gable(D + 0.6, W + 0.5, 1.5, 1.0, SHINGLE, cx, cz, 'x');
      chimney(k, cx - W / 2 + 0.35, cz - 0.3, 3.0, STONE);
      return k;
    })(),
  );
  // II: a plank loft under a steeper roof; the still outside.
  d.from(
    2,
    (() => {
      const k = new Kit();
      still(k, -1.6, front + 0.6);
      return k;
    })(),
  );
  d.only(
    2,
    (() => {
      const k = new Kit();
      k.box(W + 0.1, 0.6, D + 0.1, PLANKS, cx, 1.8, cz);
      for (let x = -W / 2; x <= W / 2 + 0.01; x += 0.4)
        k.box(0.04, 0.6, 0.04, TIMBER_DARK, cx + x, 1.8, front + 0.06);
      k.gable(D + 0.6, W + 0.5, 2.1, 1.0, SHINGLE, cx, cz, 'x');
      k.window(cx, 1.8, front + 0.06, 'z+', 0.35);
      chimney(k, cx - W / 2 + 0.35, cz - 0.3, 3.6, STONE);
      return k;
    })(),
  );
  // III and up: a timber-framed upper floor with a bay window of flasks.
  const upper = (k: Kit, y: number): void => {
    k.box(W + 0.1, 1.3, D + 0.1, PLASTER, cx, y + 0.65, cz);
    // Daub patches: the plaster isn't one flat colour.
    for (let i = 0; i < 7; i++)
      k.box(
        0.35 + (i % 3) * 0.1,
        0.25,
        0.02,
        i % 2 ? 0xe0d4b4 : 0xf4ecd6,
        cx - 1.3 + i * 0.42,
        y + 0.3 + (i % 3) * 0.32,
        front + 0.06,
      );
    for (const s of [-1, 1])
      for (const z of [cz - D / 2 - 0.05, front + 0.05])
        k.box(0.1, 1.32, 0.1, TIMBER_DARK, cx + s * (W / 2), y + 0.65, z);
    k.box(W + 0.14, 0.1, 0.1, TIMBER_DARK, cx, y + 0.05, front + 0.06);
    k.box(W + 0.14, 0.1, 0.1, TIMBER_DARK, cx, y + 1.28, front + 0.06);
    for (const dx of [-1.2, -0.4, 0.4, 1.2])
      k.box(0.08, 1.3, 0.06, TIMBER_DARK, cx + dx, y + 0.65, front + 0.07, [0, 0, dx > 0 ? 0.35 : -0.35]);
    // The bay: a box out front glazed with a row of coloured flasks.
    k.box(1.0, 0.7, 0.4, TIMBER, cx, y + 0.6, front + 0.25);
    k.box(0.9, 0.5, 0.05, 0x2c3a4a, cx, y + 0.65, front + 0.46);
    GLASS.forEach((c, i) =>
      k.add(new SphereGeometry(0.06, 8, 6), c, [cx - 0.3 + i * 0.2, y + 0.55, front + 0.4]),
    );
    k.gable(1.1, 0.5, y + 0.95, 0.25, SHINGLE, cx, front + 0.25, 'z');
  };
  d.when(
    (l) => l === 3 || l === 4,
    (() => {
      const k = new Kit();
      upper(k, 1.5);
      k.gable(D + 0.6, W + 0.5, 2.8, 1.0, SHINGLE, cx, cz, 'x');
      chimney(k, cx - W / 2 + 0.35, cz - 0.3, 4.3, STONE);
      chimney(k, cx + W / 2 - 0.35, cz - 0.4, 4.1, 0x9a5a40);
      starChart(k, cx + 1.0, 2.25, front + 0.06, 0.55, 0.4);
      return k;
    })(),
  );
  d.only(
    4,
    (() => {
      const k = new Kit();
      // A copper alembic on the ridge.
      k.add(new SphereGeometry(0.28, 12, 8), COPPER, [cx + 0.4, 4.05, cz]);
      k.add(new CylinderGeometry(0.03, 0.05, 0.7, 6), COPPER, [cx + 0.75, 4.1, cz], [0, 0, 1.0]);
      return k;
    })(),
  );
  // V: all stone, a slate roof, a glass lantern and a brass orrery.
  d.from(
    5,
    (() => {
      const k = new Kit();
      k.box(W, 1.3, D, STONE, cx, 2.15, cz);
      for (let y = 1.85; y < 2.8; y += 0.35) k.box(W + 0.02, 0.03, D + 0.02, STONE_DARK, cx, y, cz);
      joints(k, 1.5, 2.8);
      k.window(cx - 0.8, 2.2, front + 0.02, 'z+', 0.55, STONE_DARK);
      k.window(cx + 0.8, 2.2, front + 0.02, 'z+', 0.55, STONE_DARK);
      starChart(k, cx, 2.2, front + 0.02, 0.5, 0.36);
      k.gable(D + 0.5, W + 0.4, 2.8, 1.0, SLATE, cx, cz, 'x');
      chimney(k, cx - W / 2 + 0.35, cz - 0.3, 4.6, STONE);
      chimney(k, cx + W / 2 - 0.35, cz - 0.4, 4.4, STONE);
      // The lantern: glazed walls glowing on the ridge, a lead cap.
      k.box(0.7, 0.55, 0.7, TIMBER_DARK, cx, 3.95, cz);
      k.box(0.62, 0.45, 0.72, GLOW, cx, 3.95, cz);
      k.box(0.72, 0.45, 0.62, GLOW, cx, 3.95, cz);
      k.cone(0.6, 0.5, SLATE, cx, 4.5, cz);
      // The orrery: a brass ring with planets round a gold sun.
      k.add(new CylinderGeometry(0.03, 0.03, 0.5, 5), BRASS, [cx, 4.95, cz]);
      k.add(new SphereGeometry(0.1, 10, 8), GOLD, [cx, 5.25, cz]);
      k.add(new TorusGeometry(0.32, 0.015, 4, 24), BRASS, [cx, 5.25, cz], [Math.PI / 2, 0, 0]);
      for (const [a, c] of [
        [0.4, 0x6aa8e0],
        [2.4, 0xd86a4a],
        [4.2, 0xe8d9b0],
      ] as [number, number][])
        k.add(new SphereGeometry(0.05, 8, 6), c, [cx + Math.cos(a) * 0.32, 5.25, cz + Math.sin(a) * 0.32]);
      banner(k, team, cx + 1.25, 2.7, front + 0.03, 0.32, 0.9);
      banner(k, team, cx - 1.25, 2.7, front + 0.03, 0.32, 0.9);
      return k;
    })(),
  );
  for (const [lv, top] of [
    [2, 2.6],
    [3, 3.4],
    [4, 1.8],
    [5, 3.6],
  ] as [number, number][])
    d.building(
      lv,
      scaffold(new Kit(), cx - W / 2 - 0.1, cx + W / 2 + 0.1, cz - D / 2 - 0.1, front + 0.1, top),
    );
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

// ---------------------------------------------------------------- 3: observatory hall

/**
 * A reading hall that grows an observatory. I a timber hall with a sighting
 * post and a sundial; II a great wooden quadrant arc beside it; III a ribbed
 * timber dome on a drum with an open slot; IV the drum rebuilt in stone and
 * an armillary by the door; V a stone hall, a green copper dome with a
 * telescope looking out, and a globe on a stand at the door.
 */
function observatoryHall(team: number): ScriptoriumModel {
  const d = new Dressing();
  // The dome stands on the camera's side (+x) of the hall so it reads.
  const hx = -0.85;
  const hz = 0.05;
  const W = 2.2;
  const D = 2.6;
  const front = hz + D / 2;
  const dome = { x: 1.13, z: -0.5, r: 0.85 };
  const hall = (stone: boolean): Kit => {
    const k = new Kit();
    if (stone) {
      k.box(W, 1.7, D, STONE, hx, 0.85, hz);
      for (let y = 0.4; y < 1.7; y += 0.4) k.box(W + 0.02, 0.03, D + 0.02, STONE_DARK, hx, y, hz);
    } else {
      k.box(W, 1.7, D, PLASTER, hx, 0.85, hz);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          k.box(0.1, 1.72, 0.1, TIMBER_DARK, hx + sx * (W / 2), 0.85, hz + sz * (D / 2));
      k.box(W + 0.12, 0.1, 0.1, TIMBER_DARK, hx, 1.65, front + 0.02);
      k.box(W + 0.12, 0.1, 0.1, TIMBER_DARK, hx, 0.05, front + 0.02);
    }
    k.gable(W + 0.4, D + 0.5, 1.7, 0.9, stone ? SLATE : SHINGLE, hx, hz, 'z');
    door(k, team, hx, front + 0.02);
    k.window(hx - W / 2 - 0.02, 0.95, hz - 0.5, 'x-', 0.6, stone ? STONE_DARK : TIMBER_DARK);
    k.window(hx - W / 2 - 0.02, 0.95, hz + 0.5, 'x-', 0.6, stone ? STONE_DARK : TIMBER_DARK);
    starChart(k, hx + 0.6, 1.15, front + 0.02, 0.42, 0.32);
    return k;
  };
  const drum = (k: Kit, stone: boolean): void => {
    const { x, z, r } = dome;
    k.add(new CylinderGeometry(r, r + 0.04, 1.9, 14), stone ? STONE : PLANKS, [x, 0.95, z]);
    if (!stone)
      for (let a = 0; a < 14; a++) {
        const t = (a / 14) * Math.PI * 2;
        k.box(0.03, 1.9, 0.05, 0x5a3b26, x + Math.cos(t) * r, 0.95, z + Math.sin(t) * r, [0, -t, 0]);
      }
    k.add(new CylinderGeometry(r + 0.06, r + 0.06, 0.08, 14), stone ? STONE_LIGHT : TIMBER_DARK, [x, 1.9, z]);
    k.window(x - r - 0.01, 1.1, z, 'x-', 0.5, stone ? STONE_DARK : TIMBER_DARK);
  };
  const cap = (k: Kit, color: number, ribs: number): void => {
    const { x, z, r } = dome;
    k.add(new SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), color, [x, 1.94, z]);
    for (let a = 0; a < 8; a++) {
      const t = (a / 8) * Math.PI;
      k.add(new TorusGeometry(r + 0.01, 0.025, 4, 16, Math.PI), ribs, [x, 1.94, z], [0, t, 0]);
    }
    // The observing slot, facing the sky to the south-east (+z).
    k.box(0.22, 0.7, 0.08, NIGHT, x, 2.35, z + r * 0.72, [0.8, 0, 0]);
  };
  d.when((l) => l <= 4, hall(false));
  d.from(5, hall(true));
  d.when(
    (l) => l <= 2,
    (() => {
      const k = new Kit();
      // A sighting post (gnomon) with a cross-staff and a sundial.
      k.cyl(0.07, 2.2, TIMBER_DARK, dome.x, 1.1, dome.z);
      k.box(0.9, 0.05, 0.05, TIMBER, dome.x, 2.0, dome.z, [0, 0.6, 0]);
      k.cone(0.08, 0.2, BRASS, dome.x, 2.3, dome.z, 6);
      sundial(k, dome.x + 0.2, dome.z + 0.95);
      return k;
    })(),
  );
  // II and up: the great quadrant, a quarter circle of timber with a sighting arm.
  d.from(
    2,
    (() => {
      const k = new Kit();
      const qx = 1.35;
      const qz = 1.2;
      k.add(new TorusGeometry(1.1, 0.05, 4, 16, Math.PI / 2), TIMBER, [qx - 0.55, 0.15, qz], [0, 0, 0]);
      k.box(1.1, 0.06, 0.06, TIMBER_DARK, qx, 0.15, qz);
      k.box(0.06, 1.1, 0.06, TIMBER_DARK, qx - 0.55, 0.7, qz);
      k.box(1.2, 0.035, 0.035, BRASS, qx - 0.15, 0.55, qz + 0.03, [0, 0, 0.75]);
      for (const dx of [-0.5, 0.5]) k.box(0.1, 0.12, 0.2, STONE, qx + dx * 0.9, 0.06, qz);
      return k;
    })(),
  );
  d.when(
    (l) => l === 3,
    (() => {
      const k = new Kit();
      drum(k, false);
      cap(k, PLANKS, TIMBER_DARK);
      return k;
    })(),
  );
  d.from(
    4,
    (() => {
      const k = new Kit();
      drum(k, true);
      return k;
    })(),
  );
  d.only(
    4,
    (() => {
      const k = new Kit();
      cap(k, PLANKS, TIMBER_DARK);
      return k;
    })(),
  );
  d.from(
    4,
    (() => {
      const k = new Kit();
      armillary(k, hx - 0.75, 0.6, front + 0.1, 0.2);
      return k;
    })(),
  );
  d.from(
    5,
    (() => {
      const k = new Kit();
      cap(k, VERDIGRIS, 0x3f6e5e);
      telescope(k, dome.x, 2.1, dome.z + 0.5, 0.9);
      // A globe on a stand by the door.
      k.add(new CylinderGeometry(0.05, 0.12, 0.6, 6), TIMBER_DARK, [hx + 0.75, 0.3, front + 0.05]);
      k.add(new SphereGeometry(0.2, 14, 10), 0x4a7ab8, [hx + 0.75, 0.85, front + 0.05]);
      k.add(new SphereGeometry(0.205, 8, 6, 0.3, 1.4, 0.6, 0.9), 0x6a9a4a, [hx + 0.75, 0.85, front + 0.05]);
      k.add(new TorusGeometry(0.24, 0.015, 4, 20), BRASS, [hx + 0.75, 0.85, front + 0.05], [0, 0, 0.4]);
      banner(k, team, hx - 0.65, 1.6, front + 0.03, 0.3, 0.9);
      return k;
    })(),
  );
  d.building(2, scaffold(new Kit(), 0.7, 1.95, 0.9, 1.5, 1.4));
  d.building(3, scaffold(new Kit(), dome.x - 0.9, dome.x + 0.85, dome.z - 0.9, dome.z + 0.9, 3.0));
  d.building(4, scaffold(new Kit(), dome.x - 0.9, dome.x + 0.85, dome.z - 0.9, dome.z + 0.9, 2.1));
  d.building(5, scaffold(new Kit(), hx - W / 2 - 0.1, hx + W / 2 + 0.1, hz - D / 2 - 0.1, front + 0.1, 2.0));
  const done = d.done();
  return { root: done.root as Group, setLevel: done.setLevel };
}

export const SCRIPTORIUM_SCIENCE: readonly ScriptoriumVariant[] = [
  {
    id: 'science-stargazer',
    name: "Stargazer's Tower",
    description:
      'From your #12: a round tower that grows a storey a level. I: plank tower, a sundial and a small armillary in the yard. II: a study with star charts. III: a third storey and a railed deck with a telescope. IV: a stone ground floor. V: all stone, a walled terrace with a great brass armillary and the telescope.',
    round: 4,
    levels: 5,
    build: stargazersTower,
  },
  {
    id: 'science-alchemist',
    name: "Alchemist's House",
    description:
      'A workshop of learning, with herbs drying under the eave, a hanging flask sign, a cauldron bubbling in the yard and green smoke. I: a log house, a hearth chimney breathing green, a table of coloured flasks. II: a plank loft and a copper still. III: a timber-framed upper floor with a bay of flasks, star chart, second chimney. IV: stone ground floor, a copper alembic on the ridge. V: all stone, a glowing glass lantern and a brass orrery on the roof.',
    round: 4,
    levels: 5,
    build: alchemistsHouse,
  },
  {
    id: 'science-observatory',
    name: 'Observatory Hall',
    description:
      'A reading hall that grows an observatory. I: a timber hall, a sighting post and a sundial. II: a great wooden quadrant. III: a ribbed timber dome with an observing slot. IV: the drum in stone, an armillary by the door. V: a stone hall, a green copper dome with a telescope, and a globe at the door.',
    round: 4,
    levels: 5,
    build: observatoryHall,
  },
  {
    id: 'alchemists-court',
    name: "Alchemist's Court",
    description:
      'Your Alchemist’s House on the bigger plot, its court round it and people at the work: herb beds with someone tending them (I), the athanor (the alchemist’s tower furnace) glowing and smoking with a scholar watching it (II), a turning armillary sphere and a table of flasks with a scholar at it (III), more beds and a sundial (IV), a still and a scholar walking the court (V). The house itself grows as before.',
    round: 5,
    levels: 5,
    build: alchemistsCourt,
  },
  {
    id: 'scholars-quarter',
    name: "Scholars' Quarter",
    description:
      'The Alchemist’s House and the Stargazer’s Tower side by side on the bigger plot, both growing with the levels, a court between them: herb beds and a gardener, the athanor furnace smoking (II), a telescope on its stand with a scholar (III).',
    round: 5,
    levels: 5,
    build: scholarsQuarter,
  },
];

// ---------------------------------------------------------------- round 5: the bigger plot
// (user on Alchemist's House: "I do like the current one, think more options of what and if to
// improve, and again it can go bigger"). 5.2 x 4.4 m: the house you picked, its garden and work
// round it, scholars at work.

const SCI_PLOT = { minX: -2.53, maxX: 2.53, minZ: -2.13, maxZ: 2.13 };

/** An athanor: the alchemist's tower furnace, glowing, smoking, a flask on top. */
export function athanor(k: Kit, x: number, z: number): void {
  k.cyl(0.3, 1.0, STONE, x, 0.5, z, undefined, 10);
  k.cone(0.3, 0.35, STONE_DARK, x, 1.17, z, 10);
  k.box(0.22, 0.2, 0.05, GLOW, x, 0.3, z + 0.29);
  k.add(new SphereGeometry(0.09, 8, 6), 0x7ac0b0, [x, 1.42, z]);
  k.smoke(x, 1.55, z, 0xb8d0c8, 0.45);
}

function scholar(
  k: Kit,
  team: number,
  job: YardJob,
  x: number,
  z: number,
  yaw: number,
  look: YardLook,
  seed: number,
): void {
  k.attach(yardPerson({ job, look, x, z, yaw, seed, team }));
}

export function herbBeds(k: Kit, x: number, z: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const bz = z + i * 0.55;
    k.box(1.1, 0.1, 0.4, 0x4a3426, x, 0.05, bz);
    for (let j = 0; j < 5; j++)
      k.add(new SphereGeometry(0.07, 5, 4), j % 2 ? 0x4f8a3a : 0x7a9a4a, [x - 0.45 + j * 0.22, 0.13, bz]);
  }
}

/** The picked look shifted back on the bigger plot, `more` around it, both following the level. */
function grownScience(
  base: ScriptoriumModel,
  dx: number,
  dz: number,
  scale: number,
  more: (d: Dressing) => void,
): ScriptoriumModel {
  base.root.position.set(dx, 0, dz);
  base.root.scale.setScalar(scale);
  const root = new Group();
  root.add(base.root);
  const d = new Dressing();
  root.add(d.root);
  for (let lv = 1; lv <= 5; lv++)
    d.only(lv, enclosure(new Kit(), fenceFor(lv), SCI_PLOT, [-0.4, 0.4], ['back']));
  more(d);
  const done = d.done();
  return {
    root,
    setLevel: (l, up) => {
      base.setLevel?.(l, up);
      done.setLevel(l, up);
    },
  };
}

function alchemistsCourt(team: number): ScriptoriumModel {
  return grownScience(alchemistsHouse(team), -0.35, -0.5, 1, (d) => {
    const one = new Kit();
    herbBeds(one, -1.7, 0.9, 2);
    scholar(one, team, 'tend', -1.0, 1.1, -Math.PI / 2, 'woman', 1);
    d.from(1, one);
    const two = new Kit();
    athanor(two, 1.9, 1.3);
    scholar(two, team, 'idle', 1.5, 1.6, 2.4, 'scholar', 2);
    d.from(2, two);
    const three = new Kit();
    armillaryOn(three, 2.0, 0, -1.2, 0.3);
    flaskTable(three, 0.6, 1.5);
    scholar(three, team, 'idle', 0.6, 1.0, Math.PI, 'scholar', 3);
    d.from(3, three);
    const four = new Kit();
    herbBeds(four, -1.7, 2.0, 1);
    sundial(four, 2.2, 0.2);
    d.from(4, four);
    const five = new Kit();
    five.attach(
      yardPerson({
        job: 'walk',
        look: 'scholar',
        path: [
          [-2.1, 1.7],
          [2.1, 1.7],
          [2.1, 0.6],
          [-2.1, 0.6],
        ],
        seed: 5,
        team,
      }),
    );
    still(five, 0.0, 1.9);
    d.from(5, five);
  });
}

function scholarsQuarter(team: number): ScriptoriumModel {
  const tower = stargazersTower(team);
  tower.root.position.set(1.25, 0, -0.85);
  tower.root.scale.setScalar(0.62);
  const model = grownScience(alchemistsHouse(team), -0.9, -0.55, 0.82, (d) => {
    d.from(1, tower.root);
    const yard = new Kit();
    herbBeds(yard, -1.6, 1.2, 2);
    scholar(yard, team, 'tend', -0.9, 1.4, -Math.PI / 2, 'woman', 6);
    d.from(1, yard);
    const two = new Kit();
    athanor(two, 0.4, 1.4);
    scholar(two, team, 'idle', 0.9, 1.6, -2.0, 'scholar', 7);
    d.from(2, two);
    const three = new Kit();
    telescope(three, 1.9, 0, 1.2, 0.8);
    scholar(three, team, 'idle', 1.5, 1.4, Math.PI / 2, 'scholar', 8);
    d.from(3, three);
  });
  return {
    root: model.root,
    setLevel: (l, up) => {
      model.setLevel?.(l, up);
      tower.setLevel?.(l, up);
    },
  };
}
