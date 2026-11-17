/**
 * Scriptorium round 2: towers of learning (the user asked for something
 * "more towery, going up: a wizard's tower, but realistic"). Each grows a
 * storey with every level: two storeys and a roof as built, three at level
 * II, and at level III a crown (belfry, observing terrace, lantern or
 * spire) instead of the roof. Scaffolding wraps the tower while it is
 * being raised; a team board with gold bars over the door shows the level.
 * Walls stay inside the sim footprint (4.0 x 3.4 m); only the height grows.
 *
 * Round 3 (below): the same towers turn from timber to stone as they grow.
 */
import { CylinderGeometry, type Group, TorusGeometry } from 'three';
import {
  badges,
  banner,
  Dressing,
  GLOW,
  GOLD,
  IRON,
  Kit,
  PLASTER,
  scaffold,
  SHINGLE,
  SLATE,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  TIMBER_DARK,
} from './levelKit';
import type { ScriptoriumModel, ScriptoriumVariant } from './scriptoria';

const BRASS = 0xc9a24a;

interface TowerPlan {
  /** Storey height (m). */
  h: number;
  /** One storey (0 = ground) of the tower body, its floor at y. */
  storey(k: Kit, i: number, y: number): void;
  /** The roof as built and at level II, sitting on y. */
  roof(k: Kit, y: number): void;
  /** Level III's crown instead of the roof, sitting on y. */
  crown(k: Kit, y: number): void;
  /** What stands beside the tower (entrance, annex), always shown. */
  base(k: Kit): void;
  /** The tower's extents for the scaffolding. */
  box: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** The level board over the door. */
  badge: { x: number; y: number; z: number };
}

/** Puts a tower together: storeys and roof by level, scaffolding while it grows. */
function growTower(team: number, plan: TowerPlan): ScriptoriumModel & { root: Group } {
  const d = new Dressing();
  const { h, box: b } = plan;
  const ground = new Kit();
  plan.base(ground);
  plan.storey(ground, 0, 0);
  plan.storey(ground, 1, h);
  d.from(1, ground);
  const third = new Kit();
  plan.storey(third, 2, 2 * h);
  d.from(2, third);
  const low = new Kit();
  plan.roof(low, 2 * h);
  d.only(1, low);
  const high = new Kit();
  plan.roof(high, 3 * h);
  d.only(2, high);
  const crown = new Kit();
  plan.crown(crown, 3 * h);
  d.from(3, crown);
  d.building(2, scaffold(new Kit(), b.minX - 0.1, b.maxX + 0.1, b.minZ - 0.1, b.maxZ + 0.1, 3 * h + 0.4));
  d.building(3, scaffold(new Kit(), b.minX - 0.1, b.maxX + 0.1, b.minZ - 0.1, b.maxZ + 0.1, 3 * h + 1.6));
  badges(d, team, plan.badge.x, plan.badge.y, plan.badge.z, 0.75);
  const dressing = d.done();
  return { root: dressing.root, setLevel: dressing.setLevel };
}

/** A plank door facing +z with iron straps and a team lintel. */
function door(k: Kit, team: number, x: number, z: number, h = 1.15): void {
  k.box(0.62, h, 0.06, 0x3a2616, x, h / 2, z);
  for (const y of [0.35, h - 0.25]) k.box(0.6, 0.05, 0.08, IRON, x, y, z + 0.01);
  k.box(0.8, 0.12, 0.12, team, x, h + 0.1, z + 0.02);
}

/** A bell hanging at (x, y, z). */
function bell(k: Kit, x: number, y: number, z: number): void {
  k.add(new CylinderGeometry(0.13, 0.25, 0.38, 10), 0xb08d3a, [x, y, z]);
  k.add(new CylinderGeometry(0.26, 0.26, 0.04, 10), 0x8a6a2a, [x, y - 0.19, z]);
}

// ---------------------------------------------------------------- towers

