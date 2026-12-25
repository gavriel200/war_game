/**
 * The Warden's Tower (user, seventh lab batch, on Log to Round Stone: "number 6 is the idea —
 * but 4 looks smaller than 3, it should get bigger, have more space — also the watch tower looks
 * like shit and there is no entrance, hard to see the person inside; think of the style of
 * number 5's 3–5 but improve on it, do it better").
 *
 * Built by hand in real metres (no scaled-up kit), every level taller **and** wider than the one
 * before: deck 2.8 → 3.4 → 4.2 → 5.0 → 5.8 m, body 1.3 → 2.5 m. Every level has a way in you can
 * see (a ladder, then a door, then a raised door up an outside stair, an arched door), and the
 * watch stands at a low parapet in plain view, one walking the deck, more of them as it grows.
 */
import {
  ConeGeometry,
  CylinderGeometry,
  type Group,
  type Object3D,
  SphereGeometry,
  TorusGeometry,
} from 'three';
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
import { yardPerson } from './yardPeople';

const THATCH = 0xc9a44e;
const DOOR = 0x3a2616;
const PLANK = 0xb08a58;

/** Deck heights per level (m), and half the width of the body. */
const DECK = [2.8, 3.4, 4.2, 5.0, 5.8] as const;
const HALF = [0.65, 0.8, 0.95, 1.1, 1.2] as const;

/** The crew figures of the level being built, in order (setCrew shows the first n). */
let crewSink: Object3D[] | null = null;

function watch(k: Kit, team: number, y: number, x: number, z: number, yaw: number, seed: number): void {
  const p = yardPerson({ job: 'idle', look: 'soldier', x, z, yaw, seed, team });
  p.position.y = y;
  k.attach(p);
  crewSink?.push(p);
}

/** A sentry walking round the deck (a square `r` m out from the middle), in view all the way. */
function rounds(k: Kit, team: number, y: number, r: number, seed: number): void {
  const p = yardPerson({
    job: 'walk',
    look: 'soldier',
    path: [
      [-r, r],
      [r, r],
      [r, -r],
      [-r, -r],
    ],
    seed,
    team,
  });
  p.position.y = y;
  k.attach(p);
  crewSink?.push(p);
}

/** A ladder up the front (+z) face from the ground to `top`. */
function ladder(k: Kit, x: number, z: number, top: number): void {
  for (const s of [-1, 1]) k.box(0.06, top + 0.5, 0.06, TIMBER, x + s * 0.2, (top + 0.5) / 2, z);
  for (let y = 0.3; y < top + 0.2; y += 0.3) k.box(0.4, 0.04, 0.05, TIMBER_DARK, x, y, z);
}

