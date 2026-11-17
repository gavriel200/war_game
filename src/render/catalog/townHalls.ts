/**
 * Level 1 town hall options. All share a ~6x5 m footprint (sim radius 3.2),
 * a door facing +z, team-colored details, and a wood stockpile that grows
 * with the player's wood.
 */
import {
  BoxGeometry,
  type BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  Shape,
} from 'three';
import { createRng, rngFloat, rngRange } from '../../sim/core/rng';
import { mergeParts, PAINTED_FLAT, painted, shadeVertical } from '../models/geometryKit';
import { part, pivot, shade } from '../models/modelKit';
import type { VariantMeta } from './types';

export interface TownHallModel {
  root: Group;
  /** Shows the wood stockpile growing with the player's wood. */
  setWoodStock(wood: number): void;
}

export interface TownHallVariant extends VariantMeta {
  build(teamColor: number): TownHallModel;
}

// ---------------------------------------------------------------- palette

const WOOD = 0xa8733f;
const WOOD_DARK = 0x5c3b22;
const STONE = 0x9d978c;
const STONE_DARK = 0x7d786f;
const THATCH = 0xcfa75a;
const THATCH_DARK = 0xa9843f;
const WINDOW = 0x2e231a;
const GOLD = 0xe2b64a;
const PLASTER = 0xefe6d2;
const BARK = 0x6b4a2f;

// ---------------------------------------------------------------- shared details

/** Triangular prism roof, ridge along z, sitting on y = 0. */
export function gableRoof(width: number, height: number, depth: number): BufferGeometry {
  const shape = new Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(0, height);
  shape.closePath();
  const geo = new ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/** Stack of logs that fills up as wood is gathered (one log per 15 wood, max 12). */
function woodPile(parent: Group, x: number, z: number, rotY = 0): (wood: number) => void {
  const pile = pivot(parent, x, 0, z);
  pile.rotation.y = rotY;
  const logGeo = new CylinderGeometry(0.17, 0.17, 1.9, 7);
  const layout = [5, 4, 2, 1];
  const logs: Mesh[] = [];
  layout.forEach((perLayer, layer) => {
    for (let i = 0; i < perLayer; i++) {
      const log = part(
        logGeo,
        (layer + i) % 3 === 0 ? 0x4f3622 : BARK,
        0,
        0.18 + layer * 0.31,
        (i - (perLayer - 1) / 2) * 0.36,
        pile,
        { rotation: [0, 0, Math.PI / 2] },
      );
      log.visible = false;
      logs.push(log);
    }
  });
  return (wood) => {
    const visible = Math.min(logs.length, Math.ceil(wood / 15));
    logs.forEach((log, i) => (log.visible = i < visible));
  };
}

/** Cloth banner hanging from a short rod, with gold trim and emblem. Faces +z. */
export function hangingBanner(
  parent: Group,
  team: number,
  x: number,
  top: number,
  z: number,
  w = 0.6,
  h = 1.3,
): void {
  const g = pivot(parent, x, top, z);
  part(new CylinderGeometry(0.03, 0.03, w + 0.2, 5), WOOD_DARK, 0, 0, 0, g, {
    rotation: [0, 0, Math.PI / 2],
  });
  part(new BoxGeometry(w, h, 0.04), team, 0, -h / 2, 0.01, g);
  part(new BoxGeometry(w, 0.08, 0.05), GOLD, 0, -h + 0.04, 0.01, g);
  part(new BoxGeometry(w * 0.32, w * 0.32, 0.05), GOLD, 0, -h * 0.42, 0.02, g, {
    rotation: [0, 0, Math.PI / 4],
  });
}

/** Pole with a triangular pennant flying toward +x. */
export function pennant(parent: Group, team: number, x: number, y: number, z: number, poleH = 1.4): void {
  part(new CylinderGeometry(0.035, 0.04, poleH, 5), WOOD_DARK, x, y + poleH / 2, z, parent);
  const shape = new Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.9, -0.22);
  shape.lineTo(0, -0.45);
  shape.closePath();
  part(
    new ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }),
    team,
    x,
    y + poleH - 0.02,
    z,
    parent,
  );
}

/** Tall flag pole with a rectangular team flag. */
export function flagPole(parent: Group, team: number, x: number, z: number, h = 5.2): void {
  part(new CylinderGeometry(0.06, 0.07, h, 6), WOOD_DARK, x, h / 2, z, parent);
  part(new BoxGeometry(1.3, 0.85, 0.04), team, x + 0.7, h - 0.5, z, parent);
  part(new BoxGeometry(1.3, 0.1, 0.05), GOLD, x + 0.7, h - 0.88, z, parent);
  part(new IcosahedronGeometry(0.09, 0), GOLD, x, h + 0.05, z, parent);
}

