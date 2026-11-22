/**
 * Town hall growth: how the hall changes at levels II and III. Each style
 * adds to your chosen hall (fitted to Log Longhall · Carved): a side wing
 * at level II and a tower at level III, both on the yard east of the hall
 * (+x, the side the camera starts on), which the hall's footprint keeps
 * free from the start (`BUILDING_DEFS.townHall`, the "growing room" rect).
 * The styles are drawn on the -x side below and the whole dressing is
 * mirrored onto the east side (`scale.x = -1`), so the numbers read as
 * "outward = more negative". At level I that yard is a staked-out plot;
 * while an upgrade runs, scaffolding stands where the next part goes up.
 * A team board with gold bars under the porch roof shows the level.
 * Round 2 ("Stone Rising") turns hall, wing and lookout to stone as it grows.
 */
import { CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { gableRoof } from './townHalls';
import {
  banner,
  Dressing,
  GLOW,
  GOLD,
  IRON,
  Kit,
  type LevelDressing,
  type LevelStyle,
  LOGS,
  PLASTER,
  plot,
  scaffold,
  SHINGLE,
  SHINGLE_DARK,
  stonePlot,
  SLATE,
  STONE,
  STONE_DARK,
  STONE_LIGHT,
  TIMBER,
  TIMBER_DARK,
  TIMBER_FRESH,
  WINDOW,
} from './levelKit';

/** The wing's walls: its inner side leans on the hall's west wall. */
const WING = { inner: -2.32, outer: -4.4, back: -2.5, front: 1.3 } as const;
const WING_X = (WING.inner + WING.outer) / 2;
const WING_Z = (WING.back + WING.front) / 2;
const WING_D = WING.front - WING.back;
/** The tower stands behind the wing. */
const TOWER = { x: -3.6, z: -3.45, half: 0.85 } as const;
/** Top of the hall's ridge beam (Log Longhall). */
const HALL_RIDGE = 4.66;

/** The bits every style shares: the plot at level I, scaffolds; mirrored east. */
function common(_team: number, d: Dressing, wingH: number, towerH: number): void {
  // three.js flips the face winding for mirrored objects, so this is safe for shading.
  d.root.scale.x = -1;
  d.only(1, plot(new Kit(), -4.25, -2.95, -2.2, 1.0));
  d.building(2, scaffold(new Kit(), -4.6, -2.55, WING.back - 0.15, WING.front + 0.15, wingH));
  const t = TOWER;
  const towerSite = scaffold(
    new Kit(),
    t.x - t.half - 0.1,
    t.x + t.half + 0.05,
    t.z - t.half - 0.05,
    t.z + t.half + 0.1,
    towerH,
  );
  for (let i = 0; i < 6; i++)
    towerSite.stone(0.15, t.x + 0.2 * (i % 3) - 0.2, 0.13 + Math.floor(i / 3) * 0.2, t.z + 0.1);
  d.building(3, towerSite);
}

/** A round team shield on a wall facing -x. */
function westShield(k: Kit, team: number, x: number, y: number, z: number): void {
  k.add(new CylinderGeometry(0.26, 0.26, 0.05, 10), team, [x, y, z], [0, 0, Math.PI / 2]);
  k.box(0.055, 0.5, 0.09, 0xf1ece0, x - 0.01, y, z);
  k.box(0.08, 0.1, 0.1, GOLD, x - 0.03, y, z);
}

/** A door in a wall facing +z, with a team lintel. */
function door(k: Kit, team: number, x: number, z: number, h = 1.1): void {
  k.box(0.62, h, 0.07, 0x2e1e12, x, h / 2 + 0.15, z);
  for (const y of [0.45, h - 0.1]) k.box(0.62, 0.05, 0.09, IRON, x, y, z + 0.01);
  k.box(0.8, 0.12, 0.12, team, x, h + 0.22, z + 0.02);
}

// ---------------------------------------------------------------- styles

/** Log wing with a chimney and shields; a log watchtower with a lit lookout and a long banner. */
function logWingWatchtower(team: number): LevelDressing {
  const d = new Dressing();
  common(team, d, 2.3, 5.4);

  const wing = new Kit();
  wing.box(2.25, 0.2, WING_D + 0.2, 0x6f6a62, WING_X, 0.1, WING_Z);
  const r = 0.11;
  for (let row = 0; row < 6; row++) {
    const y = 0.2 + r + row * 0.2;
    const c = LOGS[row % 3] ?? TIMBER;
    wing.log('z', WING.back - 0.2, WING.front + 0.18, y, WING.outer, r, c);
    for (const z of [WING.back, WING.front]) {
      const yy = y + 0.1;
      if (z === WING.front && yy < 1.3) {
        wing.log('x', WING.outer - 0.15, -3.75, yy, z, r, c);
        wing.log('x', -3.0, WING.inner, yy, z, r, c);
      } else wing.log('x', WING.outer - 0.15, WING.inner, yy, z, r, c);
    }
  }
  wing.gable(2.5, WING_D + 0.6, 1.46, 0.85, SHINGLE, WING_X - 0.05, WING_Z, 'z');
  wing.box(0.16, 0.16, WING_D + 0.65, SHINGLE_DARK, WING_X - 0.05, 2.32, WING_Z);
  door(wing, team, -3.37, WING.front + 0.1);
  wing.window(WING.outer - 0.12, 0.95, -1.4, 'x-');
  for (const dz of [-0.3, 0.3]) wing.box(0.03, 0.5, 0.2, team, WING.outer - 0.16, 0.95, -1.4 + dz * 1.3);
  westShield(wing, team, WING.outer - 0.14, 0.95, 0.35);
  // Fieldstone chimney at the back end, smoke-blackened at the top.
  wing.box(0.42, 2.9, 0.42, STONE, -3.95, 1.45, WING.back + 0.15);
  wing.box(0.5, 0.12, 0.5, 0x4a4540, -3.95, 2.95, WING.back + 0.15);
  d.from(2, wing);

  const tower = new Kit();
  const t = TOWER;
  const h = 4.9;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) tower.cyl(0.12, h, LOGS[0], t.x + sx * 0.75, h / 2, t.z + sz * 0.75);
  // Cross braces on the two outer faces.
  for (const y of [1.1, 2.5]) {
    for (const s of [-1, 1]) {
      tower.box(0.06, 1.75, 0.06, TIMBER_DARK, t.x - 0.75, y + 0.2, t.z, [s * 0.72, 0, 0]);
      tower.box(0.06, 1.75, 0.06, TIMBER_DARK, t.x, y + 0.2, t.z - 0.75, [0, 0, s * 0.72]);
    }
  }
  tower.box(1.85, 0.1, 1.85, TIMBER, t.x, 3.5, t.z);
  // The lookout room: log courses with lit windows.
  for (let row = 0; row < 5; row++) {
    const y = 3.66 + row * 0.2;
    const c = LOGS[row % 3] ?? TIMBER;
    for (const s of [-1, 1]) {
      tower.log('z', t.z - 0.92, t.z + 0.92, y, t.x + s * 0.8, 0.1, c);
      tower.log('x', t.x - 0.92, t.x + 0.92, y + 0.1, t.z + s * 0.8, 0.1, c);
    }
  }
  tower.box(0.5, 0.32, 0.05, GLOW, t.x, 4.2, t.z + 0.86);
  tower.box(0.05, 0.32, 0.5, GLOW, t.x - 0.86, 4.2, t.z);
  tower.cone(1.5, 1.4, SHINGLE, t.x, 5.4, t.z);
  tower.cone(0.12, 0.35, GOLD, t.x, 6.25, t.z);
  banner(tower, team, t.x - 0.93, 3.42, t.z, 0.5, 1.5, -Math.PI / 2);
  d.from(3, tower);
  return d.done();
}