/** The deck: boards, a low parapet (`stone` merlons or a plank rail) the watch stands over, a team band. */
function deck(
  k: Kit,
  team: number,
  y: number,
  half: number,
  kind: 'rail' | 'planks' | 'hoard' | 'merlons',
): void {
  const w = half * 2;
  k.box(w + 0.1, 0.12, w + 0.1, kind === 'merlons' ? STONE_LIGHT : PLANK, 0, y, 0);
  // Joists under the deck (they show from below).
  if (kind !== 'merlons')
    for (let i = -1; i <= 1; i++) k.box(0.1, 0.12, w + 0.2, TIMBER_DARK, i * half * 0.8, y - 0.12, 0);
  for (const s of [-1, 1]) {
    if (kind === 'rail') {
      for (let i = 0; i <= 4; i++) {
        const t = -half + (w * i) / 4;
        k.box(0.06, 0.55, 0.06, TIMBER, t, y + 0.3, s * half);
        k.box(0.06, 0.55, 0.06, TIMBER, s * half, y + 0.3, t);
      }
      k.box(w, 0.05, 0.05, TIMBER_DARK, 0, y + 0.55, s * half);
      k.box(0.05, 0.05, w, TIMBER_DARK, s * half, y + 0.55, 0);
    } else if (kind === 'planks' || kind === 'hoard') {
      const h = kind === 'hoard' ? 0.6 : 0.5;
      k.box(w + 0.1, h, 0.07, kind === 'hoard' ? TIMBER : PLANK, 0, y + h / 2 + 0.06, s * (half + 0.02));
      k.box(0.07, h, w + 0.1, kind === 'hoard' ? TIMBER : PLANK, s * (half + 0.02), y + h / 2 + 0.06, 0);
      for (let i = 0; i <= 5; i++) {
        const t = -half + (w * i) / 5;
        k.box(0.04, h, 0.08, TIMBER_DARK, t, y + h / 2 + 0.06, s * (half + 0.03));
        k.box(0.08, h, 0.04, TIMBER_DARK, s * (half + 0.03), y + h / 2 + 0.06, t);
      }
    } else {
      k.box(w + 0.2, 0.4, 0.2, STONE, 0, y + 0.26, s * (half + 0.0));
      k.box(0.2, 0.4, w + 0.2, STONE, s * half, y + 0.26, 0);
      const n = Math.round(w / 0.42);
      for (let i = 0; i <= n; i += 2) {
        const t = -half + (w * i) / n;
        k.box(0.26, 0.32, 0.22, STONE_LIGHT, t, y + 0.62, s * half);
        k.box(0.22, 0.32, 0.26, STONE_LIGHT, s * half, y + 0.62, t);
      }
    }
  }
  // The team band round the front.
  k.box(
    w + 0.14,
    0.12,
    0.04,
    team,
    0,
    y + (kind === 'merlons' ? 0.15 : 0.2),
    half + (kind === 'merlons' ? 0.11 : 0.06),
  );
}

/** A roof on four posts high over the deck, so the watch stays in view under it. */
function deckRoof(k: Kit, y: number, half: number, rise: number, color: number, postH = 1.55): void {
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      k.box(0.08, postH, 0.08, TIMBER_DARK, sx * (half - 0.05), y + postH / 2, sz * (half - 0.05));
  const g = new CylinderGeometry(0, half * 1.62, rise, 4, 1);
  g.rotateY(Math.PI / 4);
  k.add(g, color, [0, y + postH + rise / 2, 0]);
  k.add(new SphereGeometry(0.07, 6, 4), GOLD, [0, y + postH + rise + 0.02, 0]);
}

function pennant(k: Kit, team: number, x: number, y: number, z: number): void {
  k.cyl(0.025, 1.0, TIMBER_DARK, x, y + 0.5, z, undefined, 5);
  k.moving(x, y + 0.92, z, { kind: 'swing', axis: 'y', amp: 0.45, period: 3.4 }, (g) => {
    g.box(0.5, 0.22, 0.02, team, 0.27, -0.1, 0);
  });
}

/** Where the signal fire stands (user, ninth batch: "make the pole of the fire maybe be from the side of the tower and not on top"). */
export type FirePlace = 'top' | 'arm' | 'pole' | 'mast';

/**
 * The fire basket (a cresset): an iron bowl of bars flaring out from a collar, a rim, split logs
 * stacked in it as a little teepee. Cold until the watch sees the enemy; then its fire is lit
 * (`flames`, shown by setSignal) and smokes high enough to be seen from the town.
 */