/** Square stone keep beside a small entrance hall; a slate pyramid; III: an open belfry and spire. */
function scholarsKeep(team: number): ScriptoriumModel {
  const cx = -0.7;
  const cz = -0.3;
  const w = 2.3;
  return growTower(team, {
    h: 1.8,
    box: { minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - w / 2, maxZ: cz + w / 2 },
    badge: { x: 1.15, y: 1.95, z: 1.42 },
    base(k) {
      k.box(1.45, 1.7, 2.2, STONE, 1.17, 0.85, 0.2);
      for (let y = 0.4; y < 1.7; y += 0.4) k.box(1.47, 0.03, 2.22, STONE_DARK, 1.17, y, 0.2);
      k.gable(1.75, 2.4, 1.68, 0.6, SLATE, 1.17, 0.2, 'z');
      door(k, team, 1.15, 1.31);
      k.window(1.91, 0.95, 0.0, 'x+', 0.55, STONE_DARK);
    },
    storey(k, i, y) {
      k.box(w, 1.8, w, STONE, cx, y + 0.9, cz);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          for (let q = 0.2; q < 1.8; q += 0.45)
            k.box(0.28, 0.2, 0.28, STONE_LIGHT, cx + sx * (w / 2 - 0.1), y + q, cz + sz * (w / 2 - 0.1));
      k.box(w + 0.1, 0.1, w + 0.1, i === 2 ? team : STONE_DARK, cx, y + 1.8, cz);
      if (i > 0) {
        k.window(cx, y + 0.95, cz + w / 2, 'z+', 0.7, STONE_DARK);
        k.window(cx - w / 2, y + 0.95, cz, 'x-', 0.7, STONE_DARK);
      }
      if (i === 1) banner(k, team, cx + 0.62, y + 1.55, cz + w / 2, 0.3, 0.9);
    },
    roof(k, y) {
      k.cone(1.75, 1.7, SLATE, cx, y + 0.85, cz);
      k.cone(0.08, 0.35, GOLD, cx, y + 1.85, cz);
    },
    crown(k, y) {
      // Open belfry: four piers, arches as lintels, a bell; a tall slate spire.
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) k.box(0.42, 1.5, 0.42, STONE, cx + sx * 0.94, y + 0.75, cz + sz * 0.94);
      for (const s of [-1, 1]) {
        k.box(w, 0.3, 0.4, STONE_LIGHT, cx, y + 1.45, cz + s * 0.94);
        k.box(0.4, 0.3, w, STONE_LIGHT, cx + s * 0.94, y + 1.45, cz);
      }
      k.box(w + 0.1, 0.1, w + 0.1, STONE_DARK, cx, y + 1.65, cz);
      bell(k, cx, y + 1.0, cz);
      k.cone(1.65, 2.8, SLATE, cx, y + 3.1, cz);
      k.add(new CylinderGeometry(0.02, 0.02, 0.6, 4), IRON, [cx, y + 4.75, cz]);
      k.cone(0.09, 0.3, GOLD, cx, y + 5.0, cz);
    },
  });
}

/** Round stone tower with a stair turret; a cone roof; III: a walled terrace with a brass armillary sphere. */
function astronomersTower(team: number): ScriptoriumModel {
  const cx = -0.45;
  const cz = -0.3;
  const r = 1.2;
  const turret = { x: cx + 1.05, z: cz - 0.75 };
  return growTower(team, {
    h: 1.75,
    box: { minX: cx - r, maxX: cx + r, minZ: cz - r, maxZ: cz + r },
    badge: { x: cx, y: 1.92, z: cz + r + 0.08 },
    base(k) {
      k.add(new CylinderGeometry(r + 0.12, r + 0.18, 0.3, 16), STONE_DARK, [cx, 0.15, cz]);
      door(k, team, cx, cz + r + 0.02, 1.2);
      // A reading bench and a lectern with an open book by the door.
      k.box(0.9, 0.08, 0.3, TIMBER_DARK, cx + 1.25, 0.42, cz + 1.15);
      for (const x of [0.9, 1.6]) k.box(0.07, 0.42, 0.28, TIMBER_DARK, cx + x, 0.21, cz + 1.15);
    },
    storey(k, i, y) {
      k.add(new CylinderGeometry(r, r + 0.03, 1.75, 16), STONE, [cx, y + 0.875, cz]);
      k.add(new CylinderGeometry(r + 0.06, r + 0.06, 0.09, 16), i === 2 ? team : STONE_LIGHT, [
        cx,
        y + 1.75,
        cz,
      ]);
      // The stair turret climbs alongside, a little higher.
      k.add(new CylinderGeometry(0.42, 0.44, 1.75, 10), STONE_LIGHT, [turret.x, y + 0.875, turret.z]);
      k.box(0.06, 0.32, 0.12, 0x2e231a, turret.x + 0.42, y + 1.0, turret.z);
      if (i > 0) {
        k.window(cx, y + 0.95, cz + r, 'z+', 0.6, STONE_DARK);
        k.window(cx - r, y + 0.95, cz, 'x-', 0.6, STONE_DARK);
        k.window(cx + r * 0.71, y + 0.95, cz + r * 0.71, 'z+', 0.5, STONE_DARK);
      }
    },
    roof(k, y) {
      k.add(new CylinderGeometry(0, r + 0.25, 2.1, 16), SLATE, [cx, y + 1.05, cz]);
      k.add(new CylinderGeometry(0, 0.52, 0.8, 10), SLATE, [turret.x, y + 0.4, turret.z]);
      k.cone(0.07, 0.3, GOLD, cx, y + 2.2, cz);
    },
    crown(k, y) {
      // Terrace: a parapet with crenels, the turret's little roof, an armillary on a stand.
      k.add(new CylinderGeometry(r + 0.1, r + 0.1, 0.12, 16), STONE_LIGHT, [cx, y + 0.06, cz]);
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
      // The stair turret rises above the terrace to a little lookout.
      k.add(new CylinderGeometry(0.42, 0.44, 2.0, 10), STONE_LIGHT, [turret.x, y + 1.0, turret.z]);
      k.window(turret.x, y + 1.5, turret.z + 0.42, 'z+', 0.35, STONE_DARK);
      k.add(new CylinderGeometry(0, 0.55, 1.0, 10), SLATE, [turret.x, y + 2.5, turret.z]);
      k.cone(0.05, 0.25, GOLD, turret.x, y + 3.1, turret.z);
      k.add(new CylinderGeometry(0.06, 0.1, 0.9, 6), BRASS, [cx - 0.1, y + 0.55, cz + 0.1]);
      const sphere = (rot: [number, number, number], rr: number): void => {
        k.add(new TorusGeometry(rr, 0.025, 5, 24), BRASS, [cx - 0.1, y + 1.4, cz + 0.1], rot);
      };
      sphere([0, 0, 0], 0.45);
      sphere([Math.PI / 2, 0, 0], 0.45);
      sphere([0, Math.PI / 2, 0.4], 0.42);
      sphere([Math.PI / 2, 0.41, 0], 0.4);
      k.add(new CylinderGeometry(0.015, 0.015, 1.1, 4), BRASS, [cx - 0.1, y + 1.4, cz + 0.1], [0.4, 0, 0.4]);
      k.cone(0.07, 0.14, GOLD, cx - 0.1, y + 1.4, cz + 0.1, 8);
      banner(k, team, cx, y - 0.05, cz + r + 0.05, 0.4, 1.1);
    },
  });
}