/** Carved stave side-hall with dragon-headed gables; a tiered stave tower with a gold spire; a gilded ridge. */
function jarlSeat(team: number): LevelDressing {
  const d = new Dressing();
  common(team, d, 2.6, 7.2);

  const wing = new Kit();
  const dark = 0x4a3020;
  wing.box(2.25, 0.18, WING_D + 0.2, 0x6f6a62, WING_X, 0.09, WING_Z);
  for (let z = WING.back; z <= WING.front + 0.01; z += 0.19)
    wing.box(0.07, 1.4, 0.18, (Math.round(z * 5.3) & 1) === 1 ? dark : 0x5a3b26, WING.outer, 0.88, z);
  for (const z of [WING.back, WING.front])
    for (let x = WING.outer; x <= WING.inner; x += 0.19) {
      if (z === WING.front && x > -3.75 && x < -3.0) continue;
      wing.box(0.18, 1.4, 0.07, (Math.round(x * 5.3) & 1) === 1 ? dark : 0x5a3b26, x, 0.88, z);
    }
  wing.box(2.2, 0.12, 0.12, team, WING_X, 1.52, WING.front + 0.05);
  wing.gable(2.4, WING_D + 0.5, 1.55, 1.1, SHINGLE_DARK, WING_X - 0.1, WING_Z, 'z');
  // Crossed gable beams ending in team dragon heads, both ends.
  for (const z of [WING.back - 0.3, WING.front + 0.3])
    for (const s of [-1, 1]) {
      wing.box(0.11, 0.95, 0.11, 0x3e2817, WING_X - 0.1 + s * 0.22, 2.85, z, [0, 0, s * 0.6]);
      wing.cone(0.09, 0.32, team, WING_X - 0.1 + s * 0.5, 3.25, z, 5, [0, 0, s * 0.9]);
    }
  // Carved portal: posts with team rings.
  for (const x of [-3.75, -3.0]) {
    wing.cyl(0.08, 1.35, 0x3e2817, x, 0.85, WING.front + 0.12);
    for (const y of [0.5, 1.0]) wing.cyl(0.1, 0.05, team, x, y, WING.front + 0.12);
  }
  door(wing, team, -3.37, WING.front + 0.06, 1.05);
  westShield(wing, team, WING.outer - 0.06, 0.95, -1.5);
  westShield(wing, team, WING.outer - 0.06, 0.95, 0.3);
  d.from(2, wing);

  const tower = new Kit();
  const t = TOWER;
  const tiers = [
    { w: 1.6, h: 2.6, y: 0, roof: 1.25 },
    { w: 1.15, h: 1.5, y: 2.9, roof: 0.95 },
    { w: 0.8, h: 1.1, y: 4.65, roof: 0 },
  ];
  for (const [i, tier] of tiers.entries()) {
    tower.box(tier.w, tier.h, tier.w, i % 2 ? 0x5a3b26 : dark, t.x, tier.y + tier.h / 2, t.z);
    tower.box(tier.w + 0.04, 0.1, tier.w + 0.04, team, t.x, tier.y + tier.h - 0.25, t.z);
    if (tier.roof > 0) {
      tower.cone(tier.roof, 0.55, SHINGLE_DARK, t.x, tier.y + tier.h + 0.15, t.z);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          tower.cone(
            0.07,
            0.3,
            team,
            t.x + sx * tier.roof * 0.68,
            tier.y + tier.h + 0.05,
            t.z + sz * tier.roof * 0.68,
            5,
            [sz * 0.9, 0, -sx * 0.9],
          );
    }
  }
  tower.box(0.3, 0.5, 0.05, GLOW, t.x, 3.6, t.z + 0.6);
  tower.box(0.05, 0.5, 0.3, GLOW, t.x - 0.6, 3.6, t.z);
  tower.cone(0.62, 1.7, SHINGLE_DARK, t.x, 6.6, t.z);
  tower.add(new CylinderGeometry(0.02, 0.02, 0.6, 4), GOLD, [t.x, 7.65, t.z]);
  tower.add(new TorusGeometry(0.12, 0.025, 5, 10), GOLD, [t.x, 7.75, t.z]);
  // The great hall itself gets a gilded ridge.
  tower.box(0.1, 0.05, 6.9, GOLD, 0, HALL_RIDGE + 0.02, 0);
  d.from(3, tower);
  return d.done();
}

/** Fieldstone wing with a slate roof and a stone chimney on the hall; a crenellated stone keep with banners. */
function stoneHold(team: number): LevelDressing {
  const d = new Dressing();
  common(team, d, 2.3, 6.0);

  const wing = new Kit();
  wing.box(2.1, 1.55, WING_D, STONE, WING_X, 0.78, WING_Z);
  for (let y = 0.3; y < 1.55; y += 0.3) wing.box(2.13, 0.03, WING_D + 0.03, STONE_DARK, WING_X, y, WING_Z);
  for (const z of [WING.back, WING.front])
    for (let y = 0.15; y < 1.5; y += 0.45) wing.box(0.3, 0.2, 0.3, STONE_LIGHT, WING.outer + 0.12, y, z);
  wing.gable(2.45, WING_D + 0.4, 1.53, 0.8, SLATE, WING_X - 0.05, WING_Z, 'z');
  wing.window(WING.outer - 0.02, 0.9, -1.5, 'x-', 0.6, STONE_DARK);
  wing.window(WING.outer - 0.02, 0.9, 0.3, 'x-', 0.6, STONE_DARK);
  door(wing, team, -3.37, WING.front + 0.03);
  // A stone chimney through the hall's roof.
  wing.box(0.45, 2.3, 0.45, STONE, -1.1, 3.75, -1.6);
  wing.box(0.55, 0.12, 0.55, STONE_DARK, -1.1, 4.95, -1.6);
  d.from(2, wing);

  const keep = new Kit();
  const t = TOWER;
  const h = 5.1;
  keep.box(1.72, h, 1.72, STONE, t.x, h / 2, t.z);
  for (let y = 0.5; y < h; y += 0.5) keep.box(1.75, 0.03, 1.75, STONE_DARK, t.x, y, t.z);
  keep.box(1.85, 0.14, 1.85, STONE_LIGHT, t.x, h, t.z);
  // Merlons round the top.
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1]) {
      const a = -0.65 + i * 0.43;
      keep.box(0.26, 0.4, 0.2, STONE, t.x + a, h + 0.27, t.z + s * 0.82);
      keep.box(0.2, 0.4, 0.26, STONE, t.x + s * 0.82, h + 0.27, t.z + a);
    }
  keep.cone(0.85, 1.0, SLATE, t.x, h + 0.55, t.z);
  keep.cone(0.08, 0.3, GOLD, t.x, h + 1.2, t.z);
  // Arrow slits and a lit window.
  for (const y of [1.6, 3.0]) {
    keep.box(0.08, 0.5, 0.04, WINDOW, t.x, y, t.z + 0.87);
    keep.box(0.04, 0.5, 0.08, WINDOW, t.x - 0.87, y, t.z);
  }
  keep.box(0.3, 0.45, 0.04, GLOW, t.x, 4.25, t.z + 0.87);
  banner(keep, team, t.x - 0.87, 4.7, t.z, 0.55, 1.6, -Math.PI / 2);
  banner(keep, team, t.x + 0.42, 3.8, t.z + 0.87, 0.45, 1.2);
  d.from(3, keep);
  return d.done();
}

/** An open market wing with team-striped stalls; a timber bell tower with a gilded weathervane. */
function marketHall(team: number): LevelDressing {
  const d = new Dressing();
  common(team, d, 2.4, 6.2);

  const market = new Kit();
  for (const x of [WING.outer, -2.45])
    for (const z of [WING.back, WING_Z, WING.front]) market.cyl(0.08, 2.05, TIMBER_DARK, x, 1.0, z);
  // A lean-to roof down from under the hall's eave.
  const run = 2.25;
  const drop = 0.6;
  market.box(Math.hypot(run, drop) + 0.2, 0.1, WING_D + 0.4, SHINGLE, -3.44, 1.75, WING_Z, [
    0,
    0,
    Math.atan2(drop, run),
  ]);
  // Striped valance along the open side and the front.
  for (let i = 0; i < 13; i++) {
    const z = WING.back - 0.15 + i * 0.32;
    market.box(0.04, 0.22, 0.3, i % 2 ? 0xf1ece0 : team, WING.outer - 0.12, 1.36, z);
  }
  for (let i = 0; i < 7; i++)
    market.box(
      0.3,
      0.22,
      0.04,
      i % 2 ? 0xf1ece0 : team,
      WING.outer + 0.05 + i * 0.32,
      1.55 + i * 0.05,
      WING.front + 0.2,
    );
  // Stalls with wares.
  const wares = [0xc0392b, 0x6a9a3a, 0xe0a030, team];
  for (const [i, z] of [-1.7, -0.5, 0.7].entries()) {
    market.box(0.55, 0.62, 0.95, TIMBER, -3.95, 0.31, z);
    for (let j = 0; j < 4; j++)
      market.box(
        0.17,
        0.12,
        0.17,
        wares[(i + j) % 4] ?? team,
        -4.05 + (j % 2) * 0.22,
        0.68,
        z - 0.25 + j * 0.17,
      );
  }
  for (const z of [-1.1, 0.1]) {
    market.cyl(0.2, 0.5, 0x8a5a34, -2.85, 0.25, z, undefined, 9);
    market.cyl(0.21, 0.04, IRON, -2.85, 0.4, z, undefined, 9);
  }
  market.box(0.4, 0.3, 0.4, TIMBER_FRESH, -2.8, 0.15, 0.85);
  d.from(2, market);

  const belfry = new Kit();
  const t = TOWER;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      belfry.box(0.16, 4.7, 0.16, TIMBER_DARK, t.x + sx * 0.72, 2.35, t.z + sz * 0.72);
  // Plank-clad lower part, open belfry above.
  belfry.box(1.4, 2.3, 1.4, TIMBER, t.x, 1.15, t.z);
  for (let y = 0.3; y < 2.3; y += 0.25) belfry.box(1.43, 0.025, 1.43, TIMBER_DARK, t.x, y, t.z);
  belfry.box(1.6, 0.12, 1.6, TIMBER_DARK, t.x, 3.3, t.z);
  belfry.box(1.6, 0.18, 1.6, team, t.x, 3.12, t.z);
  for (const s of [-1, 1]) {
    belfry.box(0.06, 1.3, 0.06, TIMBER_DARK, t.x - 0.72, 2.6, t.z + s * 0.35, [s * 0.5, 0, 0]);
    belfry.box(0.06, 1.3, 0.06, TIMBER_DARK, t.x + s * 0.35, 2.6, t.z + 0.72, [0, 0, s * 0.5]);
  }
  belfry.box(1.3, 0.08, 0.08, TIMBER_DARK, t.x, 4.45, t.z);
  belfry.add(new CylinderGeometry(0.16, 0.3, 0.45, 10), 0xb08d3a, [t.x, 4.1, t.z]);
  belfry.add(new CylinderGeometry(0.31, 0.31, 0.05, 10), 0x8a6a2a, [t.x, 3.88, t.z]);
  belfry.cone(1.25, 1.5, SHINGLE, t.x, 5.45, t.z);
  // Weathervane: a gilded arrow on a rod.
  belfry.add(new CylinderGeometry(0.02, 0.02, 0.8, 4), IRON, [t.x, 6.5, t.z]);
  belfry.box(0.6, 0.05, 0.05, GOLD, t.x, 6.7, t.z);
  belfry.cone(0.08, 0.18, GOLD, t.x + 0.36, 6.7, t.z, 4, [0, 0, -Math.PI / 2]);
  belfry.box(0.05, 0.16, 0.14, GOLD, t.x - 0.28, 6.72, t.z);
  d.from(3, belfry);
  return d.done();
}