function basket(k: Kit, x: number, y: number, z: number, r: number, flames: Object3D[]): void {
  k.cyl(r * 0.32, 0.1, IRON, x, y + 0.05, z, undefined, 8);
  const h = r * 1.05;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const m = r * 0.66;
    k.box(0.035, h * 1.08, 0.035, IRON, x + Math.sin(a) * m, y + 0.08 + h / 2, z + Math.cos(a) * m, [
      Math.cos(a) * 0.62,
      0,
      -Math.sin(a) * 0.62,
    ]);
  }
  k.add(new TorusGeometry(r, 0.03, 4, 12), IRON, [x, y + 0.1 + h, z], [Math.PI / 2, 0, 0]);
  k.add(new TorusGeometry(r * 0.55, 0.022, 4, 10), IRON, [x, y + 0.1 + h * 0.45, z], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    k.box(
      0.07,
      r * 1.5,
      0.07,
      LOGS[i % 3] ?? TIMBER,
      x + Math.sin(a) * r * 0.22,
      y + 0.12 + r * 0.6,
      z + Math.cos(a) * r * 0.22,
      [-Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35],
    );
  }
  const top = y + 0.1 + h;
  const fire = new Kit();
  fire.add(new ConeGeometry(r * 0.95, r * 2.8, 7), 0xff7a22, [x, top + r * 1.1, z], undefined, 0);
  fire.add(new ConeGeometry(r * 0.6, r * 2.0, 6), GLOW, [x, top + r * 0.85, z], undefined, 0);
  fire.add(new ConeGeometry(r * 0.35, r * 1.2, 5), 0xfff0b0, [x, top + r * 0.5, z], undefined, 0);
  fire.smoke(x, top + r * 2.6, z, 0x5a5650, r * 4.6);
  const flame = fire.mesh();
  flame.visible = false;
  k.attach(flame);
  flames.push(flame);
}

/** The basket on a short post over the deck or roof (the first look). */
function beacon(k: Kit, x: number, y: number, z: number, big: boolean, flames: Object3D[]): void {
  const post = big ? 1.1 : 0.85;
  k.box(0.1, post, 0.1, TIMBER_DARK, x, y + post / 2, z);
  k.box(0.04, 0.5, 0.04, TIMBER_DARK, x + 0.18, y + post - 0.35, z, [0, 0, 0.6]);
  basket(k, x, y + post, z, big ? 0.3 : 0.24, flames);
}

/** How far each level's deck and roof reach past the tower's wall (half widths). */
const DECK_OVER = [0, 0, 0.25, 0.3, 0.12] as const;
const ROOF_HALF = [0, 0.9, 1.25, 1.45, 0] as const;

/**
 * The signal fire at the tower's left side (-x), clear of the deck and the roof: on an iron arm
 * reaching out from the parapet (`arm`), on its own tall pole a step from the foot with a rope and
 * rungs (`pole`), or on a mast strapped up the wall that rises past the roof (`mast`).
 */