/** Planter with little flowers, under a window. */
function flowerBox(parent: Group, x: number, y: number, z: number): void {
  part(new BoxGeometry(0.75, 0.16, 0.2), WOOD_DARK, x, y, z, parent);
  const colors = [0xe0413a, 0xf3c53e, 0xf08cb4, 0xe0413a, 0xffffff];
  colors.forEach((c, i) =>
    part(new IcosahedronGeometry(0.06, 0), c, x - 0.3 + i * 0.15, y + 0.12, z, parent, { castShadow: false }),
  );
}

function torch(parent: Group, x: number, y: number, z: number): void {
  part(new CylinderGeometry(0.03, 0.04, 0.45, 5), WOOD_DARK, x, y, z, parent);
  part(new ConeGeometry(0.07, 0.2, 6), 0xffa53a, x, y + 0.3, z, parent, { glow: true });
}

/** Round painted shield facing +z (rotate the parent for other walls). */
function shield(
  parent: Group,
  team: number,
  x: number,
  y: number,
  z: number,
  rotY: number,
  alt: boolean,
): void {
  const g = pivot(parent, x, y, z);
  g.rotation.y = rotY;
  part(new CylinderGeometry(0.32, 0.32, 0.05, 10), alt ? 0xf1ece0 : team, 0, 0, 0, g, {
    rotation: [Math.PI / 2, 0, 0],
  });
  part(new BoxGeometry(0.1, 0.62, 0.055), alt ? team : 0xf1ece0, 0, 0, 0.005, g);
  part(new IcosahedronGeometry(0.08, 0), GOLD, 0, 0, 0.04, g);
}

function windowWithShutters(parent: Group, team: number, x: number, y: number, z: number): void {
  part(new BoxGeometry(0.6, 0.55, 0.08), WINDOW, x, y, z, parent);
  part(new BoxGeometry(0.28, 0.6, 0.05), team, x - 0.45, y, z + 0.03, parent);
  part(new BoxGeometry(0.28, 0.6, 0.05), team, x + 0.45, y, z + 0.03, parent);
}

// ---------------------------------------------------------------- variants

function timberLonghouse(team: number): TownHallModel {
  const root = new Group();
  const W = 5.4;
  const D = 4.4;
  const H = 2.3;
  const b = 0.4;
  part(new BoxGeometry(W + 0.6, b, D + 0.6), STONE, 0, b / 2, 0, root);
  part(new BoxGeometry(W, H, D), WOOD, 0, b + H / 2, 0, root);
  const post = new BoxGeometry(0.26, H + 0.05, 0.26);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) part(post, WOOD_DARK, (sx * W) / 2, b + H / 2, (sz * D) / 2, root);
  }
  part(new BoxGeometry(W + 0.1, 0.2, 0.22), WOOD_DARK, 0, b + H - 0.1, D / 2 + 0.02, root);
  part(gableRoof(W + 1, 2.3, D + 1), THATCH, 0, b + H, 0, root);
  part(new BoxGeometry(0.22, 0.22, D + 1.1), THATCH_DARK, 0, b + H + 2.25, 0, root);

  // Door with team-colored frame.
  part(new BoxGeometry(1.35, 1.9, 0.1), shade(team, 0.8), 0, b + 0.95, D / 2 + 0.03, root);
  part(new BoxGeometry(1.0, 1.6, 0.06), WOOD_DARK, 0, b + 0.8, D / 2 + 0.08, root);
  for (const sx of [-1, 1]) {
    windowWithShutters(root, team, sx * 1.95, b + 1.45, D / 2 + 0.03);
    flowerBox(root, sx * 1.95, b + 1.05, D / 2 + 0.14);
    hangingBanner(root, team, sx * 1.08, b + H - 0.25, D / 2 + 0.06, 0.45, 1.15);
    part(new BoxGeometry(0.08, 0.55, 0.6), WINDOW, (sx * W) / 2 + sx * 0.02, b + 1.45, 0, root);
  }
  part(new BoxGeometry(0.65, 1.9, 0.65), STONE_DARK, 1.5, b + H + 1.3, -1.1, root);
  pennant(root, team, 0, b + H + 2.3, D / 2 + 0.45);
  flagPole(root, team, -W / 2 - 0.9, D / 2 + 0.6);
  const crate = new BoxGeometry(0.6, 0.6, 0.6);
  part(crate, WOOD, 1.65, 0.3, D / 2 + 0.85, root, { rotation: [0, 0.3, 0] });
  part(crate, WOOD_DARK, 2.25, 0.3, D / 2 + 0.55, root, { rotation: [0, -0.2, 0] });
  return { root, setWoodStock: woodPile(root, W / 2 + 0.95, -0.4) };
}