/** Stone ground floor, timber-framed storeys jutting out above; a steep roof; III: a lantern on the ridge. */
function jettiedTower(team: number): ScriptoriumModel {
  const cx = -0.35;
  const cz = -0.25;
  const size = (i: number): { w: number; d: number } => ({ w: 2.4 + i * 0.16, d: 2.2 + i * 0.16 });
  const roofOf = (k: Kit, y: number): { w: number; d: number } => {
    const { w, d } = size(2);
    k.box(w + 0.06, 0.1, d + 0.06, TIMBER_DARK, cx, y + 0.05, cz);
    k.gable(w + 0.4, d + 0.3, y + 0.08, 1.7, SHINGLE, cx, cz, 'x');
    // A cross gable over the front, with a window.
    k.gable(1.2, 1.4, y + 0.08, 1.1, SHINGLE, cx, cz + d / 2 - 0.35, 'z');
    k.window(cx, y + 0.55, cz + d / 2 + 0.36, 'z+', 0.45);
    return { w, d };
  };
  return growTower(team, {
    h: 1.6,
    box: { minX: cx - 1.4, maxX: cx + 1.4, minZ: cz - 1.3, maxZ: cz + 1.3 },
    badge: { x: cx, y: 1.47, z: cz + 1.14 },
    base(k) {
      k.box(0.9, 0.08, 0.5, STONE_DARK, cx, 0.04, cz + 1.4);
    },
    storey(k, i, y) {
      const { w, d } = size(i);
      if (i === 0) {
        k.box(w, 1.6, d, STONE, cx, 0.8, cz);
        for (let q = 0.35; q < 1.6; q += 0.35) k.box(w + 0.02, 0.03, d + 0.02, STONE_DARK, cx, q, cz);
        door(k, team, cx, cz + d / 2 + 0.01, 1.1);
        return;
      }
      k.box(w, 1.6, d, PLASTER, cx, y + 0.8, cz);
      k.box(w + 0.04, 0.12, d + 0.04, i === 2 ? team : TIMBER_DARK, cx, y + 0.06, cz);
      k.box(w + 0.04, 0.08, d + 0.04, TIMBER_DARK, cx, y + 1.56, cz);
      // Studs and braces on the front and the side.
      for (let x = -w / 2; x <= w / 2 + 0.01; x += w / 4)
        k.box(0.08, 1.5, 0.05, TIMBER_DARK, cx + x, y + 0.8, cz + d / 2 + 0.01);
      for (let z = -d / 2; z <= d / 2 + 0.01; z += d / 4)
        k.box(0.05, 1.5, 0.08, TIMBER_DARK, cx + w / 2 + 0.01, y + 0.8, cz + z);
      for (const s of [-1, 1])
        k.box(0.06, 1.0, 0.05, TIMBER_DARK, cx + s * (w * 0.375), y + 0.8, cz + d / 2 + 0.02, [
          0,
          0,
          s * 0.55,
        ]);
      for (const x of [-w / 4, w / 4])
        k.window(cx + x * 0.5 + (x > 0 ? 0.1 : -0.1), y + 0.85, cz + d / 2 + 0.02, 'z+', 0.5);
      k.window(cx + w / 2 + 0.02, y + 0.85, cz, 'x+', 0.5);
    },
    roof(k, y) {
      roofOf(k, y);
    },
    crown(k, y) {
      roofOf(k, y);
      // A lantern on the ridge: glazed sides, a lead cap and a gilded finial.
      const ly = y + 1.55;
      k.box(0.6, 0.15, 0.6, TIMBER_DARK, cx, ly, cz);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          k.box(0.07, 0.75, 0.07, TIMBER_DARK, cx + sx * 0.25, ly + 0.45, cz + sz * 0.25);
      k.box(0.44, 0.6, 0.44, GLOW, cx, ly + 0.45, cz);
      k.add(new CylinderGeometry(0, 0.5, 1.1, 8), SLATE, [cx, ly + 1.38, cz]);
      k.add(new CylinderGeometry(0.03, 0.03, 0.4, 4), team, [cx, ly + 2.05, cz]);
      k.cone(0.08, 0.25, GOLD, cx, ly + 2.35, cz, 8);
    },
  });
}