function sideFire(k: Kit, place: FirePlace, level: number, flames: Object3D[]): void {
  const i = level - 1;
  const y = DECK[i] ?? 3;
  const h = HALF[i] ?? 1;
  const deckEdge = h + (DECK_OVER[i] ?? 0);
  const roofEdge = (ROOF_HALF[i] ?? 0) * 1.15;
  const edge = Math.max(deckEdge, roofEdge);
  const roofed = (ROOF_HALF[i] ?? 0) > 0;
  const big = level >= 3;
  const r = big ? 0.32 : 0.26;
  const z = 0.15;
  if (place === 'arm') {
    // An iron bracket out from the parapet, a strut under it, the basket at its end.
    const ay = y + 0.95;
    const end = edge + 0.55;
    const len = end - deckEdge + 0.1;
    k.box(len, 0.08, 0.08, IRON, -(deckEdge + len / 2 - 0.1), ay, z);
    const sx = -(deckEdge + len / 2);
    const drop = 0.9;
    k.box(0.06, Math.hypot(len, drop), 0.06, IRON, sx, ay - drop / 2, z, [0, 0, Math.atan2(len, drop)]);
    k.box(0.14, 0.3, 0.14, TIMBER_DARK, -deckEdge, ay - 0.05, z);
    k.box(0.05, 0.3, 0.05, IRON, -end, ay + 0.1, z);
    basket(k, -end, ay + 0.2, z, r, flames);
    return;
  }
  const top = y + (roofed ? 2.45 : 1.35);
  if (place === 'pole') {
    // A beacon pole footed in a stone block against the tower's base, raking outward so the
    // basket clears the roof, a rope down to a cleat.
    const fx = -Math.min(1.45, h + 0.2);
    const eave = roofed ? y + 1.55 : y + 0.9;
    const lean = Math.max(0.06, (edge + 0.35 + fx) / eave);
    const len = Math.hypot(top, top * lean);
    k.box(0.45, 0.3, 0.45, STONE, fx, 0.15, z);
    k.box(0.15, len, 0.15, TIMBER_DARK, fx - (top * lean) / 2, top / 2, z, [0, 0, Math.atan(lean)]);
    const px = fx - top * lean;
    // The rope down the pole to its cleat.
    k.box(0.02, top * 0.85, 0.02, 0xc9b48a, fx - (top * lean) / 2 + 0.12, top * 0.45, z + 0.1, [
      0,
      0,
      Math.atan(lean),
    ]);
    k.box(0.1, 0.06, 0.06, IRON, fx + 0.12, 1.0, z + 0.1);
    basket(k, px, top, z, r * 1.08, flames);
    return;
  }
  // A mast strapped up the wall: iron straps to the tower every metre, past the roof.
  // Strapped on from head height up, so its foot stays clear of the path round the tower.
  const mx = -(edge + 0.22);
  const foot = 2.1;
  k.cyl(0.1, top - foot, LOGS[1], mx, foot + (top - foot) / 2, z, undefined, 8);
  k.box(0.08, 0.5, 0.08, IRON, mx + 0.2, foot - 0.1, z, [0, 0, -0.7]);
  for (let yy = foot + 0.1; yy < Math.min(top - 0.6, y - 0.2); yy += 1.1) {
    const reach = -mx - h;
    k.box(reach, 0.06, 0.06, IRON, mx + reach / 2, yy, z);
    k.add(new TorusGeometry(0.12, 0.02, 4, 8), IRON, [mx, yy, z], [Math.PI / 2, 0, 0]);
  }
  k.box(0.08, 0.06, edge - deckEdge + 0.3, IRON, mx + 0.1, y + 0.9, z, [0, Math.PI / 2, 0]);
  basket(k, mx, top, z, r, flames);
}

/** A door on the +z face at `z`, `w` wide, with a frame (and lintel stone when `stone`). */
function door(k: Kit, x: number, y: number, z: number, w: number, h: number, stone: boolean): void {
  k.box(w, h, 0.05, DOOR, x, y + h / 2, z + 0.02);
  for (let i = 1; i < 4; i++) k.box(0.02, h, 0.06, TIMBER_DARK, x - w / 2 + (w * i) / 4, y + h / 2, z + 0.03);
  for (const s of [-1, 1])
    k.box(
      0.09,
      h + 0.06,
      0.1,
      stone ? STONE_LIGHT : TIMBER_DARK,
      x + s * (w / 2 + 0.04),
      y + h / 2,
      z + 0.03,
    );
  k.box(w + 0.26, 0.12, 0.12, stone ? STONE_LIGHT : TIMBER_DARK, x, y + h + 0.05, z + 0.03);
  k.add(new TorusGeometry(0.05, 0.012, 4, 8), IRON, [x + w * 0.25, y + h * 0.5, z + 0.07]);
}

/** An arrow slit on the +z face. */
function slit(k: Kit, x: number, y: number, z: number, stone: boolean): void {
  k.box(0.08, 0.42, 0.05, 0x241a12, x, y, z + 0.02);
  k.box(0.2, 0.05, 0.06, stone ? STONE_LIGHT : TIMBER_DARK, x, y - 0.24, z + 0.03);
}