function stoneHall(team: number): TownHallModel {
  const root = new Group();
  const W = 5.2;
  const D = 4.2;
  const H = 2.6;
  part(new BoxGeometry(W + 0.4, 0.3, D + 0.4), STONE_DARK, 0, 0.15, 0, root);
  part(new BoxGeometry(W, H, D), STONE, 0, 0.3 + H / 2, 0, root);
  // Corner quoins.
  const quoin = new BoxGeometry(0.4, 0.35, 0.4);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        part(quoin, STONE_DARK, (sx * W) / 2, 0.55 + i * 0.6, (sz * D) / 2, root);
      }
    }
  }
  part(gableRoof(W + 0.8, 2.6, D + 0.8), 0x5d6b7a, 0, 0.3 + H, 0, root);
  part(new BoxGeometry(0.2, 0.2, D + 0.9), 0x47525e, 0, 0.3 + H + 2.55, 0, root);

  // Arched door.
  part(new BoxGeometry(1.1, 1.5, 0.12), WOOD_DARK, 0, 0.3 + 0.75, D / 2 + 0.02, root);
  part(
    new CylinderGeometry(0.55, 0.55, 0.12, 10, 1, false, 0, Math.PI),
    WOOD_DARK,
    0,
    1.8,
    D / 2 + 0.02,
    root,
    {
      rotation: [Math.PI / 2, Math.PI / 2, 0],
    },
  );
  part(new BoxGeometry(1.1, 0.06, 0.14), 0x3a3a3a, 0, 1.2, D / 2 + 0.05, root);
  part(new BoxGeometry(1.1, 0.06, 0.14), 0x3a3a3a, 0, 0.7, D / 2 + 0.05, root);
  // Tall banners beside the door, torches, round gable window.
  hangingBanner(root, team, -1.7, 0.3 + H - 0.1, D / 2 + 0.06, 0.65, 1.6);
  hangingBanner(root, team, 1.7, 0.3 + H - 0.1, D / 2 + 0.06, 0.65, 1.6);
  torch(root, -0.85, 1.6, D / 2 + 0.12);
  torch(root, 0.85, 1.6, D / 2 + 0.12);
  part(new CylinderGeometry(0.32, 0.32, 0.1, 10), WINDOW, 0, 0.3 + H + 0.9, D / 2 + 0.4, root, {
    rotation: [Math.PI / 2, 0, 0],
  });
  part(new CylinderGeometry(0.38, 0.38, 0.08, 10), GOLD, 0, 0.3 + H + 0.9, D / 2 + 0.37, root, {
    rotation: [Math.PI / 2, 0, 0],
  });
  // Side windows (tall, narrow).
  for (const sz of [-1.2, 0, 1.2]) {
    part(new BoxGeometry(0.08, 0.8, 0.35), WINDOW, W / 2 + 0.01, 1.7, sz, root);
  }
  part(new BoxGeometry(0.7, 2.0, 0.7), STONE_DARK, -1.4, 0.3 + H + 1.3, -1.0, root);
  flagPole(root, team, W / 2 + 0.6, D / 2 + 0.8, 4.8);
  return { root, setWoodStock: woodPile(root, -W / 2 - 0.95, 0.2) };
}

function nordicLonghall(team: number): TownHallModel {
  const root = new Group();
  const W = 4.2;
  const D = 5.8;
  const H = 1.8;
  const DARK_WOOD = 0x5a3b26;
  part(new BoxGeometry(W + 0.4, 0.25, D + 0.4), STONE_DARK, 0, 0.125, 0, root);
  part(new BoxGeometry(W, H, D), DARK_WOOD, 0, 0.25 + H / 2, 0, root);
  // Vertical plank lines on the side walls.
  for (let i = 0; i < 9; i++) {
    const z = -D / 2 + 0.35 + i * 0.64;
    for (const sx of [-1, 1]) {
      part(new BoxGeometry(0.04, H, 0.05), 0x3e2817, (sx * W) / 2 + sx * 0.02, 0.25 + H / 2, z, root);
    }
  }
  part(gableRoof(W + 1.6, 3.0, D + 0.6), 0x4a3a2c, 0, 0.25 + H - 0.2, 0, root);
  // Crossed gable beams with carved team-colored tips at both ends.
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const beam = pivot(root, 0, 0.25 + H + 2.75, (sz * (D + 0.6)) / 2);
      beam.rotation.z = sx * 0.55;
      part(new BoxGeometry(0.14, 1.3, 0.14), DARK_WOOD, 0, 0.45, 0, beam);
      part(new IcosahedronGeometry(0.14, 0), team, 0, 1.1, 0, beam);
    }
  }
  // Shields along both side walls.
  for (let i = 0; i < 3; i++) {
    const z = -1.6 + i * 1.6;
    shield(root, team, W / 2 + 0.06, 0.25 + H * 0.55, z, Math.PI / 2, i % 2 === 1);
    shield(root, team, -W / 2 - 0.06, 0.25 + H * 0.55, z, -Math.PI / 2, i % 2 === 0);
  }
  // Door on the gable end, with banner and torches.
  part(new BoxGeometry(1.1, 1.5, 0.1), 0x2e1e12, 0, 0.25 + 0.75, D / 2 + 0.02, root);
  part(new BoxGeometry(1.4, 0.18, 0.16), shade(team, 0.85), 0, 0.25 + 1.6, D / 2 + 0.05, root);
  torch(root, -0.9, 1.4, D / 2 + 0.1);
  torch(root, 0.9, 1.4, D / 2 + 0.1);
  hangingBanner(root, team, 0, 0.25 + H + 1.0, D / 2 + 0.32, 0.7, 0.9);
  flagPole(root, team, -W / 2 - 0.8, D / 2 - 0.4);
  return { root, setWoodStock: woodPile(root, W / 2 + 1.0, -1.2) };
}