/** A stone and timber-framed two-storey wing; a round stone tower with a team band and a tall cone roof. */
function roundTowerHall(team: number): LevelDressing {
  const d = new Dressing();
  common(team, d, 2.3, 6.4);

  const wing = new Kit();
  wing.box(2.1, 0.95, WING_D, STONE, WING_X, 0.47, WING_Z);
  for (let y = 0.3; y < 0.95; y += 0.3) wing.box(2.12, 0.03, WING_D + 0.02, STONE_DARK, WING_X, y, WING_Z);
  // Jettied upper floor: plaster between dark beams.
  const ux = WING_X - 0.06;
  wing.box(2.3, 0.9, WING_D + 0.2, PLASTER, ux, 1.4, WING_Z);
  wing.box(2.34, 0.08, WING_D + 0.24, TIMBER_DARK, ux, 0.99, WING_Z);
  wing.box(2.34, 0.08, WING_D + 0.24, TIMBER_DARK, ux, 1.84, WING_Z);
  const ox = ux - 1.16;
  for (let z = WING.back - 0.1; z <= WING.front + 0.11; z += 0.63)
    wing.box(0.05, 0.9, 0.09, TIMBER_DARK, ox, 1.4, z);
  for (let z = WING.back + 0.2; z < WING.front; z += 1.26)
    wing.box(0.05, 1.05, 0.08, TIMBER_DARK, ox, 1.4, z + 0.3, [0.62, 0, 0]);
  wing.window(ox - 0.01, 1.42, -1.6, 'x-', 0.45);
  wing.window(ox - 0.01, 1.42, 0.3, 'x-', 0.45);
  for (const z of [-1.6, 0.3]) wing.box(0.05, 0.1, 0.5, team, ox - 0.03, 1.12, z);
  wing.gable(2.6, WING_D + 0.6, 1.85, 0.7, SHINGLE, ux, WING_Z, 'z');
  door(wing, team, -3.37, WING.front + 0.03, 0.85);
  d.from(2, wing);

  const tower = new Kit();
  const t = TOWER;
  const h = 5.0;
  tower.add(new CylinderGeometry(0.82, 0.9, h, 14), STONE, [t.x, h / 2, t.z]);
  for (const y of [1.8, 3.6])
    tower.add(new CylinderGeometry(0.88, 0.88, 0.08, 14), STONE_DARK, [t.x, y, t.z]);
  tower.add(new CylinderGeometry(0.85, 0.85, 0.3, 14), team, [t.x, 4.6, t.z]);
  tower.add(new CylinderGeometry(0.86, 0.86, 0.05, 14), GOLD, [t.x, 4.43, t.z]);
  tower.window(t.x, 2.6, t.z + 0.82, 'z+', 0.55, STONE_DARK);
  tower.window(t.x - 0.82, 2.6, t.z, 'x-', 0.55, STONE_DARK);
  tower.window(t.x - 0.6, 3.9, t.z + 0.57, 'z+', 0.4, STONE_DARK);
  tower.add(new CylinderGeometry(0, 1.12, 1.9, 14), SHINGLE, [t.x, h + 0.95, t.z]);
  tower.cone(0.08, 0.35, GOLD, t.x, h + 2.0, t.z);
  d.from(3, tower);
  return d.done();
}

// ---------------------------------------------------------------- round 2: stone rising

/**
 * The hall and its wing turn to stone as they grow (user: "more stone
 * built over time"): a fieldstone skirt round the hall and a wing on a
 * stone ground floor at II; a stone wing, a taller skirt and a stone
 * chimney at III. A timber lookout stands from II and is rebuilt in stone
 * at III (the `tower` each style brings). No timber lies about: the plot
 * holds stone.
 */
function stoneRising(
  team: number,
  tower: (k: Kit) => void,
  towerH: number,
  extra?: (d: Dressing, team: number) => void,
): LevelDressing {
  const d = new Dressing();
  d.root.scale.x = -1; // drawn on -x, shown east (see the file header)
  const t = TOWER;
  const towerSite = (h: number): Kit =>
    scaffold(new Kit(), t.x - t.half - 0.1, t.x + t.half + 0.05, t.z - t.half - 0.05, t.z + t.half + 0.1, h);
  d.only(1, stonePlot(new Kit(), -4.25, -2.95, -2.2, 1.0));

  // II and III, still all timber: a log wing with a porch, a better hall front.
  d.building(2, scaffold(new Kit(), -4.6, -2.55, WING.back - 0.15, WING.front + 0.15, 2.3));
  const logs = logWing(new Kit(), team);
  wingPorch(logs, team, false, WING.front + 0.07);
  d.when((l) => l === 2 || l === 3, logs);
  d.only(2, hallFront(new Kit(), team, 2));
  d.only(3, hallFront(new Kit(), team, 3));
  // III: the first lookout, a timber frame on log stumps.
  d.building(3, towerSite(4.6));
  d.only(3, lookout(new Kit(), team, false));

  // IV: stone begins. A stone skirt, the wing on a stone ground floor, the lookout on stone pads.
  d.building(4, scaffold(new Kit(), -4.6, -2.55, WING.back - 0.15, WING.front + 0.15, 2.4));
  d.only(4, hallSkirt(new Kit(), 0.8));
  d.from(4, hallFront(new Kit(), team, 4));
  const wing2 = new Kit();
  wing2.box(2.12, 0.95, WING_D, STONE, WING_X, 0.47, WING_Z);
  for (let y = 0.32; y < 0.95; y += 0.32) wing2.box(2.14, 0.03, WING_D + 0.02, STONE_DARK, WING_X, y, WING_Z);
  for (let row = 0; row < 3; row++) {
    const y = 1.06 + row * 0.2;
    const c = LOGS[row % 3] ?? TIMBER;
    wing2.log('z', WING.back - 0.18, WING.front + 0.16, y, WING.outer + 0.02, 0.1, c);
    for (const z of [WING.back, WING.front])
      wing2.log('x', WING.outer - 0.12, WING.inner, y + 0.1, z, 0.1, c);
  }
  wing2.gable(2.5, WING_D + 0.6, 1.62, 0.8, SHINGLE, WING_X - 0.05, WING_Z, 'z');
  wing2.window(WING.outer - 0.03, 0.62, -1.4, 'x-', 0.42, STONE_DARK);
  westShield(wing2, team, WING.outer - 0.06, 1.3, 0.35);
  door(wing2, team, -3.37, WING.front + 0.03, 0.85);
  wingPorch(wing2, team, true, WING.front + 0.03);
  d.only(4, wing2);
  d.only(4, lookout(new Kit(), team, true));

  // V: the wing all in stone, a slate roof, a stone chimney through the hall; the tower.
  d.building(5, towerSite(towerH));
  d.from(5, hallSkirt(new Kit(), 1.0));
  const wing3 = new Kit();
  wing3.box(2.12, 1.62, WING_D, STONE, WING_X, 0.81, WING_Z);
  for (let y = 0.32; y < 1.62; y += 0.32) wing3.box(2.14, 0.03, WING_D + 0.02, STONE_DARK, WING_X, y, WING_Z);
  for (const z of [WING.back, WING.front])
    for (let y = 0.16; y < 1.6; y += 0.4) wing3.box(0.3, 0.2, 0.3, STONE_LIGHT, WING.outer + 0.12, y, z);
  wing3.gable(2.5, WING_D + 0.5, 1.6, 0.8, SLATE, WING_X - 0.05, WING_Z, 'z');
  wing3.window(WING.outer - 0.03, 0.9, -1.5, 'x-', 0.62, STONE_DARK);
  wing3.window(WING.outer - 0.03, 0.9, 0.3, 'x-', 0.62, STONE_DARK);
  banner(wing3, team, WING.outer - 0.06, 1.5, -0.6, 0.4, 0.9, -Math.PI / 2);
  door(wing3, team, -3.37, WING.front + 0.03);
  wingPorch(wing3, team, true, WING.front + 0.03);
  wing3.box(0.45, 2.3, 0.45, STONE, -1.1, 3.75, -1.6);
  wing3.box(0.55, 0.12, 0.55, STONE_DARK, -1.1, 4.95, -1.6);
  d.from(5, wing3);

  const towerKit = new Kit();
  tower(towerKit);
  banner(towerKit, team, t.x - 0.88, 3.3, t.z, 0.45, 1.2, -Math.PI / 2);
  d.from(5, towerKit);
  extra?.(d, team);
  return d.done();
}