/** A low reading hall with a slender tower at its back corner; III: a tall spire with a gilded book. */
function hallAndTower(team: number): ScriptoriumModel {
  const tx = 1.12;
  const tz = -0.82;
  const tw = 1.4;
  return growTower(team, {
    h: 1.9,
    box: { minX: tx - tw / 2, maxX: tx + tw / 2, minZ: tz - tw / 2, maxZ: tz + tw / 2 },
    badge: { x: -0.65, y: 1.32, z: 1.54 },
    base(k) {
      const hx = -0.65;
      const hz = 0.25;
      k.box(2.5, 1.55, 2.5, STONE, hx, 0.78, hz);
      for (let y = 0.4; y < 1.55; y += 0.4) k.box(2.52, 0.03, 2.52, STONE_DARK, hx, y, hz);
      k.gable(2.8, 2.7, 1.52, 1.1, SLATE, hx, hz, 'x');
      for (const x of [-1.35, 0.05])
        k.window(hx + x * 0.5 + (x < 0 ? -0.15 : 0.25), 0.9, hz + 1.25, 'z+', 0.65, STONE_DARK);
      k.window(hx - 1.25, 0.9, hz, 'x-', 0.65, STONE_DARK);
      door(k, team, hx, hz + 1.26, 0.95);
      k.box(2.52, 0.1, 0.1, team, hx, 1.5, hz + 1.26);
    },
    storey(k, i, y) {
      k.box(tw, 1.9, tw, STONE_LIGHT, tx, y + 0.95, tz);
      k.box(tw + 0.08, 0.08, tw + 0.08, i === 2 ? team : STONE_DARK, tx, y + 1.9, tz);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          k.box(0.16, 1.9, 0.16, STONE, tx + sx * (tw / 2 - 0.02), y + 0.95, tz + sz * (tw / 2 - 0.02));
      if (i > 0) {
        k.window(tx, y + 1.0, tz + tw / 2, 'z+', 0.75, STONE_DARK);
        k.window(tx + tw / 2, y + 1.0, tz, 'x+', 0.75, STONE_DARK);
      }
    },
    roof(k, y) {
      k.cone(1.1, 1.5, SLATE, tx, y + 0.75, tz);
      k.cone(0.07, 0.3, GOLD, tx, y + 1.6, tz);
    },
    crown(k, y) {
      // Corner pinnacles round a tall eight-sided spire, topped by an open book in gold.
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          k.box(0.18, 0.5, 0.18, STONE, tx + sx * 0.6, y + 0.25, tz + sz * 0.6);
          k.cone(0.13, 0.5, SLATE, tx + sx * 0.6, y + 0.75, tz + sz * 0.6);
        }
      k.box(tw + 0.1, 0.2, tw + 0.1, STONE_LIGHT, tx, y + 0.1, tz);
      k.add(new CylinderGeometry(0, 0.72, 3.6, 8), SLATE, [tx, y + 2.0, tz]);
      k.box(0.6, 0.06, 0.06, team, tx, y + 0.95, tz + 0.55);
      for (const s of [-1, 1]) k.box(0.22, 0.03, 0.3, GOLD, tx + s * 0.1, y + 3.95, tz, [0, 0, s * 0.45]);
      k.add(new CylinderGeometry(0.02, 0.02, 0.3, 4), GOLD, [tx, y + 3.8, tz]);
    },
  });
}