function level1(k: Kit, team: number, flames: Object3D[], place: FirePlace): void {
  const y = DECK[0];
  const h = HALF[0];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      k.cyl(
        0.09,
        y,
        LOGS[(sx + sz + 2) % 3] ?? TIMBER,
        sx * h * 0.9,
        y / 2,
        sz * h * 0.9,
        [sz * 0.04, 0, -sx * 0.04],
        7,
      );
  for (const yy of [0.9, 1.9])
    for (const s of [-1, 1]) {
      k.box(h * 2.1, 0.06, 0.06, TIMBER, 0, yy, s * h * 0.9, [0, 0, s * 0.45]);
      k.box(0.06, 0.06, h * 2.1, TIMBER, s * h * 0.9, yy, 0, [s * 0.45, 0, 0]);
    }
  deck(k, team, y, h, 'rail');
  ladder(k, 0, h + 0.12, y);
  pennant(k, team, -h + 0.05, y + 0.6, -h + 0.05);
  if (place === 'top') beacon(k, h - 0.05, y + 0.06, -h + 0.05, false, flames);
  else sideFire(k, place, 1, flames);
  watch(k, team, y + 0.06, 0.0, 0.15, 0.3, 1);
  // At the foot: a water barrel, a torch pole.
  k.add(new CylinderGeometry(0.2, 0.18, 0.46, 10), 0x8a5a34, [0.95, 0.23, 0.6]);
  k.cyl(0.03, 1.3, TIMBER_DARK, -1.0, 0.65, 0.8, undefined, 5);
  k.add(new SphereGeometry(0.07, 6, 4), GLOW, [-1.0, 1.35, 0.8], undefined, 0);
}

function level2(k: Kit, team: number, flames: Object3D[], place: FirePlace): void {
  const y = DECK[1];
  const h = HALF[1];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      k.cyl(0.1, y, LOGS[(sx + sz + 2) % 3] ?? TIMBER, sx * h, y / 2, sz * h, undefined, 7);
  // A boarded room at the foot, with a door: the way in.
  k.box(h * 2, 1.8, h * 2, PLANK, 0, 0.9, 0);
  for (let i = 0; i <= 6; i++) {
    const t = -h + (2 * h * i) / 6;
    k.box(0.025, 1.8, h * 2 + 0.02, TIMBER_DARK, t, 0.9, 0);
  }
  k.box(h * 2 + 0.1, 0.1, h * 2 + 0.1, TIMBER_DARK, 0, 1.85, 0);
  door(k, 0, 0, h, 0.55, 1.15, false);
  for (const s of [-1, 1]) k.box(h * 2.1, 0.07, 0.07, TIMBER, 0, 2.6, s * h, [0, 0, s * 0.5]);
  deck(k, team, y, h, 'planks');
  deckRoof(k, y, h + 0.1, 0.85, THATCH);
  // The ladder up the side, from the room's roof.
  for (const s of [-1, 1]) k.box(0.06, y - 1.75, 0.06, TIMBER, h + 0.12, (y + 1.85) / 2, s * 0.2);
  for (let yy = 2.1; yy < y; yy += 0.3) k.box(0.05, 0.04, 0.4, TIMBER_DARK, h + 0.12, yy, 0);
  // A horn on a peg, a lantern by the door.
  k.add(new CylinderGeometry(0.02, 0.07, 0.32, 7), 0xe8dcc0, [-h + 0.1, y + 0.75, h], [0, 0, 1.3]);
  k.add(new SphereGeometry(0.06, 6, 4), GLOW, [0.45, 1.35, h + 0.08], undefined, 0);
  pennant(k, team, -h + 0.05, y + 0.6, h - 0.05);
  // On top it crowns the thatch (under the roof its fire hid and looked lost).
  if (place === 'top') beacon(k, 0, y + 2.35, 0, false, flames);
  else sideFire(k, place, 2, flames);
  rounds(k, team, y + 0.06, h - 0.32, 2);
  // A woodpile at the foot.
  for (let i = 0; i < 3; i++)
    k.log('z', -0.4, 0.4, 0.1 + i * 0.17, -h - 0.25 + (i % 2) * 0.05, 0.08, LOGS[i % 3] ?? TIMBER);
}