function tudorManor(team: number): TownHallModel {
  const root = new Group();
  const W = 5.0;
  const D = 4.0;
  const H1 = 2.0;
  const H2 = 1.7;
  const BEAM = 0x4a3222;
  part(new BoxGeometry(W + 0.4, 0.3, D + 0.4), STONE, 0, 0.15, 0, root);
  part(new BoxGeometry(W, H1, D), PLASTER, 0, 0.3 + H1 / 2, 0, root);
  const y2 = 0.3 + H1;
  part(new BoxGeometry(W + 0.4, H2, D + 0.4), PLASTER, 0, y2 + H2 / 2, 0, root);

  // Timber framing on the front of both floors.
  const frontZ1 = D / 2 + 0.02;
  const frontZ2 = D / 2 + 0.22;
  for (const x of [-W / 2, -W / 4, W / 4, W / 2]) {
    part(new BoxGeometry(0.16, H1, 0.06), BEAM, x, 0.3 + H1 / 2, frontZ1, root);
  }
  for (const x of [-(W + 0.4) / 2, -1.25, 0, 1.25, (W + 0.4) / 2]) {
    part(new BoxGeometry(0.16, H2, 0.06), BEAM, x, y2 + H2 / 2, frontZ2, root);
  }
  part(new BoxGeometry(W + 0.5, 0.18, 0.08), BEAM, 0, y2, frontZ2, root);
  part(new BoxGeometry(W + 0.5, 0.16, 0.08), BEAM, 0, y2 + H2, frontZ2, root);
  for (const sx of [-1, 1]) {
    for (const x of [0.62, 1.88]) {
      part(new BoxGeometry(0.12, 1.9, 0.05), BEAM, sx * x, y2 + H2 / 2, frontZ2, root, {
        rotation: [0, 0, sx * 0.62],
      });
    }
  }
  // Side framing.
  for (const sx of [-1, 1]) {
    for (const z of [-D / 2, 0, D / 2]) {
      part(new BoxGeometry(0.06, H1, 0.16), BEAM, (sx * W) / 2 + sx * 0.02, 0.3 + H1 / 2, z, root);
    }
  }
  part(gableRoof(W + 1.2, 2.2, D + 1.0), 0xa5452f, 0, y2 + H2, 0, root);
  part(new BoxGeometry(0.2, 0.2, D + 1.1), 0x7f3322, 0, y2 + H2 + 2.15, 0, root);

  // Team door, windows with light frames, hanging sign.
  part(new BoxGeometry(1.0, 1.6, 0.1), team, -0.0, 0.3 + 0.8, frontZ1 + 0.02, root);
  part(new BoxGeometry(0.1, 0.1, 0.06), GOLD, 0.3, 1.1, frontZ1 + 0.08, root);
  for (const x of [-1.85, 1.85]) {
    part(new BoxGeometry(0.75, 0.7, 0.06), 0xeedfb4, x, 1.3, frontZ1 + 0.02, root);
    part(new BoxGeometry(0.6, 0.55, 0.07), WINDOW, x, 1.3, frontZ1 + 0.03, root);
  }
  for (const x of [-1.85, -0.62, 0.62, 1.85]) {
    part(new BoxGeometry(0.5, 0.6, 0.07), WINDOW, x, y2 + 0.85, frontZ2 + 0.02, root);
  }
  const sign = pivot(root, 1.35, y2 - 0.25, frontZ1 + 0.1);
  part(new BoxGeometry(0.06, 0.06, 0.7), BEAM, 0, 0, 0.3, sign);
  part(new BoxGeometry(0.06, 0.55, 0.45), team, 0, -0.32, 0.5, sign);
  part(new BoxGeometry(0.07, 0.18, 0.18), GOLD, 0, -0.32, 0.5, sign, { rotation: [Math.PI / 4, 0, 0] });
  part(new BoxGeometry(0.6, 2.2, 0.6), 0x9a4a35, -1.5, y2 + H2 + 1.2, -0.9, root);
  pennant(root, team, 0, y2 + H2 + 2.2, D / 2 + 0.45);
  flowerBox(root, -1.85, 0.85, frontZ1 + 0.12);
  flowerBox(root, 1.85, 0.85, frontZ1 + 0.12);
  return { root, setWoodStock: woodPile(root, W / 2 + 0.95, -0.6) };
}