/** Eight-sided stone tower with buttresses; an eight-sided roof; III: a glazed lantern and a needle spire. */
function octagonTower(team: number): ScriptoriumModel {
  const cx = -0.4;
  const cz = -0.3;
  const r = 1.25;
  const oct = (rr: number, hh: number, color: number, y: number, k: Kit): void => {
    k.add(new CylinderGeometry(rr, rr, hh, 8).rotateY(Math.PI / 8), color, [cx, y, cz]);
  };
  return growTower(team, {
    h: 1.8,
    box: { minX: cx - r - 0.2, maxX: cx + r + 0.2, minZ: cz - r - 0.02, maxZ: cz + r + 0.15 },
    badge: { x: cx, y: 2.18, z: cz + r * 0.93 + 0.05 },
    base(k) {
      // A gabled porch in front of the door.
      const pz = cz + r + 0.25;
      for (const x of [-0.45, 0.45]) k.box(0.18, 1.5, 0.18, STONE_LIGHT, cx + x, 0.75, pz + 0.15);
      k.gable(1.25, 0.75, 1.5, 0.55, SLATE, cx, pz, 'z');
      door(k, team, cx, cz + r * 0.93, 1.25);
    },
    storey(k, i, y) {
      oct(r, 1.8, STONE, y + 0.9, k);
      oct(r + 0.04, 0.08, i === 2 ? team : STONE_DARK, y + 1.8, k);
      // Buttresses on the four diagonals, stepping in as they rise.
      for (let a = 0; a < 4; a++) {
        const t = Math.PI / 4 + (a * Math.PI) / 2;
        const out = r + 0.1 - i * 0.05;
        k.box(
          0.26,
          1.8,
          0.3 - i * 0.05,
          STONE_LIGHT,
          cx + Math.cos(t) * out,
          y + 0.9,
          cz + Math.sin(t) * out,
          [0, -t, 0],
        );
      }
      if (i > 0) {
        k.window(cx, y + 0.95, cz + r * 0.93, 'z+', 0.85, STONE_DARK);
        k.window(cx - r * 0.93, y + 0.95, cz, 'x-', 0.85, STONE_DARK);
        k.window(cx + r * 0.93, y + 0.95, cz, 'x+', 0.85, STONE_DARK);
      }
    },
    roof(k, y) {
      k.add(new CylinderGeometry(0, r + 0.2, 1.9, 8).rotateY(Math.PI / 8), SLATE, [cx, y + 0.95, cz]);
      k.cone(0.07, 0.3, GOLD, cx, y + 2.0, cz);
    },
    crown(k, y) {
      oct(r + 0.08, 0.14, STONE_LIGHT, y + 0.07, k);
      k.add(new CylinderGeometry(0, r + 0.15, 0.6, 8).rotateY(Math.PI / 8), SLATE, [cx, y + 0.45, cz]);
      // The lantern: eight lit windows between slim piers.
      oct(0.68, 1.3, GLOW, y + 1.35, k);
      for (let a = 0; a < 8; a++) {
        const t = (a * Math.PI) / 4;
        k.box(0.1, 1.35, 0.1, STONE_LIGHT, cx + Math.cos(t) * 0.7, y + 1.35, cz + Math.sin(t) * 0.7);
      }
      oct(0.82, 0.12, team, y + 2.05, k);
      k.add(new CylinderGeometry(0, 0.8, 2.8, 8).rotateY(Math.PI / 8), SLATE, [cx, y + 3.5, cz]);
      k.cone(0.07, 0.3, GOLD, cx, y + 5.0, cz, 8);
    },
  });
}

// ---------------------------------------------------------------- round 3: timber to stone

/** What a storey is built of: timber as built, stone as the tower prospers. */
type Material = 'timber' | 'stone';

interface MaterialPlan {
  h: number;
  box: { minX: number; maxX: number; minZ: number; maxZ: number };
  badge: { x: number; y: number; z: number };
  /** One storey (0 = ground, with the door) at y, of `mat`. */
  storey(k: Kit, i: number, y: number, mat: Material): void;
  /** The timber-era roof (levels I and II), sitting on y. */
  roof(k: Kit, y: number): void;
  /** Level III's crown, sitting on y. */
  crown(k: Kit, y: number): void;
}

/**
 * Round 3 (user: "start more wooden, then wood with some stone, then
 * stone"): each level is the whole tower rebuilt. I: two timber storeys
 * and a shingle roof. II: a stone ground floor under two timber storeys.
 * III: three stone storeys and a crown.
 */
function materialTower(team: number, plan: MaterialPlan): ScriptoriumModel {
  const d = new Dressing();
  const { h, box: b } = plan;
  for (const level of [1, 2, 3]) {
    const k = new Kit();
    const storeys = level === 1 ? 2 : 3;
    for (let i = 0; i < storeys; i++) {
      const mat: Material = level === 3 || (level === 2 && i === 0) ? 'stone' : 'timber';
      plan.storey(k, i, i * h, mat);
    }
    if (level < 3) plan.roof(k, storeys * h);
    else plan.crown(k, 3 * h);
    d.only(level, k);
  }
  d.building(2, scaffold(new Kit(), b.minX - 0.1, b.maxX + 0.1, b.minZ - 0.1, b.maxZ + 0.1, 3 * h + 0.4));
  d.building(3, scaffold(new Kit(), b.minX - 0.1, b.maxX + 0.1, b.minZ - 0.1, b.maxZ + 0.1, 3 * h + 1.6));
  badges(d, team, plan.badge.x, plan.badge.y, plan.badge.z, 0.75);
  const dressing = d.done();
  return { root: dressing.root, setLevel: dressing.setLevel };
}