/** The log wing, all timber: log courses, a shingle roof, a fieldstone chimney, a shield. */
function logWing(wing: Kit, team: number): Kit {
  wing.box(2.25, 0.2, WING_D + 0.2, 0x6f6a62, WING_X, 0.1, WING_Z);
  const r = 0.11;
  for (let row = 0; row < 6; row++) {
    const y = 0.2 + r + row * 0.2;
    const c = LOGS[row % 3] ?? TIMBER;
    wing.log('z', WING.back - 0.2, WING.front + 0.18, y, WING.outer, r, c);
    for (const z of [WING.back, WING.front]) {
      const yy = y + 0.1;
      if (z === WING.front && yy < 1.3) {
        wing.log('x', WING.outer - 0.15, -3.75, yy, z, r, c);
        wing.log('x', -3.0, WING.inner, yy, z, r, c);
      } else wing.log('x', WING.outer - 0.15, WING.inner, yy, z, r, c);
    }
  }
  wing.gable(2.5, WING_D + 0.6, 1.46, 0.85, SHINGLE, WING_X - 0.05, WING_Z, 'z');
  wing.box(0.16, 0.16, WING_D + 0.65, SHINGLE_DARK, WING_X - 0.05, 2.32, WING_Z);
  door(wing, team, -3.37, WING.front + 0.1);
  wing.window(WING.outer - 0.12, 0.95, -1.4, 'x-');
  westShield(wing, team, WING.outer - 0.14, 0.95, 0.35);
  wing.box(0.42, 2.9, 0.42, STONE, -3.95, 1.45, WING.back + 0.15);
  wing.box(0.5, 0.12, 0.5, 0x4a4540, -3.95, 2.95, WING.back + 0.15);
  return wing;
}

/**
 * The wing's front (user: "improve the front of each house"): a little
 * roofed hood over the door on brackets (kept above head height, so the
 * wing's footprint stays as it is), a step, a lantern by the door, and a
 * lit window with a flower box. `face` is the front wall's z.
 */
function wingPorch(k: Kit, team: number, stone: boolean, face: number): void {
  const x = -3.37;
  for (const s of [-1, 1]) k.box(0.06, 0.4, 0.06, TIMBER_DARK, x + s * 0.42, 1.38, face + 0.1, [0.7, 0, 0]);
  k.gable(1.15, 0.62, 1.55, 0.3, stone ? SLATE : SHINGLE, x, face + 0.26, 'z');
  k.box(0.98, 0.08, 0.2, stone ? STONE_LIGHT : TIMBER, x, 0.04, face + 0.1);
  k.box(0.1, 0.13, 0.1, GLOW, x + 0.5, 1.05, face + 0.07);
  k.box(0.14, 0.04, 0.14, IRON, x + 0.5, 1.14, face + 0.07);
  // A window between the door and the hall, with a flower box under it.
  k.window(-2.78, 0.95, face, 'z+', 0.45, stone ? STONE_DARK : TIMBER_DARK);
  k.box(0.42, 0.1, 0.12, TIMBER_DARK, -2.78, 0.66, face + 0.07);
  for (const [i, c] of [0xe0413a, 0xf3c53e, team, 0xf08cb4].entries())
    k.box(0.07, 0.07, 0.07, c, -2.92 + i * 0.09, 0.74, face + 0.07);
}

/**
 * The hall's own front, better with each level (on the porch's footprint,
 * which reaches 4.7 m out). II: a plank step and two lantern posts. III: a
 * wider deck and flower tubs flanking the porch. IV and V: stone steps and
 * stone lantern pillars with team bands.
 */
function hallFront(k: Kit, team: number, level: number): Kit {
  const z = 4.15;
  if (level <= 3) {
    k.box(level === 3 ? 2.3 : 1.7, 0.09, 0.5, TIMBER, 0, 0.045, z + 0.25);
    if (level === 3)
      for (let x = -1.05; x <= 1.06; x += 0.35) k.box(0.02, 0.095, 0.5, TIMBER_DARK, x, 0.05, z + 0.25);
    for (const s of [-1, 1]) {
      k.cyl(0.05, 1.35, TIMBER_DARK, s * 1.3, 0.67, z + 0.4);
      k.box(0.36, 0.05, 0.05, TIMBER_DARK, s * 1.18, 1.32, z + 0.4);
      k.box(0.12, 0.16, 0.12, GLOW, s * 1.05, 1.18, z + 0.4);
      k.box(0.15, 0.04, 0.15, IRON, s * 1.05, 1.28, z + 0.4);
    }
    if (level === 3)
      for (const s of [-1, 1]) {
        k.cyl(0.17, 0.26, 0x8a5a34, s * 1.3, 0.13, 3.8, undefined, 9);
        for (const [i, c] of [0xe0413a, 0xf3c53e, 0xf08cb4].entries())
          k.box(0.08, 0.08, 0.08, c, s * 1.3 + (i - 1) * 0.08, 0.3, 3.8 + ((i % 2) - 0.5) * 0.06);
      }
    return k;
  }
  k.box(2.4, 0.12, 0.5, STONE_LIGHT, 0, 0.06, z + 0.3);
  k.box(1.8, 0.12, 0.3, STONE, 0, 0.17, z + 0.18);
  for (const s of [-1, 1]) {
    k.box(0.26, 1.2, 0.26, STONE, s * 1.3, 0.6, z + 0.4);
    k.box(0.32, 0.08, 0.32, STONE_LIGHT, s * 1.3, 1.24, z + 0.4);
    k.box(0.28, 0.1, 0.28, team, s * 1.3, 0.9, z + 0.4);
    k.box(0.14, 0.18, 0.14, GLOW, s * 1.3, 1.38, z + 0.4);
    k.cone(0.15, 0.16, IRON, s * 1.3, 1.55, z + 0.4);
  }
  return k;
}

/** The first lookout: a timber frame with a railed deck, on log stumps (`stone`: on stone pads). */
function lookout(look: Kit, team: number, stone: boolean): Kit {
  const t = TOWER;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      if (stone) look.box(0.32, 0.3, 0.32, STONE, t.x + sx * 0.62, 0.15, t.z + sz * 0.62);
      else look.cyl(0.16, 0.3, LOGS[2], t.x + sx * 0.62, 0.15, t.z + sz * 0.62);
      look.cyl(0.1, 3.5, LOGS[1], t.x + sx * 0.62, 2.0, t.z + sz * 0.62);
    }
  for (const s of [-1, 1]) {
    look.box(0.06, 1.7, 0.06, TIMBER_DARK, t.x - 0.62, 1.55, t.z, [s * 0.62, 0, 0]);
    look.box(0.06, 1.7, 0.06, TIMBER_DARK, t.x, 1.55, t.z - 0.62, [0, 0, s * 0.62]);
  }
  look.box(1.6, 0.1, 1.6, TIMBER, t.x, 2.75, t.z);
  for (const s of [-1, 1]) {
    look.box(1.6, 0.55, 0.06, TIMBER, t.x, 3.05, t.z + s * 0.78);
    look.box(0.06, 0.55, 1.6, TIMBER, t.x + s * 0.78, 3.05, t.z);
  }
  look.box(1.66, 0.1, 0.08, team, t.x, 3.25, t.z + 0.8);
  look.cone(1.3, 1.1, SHINGLE, t.x, 4.25, t.z);
  look.box(0.14, 0.14, 0.14, GLOW, t.x, 3.0, t.z);
  for (let y = 0.4; y < 2.7; y += 0.3) look.box(0.3, 0.03, 0.03, TIMBER, t.x + 0.3, y, t.z + 0.72);
  for (const dx of [0.15, 0.45]) look.box(0.04, 2.6, 0.04, TIMBER, t.x + dx, 1.35, t.z + 0.72);
  banner(look, team, t.x - 0.82, 3.2, t.z, 0.4, 1.0, -Math.PI / 2);
  return look;
}

/** A fieldstone skirt round the hall's log walls, `h` m high, open at the door. */
function hallSkirt(k: Kit, h: number): Kit {
  const sx = 2.4;
  const sz = 3.2;
  const side = sx - 0.62;
  for (const s of [-1, 1]) k.box(0.16, h, 2 * sz + 0.16, STONE, s * sx, h / 2, 0);
  k.box(2 * sx, h, 0.16, STONE, 0, h / 2, -sz);
  for (const s of [-1, 1]) k.box(side, h, 0.16, STONE, s * (0.62 + side / 2), h / 2, sz);
  // A dressed coping and darker courses.
  for (const s of [-1, 1]) k.box(0.22, 0.06, 2 * sz + 0.22, STONE_LIGHT, s * sx, h + 0.03, 0);
  k.box(2 * sx + 0.22, 0.06, 0.22, STONE_LIGHT, 0, h + 0.03, -sz);
  for (const s of [-1, 1]) k.box(side, 0.06, 0.22, STONE_LIGHT, s * (0.62 + side / 2), h + 0.03, sz);
  for (let y = 0.3; y < h; y += 0.3) {
    for (const s of [-1, 1]) k.box(0.17, 0.025, 2 * sz + 0.17, STONE_DARK, s * sx, y, 0);
    k.box(2 * sx + 0.17, 0.025, 0.17, STONE_DARK, 0, y, -sz);
  }
  return k;
}