function level3(k: Kit, team: number, flames: Object3D[], place: FirePlace): void {
  const y = DECK[2];
  const h = HALF[2];
  // A stone plinth, a timber-framed shaft to the deck.
  k.box(h * 2 + 0.2, 0.5, h * 2 + 0.2, STONE, 0, 0.25, 0);
  k.box(h * 2, y - 0.5, h * 2, PLASTER, 0, 0.5 + (y - 0.5) / 2, 0);
  for (const s of [-1, 1])
    for (const t of [-h, -h / 3, h / 3, h]) {
      k.box(0.1, y - 0.5, 0.1, TIMBER_DARK, t, 0.5 + (y - 0.5) / 2, s * (h + 0.01));
      k.box(0.1, y - 0.5, 0.1, TIMBER_DARK, s * (h + 0.01), 0.5 + (y - 0.5) / 2, t);
    }
  for (const yy of [0.55, 2.1, 3.5]) {
    for (const s of [-1, 1]) {
      k.box(h * 2 + 0.06, 0.1, 0.1, TIMBER_DARK, 0, yy, s * (h + 0.02));
      k.box(0.1, 0.1, h * 2 + 0.06, TIMBER_DARK, s * (h + 0.02), yy, 0);
    }
  }
  // Steps up to the door, a lantern.
  for (let i = 0; i < 2; i++) k.box(0.8, 0.12, 0.3, STONE_LIGHT, 0, 0.44 - i * 0.2, h + 0.25 + i * 0.25);
  door(k, 0, 0.5, h + 0.0, 0.6, 1.2, false);
  k.add(new SphereGeometry(0.07, 6, 4), GLOW, [0.5, 1.55, h + 0.1], undefined, 0);
  slit(k, -0.45, 2.8, h, false);
  slit(k, 0.45, 2.8, h, false);
  // The deck juts out past the shaft on brackets, under a shingled roof.
  for (const s of [-1, 1])
    for (const t of [-h + 0.2, h - 0.2]) {
      k.box(0.08, 0.5, 0.08, TIMBER_DARK, t, y - 0.3, s * (h + 0.12), [s * 0.6, 0, 0]);
      k.box(0.08, 0.5, 0.08, TIMBER_DARK, s * (h + 0.12), y - 0.3, t, [0, 0, -s * 0.6]);
    }
  deck(k, team, y, h + 0.25, 'planks');
  deckRoof(k, y, h + 0.3, 1.0, SHINGLE, 1.6);
  // The beacon crowns the roof (under it the fire would hide).
  if (place === 'top') beacon(k, 0, y + 2.5, 0, true, flames);
  else sideFire(k, place, 3, flames);
  rounds(k, team, y + 0.06, h - 0.55, 3);
  watch(k, team, y + 0.06, 0.25, h - 0.05, 0, 4);
}