const LOG_TONES = [0x7a5232, 0x6b4a2f, 0x86593a] as const;
const PLANKS = 0x9a6a3c;

/** Square: log courses with crossed corners, or stone with dressed quoins. */
function timberToStoneKeep(team: number): ScriptoriumModel {
  const cx = -0.4;
  const cz = -0.25;
  const w = 2.3;
  const half = w / 2;
  return materialTower(team, {
    h: 1.8,
    box: { minX: cx - half - 0.15, maxX: cx + half + 0.15, minZ: cz - half - 0.15, maxZ: cz + half + 0.15 },
    badge: { x: cx, y: 1.55, z: cz + half + 0.16 },
    storey(k, i, y, mat) {
      if (mat === 'timber') {
        k.box(w - 0.1, 1.8, w - 0.1, 0x5a3b26, cx, y + 0.9, cz);
        for (let row = 0; row < 8; row++) {
          const ly = y + 0.12 + row * 0.22;
          const c = LOG_TONES[row % 3] ?? PLANKS;
          for (const s of [-1, 1]) {
            k.log('x', cx - half - 0.15, cx + half + 0.15, ly, cz + s * half, 0.11, c);
            k.log('z', cz - half - 0.15, cz + half + 0.15, ly + 0.11, cx + s * half, 0.11, c);
          }
        }
      } else {
        k.box(w, 1.8, w, STONE, cx, y + 0.9, cz);
        for (let q = 0.4; q < 1.8; q += 0.4) k.box(w + 0.02, 0.03, w + 0.02, STONE_DARK, cx, y + q, cz);
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            for (let q = 0.2; q < 1.8; q += 0.45)
              k.box(0.28, 0.2, 0.28, STONE_LIGHT, cx + sx * (half - 0.1), y + q, cz + sz * (half - 0.1));
      }
      k.box(
        w + 0.12,
        0.1,
        w + 0.12,
        i === 2 ? team : mat === 'stone' ? STONE_DARK : 0x3e2817,
        cx,
        y + 1.8,
        cz,
      );
      const frame = mat === 'stone' ? STONE_DARK : TIMBER_DARK;
      if (i === 0) door(k, team, cx, cz + half + 0.13, 1.2);
      else {
        k.window(cx, y + 0.95, cz + half + 0.12, 'z+', 0.7, frame);
        k.window(cx + half + 0.12, y + 0.95, cz, 'x+', 0.7, frame);
        k.window(cx - half - 0.12, y + 0.95, cz, 'x-', 0.7, frame);
      }
      if (i === 1) banner(k, team, cx + 0.65, y + 1.55, cz + half + 0.13, 0.3, 0.9);
    },
    roof(k, y) {
      k.cone(1.85, 1.6, SHINGLE, cx, y + 0.8, cz);
      k.cone(0.08, 0.3, GOLD, cx, y + 1.75, cz);
    },
    crown(k, y) {
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) k.box(0.42, 1.5, 0.42, STONE, cx + sx * 0.94, y + 0.75, cz + sz * 0.94);
      for (const s of [-1, 1]) {
        k.box(w, 0.3, 0.4, STONE_LIGHT, cx, y + 1.45, cz + s * 0.94);
        k.box(0.4, 0.3, w, STONE_LIGHT, cx + s * 0.94, y + 1.45, cz);
      }
      k.box(w + 0.1, 0.1, w + 0.1, STONE_DARK, cx, y + 1.65, cz);
      bell(k, cx, y + 1.0, cz);
      k.cone(1.65, 2.8, SLATE, cx, y + 3.1, cz);
      k.add(new CylinderGeometry(0.02, 0.02, 0.6, 4), IRON, [cx, y + 4.75, cz]);
      k.cone(0.09, 0.3, GOLD, cx, y + 5.0, cz);
    },
  });
}