/** III: a stone tower with a timber lookout room on top, jutting out on beams. */
function stoneWatchtower(k: Kit): void {
  const t = TOWER;
  k.box(1.6, 3.4, 1.6, STONE, t.x, 1.7, t.z);
  for (let y = 0.45; y < 3.4; y += 0.45) k.box(1.63, 0.03, 1.63, STONE_DARK, t.x, y, t.z);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      for (let y = 0.2; y < 3.4; y += 0.5)
        k.box(0.3, 0.22, 0.3, STONE_LIGHT, t.x + sx * 0.7, y, t.z + sz * 0.7);
  k.box(0.08, 0.45, 0.04, WINDOW, t.x, 1.8, t.z + 0.81);
  k.box(0.04, 0.45, 0.08, WINDOW, t.x - 0.81, 1.8, t.z);
  // Beams out, then the lookout room overhanging all round.
  for (const s of [-1, 1]) {
    k.box(2.1, 0.12, 0.12, TIMBER_DARK, t.x, 3.45, t.z + s * 0.5);
    k.box(0.12, 0.12, 2.1, TIMBER_DARK, t.x + s * 0.5, 3.45, t.z);
  }
  k.box(2.05, 0.1, 2.05, TIMBER, t.x, 3.55, t.z);
  for (const s of [-1, 1]) {
    k.box(2.0, 0.9, 0.07, TIMBER, t.x, 4.05, t.z + s * 0.98);
    k.box(0.07, 0.9, 2.0, TIMBER, t.x + s * 0.98, 4.05, t.z);
    for (let a = -0.75; a <= 0.76; a += 0.5) {
      k.box(0.06, 0.9, 0.03, TIMBER_DARK, t.x + a, 4.05, t.z + s * 1.02);
      k.box(0.03, 0.9, 0.06, TIMBER_DARK, t.x + s * 1.02, 4.05, t.z + a);
    }
  }
  k.box(0.6, 0.25, 0.05, GLOW, t.x, 4.25, t.z + 1.03);
  k.box(0.05, 0.25, 0.6, GLOW, t.x - 1.03, 4.25, t.z);
  k.cone(1.65, 1.4, SHINGLE, t.x, 5.2, t.z);
  k.cone(0.1, 0.35, GOLD, t.x, 6.05, t.z);
}

/** III: a stone keep, crenellated, with a little roofed timber lookout standing on top. */
function stoneKeepLookout(k: Kit): void {
  const t = TOWER;
  const h = 4.3;
  k.box(1.72, h, 1.72, STONE, t.x, h / 2, t.z);
  for (let y = 0.5; y < h; y += 0.5) k.box(1.75, 0.03, 1.75, STONE_DARK, t.x, y, t.z);
  k.box(1.86, 0.14, 1.86, STONE_LIGHT, t.x, h, t.z);
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1]) {
      const a = -0.65 + i * 0.43;
      k.box(0.26, 0.38, 0.2, STONE, t.x + a, h + 0.26, t.z + s * 0.83);
      k.box(0.2, 0.38, 0.26, STONE, t.x + s * 0.83, h + 0.26, t.z + a);
    }
  for (const y of [1.5, 2.8]) {
    k.box(0.08, 0.5, 0.04, WINDOW, t.x, y, t.z + 0.87);
    k.box(0.04, 0.5, 0.08, WINDOW, t.x - 0.87, y, t.z);
  }
  // The timber lookout on the roof.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) k.box(0.1, 1.0, 0.1, TIMBER_DARK, t.x + sx * 0.4, h + 0.6, t.z + sz * 0.4);
  k.box(0.85, 0.35, 0.85, TIMBER, t.x, h + 0.3, t.z);
  k.box(0.5, 0.2, 0.05, GLOW, t.x, h + 0.8, t.z + 0.42);
  k.cone(0.85, 0.9, SHINGLE, t.x, h + 1.55, t.z);
  k.cone(0.08, 0.3, GOLD, t.x, h + 2.1, t.z);
}

/** III: a round stone tower with a timber gallery round its top and a tall cone roof. */
function roundStoneLookout(k: Kit): void {
  const t = TOWER;
  const h = 3.9;
  k.add(new CylinderGeometry(0.8, 0.9, h, 14), STONE, [t.x, h / 2, t.z]);
  for (const y of [1.3, 2.6]) k.add(new CylinderGeometry(0.87, 0.87, 0.07, 14), STONE_DARK, [t.x, y, t.z]);
  k.window(t.x, 2.0, t.z + 0.82, 'z+', 0.5, STONE_DARK);
  k.window(t.x - 0.82, 2.0, t.z, 'x-', 0.5, STONE_DARK);
  // The gallery: a deck, posts and a rail round a small stone room.
  k.add(new CylinderGeometry(1.15, 1.15, 0.1, 14), TIMBER, [t.x, h + 0.05, t.z]);
  for (let a = 0; a < 10; a++) {
    const ang = (a / 10) * Math.PI * 2;
    k.box(0.07, 0.95, 0.07, TIMBER_DARK, t.x + Math.cos(ang) * 1.08, h + 0.55, t.z + Math.sin(ang) * 1.08);
  }
  k.add(new TorusGeometry(1.08, 0.035, 4, 20), TIMBER_DARK, [t.x, h + 0.55, t.z], [Math.PI / 2, 0, 0]);
  k.add(new CylinderGeometry(0.6, 0.6, 0.9, 12), STONE_LIGHT, [t.x, h + 0.5, t.z]);
  k.box(0.14, 0.14, 0.14, GLOW, t.x + 0.55, h + 0.6, t.z + 0.3);
  k.add(new CylinderGeometry(0, 1.3, 1.9, 14), SHINGLE, [t.x, h + 1.95, t.z]);
  k.cone(0.08, 0.35, GOLD, t.x, h + 3.05, t.z);
}

// ---------------------------------------------------------------- round 3: roofs and heraldry that evolve

/*
 * Round 3 (user on Stone Rising · Watchtower: "I love this one, but more
 * changes with the roof, the shields and stuff; look at how houses really
 * evolved over the years"). Researched in docs/plans/town-hall-evolution-
 * research.md: roofs went thatch → shingle → clay tile or stone slate;
 * smoke went out a roof hole, then a louvre on the ridge, then a chimney;
 * heraldry went round shields on the wall → a painted gable board or a
 * shield row → banners → a carved stone arms panel. Each option keeps your
 * wing and watchtower (Stone Rising) and changes the hall's roof, its
 * smoke outlet and its shields at every level, along one of three real
 * paths: Norse to Norman, the English manor, and the Hanseatic town hall.
 */

/** The Log Longhall's roof (townHalls.ts): eaves, rise, half-span and length, and its front wall. */
const ROOF = { base: 2.11, rise: 2.58, half: 2.95, length: 6.9 } as const;
const FRONT = 3.06;
const THATCH_GOLD = 0xc9a24e;
const THATCH_DARK = 0x9a7a38;
const TILE_RED = 0xa8452e;
const TILE_DARK = 0x7a3020;

type Covering = 'thatch' | 'shingle' | 'tile' | 'slate' | 'darkTile';

const COVER: Record<Covering, { color: number; line: number }> = {
  thatch: { color: THATCH_GOLD, line: THATCH_DARK },
  shingle: { color: SHINGLE, line: SHINGLE_DARK },
  tile: { color: TILE_RED, line: TILE_DARK },
  darkTile: { color: 0x6a3a2a, line: 0x4a2618 },
  slate: { color: SLATE, line: 0x3e464e },
};

/** A new roof over the hall's own (a little bigger so it covers it), with courses down each slope. */
function hallRoof(k: Kit, cover: Covering): Kit {
  const { color, line } = COVER[cover];
  // A touch steeper than the hall's own roof, so its thick shingle slabs stay hidden underneath.
  const rise = ROOF.rise + (cover === 'thatch' ? 0.2 : 0.14);
  k.gable(ROOF.half * 2 + 0.12, ROOF.length, ROOF.base, rise, color, 0, 0, 'z');
  const courses = cover === 'thatch' ? 4 : cover === 'shingle' ? 0 : 6;
  for (let i = 1; i <= courses; i++) {
    const t = i / (courses + 1);
    for (const s of [-1, 1])
      k.box(
        0.05,
        0.05,
        ROOF.length + 0.02,
        line,
        s * (ROOF.half + 0.06) * (1 - t),
        ROOF.base + rise * t + 0.04,
        0,
      );
  }
  // A ridge cap: thatch rolls over thick; tile and slate get a crest.
  const ridge = ROOF.base + rise;
  if (cover === 'thatch') k.box(0.5, 0.22, ROOF.length + 0.1, line, 0, ridge - 0.02, 0);
  else k.box(0.2, 0.14, ROOF.length + 0.06, line, 0, ridge, 0);
  return k;
}