function palisadeHall(team: number): TownHallModel {
  const root = new Group();
  const W = 3.6;
  const D = 3.0;
  const H = 2.0;
  part(new BoxGeometry(W + 0.4, 0.3, D + 0.4), STONE, 0, 0.15, -0.3, root);
  part(new BoxGeometry(W, H, D), WOOD, 0, 0.3 + H / 2, -0.3, root);
  part(gableRoof(W + 0.9, 2.0, D + 0.9), THATCH, 0, 0.3 + H, -0.3, root);
  part(new BoxGeometry(1.0, 1.5, 0.08), shade(team, 0.8), 0, 0.3 + 0.75, D / 2 - 0.28, root);
  for (const sx of [-1, 1]) windowWithShutters(root, team, sx * 1.2, 1.5, D / 2 - 0.27);

  // Palisade ring of sharpened logs, merged into one mesh, with a gate gap at +z.
  const R = 3.75;
  const logs: BufferGeometry[] = [];
  const count = 64;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    if (Math.abs(a - Math.PI / 2) < 0.32) continue; // gate gap facing +z
    const h = 1.5 + ((i * 37) % 7) * 0.05;
    const x = Math.cos(a) * R;
    const z = Math.sin(a) * R;
    logs.push(
      painted(new CylinderGeometry(0.15, 0.17, h, 6), i % 3 ? BARK : 0x5e4129, {
        at: [x, h / 2, z],
        seed: i,
      }),
    );
    logs.push(painted(new ConeGeometry(0.15, 0.3, 6), 0x8a6a48, { at: [x, h + 0.15, z], seed: i }));
  }
  const wall = new Mesh(mergeParts(logs), PAINTED_FLAT);
  wall.castShadow = true;
  wall.receiveShadow = true;
  root.add(wall);
  // Gate posts with banners and torches.
  for (const sx of [-1, 1]) {
    const x = sx * 1.2;
    part(new CylinderGeometry(0.2, 0.22, 2.6, 6), WOOD_DARK, x, 1.3, R - 0.15, root);
    part(new ConeGeometry(0.22, 0.35, 6), WOOD_DARK, x, 2.78, R - 0.15, root);
    hangingBanner(root, team, x, 2.35, R + 0.08, 0.45, 1.2);
    torch(root, x - sx * 0.25, 1.4, R + 0.1);
  }
  part(new BoxGeometry(2.8, 0.22, 0.25), WOOD_DARK, 0, 2.45, R - 0.15, root);
  flagPole(root, team, -1.6, -1.9, 5.6);
  return { root, setWoodStock: woodPile(root, 2.1, 0.6, Math.PI / 2) };
}

function guildHall(team: number): TownHallModel {
  const root = new Group();
  const W = 5.0;
  const D = 3.6;
  const H1 = 2.0;
  const H2 = 1.8;
  part(new BoxGeometry(W + 0.6, 0.3, D + 1.4), STONE, 0, 0.15, 0.4, root);
  part(new BoxGeometry(W - 0.4, H1, D - 0.4), STONE_DARK, 0, 0.3 + H1 / 2, -0.2, root);
  // Front arcade pillars.
  for (const x of [-2.2, -0.75, 0.75, 2.2]) {
    part(new CylinderGeometry(0.17, 0.2, H1, 8), STONE, x, 0.3 + H1 / 2, D / 2 + 0.4, root);
  }
  const y2 = 0.3 + H1;
  part(new BoxGeometry(W + 0.2, 0.25, D + 1.0), WOOD_DARK, 0, y2 + 0.12, 0.3, root);
  part(new BoxGeometry(W, H2, D + 0.8), shade(team, 0.95), 0, y2 + 0.25 + H2 / 2, 0.3, root);
  for (const x of [-W / 2, 0, W / 2]) {
    part(new BoxGeometry(0.16, H2, 0.06), WOOD_DARK, x, y2 + 0.25 + H2 / 2, D / 2 + 0.72, root);
  }
  for (const x of [-1.4, 1.4]) {
    part(new BoxGeometry(0.75, 0.75, 0.07), 0xf1e6c8, x, y2 + 1.15, D / 2 + 0.71, root);
    part(new BoxGeometry(0.6, 0.6, 0.08), WINDOW, x, y2 + 1.15, D / 2 + 0.72, root);
  }
  const yRoof = y2 + 0.25 + H2;
  part(gableRoof(W + 0.8, 2.4, D + 1.6), 0x5b4636, 0, yRoof, 0.3, root);
  // Bell tower on the ridge.
  part(new BoxGeometry(0.8, 1.0, 0.8), WOOD, 0, yRoof + 2.6, 0.0, root);
  part(new BoxGeometry(0.5, 0.6, 0.85), WINDOW, 0, yRoof + 2.6, 0.0, root);
  part(new ConeGeometry(0.75, 1.1, 4), 0x5d6b7a, 0, yRoof + 3.65, 0.0, root, {
    rotation: [0, Math.PI / 4, 0],
  });
  part(new ConeGeometry(0.16, 0.24, 8), GOLD, 0, yRoof + 2.5, 0.0, root);
  // Striped awning over the arcade.
  for (let i = 0; i < 8; i++) {
    part(
      new BoxGeometry(W / 8, 0.05, 0.9),
      i % 2 ? 0xf3ecdc : team,
      -W / 2 + W / 16 + (i * W) / 8,
      y2 - 0.25,
      D / 2 + 1.0,
      root,
      {
        rotation: [0.35, 0, 0],
      },
    );
  }
  hangingBanner(root, team, -0.55, yRoof - 0.15, D / 2 + 0.76, 0.45, 1.25);
  hangingBanner(root, team, 0.55, yRoof - 0.15, D / 2 + 0.76, 0.45, 1.25);
  part(new BoxGeometry(1.0, 1.5, 0.08), WOOD_DARK, 0, 0.3 + 0.75, D / 2 - 0.38, root);
  torch(root, -1.5, 1.5, D / 2 - 0.3);
  torch(root, 1.5, 1.5, D / 2 - 0.3);
  return { root, setWoodStock: woodPile(root, W / 2 + 0.95, -0.8) };
}

