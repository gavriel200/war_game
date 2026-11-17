/**
 * Town hall growth: how the hall changes at levels II and III. Each style
 * adds to your chosen hall (fitted to Log Longhall · Carved): a side wing
 * at level II and a tower at level III, both on the yard east of the hall
 * (+x, the side the camera starts on), which the hall's footprint keeps
 * free from the start (`BUILDING_DEFS.townHall`, the "growing room" rect).
 * The styles are drawn on the -x side below and mirrored onto the east
 * side as a whole (`eastSide`), so the numbers read as "outward = more
 * negative". At level I that yard
 * is a staked-out plot with materials; while an upgrade runs, scaffolding
 * stands where the next part goes up. A team board with gold bars under
 * the porch roof shows the level (I, II, III).
 */
import { CylinderGeometry, TorusGeometry } from 'three';
import {
  badges,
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

/** The bits every style shares: the plot at level I, scaffolds, the level board; mirrored east. */
function common(team: number, d: Dressing, wingH: number, towerH: number): void {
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
  badges(d, team, 0, 1.78, 4.3);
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
];