/** The wing's roof at a level, re-covered to match the hall (the wing keeps its walls). */
function wingRoof(k: Kit, cover: Covering, level: number): Kit {
  const { color } = COVER[cover];
  // Eaves kept above head height (the footprint check), a hair above the wing's own roof.
  if (level <= 3) k.gable(2.52, WING_D + 0.66, 1.52, 0.86, color, WING_X - 0.05, WING_Z, 'z');
  else k.gable(2.58, WING_D + 0.6, 1.58, 0.86, color, WING_X - 0.05, WING_Z, 'z');
  return k;
}

/** A smoke hole on the ridge: a dark gap under a little raised cap. */
function smokeHole(k: Kit): void {
  const y = ROOF.base + ROOF.rise;
  k.box(0.5, 0.06, 0.5, 0x2a1d12, 0, y + 0.02, 0.8);
  for (const s of [-1, 1]) k.box(0.06, 0.22, 0.06, TIMBER_DARK, s * 0.28, y + 0.12, 0.8);
  k.box(0.7, 0.05, 0.6, THATCH_DARK, 0, y + 0.25, 0.8);
}

/** A louvre on the ridge: a slatted little turret over the hearth, a cap, and a weathervane if asked. */
function louvre(k: Kit, cap: number, vane: boolean): void {
  const y = ROOF.base + ROOF.rise;
  k.box(0.6, 0.5, 0.6, TIMBER, 0, y + 0.25, 0.8);
  for (let i = 0; i < 3; i++)
    for (const s of [-1, 1]) {
      k.box(0.62, 0.04, 0.06, TIMBER_DARK, 0, y + 0.12 + i * 0.13, 0.8 + s * 0.31, [s * 0.5, 0, 0]);
      k.box(0.06, 0.04, 0.62, TIMBER_DARK, s * 0.31, y + 0.12 + i * 0.13, 0.8, [0, 0, s * 0.5]);
    }
  k.cone(0.55, 0.5, cap, 0, y + 0.75, 0.8);
  if (vane) {
    k.cyl(0.02, 0.6, IRON, 0, y + 1.25, 0.8, undefined, 4);
    k.box(0.4, 0.14, 0.02, GOLD, 0.12, y + 1.45, 0.8);
    k.cone(0.04, 0.12, GOLD, 0, y + 1.6, 0.8, 4);
  }
}

/** A chimney stack through the roof's slope at (x, z), up to `top`. */
function stack(k: Kit, x: number, z: number, top: number, color = STONE): void {
  k.box(0.5, top - 2.6, 0.5, color, x, (top + 2.6) / 2, z);
  for (let y = 2.9; y < top; y += 0.3) k.box(0.52, 0.025, 0.52, STONE_DARK, x, y, z);
  k.box(0.6, 0.12, 0.6, STONE_DARK, x, top + 0.06, z);
  k.cyl(0.08, 0.2, 0x8a5a34, x - 0.1, top + 0.2, z, undefined, 6);
  k.cyl(0.08, 0.2, 0x8a5a34, x + 0.1, top + 0.2, z, undefined, 6);
  k.smoke(x, top + 0.3, z);
}

/** Shields on the hall's front wall either side of the porch, facing +z. */
function frontShields(k: Kit, team: number, kind: 'round' | 'kite' | 'heater', n: number): void {
  const xs = n >= 4 ? [-2.0, -1.5, 1.5, 2.0] : n === 2 ? [-1.65, 1.65] : [-1.75, 0, 1.75].slice(0, n);
  xs.forEach((x, i) => {
    const y = 1.45;
    const c = i % 2 ? 0xf1ece0 : team;
    const trim = i % 2 ? team : 0xf1ece0;
    if (kind === 'round') {
      k.add(new CylinderGeometry(0.24, 0.24, 0.05, 12), c, [x, y, FRONT], [Math.PI / 2, 0, 0]);
      k.add(new TorusGeometry(0.24, 0.02, 4, 14), TIMBER_DARK, [x, y, FRONT + 0.02]);
      k.add(new CylinderGeometry(0.07, 0.07, 0.07, 8), IRON, [x, y, FRONT + 0.03], [Math.PI / 2, 0, 0]);
      return;
    }
    const long = kind === 'kite';
    const w = long ? 0.34 : 0.4;
    const top = long ? 0.3 : 0.3;
    k.box(w, top, 0.05, c, x, y + 0.08, FRONT);
    k.add(
      new CylinderGeometry(0, w / 2, long ? 0.5 : 0.28, 3),
      c,
      [x, y - (long ? 0.32 : 0.21), FRONT],
      [0, 0, Math.PI],
    );
    // A charge: a cross (kite) or a chevron (heater).
    if (long) {
      k.box(0.05, 0.6, 0.06, trim, x, y - 0.05, FRONT + 0.01);
      k.box(w * 0.85, 0.05, 0.06, trim, x, y + 0.1, FRONT + 0.01);
    } else {
      k.box(0.05, 0.26, 0.06, GOLD, x - 0.08, y - 0.02, FRONT + 0.01, [0, 0, -0.7]);
      k.box(0.05, 0.26, 0.06, GOLD, x + 0.08, y - 0.02, FRONT + 0.01, [0, 0, 0.7]);
    }
  });
}

/** A painted board on the front gable: a chevron (or zig-zag trim) in the team color. */
function gableBoard(k: Kit, team: number, zigzag: boolean): void {
  const y = ROOF.base + 0.9;
  k.box(1.6, 0.9, 0.05, zigzag ? 0xa83a2a : 0xece2c8, 0, y, FRONT + 0.04);
  if (zigzag)
    for (let i = 0; i < 7; i++)
      k.box(0.18, 0.18, 0.06, 0xf1ece0, -0.66 + i * 0.22, y - 0.38, FRONT + 0.05, [0, 0, Math.PI / 4]);
  else {
    k.box(0.12, 0.9, 0.06, team, -0.28, y, FRONT + 0.06, [0, 0, -0.75]);
    k.box(0.12, 0.9, 0.06, team, 0.28, y, FRONT + 0.06, [0, 0, 0.75]);
  }
}

/** A carved stone arms panel over the porch: a framed heater shield with a gold charge and a crest. */
function armsPanel(k: Kit, team: number, y = ROOF.base + 0.8): void {
  k.box(1.0, 1.1, 0.12, STONE_LIGHT, 0, y, FRONT + 0.05);
  k.box(1.1, 0.1, 0.16, STONE, 0, y + 0.6, FRONT + 0.06);
  k.box(0.5, 0.4, 0.06, team, 0, y + 0.05, FRONT + 0.13);
  k.add(new CylinderGeometry(0, 0.25, 0.32, 3), team, [0, y - 0.3, FRONT + 0.13], [0, 0, Math.PI]);
  k.box(0.08, 0.5, 0.07, GOLD, 0, y - 0.05, FRONT + 0.15);
  k.box(0.36, 0.08, 0.07, GOLD, 0, y + 0.08, FRONT + 0.15);
  k.cone(0.12, 0.2, GOLD, 0, y + 0.42, FRONT + 0.12, 6);
}

/** Carved dragon heads rising from the ridge ends (Norse). */
function dragonHeads(k: Kit, team: number): void {
  const y = ROOF.base + ROOF.rise;
  for (const s of [-1, 1]) {
    const z = s * (ROOF.length / 2 + 0.05);
    k.box(0.14, 0.7, 0.14, TIMBER_DARK, 0, y + 0.2, z, [s * 0.5, 0, 0]);
    k.box(0.16, 0.18, 0.34, team, 0, y + 0.55, z + s * 0.25, [s * 0.2, 0, 0]);
    k.cone(0.08, 0.25, TIMBER_DARK, 0, y + 0.55, z + s * 0.5, 4, [s * (Math.PI / 2), 0, 0]);
  }
}

/** Crossed horse-head gable boards at both ridge ends (north German longhouses). */
function horseHeads(k: Kit): void {
  const y = ROOF.base + ROOF.rise;
  for (const s of [-1, 1]) {
    const z = s * (ROOF.length / 2 + 0.06);
    for (const side of [-1, 1]) {
      k.box(0.08, 1.1, 0.06, TIMBER, side * 0.18, y + 0.15, z, [0, 0, side * 0.75]);
      k.box(0.12, 0.2, 0.08, TIMBER_DARK, side * 0.48, y + 0.55, z, [0, 0, side * 0.3]);
    }
  }
}

/** A stepped (crow-stepped) gable face at the front or back end, in stone. */
function crowSteps(k: Kit, z: number, pinnacles: boolean): void {
  const steps = 6;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const half = (ROOF.half + 0.1) * (1 - t);
    const y = ROOF.base + ROOF.rise * t;
    for (const s of [-1, 1]) {
      k.box(0.42, ROOF.rise / steps + 0.08, 0.3, STONE, s * (half - 0.2), y + ROOF.rise / steps / 2, z);
      if (pinnacles) k.cone(0.1, 0.25, STONE_LIGHT, s * (half - 0.2), y + ROOF.rise / steps + 0.16, z, 4);
    }
  }
  k.box(0.5, 0.5, 0.3, STONE, 0, ROOF.base + ROOF.rise + 0.1, z);
  // A plain stone gable wall behind the steps, so no timber shows between them.
  k.add(gableRoof(ROOF.half * 2, ROOF.rise, 0.2), STONE, [0, ROOF.base, z]);
}