// ---------------------------------------------------------------- round 2: log longhall

const LOG_COLORS = [0x7a5232, 0x6b4a2f, 0x86593a];
const LOG_END = 0xc79a64;

/** A horizontal log from `a` to `b` along x or z, with pale cut ends. */
function log(
  parts: BufferGeometry[],
  axis: 'x' | 'z',
  from: number,
  to: number,
  y: number,
  across: number,
  r: number,
  color: number,
  seed: number,
): void {
  const length = to - from;
  const mid = (from + to) / 2;
  const rot: [number, number, number] = axis === 'x' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0];
  const at = (t: number): [number, number, number] => (axis === 'x' ? [t, y, across] : [across, y, t]);
  parts.push(
    painted(new CylinderGeometry(r, r * 1.04, length, 7), color, { at: at(mid), rot, jitter: 0.1, seed }),
  );
  for (const end of [from, to]) {
    parts.push(
      painted(new CylinderGeometry(r * 0.92, r * 0.92, 0.015, 7), LOG_END, {
        at: at(end),
        rot,
        jitter: 0.04,
      }),
    );
  }
}

/**
 * Log-cabin longhall: interlocking stacked logs with crossed corners, plank
 * gables, shingled roof, fieldstone footing. No flag; the team color is on
 * shields and banners. `carved` adds a porch, dragon-head beams, a painted
 * eave band and antlers.
 */