function level4(k: Kit, team: number, flames: Object3D[], place: FirePlace): void {
  const y = DECK[3];
  const h = HALF[3];
  const stoneTop = 2.4;
  // A stone lower storey with its door, a timber upper storey.
  k.box(h * 2, stoneTop, h * 2, STONE, 0, stoneTop / 2, 0);
  for (let yy = 0.35; yy < stoneTop; yy += 0.35)
    k.box(h * 2 + 0.02, 0.03, h * 2 + 0.02, STONE_DARK, 0, yy, 0);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) k.box(0.24, stoneTop, 0.24, STONE_LIGHT, sx * h, stoneTop / 2, sz * h);
  k.box(h * 2 - 0.1, y - stoneTop, h * 2 - 0.1, PLASTER, 0, stoneTop + (y - stoneTop) / 2, 0);
  // Half-timbering laid flush on the plaster: corner and middle posts, a rail, braces.
  const upper = y - stoneTop;
  const face = h - 0.05;
  for (const s of [-1, 1])
    for (const t of [-face + 0.05, 0, face - 0.05]) {
      k.box(0.1, upper, 0.03, TIMBER_DARK, t, stoneTop + upper / 2, s * (face + 0.01));
      k.box(0.03, upper, 0.1, TIMBER_DARK, s * (face + 0.01), stoneTop + upper / 2, t);
    }
  for (const s of [-1, 1]) {
    k.box(face * 2, 0.1, 0.03, TIMBER_DARK, 0, stoneTop + 0.05, s * (face + 0.01));
    k.box(0.03, 0.1, face * 2, TIMBER_DARK, s * (face + 0.01), stoneTop + 0.05, 0);
  }
  door(k, -0.35, 0, h, 0.6, 1.25, true);
  slit(k, 0.45, 1.6, h, true);
  // An outside stair up the right side to a raised door in the timber storey.
  for (let i = 0; i < 9; i++) k.box(0.5, 0.1, 0.3, TIMBER, h + 0.28, 0.25 + i * 0.28, h - 0.15 - i * 0.24);
  // A stringer under the treads, rising toward the back like the stair.
  k.box(0.08, 0.16, 2.95, TIMBER_DARK, h + 0.52, 1.25, h - 0.15 - 0.96, [0.86, 0, 0]);
  k.box(0.6, 0.1, 0.6, PLANK, h + 0.28, 2.65, -h + 0.25);
  door(k, 0, 2.7, -0.0, 0.5, 1.0, false);
  k.box(0.05, 1.0, 0.5, DOOR, h - 0.03, 3.2, -h + 0.3);
  k.window(-0.4, 3.6, h - 0.01, 'z+', 0.45);
  k.window(0.45, 3.6, h - 0.01, 'z+', 0.45);
  // An overhanging hoarding, the slate roof high over it, a bell.
  deck(k, team, y, h + 0.3, 'hoard');
  deckRoof(k, y, h + 0.35, 1.1, SLATE, 1.7);
  k.add(new CylinderGeometry(0.06, 0.16, 0.24, 9), 0xb08a3a, [0, y + 1.38, 0]);
  k.box(0.6, 0.05, 0.05, TIMBER_DARK, 0, y + 1.55, 0);
  if (place === 'top') beacon(k, 0, y + 2.7, 0, true, flames);
  else sideFire(k, place, 4, flames);
  rounds(k, team, y + 0.06, h - 0.6, 5);
  watch(k, team, y + 0.06, -0.3, h + 0.05, -0.2, 6);
}