/** Stone copings along both gable ends' edges and carved beast finials (English manor, V). */
function copedGables(k: Kit, team: number): void {
  const len = Math.hypot(ROOF.half + 0.1, ROOF.rise);
  const ang = Math.atan2(ROOF.rise, ROOF.half + 0.1);
  for (const z of [-ROOF.length / 2 + 0.05, ROOF.length / 2 - 0.05])
    for (const s of [-1, 1]) {
      k.box(len, 0.16, 0.3, STONE_LIGHT, s * (ROOF.half + 0.1) * 0.5, ROOF.base + ROOF.rise / 2 + 0.05, z, [
        0,
        0,
        -s * ang,
      ]);
      k.box(0.3, 0.3, 0.3, STONE, s * (ROOF.half + 0.1), ROOF.base + 0.1, z);
      // A crouching beast with a little team pennon at the apex.
      k.box(0.22, 0.3, 0.4, STONE_LIGHT, 0, ROOF.base + ROOF.rise + 0.2, z);
      k.box(0.14, 0.14, 0.2, STONE_LIGHT, 0, ROOF.base + ROOF.rise + 0.4, z + Math.sign(z) * 0.2);
    }
  k.cyl(0.02, 0.6, IRON, 0, ROOF.base + ROOF.rise + 0.7, ROOF.length / 2 - 0.05, undefined, 4);
  k.box(0.3, 0.16, 0.02, team, 0.15, ROOF.base + ROOF.rise + 0.9, ROOF.length / 2 - 0.05);
}

/** Small dormers on the roof's east slope (drawn on -x, shown east). */
function dormers(k: Kit, cover: Covering): void {
  for (const z of [-1.6, 1.0]) {
    const x = -1.5;
    const y = ROOF.base + ROOF.rise * 0.45;
    k.box(0.6, 0.55, 0.6, cover === 'slate' ? STONE : PLASTER, x, y + 0.2, z);
    k.box(0.3, 0.28, 0.05, GLOW, x - 0.31, y + 0.2, z, [0, Math.PI / 2, 0]);
    k.gable(0.8, 0.75, y + 0.47, 0.35, COVER[cover].color, x, z, 'x');
  }
}

/** Stone buttresses against the hall's front corners and side walls. */
function buttresses(k: Kit): void {
  for (const s of [-1, 1]) {
    for (const z of [-1.6, 0.6]) {
      k.box(0.4, 1.8, 0.45, STONE, s * 2.55, 0.9, z);
      k.box(0.4, 0.5, 0.45, STONE, s * 2.48, 2.0, z, [0, 0, s * 0.35]);
    }
    k.box(0.45, 1.9, 0.4, STONE, s * 2.0, 0.95, FRONT + 0.15);
  }
}

/** A tall flagpole with a long team banner, on the watchtower's roof (V). */
function towerFlag(k: Kit, team: number): void {
  const t = TOWER;
  k.cyl(0.03, 1.6, TIMBER_DARK, t.x, 6.6, t.z, undefined, 5);
  k.box(0.02, 0.4, 0.9, team, t.x, 7.1, t.z + 0.46);
}

/** Round oriel turrets on the hall's front corners (Hanseatic town halls). */
function orielTurrets(k: Kit, team: number, stone: boolean): void {
  for (const s of [-1, 1]) {
    const x = s * 2.15;
    k.add(new CylinderGeometry(0.4, 0.15, 0.4, 10), stone ? STONE : TIMBER, [x, 1.35, FRONT - 0.05]);
    k.add(new CylinderGeometry(0.4, 0.4, 1.0, 10), stone ? STONE_LIGHT : PLASTER, [x, 2.05, FRONT - 0.05]);
    for (let a = 0; a < 4; a++)
      k.box(
        0.05,
        1.0,
        0.05,
        TIMBER_DARK,
        x + Math.cos(a * 1.57 + 0.8) * 0.4,
        2.05,
        FRONT - 0.05 + Math.sin(a * 1.57 + 0.8) * 0.4,
      );
    k.box(0.18, 0.3, 0.05, GLOW, x, 2.1, FRONT + 0.36);
    k.add(new CylinderGeometry(0, 0.48, 0.9, 10), stone ? SLATE : TILE_RED, [x, 3.0, FRONT - 0.05]);
    k.cone(0.04, 0.16, GOLD, x, 3.53, FRONT - 0.05, 4);
  }
  banner(k, team, -2.15, 1.8, FRONT + 0.38, 0.28, 0.8);
}

/** A bell lantern on the ridge: an open little belfry with a bronze bell (Hanseatic, IV–V). */
function bellLantern(k: Kit, cap: number): void {
  const y = ROOF.base + ROOF.rise;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) k.box(0.08, 0.7, 0.08, TIMBER_DARK, sx * 0.3, y + 0.35, 0.8 + sz * 0.3);
  k.box(0.75, 0.08, 0.75, TIMBER_DARK, 0, y + 0.72, 0.8);
  k.add(new CylinderGeometry(0.1, 0.2, 0.3, 10), 0xb07a3a, [0, y + 0.5, 0.8]);
  k.cone(0.6, 0.9, cap, 0, y + 1.2, 0.8);
  k.cyl(0.02, 0.5, IRON, 0, y + 1.85, 0.8, undefined, 4);
  k.box(0.3, 0.12, 0.02, GOLD, 0.1, y + 2.0, 0.8);
}

/** A rough flagpole with a strip of team cloth, by the hall's front corner (level I). */
function roughFlag(k: Kit, team: number): void {
  k.cyl(0.05, 3.2, LOGS[1], -2.6, 1.6, FRONT + 0.6, undefined, 6);
  k.box(0.02, 0.9, 0.25, team, -2.6, 2.7, FRONT + 0.6 + 0.13);
}

/**
 * The base's standard (user on Rising Manor: "some sort of symbol at the
 * front so it's easy to see that it's the base"): a tall pole by the
 * hall's west front corner flying a big team banner with a gold crown,
 * seen over the roofs and trees. It grows with the hall: a rough pole at
 * I, a carved one on a stone step from III, a stone plinth and a gilded
 * finial at V. Drawn at +x (the dressing is mirrored: it shows on -x).
 */
function baseStandard(k: Kit, team: number, level: number): void {
  const x = 2.2;
  const z = FRONT + 0.85;
  const h = 4.6 + Math.min(level, 5) * 0.25;
  const stone = level >= 3;
  if (level >= 5) {
    k.box(0.62, 0.45, 0.62, STONE, x, 0.22, z);
    k.box(0.7, 0.08, 0.7, STONE_DARK, x, 0.47, z);
  } else if (stone) k.box(0.55, 0.22, 0.55, STONE, x, 0.11, z);
  else
    for (let a = 0; a < 5; a++)
      k.stone(0.13, x + Math.cos(a * 1.26) * 0.22, 0.06, z + Math.sin(a * 1.26) * 0.22);
  const base = level >= 5 ? 0.5 : stone ? 0.22 : 0;
  k.cyl(0.06, h, level >= 3 ? TIMBER_DARK : LOGS[1], x, base + h / 2, z, undefined, 6);
  // A cross bar the banner hangs from, and the banner itself: team cloth, a pale border, a tail.
  const top = base + h - 0.25;
  const bw = 1.0;
  const bh = 1.5;
  const bx = x - bw / 2 - 0.05;
  k.cyl(0.025, bw + 0.2, TIMBER_DARK, bx, top, z, [0, 0, Math.PI / 2], 5);
  k.box(bw, bh, 0.03, team, bx, top - bh / 2, z);
  k.box(bw + 0.04, 0.06, 0.04, 0xf1ece0, bx, top - 0.06, z);
  for (const s of [-1, 1]) k.box(0.05, bh, 0.04, 0xf1ece0, bx + (s * bw) / 2, top - bh / 2, z);
  // Swallow tail: two points below the banner.
  for (const s of [-1, 1])
    k.add(
      new CylinderGeometry(0, bw / 4, 0.4, 3),
      team,
      [bx + (s * bw) / 4, top - bh - 0.18, z],
      [0, 0, Math.PI],
    );
  // The crown: a band and five points with pearls, front and back.
  const cy = top - bh * 0.48;
  for (const face of [1, -1]) {
    const fz = z + face * 0.035;
    k.box(0.56, 0.14, 0.02, GOLD, bx, cy - 0.12, fz);
    for (let i = 0; i < 5; i++) {
      const px = bx - 0.24 + i * 0.12;
      const tall = i % 2 === 0 ? 0.3 : 0.2;
      k.add(
        new CylinderGeometry(0, 0.06, tall, 3),
        GOLD,
        [px, cy - 0.05 + tall / 2, fz],
        [Math.PI / 2, 0, 0],
      );
      k.add(new SphereGeometry(0.035, 6, 4), 0xf6f0e0, [px, cy - 0.04 + tall, fz]);
    }
    k.box(0.08, 0.06, 0.02, 0xc0303a, bx, cy - 0.12, fz + face * 0.005);
  }
  // Finial: an iron spike, gilded at V.
  k.cone(0.07, 0.3, level >= 5 ? GOLD : IRON, x, base + h + 0.15, z, 6);
}