function logLonghall(team: number, carved: boolean): TownHallModel {
  const root = new Group();
  const W = 4.4;
  const D = 6.0;
  const r = 0.12;
  const rows = 8;
  const base = 0.3;
  const step = 2 * r * 0.92;
  const overhang = 0.28;
  const parts: BufferGeometry[] = [];
  const rng = createRng(11);

  // Fieldstone footing.
  parts.push(
    painted(new BoxGeometry(W + 0.5, base, D + 0.5), 0x6f6a62, { at: [0, base / 2, 0], jitter: 0.06 }),
  );
  for (const [axis, half, length] of [
    ['x', D / 2 + 0.25, W + 0.5],
    ['z', W / 2 + 0.25, D + 0.5],
  ] as const) {
    for (const side of [-1, 1]) {
      for (let t = -length / 2; t <= length / 2; t += 0.42) {
        const p: [number, number, number] =
          axis === 'x' ? [t, base * 0.75, side * half] : [side * half, base * 0.75, t];
        parts.push(
          painted(
            new DodecahedronGeometry(rngRange(rng, 0.13, 0.18), 0),
            rngFloat(rng) < 0.5 ? 0x8d887e : 0x7b766d,
            {
              at: p,
              scale: [1.2, 0.8, 1],
              rot: [rngFloat(rng) * 3, rngFloat(rng) * 3, 0],
              jitter: 0.1,
            },
          ),
        );
      }
    }
  }

  // Interlocking log walls with a door gap in the front.
  const doorHalf = 0.6;
  const doorTop = base + 1.55;
  for (let k = 0; k < rows; k++) {
    const yFront = base + r + k * step;
    const ySide = yFront + step / 2;
    const color = LOG_COLORS[k % LOG_COLORS.length] ?? 0x6b4a2f;
    for (const sz of [-1, 1]) {
      const z = (sz * D) / 2;
      if (sz === 1 && yFront < doorTop) {
        log(parts, 'x', -W / 2 - overhang, -doorHalf, yFront, z, r, color, k * 4);
        log(parts, 'x', doorHalf, W / 2 + overhang, yFront, z, r, color, k * 4 + 1);
      } else {
        log(parts, 'x', -W / 2 - overhang, W / 2 + overhang, yFront, z, r, color, k * 4 + 2);
      }
    }
    for (const sx of [-1, 1]) {
      log(parts, 'z', -D / 2 - overhang, D / 2 + overhang, ySide, (sx * W) / 2, r, color, k * 4 + 3);
    }
  }
  const wallTop = base + rows * step + r;

  // Plank gables with battens.
  const roofH = 2.4;
  const halfRoof = (W + 1.4) / 2;
  const gable = new Shape();
  gable.moveTo(-W / 2 - 0.1, 0);
  gable.lineTo(W / 2 + 0.1, 0);
  gable.lineTo(0, roofH - 0.15);
  gable.closePath();
  for (const sz of [-1, 1]) {
    parts.push(
      painted(new ExtrudeGeometry(gable, { depth: 0.08, bevelEnabled: false }), 0x5a3b26, {
        at: [0, wallTop, (sz * D) / 2 - 0.04],
        jitter: 0.05,
      }),
    );
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.75;
      const h = (roofH - 0.15) * (1 - Math.abs(x) / (W / 2 + 0.1));
      parts.push(
        painted(new BoxGeometry(0.05, h, 0.03), 0x3e2817, { at: [x, wallTop + h / 2, sz * (D / 2 + 0.05)] }),
      );
    }
  }

  // Shingled roof: two slabs with darker shingle rows.
  const slope = Math.sqrt(halfRoof * halfRoof + roofH * roofH);
  const angle = Math.atan2(roofH, halfRoof);
  const roofBase = wallTop - 0.05;
  for (const side of [-1, 1]) {
    const theta = side === -1 ? angle : -angle;
    const cx = (side * halfRoof) / 2;
    const cy = roofBase + roofH / 2;
    parts.push(
      painted(new BoxGeometry(slope, 0.16, D + 0.9), 0x4a3a2c, {
        at: [cx, cy, 0],
        rot: [0, 0, theta],
        jitter: 0.08,
      }),
    );
    const strips = 8;
    for (let j = 0; j < strips; j++) {
      const u = ((j + 0.5) / strips) * slope - slope / 2;
      parts.push(
        painted(new BoxGeometry(slope / strips / 2.5, 0.05, D + 0.95), 0x3a2d22, {
          at: [
            cx + u * Math.cos(theta) - 0.1 * Math.sin(theta),
            cy + u * Math.sin(theta) + 0.1 * Math.cos(theta),
            0,
          ],
          rot: [0, 0, theta],
          jitter: 0.1,
          seed: j,
        }),
      );
    }
  }
  parts.push(painted(new BoxGeometry(0.22, 0.22, D + 1.0), 0x3e2817, { at: [0, roofBase + roofH, 0] }));

  // Props: firewood stack and barrels.
  for (let i = 0; i < 6; i++) {
    const row = i < 3 ? 0 : i < 5 ? 1 : 2;
    const col = i < 3 ? i : i < 5 ? i - 3 : 0;
    const n = [3, 2, 1][row] ?? 1;
    parts.push(
      painted(new CylinderGeometry(0.09, 0.09, 0.7, 6), LOG_COLORS[i % 3] ?? 0x6b4a2f, {
        at: [-W / 2 - 0.7, 0.09 + row * 0.16, D / 2 - 0.6 + (col - (n - 1) / 2) * 0.19],
        rot: [0, 0, Math.PI / 2],
        seed: i,
      }),
    );
  }
  for (const [x, z] of carved
    ? [
        [W / 2 - 0.2, D / 2 + 0.7],
        [W / 2 + 0.3, D / 2 + 0.45],
      ]
    : [[W / 2 - 0.2, D / 2 + 0.6]]) {
    parts.push(
      painted(new CylinderGeometry(0.22, 0.2, 0.55, 9), 0x8a5a34, {
        at: [x ?? 0, 0.275, z ?? 0],
        jitter: 0.06,
      }),
    );
    for (const y of [0.12, 0.43]) {
      parts.push(
        painted(new CylinderGeometry(0.225, 0.225, 0.04, 9), 0x3a3530, {
          at: [x ?? 0, y, z ?? 0],
          jitter: 0,
        }),
      );
    }
  }

  const body = new Mesh(
    shadeVertical(mergeParts(parts), { bottom: 0.82, top: 1.05, underside: 0.85 }),
    PAINTED_FLAT,
  );
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  // Crossed gable beams: carved dragon heads or team-colored knobs.
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const beam = pivot(root, 0, roofBase + roofH - 0.2, sz * (D / 2 + 0.45));
      beam.rotation.z = sx * 0.55;
      part(new BoxGeometry(0.13, 1.25, 0.13), 0x3e2817, 0, 0.45, 0, beam);
      if (carved) {
        part(new ConeGeometry(0.1, 0.38, 5), team, 0, 1.15, sz * 0.12, beam, { rotation: [sz * 0.9, 0, 0] });
        part(new BoxGeometry(0.14, 0.12, 0.2), shade(team, 0.75), 0, 1.02, sz * 0.05, beam);
      } else {
        part(new IcosahedronGeometry(0.14, 0), team, 0, 1.1, 0, beam);
      }
    }
  }

  // Door with iron bands, torches, shields along the sides.
  const front = D / 2 + 0.02;
  part(new BoxGeometry(1.15, 1.5, 0.1), 0x2e1e12, 0, base + 0.75, front, root);
  for (const y of [base + 0.35, base + 1.15])
    part(new BoxGeometry(1.15, 0.06, 0.13), 0x3a3a3a, 0, y, front + 0.01, root);
  part(new BoxGeometry(1.45, 0.16, 0.18), shade(team, 0.85), 0, doorTop + 0.05, front + 0.03, root);
  torch(root, -0.95, 1.45, front + 0.12);
  torch(root, 0.95, 1.45, front + 0.12);
  for (let i = 0; i < 3; i++) {
    const z = -1.8 + i * 1.8;
    const wallX = W / 2 + r + 0.05;
    shield(root, team, wallX, base + 1.05, z, Math.PI / 2, i % 2 === 1);
    shield(root, team, -wallX, base + 1.05, z, -Math.PI / 2, i % 2 === 0);
  }

  if (carved) {
    // Porch with carved posts and a small roof.
    for (const sx of [-1, 1]) {
      part(new CylinderGeometry(0.1, 0.12, 2.0, 8), 0x5c3b22, sx * 0.85, 1.0, D / 2 + 0.95, root);
      for (const y of [0.5, 1.2, 1.8])
        part(new CylinderGeometry(0.13, 0.13, 0.06, 8), team, sx * 0.85, y, D / 2 + 0.95, root);
    }
    part(gableRoof(2.3, 0.75, 1.3), 0x4a3a2c, 0, 2.0, D / 2 + 0.6, root);
    // Painted team band under the eaves on both long walls.
    for (const sx of [-1, 1]) {
      part(new BoxGeometry(0.04, 0.14, D + 0.3), team, sx * (W / 2 + r + 0.03), wallTop - 0.12, 0, root);
    }
    // Antlers over the door.
    const antlers = pivot(root, 0, wallTop + 0.55, D / 2 + 0.1);
    for (const sx of [-1, 1]) {
      part(new CylinderGeometry(0.025, 0.035, 0.55, 5), 0xe8dcc0, sx * 0.2, 0.15, 0, antlers, {
        rotation: [0, 0, -sx * 0.7],
      });
      part(new CylinderGeometry(0.018, 0.025, 0.25, 5), 0xe8dcc0, sx * 0.32, 0.38, 0, antlers, {
        rotation: [0, 0, -sx * 0.1],
      });
    }
  } else {
    hangingBanner(root, team, 0, wallTop + 1.0, D / 2 + 0.12, 0.7, 0.95);
  }

  // The woodpile stands on the west side: the east side is the hall's growing room.
  return { root, setWoodStock: woodPile(root, -W / 2 - 1.2, -1.3) };
}