function level5(k: Kit, team: number, flames: Object3D[], place: FirePlace): void {
  const y = DECK[4];
  const h = HALF[4];
  // A stone tower to the deck: a battered foot, string courses, an arched door.
  k.box(h * 2 + 0.3, 0.6, h * 2 + 0.3, STONE_DARK, 0, 0.3, 0);
  k.box(h * 2, y, h * 2, STONE, 0, y / 2, 0);
  for (let yy = 0.9; yy < y; yy += 0.45) k.box(h * 2 + 0.02, 0.03, h * 2 + 0.02, STONE_DARK, 0, yy, 0);
  for (const yy of [2.0, 4.0]) k.box(h * 2 + 0.12, 0.12, h * 2 + 0.12, STONE_LIGHT, 0, yy, 0);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) k.box(0.26, y, 0.26, STONE_LIGHT, sx * h, y / 2, sz * h);
  door(k, 0, 0, h + 0.15, 0.7, 1.35, true);
  // A pointed arch of three stones over the door.
  for (const s of [-1, 1]) k.box(0.42, 0.14, 0.14, STONE_LIGHT, s * 0.2, 1.55, h + 0.18, [0, 0, -s * 0.5]);
  k.box(0.18, 0.18, 0.16, STONE_LIGHT, 0, 1.68, h + 0.19);
  k.box(1.1, 0.12, 0.3, STONE_LIGHT, 0, 0.06, h + 0.3);
  for (const yy of [2.6, 3.8]) {
    slit(k, -0.5, yy, h, true);
    slit(k, 0.5, yy, h, true);
  }
  k.window(0, 4.6, h + 0.01, 'z+', 0.5, STONE_DARK);
  banner(k, team, -0.62, 2.3, h + 0.03, 0.34, 1.0);
  banner(k, team, 0.62, 2.3, h + 0.03, 0.34, 1.0);
  // Corbels and a crenellated parapet, the watch over it.
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const t = -h + (2 * h * (i + 0.5)) / 5;
      k.box(0.16, 0.22, 0.16, STONE_DARK, t, y - 0.12, s * (h + 0.06));
      k.box(0.16, 0.22, 0.16, STONE_DARK, s * (h + 0.06), y - 0.12, t);
    }
  deck(k, team, y, h + 0.12, 'merlons');
  // A stair turret at the back corner, under a slate cone, and the beacon at the front.
  k.add(new CylinderGeometry(0.42, 0.45, y + 1.5, 10), STONE, [-h + 0.1, (y + 1.5) / 2, -h + 0.1]);
  k.add(new CylinderGeometry(0, 0.58, 1.2, 10), SLATE, [-h + 0.1, y + 2.1, -h + 0.1]);
  k.add(new SphereGeometry(0.06, 6, 4), GOLD, [-h + 0.1, y + 2.72, -h + 0.1]);
  for (const yy of [1.8, 3.4, 5.0]) k.box(0.07, 0.3, 0.05, 0x241a12, -h + 0.1, yy, -h + 0.53);
  if (place === 'top') beacon(k, h - 0.25, y + 0.06, h - 0.25, true, flames);
  else sideFire(k, place, 5, flames);
  pennant(k, team, h - 0.2, y + 0.4, -h + 0.2);
  rounds(k, team, y + 0.06, h - 0.7, 8);
  watch(k, team, y + 0.06, -0.2, h - 0.15, 0, 9);
  watch(k, team, y + 0.06, h - 0.15, 0.0, Math.PI / 2, 10);
}

/**
 * The Warden's Tower in five levels (see the module comment): I a log lookout on four legs, a
 * ladder, a rail; II a boarded room with a door at the foot, the deck under a thatched roof, a
 * sentry walking it; III a timber-framed tower on a stone plinth, steps to the door, an
 * overhanging deck on brackets, a brazier, two on watch; IV stone below, timber above, an outside
 * stair to a raised door, a hoarding under a slate roof with a bell; V all stone, an arched door
 * with banners, a crenellated top on corbels, a stair turret, a beacon, a guard at the door.
 */
export function wardensTower(
  team: number,
  place: FirePlace = 'top',
): {
  root: Group;
  setLevel(level: number, upgrading: boolean): void;
  /** Lights (or puts out) the signal fire. */
  setSignal(on: boolean): void;
  /** Shows `n` of the level's watchmen (the tower's real crew; all of them until called). */
  setCrew(n: number): void;
} {
  const d = new Dressing();
  const flames: Object3D[] = [];
  const crews: Object3D[][] = [];
  const builders = [level1, level2, level3, level4, level5];
  builders.forEach((make, i) => {
    const k = new Kit();
    // Trodden ground round the foot, gravel from III.
    k.add(
      new CylinderGeometry(1.5, 1.5, 0.02, 16),
      i >= 2 ? 0xa39a88 : 0x8a7050,
      [0, 0.012, 0],
      undefined,
      0.03,
    );
    crewSink = [];
    make(k, team, flames, place);
    crews.push(crewSink);
    crewSink = null;
    d.only(i + 1, k);
    if (i > 0) d.building(i + 1, scaffold(new Kit(), -1.5, 1.5, -1.5, 1.5, DECK[i] ?? 4));
  });
  const done = d.done();
  return {
    root: done.root as Group,
    setLevel: done.setLevel,
    setSignal: (on) => {
      for (const f of flames) f.visible = on;
    },
    setCrew: (n) => {
      for (const crew of crews) crew.forEach((p, i) => (p.visible = i < n));
    },
  };
}