/** Round: upright planks with iron bands, or coursed stone. */
function timberToStoneRound(team: number): ScriptoriumModel {
  const cx = -0.4;
  const cz = -0.3;
  const r = 1.2;
  return materialTower(team, {
    h: 1.75,
    box: { minX: cx - r, maxX: cx + r, minZ: cz - r, maxZ: cz + r },
    badge: { x: cx, y: 1.6, z: cz + r + 0.08 },
    storey(k, i, y, mat) {
      if (mat === 'timber') {
        k.add(new CylinderGeometry(r - 0.02, r, 1.75, 16), PLANKS, [cx, y + 0.875, cz]);
        for (let a = 0; a < 16; a++) {
          const t = (a / 16) * Math.PI * 2 + Math.PI / 16;
          k.box(0.03, 1.75, 0.05, 0x5a3b26, cx + Math.cos(t) * r, y + 0.875, cz + Math.sin(t) * r, [
            0,
            -t,
            0,
          ]);
        }
        for (const q of [0.3, 1.45])
          k.add(new CylinderGeometry(r + 0.03, r + 0.03, 0.06, 16), IRON, [cx, y + q, cz]);
      } else {
        k.add(new CylinderGeometry(r, r + 0.03, 1.75, 16), STONE, [cx, y + 0.875, cz]);
        for (const q of [0.6, 1.2])
          k.add(new CylinderGeometry(r + 0.02, r + 0.02, 0.03, 16), STONE_DARK, [cx, y + q, cz]);
      }
      k.add(
        new CylinderGeometry(r + 0.06, r + 0.06, 0.09, 16),
        i === 2 ? team : mat === 'stone' ? STONE_LIGHT : 0x3e2817,
        [cx, y + 1.75, cz],
      );
      const frame = mat === 'stone' ? STONE_DARK : TIMBER_DARK;
      if (i === 0) door(k, team, cx, cz + r + 0.02, 1.2);
      else {
        k.window(cx, y + 0.95, cz + r + 0.02, 'z+', 0.6, frame);
        k.window(cx - r - 0.02, y + 0.95, cz, 'x-', 0.6, frame);
        k.window(cx + r + 0.02, y + 0.95, cz, 'x+', 0.6, frame);
      }
    },
    roof(k, y) {
      k.add(new CylinderGeometry(0, r + 0.3, 2.0, 16), SHINGLE, [cx, y + 1.0, cz]);
      k.cone(0.07, 0.3, GOLD, cx, y + 2.1, cz);
    },
    crown(k, y) {
      k.add(new CylinderGeometry(r + 0.1, r + 0.1, 0.12, 16), STONE_LIGHT, [cx, y + 0.06, cz]);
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
      // A stair hut with a little cone roof, and the armillary sphere on its stand.
      k.add(new CylinderGeometry(0.4, 0.42, 2.1, 10), STONE_LIGHT, [cx + 0.6, y + 1.05, cz - 0.55]);
      k.add(new CylinderGeometry(0, 0.52, 0.9, 10), SLATE, [cx + 0.6, y + 2.55, cz - 0.55]);
      k.cone(0.05, 0.2, GOLD, cx + 0.6, y + 3.1, cz - 0.55);
      k.add(new CylinderGeometry(0.06, 0.1, 0.9, 6), BRASS, [cx - 0.25, y + 0.55, cz + 0.2]);
      for (const rot of [
        [0, 0, 0],
        [Math.PI / 2, 0, 0],
        [0, Math.PI / 2, 0.4],
      ] as [number, number, number][])
        k.add(new TorusGeometry(0.42, 0.025, 5, 24), BRASS, [cx - 0.25, y + 1.4, cz + 0.2], rot);
      k.cone(0.07, 0.14, GOLD, cx - 0.25, y + 1.4, cz + 0.2, 8);
      banner(k, team, cx, y - 0.05, cz + r + 0.05, 0.4, 1.1);
    },
  });
}