export const TOWN_HALL_VARIANTS: readonly TownHallVariant[] = [
  {
    id: 'timber-longhouse',
    name: 'Timber Longhouse',
    description: 'Thatched timber hall with team shutters, door frame, banners and flower boxes.',
    round: 1,
    build: timberLonghouse,
  },
  {
    id: 'stone-hall',
    name: 'Stone Hall',
    description: 'Solid stone hall with slate roof, arched door, tall banners and torches.',
    round: 1,
    build: stoneHall,
  },
  {
    id: 'nordic-longhall',
    name: 'Nordic Longhall',
    description: 'Long dark-wood hall with steep roof, crossed gable beams and painted shields.',
    round: 1,
    build: nordicLonghall,
  },
  {
    id: 'tudor-manor',
    name: 'Tudor Manor',
    description: 'Two-story white plaster with dark timber frame, red tiles and a team sign.',
    round: 1,
    build: tudorManor,
  },
  {
    id: 'palisade-hall',
    name: 'Palisade Hall',
    description: 'Small thatched hall inside a sharpened-log palisade with a bannered gate.',
    round: 1,
    build: palisadeHall,
  },
  {
    id: 'guild-hall',
    name: 'Guild Hall',
    description: 'Stone arcade, team-painted upper floor, striped awning and a bell tower.',
    round: 1,
    build: guildHall,
  },
  {
    id: 'log-longhall',
    name: 'Log Longhall',
    description: 'Your Nordic hall rebuilt from interlocking logs, shingled roof, stone footing. No flag.',
    round: 2,
    build: (team) => logLonghall(team, false),
  },
  {
    id: 'log-longhall-carved',
    name: 'Log Longhall · Carved',
    description: 'Log longhall plus a carved porch, dragon-head beams, painted eave band and antlers.',
    round: 2,
    build: (team) => logLonghall(team, true),
  },
];