type Path = 'norse' | 'manor' | 'hansa';

/** The roof, smoke and heraldry layers of a path, added to Stone Rising's dressing. */
function evolve(path: Path) {
  return (d: Dressing, team: number): void => {
    const at = (level: number, draw: (k: Kit) => void): void => {
      const k = new Kit();
      draw(k);
      d.only(level, k);
    };
    if (path === 'norse') {
      at(1, (k) => frontShields(k, team, 'round', 3));
      at(2, (k) => {
        dragonHeads(k, team);
        louvre(k, SHINGLE, false);
        frontShields(k, team, 'round', 4);
        gableBoard(k, team, false);
      });
      at(3, (k) => {
        dragonHeads(k, team);
        louvre(k, SHINGLE, true);
        frontShields(k, team, 'kite', 4);
        gableBoard(k, team, true);
      });
      at(4, (k) => {
        hallRoof(k, 'slate');
        wingRoof(k, 'slate', 4);
        stack(k, 1.3, -1.2, 5.3);
        frontShields(k, team, 'heater', 2);
        gableBoard(k, team, true);
      });
      at(5, (k) => {
        hallRoof(k, 'slate');
        stack(k, 1.3, -1.2, 5.3);
        stack(k, 1.3, 1.6, 5.1);
        buttresses(k);
        armsPanel(k, team);
        frontShields(k, team, 'heater', 2);
        towerFlag(k, team);
      });
    } else if (path === 'manor') {
      for (let level = 1; level <= 5; level++) at(level, (k) => baseStandard(k, team, level));
      at(1, (k) => {
        hallRoof(k, 'thatch');
        smokeHole(k);
        frontShields(k, team, 'round', 1);
      });
      at(2, (k) => {
        louvre(k, SHINGLE, false);
        gableBoard(k, team, false);
        frontShields(k, team, 'heater', 2);
      });
      at(3, (k) => {
        hallRoof(k, 'tile');
        wingRoof(k, 'tile', 3);
        louvre(k, TILE_RED, true);
        gableBoard(k, team, false);
        frontShields(k, team, 'heater', 2);
      });
      at(4, (k) => {
        hallRoof(k, 'tile');
        wingRoof(k, 'tile', 4);
        stack(k, 1.4, -0.4, 5.4);
        armsPanel(k, team, ROOF.base + 0.6);
        frontShields(k, team, 'heater', 2);
      });
      at(5, (k) => {
        hallRoof(k, 'tile');
        copedGables(k, team);
        for (const dx of [-0.25, 0.25]) stack(k, 1.4 + dx, -0.4, 5.6);
        stack(k, 1.4, 2.0, 5.2);
        buttresses(k);
        armsPanel(k, team, ROOF.base + 0.6);
        frontShields(k, team, 'heater', 4);
        towerFlag(k, team);
      });
    } else {
      at(1, (k) => {
        hallRoof(k, 'thatch');
        horseHeads(k);
        smokeHole(k);
        frontShields(k, team, 'round', 1);
        roughFlag(k, team);
      });
      at(2, (k) => {
        horseHeads(k);
        louvre(k, SHINGLE, false);
        gableBoard(k, team, false);
        frontShields(k, team, 'round', 2);
      });
      at(3, (k) => {
        hallRoof(k, 'tile');
        wingRoof(k, 'tile', 3);
        louvre(k, TILE_RED, true);
        orielTurrets(k, team, false);
        armsPanel(k, team, ROOF.base + 0.7);
      });
      at(4, (k) => {
        hallRoof(k, 'darkTile');
        wingRoof(k, 'darkTile', 4);
        crowSteps(k, FRONT + 0.08, false);
        bellLantern(k, 0x6a3a2a);
        orielTurrets(k, team, true);
        stack(k, 1.3, -1.6, 5.4);
      });
      at(5, (k) => {
        hallRoof(k, 'slate');
        dormers(k, 'slate');
        crowSteps(k, FRONT + 0.08, true);
        crowSteps(k, -FRONT - 0.08, true);
        bellLantern(k, SLATE);
        orielTurrets(k, team, true);
        armsPanel(k, team, ROOF.base + 0.6);
        towerFlag(k, team);
        banner(k, team, 2.15, 1.8, FRONT + 0.38, 0.28, 0.8);
      });
    }
  };
}

export const TOWN_HALL_LEVEL_STYLES: readonly LevelStyle[] = [
  {
    id: 'hall-log-watchtower',
    name: 'Log Wing & Watchtower',
    description:
      'II: a log wing with a fieldstone chimney and shields. III: a log watchtower with a lit lookout and a long team banner.',
    round: 1,
    build: logWingWatchtower,
  },
  {
    id: 'hall-jarl-seat',
    name: "Jarl's Seat",
    description:
      'II: a carved stave side-hall with team dragon heads on its gables. III: a three-tiered stave tower with a gold spire, and the hall ridge gilded.',
    round: 1,
    build: jarlSeat,
  },
  {
    id: 'hall-stone-hold',
    name: 'Stone Hold',
    description:
      'II: a fieldstone wing with a slate roof, and a stone chimney through the hall. III: a crenellated stone keep with team banners.',
    round: 1,
    build: stoneHold,
  },
  {
    id: 'hall-market',
    name: 'Market Hall',
    description:
      'II: an open market wing with team-striped stalls, barrels and wares. III: a timber bell tower with a bronze bell and a gilded weathervane.',
    round: 1,
    build: marketHall,
  },
  {
    id: 'hall-round-tower',
    name: 'Round Tower Hall',
    description:
      'II: a wing with a stone ground floor and a timber-framed upper floor. III: a round stone tower with a team band and a tall cone roof.',
    round: 1,
    build: roundTowerHall,
  },
  {
    id: 'hall-stone-watchtower',
    name: 'Stone Rising · Watchtower',
    description:
      'Wood first, then stone (five levels). II: a log wing with a roofed porch, lanterns at the hall door. III: a timber lookout on log stumps; a deck, flower tubs and a bench out front. IV: a stone skirt round the hall, the wing on a stone ground floor, stone steps and lantern pillars. V: a stone wing and chimney; the lookout rebuilt as a stone tower with an overhanging timber lookout room.',
    round: 2,
    levels: 5,
    build: (team) => stoneRising(team, stoneWatchtower, 5.6),
  },
  {
    id: 'hall-stone-keep',
    name: 'Stone Rising · Keep',
    description:
      'Wood first, then stone (five levels): II–III the log wing, porch and timber lookout; IV a stone skirt, a half-stone wing; V a stone wing and chimney, and a crenellated keep with a little roofed lookout on top.',
    round: 2,
    levels: 5,
    build: (team) => stoneRising(team, stoneKeepLookout, 5.8),
  },
  {
    id: 'hall-stone-round',
    name: 'Stone Rising · Round Lookout',
    description:
      'Wood first, then stone (five levels): II–III the log wing, porch and timber lookout; IV a stone skirt, a half-stone wing; V a stone wing and chimney, and a round stone tower with a timber gallery and a tall cone roof.',
    round: 2,
    levels: 5,
    build: (team) => stoneRising(team, roundStoneLookout, 5.6),
  },
  {
    id: 'hall-rising-norse',
    name: 'Stone Rising · Norse to Norman',
    description:
      'Your Stone Rising wing and watchtower; the hall grows from a Norse shield hall into a Norman stone hall. I round shields by the door. II carved dragon heads on the ridge ends, a louvre over the hearth, a shield row and a painted gable board. III kite shields, a red zig-zag gable board, a weathervane on the louvre. IV a stone-slate roof, a stone chimney, heater shields with a gold chevron. V buttresses, two chimneys, a carved arms panel over the porch, a flag on the tower.',
    round: 3,
    levels: 5,
    build: (team) => stoneRising(team, stoneWatchtower, 5.6, evolve('norse')),
  },
  {
    id: 'hall-rising-manor',
    name: 'Stone Rising · English Manor',
    description:
      'Your Stone Rising wing and watchtower; the hall follows an English manor house. I a golden thatch with a smoke hole and one shield. II wooden shingles, a louvre, a painted gable board with a team chevron. III red clay tiles, a louvre with a weathervane. IV a stone chimney stack, a carved arms panel in the gable. V stone-coped gables with carved beasts, clustered chimneys, buttresses, four heater shields, a flag on the tower. At every level a standard marks the base by the front: a tall team banner with a gold crown, on a stone plinth by V.',
    round: 3,
    levels: 5,
    build: (team) => stoneRising(team, stoneWatchtower, 5.6, evolve('manor')),
  },
  {
    id: 'hall-rising-hansa',
    name: 'Stone Rising · Hanseatic',
    description:
      'Your Stone Rising wing and watchtower; the hall becomes a north German town hall. I thatch with crossed horse-head gable boards, a smoke hole, a rough flagpole. II shingles, a louvre, a painted shield board. III red tiles, round oriel turrets on the front corners, an arms board. IV a crow-stepped stone front gable, a bell lantern on the ridge, dark tiles. V crow steps at both ends with pinnacles, a slate roof with dormers, banners and a flag on the tower.',
    round: 3,
    levels: 5,
    build: (team) => stoneRising(team, stoneWatchtower, 5.6, evolve('hansa')),
  },
];