/** Octagon: timber framing with corner posts, or stone with stepped buttresses. */
function timberToStoneOctagon(team: number): ScriptoriumModel {
  const cx = -0.4;
  const cz = -0.3;
  const r = 1.2;
  const oct = (k: Kit, rr: number, hh: number, color: number, y: number): void => {
    k.add(new CylinderGeometry(rr, rr, hh, 8).rotateY(Math.PI / 8), color, [cx, y, cz]);
  };
  const face = r * Math.cos(Math.PI / 8);
  return materialTower(team, {
    h: 1.8,
    box: { minX: cx - r - 0.2, maxX: cx + r + 0.2, minZ: cz - r - 0.02, maxZ: cz + r + 0.15 },
    badge: { x: cx, y: 1.6, z: cz + face + 0.08 },
    storey(k, i, y, mat) {
      if (mat === 'timber') {
        oct(k, r, 1.8, PLASTER, y + 0.9);
        for (let a = 0; a < 8; a++) {
          const t = (a * Math.PI) / 4;
          k.box(0.1, 1.8, 0.1, TIMBER_DARK, cx + Math.cos(t) * r, y + 0.9, cz + Math.sin(t) * r);
        }
        oct(k, r + 0.03, 0.1, TIMBER_DARK, y + 0.05);
        oct(k, r + 0.03, 0.08, TIMBER_DARK, y + 0.95);
      } else {
        oct(k, r, 1.8, STONE, y + 0.9);
        for (let a = 0; a < 4; a++) {
          const t = Math.PI / 4 + (a * Math.PI) / 2;
          const out = r + 0.1 - i * 0.05;
          k.box(
            0.26,
            1.8,
            0.3 - i * 0.05,
            STONE_LIGHT,
            cx + Math.cos(t) * out,
            y + 0.9,
            cz + Math.sin(t) * out,
            [0, -t, 0],
          );
        }
      }
      oct(k, r + 0.04, 0.08, i === 2 ? team : mat === 'stone' ? STONE_DARK : TIMBER_DARK, y + 1.8);
      const frame = mat === 'stone' ? STONE_DARK : TIMBER_DARK;
      if (i === 0) door(k, team, cx, cz + face + 0.02, 1.2);
      else {
        k.window(cx, y + 1.25, cz + face + 0.02, 'z+', 0.6, frame);
        k.window(cx - face - 0.02, y + 1.25, cz, 'x-', 0.6, frame);
        k.window(cx + face + 0.02, y + 1.25, cz, 'x+', 0.6, frame);
      }
    },
    roof(k, y) {
      k.add(new CylinderGeometry(0, r + 0.25, 1.9, 8).rotateY(Math.PI / 8), SHINGLE, [cx, y + 0.95, cz]);
      k.cone(0.07, 0.3, GOLD, cx, y + 2.0, cz);
    },
    crown(k, y) {
      oct(k, r + 0.08, 0.14, STONE_LIGHT, y + 0.07);
      k.add(new CylinderGeometry(0, r + 0.15, 0.6, 8).rotateY(Math.PI / 8), SLATE, [cx, y + 0.45, cz]);
      oct(k, 0.68, 1.3, GLOW, y + 1.35);
      for (let a = 0; a < 8; a++) {
        const t = (a * Math.PI) / 4;
        k.box(0.1, 1.35, 0.1, STONE_LIGHT, cx + Math.cos(t) * 0.7, y + 1.35, cz + Math.sin(t) * 0.7);
      }
      oct(k, 0.82, 0.12, team, y + 2.05);
      k.add(new CylinderGeometry(0, 0.8, 2.8, 8).rotateY(Math.PI / 8), SLATE, [cx, y + 3.5, cz]);
      k.cone(0.07, 0.3, GOLD, cx, y + 5.0, cz, 8);
    },
  });
}

export const SCRIPTORIUM_TOWERS: readonly ScriptoriumVariant[] = [
  {
    id: 'tower-scholars-keep',
    name: "Scholar's Keep",
    description:
      'A square stone keep beside a small entrance hall. Grows a storey at II; at III an open belfry with a bell and a tall slate spire.',
    round: 2,
    build: scholarsKeep,
  },
  {
    id: 'tower-astronomer',
    name: "Astronomer's Tower",
    description:
      'A round stone tower with a stair turret. Grows a storey at II; at III a walled terrace on top with a brass armillary sphere.',
    round: 2,
    build: astronomersTower,
  },
  {
    id: 'tower-jettied',
    name: 'Jettied Timber Tower',
    description:
      'Stone ground floor, timber-framed storeys each jutting out over the one below. At III a glazed lantern on the ridge.',
    round: 2,
    build: jettiedTower,
  },
  {
    id: 'tower-hall-and-tower',
    name: 'Reading Hall & Tower',
    description:
      'A low stone reading hall with a slender tower at its back corner. The tower grows; at III corner pinnacles and a needle spire with a gilded book.',
    round: 2,
    build: hallAndTower,
  },
  {
    id: 'tower-octagon',
    name: 'Octagon Tower',
    description:
      'An eight-sided stone tower with buttresses and a gabled porch. Grows a storey at II; at III a lantern of lit windows and a needle spire.',
    round: 2,
    build: octagonTower,
  },
  {
    id: 'tower-timber-to-stone-keep',
    name: 'Timber to Stone · Keep',
    description:
      'I: a square log tower with a shingle roof. II: rebuilt on a stone ground floor, a log storey added. III: all stone, with an open belfry, a bell and a tall slate spire.',
    round: 3,
    build: timberToStoneKeep,
  },
  {
    id: 'tower-timber-to-stone-round',
    name: 'Timber to Stone · Round',
    description:
      'I: a round tower of upright planks with a shingle cone. II: a stone ground floor under two plank storeys. III: all stone, with a walled terrace and a brass armillary sphere.',
    round: 3,
    build: timberToStoneRound,
  },
  {
    id: 'tower-timber-to-stone-octagon',
    name: 'Timber to Stone · Octagon',
    description:
      'I: an eight-sided timber-framed tower. II: a stone ground floor with buttresses, timber above. III: all stone with buttresses, a lantern of lit windows and a needle spire.',
    round: 3,
    build: timberToStoneOctagon,
  },
];
