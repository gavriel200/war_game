import { Box3, type Mesh, Scene, Vector3, type SkinnedMesh } from 'three';
import { HORSE_VARIANTS, RANCH_VARIANTS } from './horses';
import { SLEDGE_VARIANTS } from './sledges';
import { WATCHTOWER_VARIANTS, GATE_VARIANTS } from './defenses';
import { THROWING_RANGE_VARIANTS, TRAINING_YARD_VARIANTS } from './militaryHalls';
import { lineCells, setSurface } from '../../sim/ground';
import { terrainHeight } from '../../sim/terrain';
import { createWorld } from '../../sim/world';
import { TrenchesView } from '../trenchesView';
import { STONE_DEPOSIT_STYLES } from './stoneDeposits';
import { describe, expect, it } from 'vitest';
import { createTerrainSpec } from '../../sim/terrain';
import { animateHuman, attackAction, SPEAR_GRIP } from '../models/humanAnimation';
import { MILITIA_KINDS, MILITIA_VARIANTS } from './militia';
import { createMountainRock } from '../mountainRock';
import { FLORA_STYLES } from './flora';
import { GROUND_STYLES } from './grounds';
import { CATALOG } from './index';
import { QUARRY_VARIANTS } from './quarries';
import { ARCHER_VARIANTS, BAGPIPER_VARIANTS, BANNER_BEARER_VARIANTS, SHIELD_LOOK_VARIANTS } from './newUnits';
import { HAWK_VARIANTS } from './hawks';
import { FAR_FIGURE_STYLES, FAR_ROLES } from './farFigures';
import { MOUNTAIN_STYLES } from './mountains';
import { ROCK_STYLES } from './rocks';
import { TOWN_HALL_VARIANTS } from './townHalls';
import { TREE_STYLES } from './trees';
import { BUILDING_DEFS } from '../../sim/config';
import { BUILDER_VARIANTS } from './builders';
import { FENCE_STYLES } from './fences';
import { FALLEN_TREE_STYLES } from './fallenTrees';
import { FORESTER_VARIANTS } from './foresters';
import { WALLWRIGHT_VARIANTS } from './wallwrights';
import { WOODCUTTERS_VARIANTS } from './woodcutters';
import { BUILDER_YARD_VARIANTS } from './builderYards';
import { FOUNDATION_STYLES } from './foundations';
import { SCRIPTORIUM_VARIANTS } from './scriptoria';
import { buildFallen } from '../views/fallenTree';
import { TRENCH_DRESSINGS, TRENCH_PATTERNS, TRENCH_STYLES } from './trenches';
import { GOLD_DEPOSIT_STYLES } from './goldDeposits';
import { MINER_VARIANTS } from './miners';
import { WORKER_VARIANTS } from './workers';
import { STOREHOUSE_VARIANTS } from './storehouses';
import { WORKSHOP_VARIANTS } from './workshops';
import { TOWN_HALL_LEVEL_STYLES } from './townHallLevels';
import { STOREHOUSE_LEVEL_STYLES } from './storehouseLevels';
import { SCRIPTORIUM_TOWERS } from './scriptoriumTowers';
import { SCRIPTORIUM_SCIENCE } from './scriptoriumScience';
import type { Object3D } from 'three';
import type { BuildingKind } from '../../sim/types';

/** Shown vertices of `root` below `below` m that fall outside every rect of `kind`'s footprint. */
function outsideFootprint(root: Object3D, kind: BuildingKind, below = 1.5, slack = 0.12): string[] {
  root.updateMatrixWorld(true);
  const rects = BUILDING_DEFS[kind].footprint.filter((f) => f.shape === 'rect');
  const out: string[] = [];
  const p = new Vector3();
  root.traverseVisible((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const pos = mesh.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      if (p.y >= below) continue;
      const inside = rects.some(
        (r) => p.x > r.minX - slack && p.x < r.maxX + slack && p.z > r.minZ - slack && p.z < r.maxZ + slack,
      );
      if (!inside && out.length < 3) out.push(`(${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`);
    }
  });
  return out;
}

/** Top of what's shown. */
function shownTop(root: Object3D): number {
  root.updateMatrixWorld(true);
  let top = 0;
  const p = new Vector3();
  root.traverseVisible((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const pos = mesh.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++)
      top = Math.max(top, p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).y);
  });
  return top;
}

describe('building levels', () => {
  const states: [number, boolean][] = [
    [1, false],
    [1, true],
    [2, false],
    [2, true],
    [3, false],
    [3, true],
    [4, false],
    [4, true],
    [5, false],
  ];

  it('keeps every town hall level look on the hall footprint (its growing room included)', () => {
    for (const style of TOWN_HALL_LEVEL_STYLES) {
      const levels = style.build(0x3a6fd8);
      for (const [level, up] of states) {
        levels.setLevel(level, up);
        expect(
          outsideFootprint(levels.root, 'townHall'),
          `${style.id} level ${level}${up ? '+' : ''}`,
        ).toEqual([]);
      }
      levels.setLevel(1, false);
      const one = shownTop(levels.root);
      levels.setLevel(style.levels ?? 3, false);
      expect(shownTop(levels.root), style.id).toBeGreaterThan(Math.max(one, 5));
    }
  });

  it('keeps every storehouse level look inside the storehouse footprint', () => {
    for (const style of STOREHOUSE_LEVEL_STYLES) {
      const levels = style.build(0x3a6fd8);
      for (const [level, up] of states) {
        levels.setLevel(level, up);
        expect(
          outsideFootprint(levels.root, 'storehouse'),
          `${style.id} level ${level}${up ? '+' : ''}`,
        ).toEqual([]);
      }
    }
  });

  it('keeps every science scriptorium inside its footprint at all five levels, growing taller', () => {
    for (const v of SCRIPTORIUM_SCIENCE) {
      const m = v.build(0x3a6fd8);
      for (const [level, up] of states) {
        m.setLevel?.(level, up);
        expect(outsideFootprint(m.root, 'scriptorium'), `${v.id} level ${level}${up ? '+' : ''}`).toEqual([]);
      }
      m.setLevel?.(1, false);
      const one = shownTop(m.root);
      m.setLevel?.(5, false);
      expect(shownTop(m.root), v.id).toBeGreaterThan(one);
    }
  });

  it('keeps every leveled ranch, watchtower, gate and militia hall inside its footprint at every level', () => {
    const leveled = [
      ...RANCH_VARIANTS.map((v) => ({ v, kind: 'ranch' as const, m: v.build(0x3a6fd8, HORSE_VARIANTS[0]!) })),
      ...WATCHTOWER_VARIANTS.map((v) => ({ v, kind: 'watchtower' as const, m: v.build(0x3a6fd8) })),
      ...GATE_VARIANTS.map((v) => ({ v, kind: 'gate' as const, m: v.build(0x3a6fd8) })),
      ...TRAINING_YARD_VARIANTS.map((v) => ({ v, kind: 'trainingYard' as const, m: v.build(0x3a6fd8) })),
      ...THROWING_RANGE_VARIANTS.map((v) => ({ v, kind: 'throwingRange' as const, m: v.build(0x3a6fd8) })),
      ...BUILDER_YARD_VARIANTS.map((v) => ({ v, kind: 'builderYard' as const, m: v.build(0x3a6fd8) })),
    ];
    for (const { v, kind, m } of leveled) {
      if (!m.setLevel) continue;
      // Gates straddle the wall they sit in: their piers may reach a little past it.
      const slack = kind === 'gate' ? 0.3 : 0.12;
      for (const [level, up] of states) {
        m.setLevel(level, up);
        expect(outsideFootprint(m.root, kind, 1.5, slack), `${v.id} level ${level}${up ? '+' : ''}`).toEqual(
          [],
        );
      }
    }
  });

  it('grows every scriptorium tower a storey per level, inside its footprint', () => {
    for (const v of SCRIPTORIUM_TOWERS) {
      const m = v.build(0x3a6fd8);
      expect(m.setLevel, v.id).toBeDefined();
      const tops: number[] = [];
      for (const [level, up] of states) {
        m.setLevel?.(level, up);
        expect(outsideFootprint(m.root, 'scriptorium'), `${v.id} level ${level}${up ? '+' : ''}`).toEqual([]);
        if (!up) tops.push(shownTop(m.root));
      }
      const [one = 0, two = 0, three = 0] = tops;
      expect(two, v.id).toBeGreaterThan(one + 1);
      expect(three, v.id).toBeGreaterThan(two + 0.5);
    }
  });
});

describe('fallen trees', () => {
  it('builds every fallen look and shows less wood as it is taken', () => {
    for (const style of FALLEN_TREE_STYLES) {
      if (style.mode === 'whole') continue;
      const fallen = buildFallen(style.mode, 4, 0.2);
      fallen.update(1);
      const full = new Box3().setFromObject(fallen.root);
      fallen.update(0.2);
      const less = new Box3().setFromObject(fallen.root);
      expect(full.isEmpty(), style.id).toBe(false);
      expect(less.getSize(new Vector3()).length(), style.id).toBeLessThanOrEqual(
        full.getSize(new Vector3()).length(),
      );
    }
  });
});

describe('catalog', () => {
  it('builds every new unit look, each standing about a man high and posing', () => {
    const looks = [
      ...[...ARCHER_VARIANTS, ...BANNER_BEARER_VARIANTS, ...BAGPIPER_VARIANTS].map((v) => v.build(0x3a6fd8)),
      ...SHIELD_LOOK_VARIANTS.flatMap((v) => [v.build(0x3a6fd8, 'spearman'), v.build(0x3a6fd8, 'clubman')]),
    ];
    for (const look of looks) {
      for (const a of look.actions) look.pose(1.2, a.id);
      const box = new Box3().setFromObject(look.human.root);
      expect(box.max.y).toBeGreaterThan(1.4);
      expect(box.max.y).toBeLessThan(4);
    }
  });

  it('builds every quarry on its plot, its stock growing as it fills', () => {
    for (const v of QUARRY_VARIANTS) {
      const model = v.build(0x3a6fd8);
      const count = (): number => {
        let n = 0;
        model.root.traverseVisible(() => n++);
        return n;
      };
      model.setStock(0.1);
      const few = count();
      model.setStock(1);
      expect(count(), v.id).toBeGreaterThan(few);
      const box = new Box3().setFromObject(model.root);
      // The yard's earth bank spreads 1.2 m past the floor at its foot (underground on level
      // ground, a slope of earth on a downhill side).
      expect(Math.max(-box.min.x, box.max.x), v.id).toBeLessThan(5.4);
      expect(box.max.z, v.id).toBeLessThan(4.8);
      // The back runs into the rock (four steps and the rough rock behind them), never further.
      expect(-box.min.z, v.id).toBeLessThan(10);
    }
  });

  it('shows a staged quarry being built, its face worked, one more person per miner', () => {
    for (const v of QUARRY_VARIANTS) {
      const model = v.build(0x3a6fd8);
      if (!model.setBuild || !model.setWorkers || !model.setWorked) continue;
      const count = (): number => {
        let n = 0;
        model.root.traverseVisible(() => n++);
        return n;
      };
      model.setBuild(0.1);
      const site = count();
      model.setBuild(1);
      expect(count(), v.id).toBeGreaterThan(site);
      model.setWorked(0);
      model.setWorkers(0);
      const none = count();
      model.setWorkers(1);
      const one = count();
      model.setWorkers(4);
      expect(one, v.id).toBeGreaterThan(none);
      expect(count(), v.id).toBeGreaterThan(one);
      model.setWorked(1);
      expect(count(), v.id).not.toBe(none);
    }
  });

  it('has unique variant ids per category and at least 3 options each', () => {
    for (const cat of CATALOG) {
      const ids = cat.variants.map((v) => v.id);
      expect(new Set(ids).size, cat.id).toBe(ids.length);
      expect(ids.length, cat.id).toBeGreaterThanOrEqual(3);
    }
  });

  it('builds every town hall within the building footprint', () => {
    for (const v of TOWN_HALL_VARIANTS) {
      const model = v.build(0x3a6fd8);
      model.setWoodStock(200);
      const box = new Box3().setFromObject(model.root);
      expect(Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z), v.id).toBeLessThan(5.5);
      expect(box.max.y, v.id).toBeGreaterThan(3);
    }
  });

  it('gives workers an axe and miners a pickaxe, and a load for every resource', () => {
    for (const v of WORKER_VARIANTS) expect(v.build(0x3a6fd8).tool, v.id).toBe('axe');
    for (const v of BUILDER_VARIANTS) expect(v.build(0x3a6fd8).tool, v.id).toBe('hammer');
    for (const v of MINER_VARIANTS) {
      const m = v.build(0x3a6fd8);
      expect(m.tool, v.id).toBe('pickaxe');
      animateHuman(m, { action: 'carry', walkPhase: 0.2, swing: 0, time: 0, load: 'gold' });
      expect(m.loads.gold.visible && !m.loads.wood.visible && m.beltTool.visible, v.id).toBe(true);
    }
  });

  it('builds every workshop, storehouse, forester and scriptorium inside its sim footprint, door side +z', () => {
    const models = [
      ...WORKSHOP_VARIANTS.map((v) => ({
        id: v.id,
        kind: 'miningWorkshop' as const,
        root: v.build(0x3a6fd8).root,
      })),
      ...STOREHOUSE_VARIANTS.map((v) => {
        const m = v.build(0x3a6fd8);
        m.setStock({ wood: 300, stone: 300, gold: 300 }, { wood: 300, stone: 300, gold: 300 });
        return { id: v.id, kind: 'storehouse' as const, root: m.root };
      }),
      ...RANCH_VARIANTS.map((v) => ({
        id: v.id,
        kind: 'ranch' as const,
        root: v.build(0x3a6fd8, HORSE_VARIANTS[0]!).root,
      })),
      ...WATCHTOWER_VARIANTS.map((v) => ({
        id: v.id,
        kind: 'watchtower' as const,
        root: v.build(0x3a6fd8).root,
      })),
      ...TRAINING_YARD_VARIANTS.map((v) => ({
        id: v.id,
        kind: 'trainingYard' as const,
        root: v.build(0x3a6fd8).root,
      })),
      ...THROWING_RANGE_VARIANTS.map((v) => ({
        id: v.id,
        kind: 'throwingRange' as const,
        root: v.build(0x3a6fd8).root,
      })),
      ...BUILDER_YARD_VARIANTS.map((v) => ({
        id: v.id,
        kind: 'builderYard' as const,
        root: v.build(0x3a6fd8).root,
      })),
      ...FORESTER_VARIANTS.map((v) => ({
        id: v.id,
        kind: 'forester' as const,
        root: v.build(0x3a6fd8).root,
      })),
      ...WALLWRIGHT_VARIANTS.map((v) => ({
        id: v.id,
        kind: 'wallwright' as const,
        root: v.build(0x3a6fd8).root,
      })),
      ...WOODCUTTERS_VARIANTS.map((v) => ({
        id: v.id,
        kind: 'woodcutters' as const,
        root: v.build(0x3a6fd8).root,
      })),
      ...SCRIPTORIUM_VARIANTS.map((v) => ({
        id: v.id,
        kind: 'scriptorium' as const,
        root: v.build(0x3a6fd8).root,
      })),
    ];
    for (const v of models) {
      const fp = BUILDING_DEFS[v.kind].footprint[0]!;
      if (fp.shape !== 'rect') throw new Error('expected a rectangular footprint');
      const model = v.root;
      model.updateMatrixWorld(true);
      // Everything at body height must stand inside the footprint (roofs may overhang above).
      const low = new Box3();
      const p = new Vector3();
      model.traverse((o) => {
        const mesh = o as Mesh;
        if (!mesh.isMesh) return;
        const pos = mesh.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
          if (p.y < 1.5) low.expandByPoint(p);
        }
      });
      const slack = 0.12;
      expect(low.min.x, v.id).toBeGreaterThan(fp.minX - slack);
      expect(low.max.x, v.id).toBeLessThan(fp.maxX + slack);
      expect(low.min.z, v.id).toBeGreaterThan(fp.minZ - slack);
      expect(low.max.z, v.id).toBeLessThan(fp.maxZ + slack);
      expect(new Box3().setFromObject(model).max.y, v.id).toBeGreaterThan(2);
    }
  });

  it('every trench style uses a pattern the shader knows', () => {
    for (const style of TRENCH_STYLES) expect(TRENCH_PATTERNS, style.id).toContain(style.pattern);
    for (const style of TRENCH_STYLES) expect(TRENCH_DRESSINGS, style.id).toContain(style.dressing);
    expect(new Set(TRENCH_STYLES.map((t) => t.pattern)).size).toBe(TRENCH_PATTERNS.length);
  });

  it('builds every fence panel at a sensible height, any length', () => {
    for (const style of FENCE_STYLES) {
      for (const len of [0.001, style.panel, 2.5]) {
        const geo = style.build(len, 5);
        geo.computeBoundingBox();
        const box = geo.boundingBox!;
        expect(box.max.y, style.id).toBeGreaterThan(0.8);
        expect(box.max.y, style.id).toBeLessThan(1.6);
        expect(box.max.z, style.id).toBeLessThan(len + 0.2);
      }
    }
  });

  it('builds every gold deposit as rock plus shiny gold, about the size of its footprint', () => {
    for (const style of GOLD_DEPOSIT_STYLES) {
      for (const seed of [3, 29, 6180]) {
        const { rock, gold } = style.build(seed);
        expect(gold.getAttribute('position').count, style.id).toBeGreaterThan(0);
        rock.computeBoundingBox();
        const box = rock.boundingBox!;
        const reach = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z);
        expect(reach, `${style.id} ${seed}`).toBeGreaterThan(0.6);
        expect(reach, `${style.id} ${seed}`).toBeLessThan(1.5);
      }
    }
  });

  it('mixes coats in a herd, harnesses horses for pulling, and steps sledges up a look per tier', () => {
    const colors = (root: Object3D): string => {
      const out: number[] = [];
      root.traverse((o) => {
        const mesh = o as Mesh;
        const c = mesh.isMesh ? mesh.geometry.getAttribute('color') : undefined;
        if (c) out.push(c.getX(0), c.getY(0), c.getZ(0));
      });
      return out.map((n) => n.toFixed(3)).join(',');
    };
    for (const v of HORSE_VARIANTS.filter((h) => h.round >= 2)) {
      expect(colors(v.build(0x3a6fd8, 0).root), v.id).not.toBe(colors(v.build(0x3a6fd8, 1).root));
      const h = v.build(0x3a6fd8);
      expect(h.setHarness, v.id).toBeDefined();
      expect(h.saddle, v.id).toBeGreaterThan(0.9);
      expect(h.saddle, v.id).toBeLessThan(1.6);
    }
    for (const v of SLEDGE_VARIANTS.filter((x) => x.levels)) {
      const m = v.build(0x3a6fd8);
      const shown = (): number => m.root.children.findIndex((c) => c.visible);
      const seen = new Set<number>();
      for (let t = 1; t <= (v.levels ?? 1); t++) {
        m.setTier?.(t);
        seen.add(shown());
      }
      expect(seen.size, v.id).toBe(v.levels);
    }
  });

  it('animates every militia attack and drill spot with the feet on the ground, and sits riders astride', () => {
    for (const v of MILITIA_VARIANTS) {
      for (const kind of MILITIA_KINDS) {
        const m = v.build(0x3a6fd8, kind);
        const action = attackAction(m.tool);
        expect(['strike', 'thrust', 'throw', 'sling'], `${v.id} ${kind}`).toContain(action);
        for (const t of [0, 0.3, 0.6, 0.9]) {
          animateHuman(m, { action, walkPhase: 0, swing: t, time: t });
          const box = new Box3().setFromObject(m.root);
          expect(box.min.y, `${v.id} ${kind} ${t}`).toBeGreaterThan(-0.15);
        }
        // Astride a saddle the feet come up off the ground and spread wide of
        // the horse's barrel (user: the legs were hidden inside the horse).
        animateHuman(m, { action: 'idle', walkPhase: 0, swing: 0, time: 0, mounted: true });
        m.root.updateMatrixWorld(true);
        const foot = new Vector3();
        for (const ankle of [m.joints.lAnkle, m.joints.rAnkle]) {
          ankle.getWorldPosition(foot);
          expect(foot.y, `${v.id} ${kind} mounted`).toBeGreaterThan(0.15);
          expect(Math.abs(foot.x), `${v.id} ${kind} mounted, clear of the barrel`).toBeGreaterThan(0.3);
        }
      }
    }
    for (const v of [...TRAINING_YARD_VARIANTS, ...THROWING_RANGE_VARIANTS]) {
      const fp = BUILDING_DEFS.trainingYard.footprint[0]!;
      if (fp.shape !== 'rect') continue;
      for (const spot of v.build(0x3a6fd8).drill ?? []) {
        expect(spot.x, v.id).toBeGreaterThan(fp.minX);
        expect(spot.x, v.id).toBeLessThan(fp.maxX);
        expect(spot.z, v.id).toBeGreaterThan(fp.minZ);
        expect(spot.z, v.id).toBeLessThan(fp.maxZ);
      }
    }
  });

  it('holds the spear in both hands through the whole thrust', () => {
    for (const v of MILITIA_VARIANTS) {
      const m = v.build(0x3a6fd8, 'spearman');
      const hand = new Vector3();
      const grip = new Vector3();
      for (let t = 0; t < 1; t += 0.1) {
        animateHuman(m, { action: 'thrust', walkPhase: 0, swing: t, time: t });
        m.root.updateMatrixWorld(true);
        m.lHand.getWorldPosition(hand);
        // The left hand is on the shaft: close to the spear's line, between the grip limits.
        const a = m.handTool.localToWorld(grip.set(0, -SPEAR_GRIP.near, 0)).clone();
        const b = m.handTool.localToWorld(grip.set(0, -SPEAR_GRIP.far, 0)).clone();
        const ab = b.clone().sub(a);
        const f = Math.min(1, Math.max(0, hand.clone().sub(a).dot(ab) / ab.lengthSq()));
        const onShaft = a.clone().addScaledVector(ab, f);
        expect(hand.distanceTo(onShaft), `${v.id} t=${t.toFixed(1)}`).toBeLessThan(0.06);
      }
    }
  });

  it('walks a horse on jointed legs: knees bend in the stride, hooves stay near the ground', () => {
    for (const v of HORSE_VARIANTS.filter((h) => h.round >= 2)) {
      const h = v.build(0x3a6fd8, 1);
      let lowest = Infinity;
      let highest = -Infinity;
      for (let t = 0; t < 1; t += 0.05) {
        h.animate(t, true);
        const box = new Box3().setFromObject(h.root);
        lowest = Math.min(lowest, box.min.y);
        highest = Math.max(highest, box.min.y);
      }
      expect(lowest, v.id).toBeGreaterThan(-0.12);
      expect(highest, v.id).toBeLessThan(0.1);
    }
  });

  it('builds every worker and miner on the anatomical rig with every action', () => {
    const actions = ['idle', 'walk', 'carry', 'chop', 'mine', 'hammer'] as const;
    for (const v of [...WORKER_VARIANTS, ...MINER_VARIANTS, ...BUILDER_VARIANTS]) {
      const m = v.build(0x3a6fd8);
      // Parts hang on the joints, or (ready-made people) one skinned mesh is bound to them.
      let skinned = false;
      m.root.traverse((o) => {
        if ((o as SkinnedMesh).isSkinnedMesh) skinned = true;
      });
      for (const joint of ['lKnee', 'rElbow', 'lAnkle', 'neck'] as const) {
        if (!skinned) expect(m.joints[joint].children.length, `${v.id}/${joint}`).toBeGreaterThan(0);
      }
      animateHuman(m, { action: 'idle', walkPhase: 0, swing: 0, time: 0 });
      const height = new Box3().setFromObject(m.root).max.y;
      expect(height, v.id).toBeGreaterThan(1.3);
      expect(height, v.id).toBeLessThan(1.8);
      for (const action of actions) {
        for (const t of [0, 0.3, 0.6, 0.9]) {
          animateHuman(m, { action, walkPhase: t, swing: t, time: t });
          // Feet must stay near the ground (no sinking or floating limbs).
          const box = new Box3().setFromObject(m.root);
          expect(box.min.y, `${v.id} ${action} ${t}`).toBeGreaterThan(-0.15);
          expect(box.min.y, `${v.id} ${action} ${t}`).toBeLessThan(0.12);
        }
      }
    }
  });

  it('builds every tree species and stump as painted geometry', () => {
    for (const style of TREE_STYLES) {
      for (const species of style.species) {
        const geo = species.build(1);
        expect(geo.getAttribute('color'), `${style.id}/${species.name}`).toBeDefined();
        expect(geo.boundingBox?.max.y ?? 0).toBeGreaterThan(2.5);
      }
      expect(style.buildStump().getAttribute('color')).toBeDefined();
    }
  });

  it('builds every stone deposit at resource size (bigger than decorative rocks)', () => {
    for (const style of STONE_DEPOSIT_STYLES) {
      const geo = style.build(3);
      const size = geo.boundingBox!.getSize(new Vector3());
      expect(Math.max(size.x, size.z), style.id).toBeGreaterThan(1.4);
      expect(Math.max(size.x, size.z), style.id).toBeLessThan(3.2);
      expect(geo.getAttribute('color'), style.id).toBeDefined();
      if (style.buildFoot) {
        // Mountain-foot form: rises behind (-z) into the slope, stays compact.
        const foot = style.buildFoot(3).boundingBox!;
        expect(foot.min.z, `${style.id} foot`).toBeLessThan(-1.5);
        expect(foot.getSize(new Vector3()).x, `${style.id} foot`).toBeLessThanOrEqual(5);
      }
    }
  });

  it('builds every rock and flora geometry', () => {
    for (const style of ROCK_STYLES) expect(style.build(3).getAttribute('position').count).toBeGreaterThan(0);
    for (const style of FLORA_STYLES) {
      expect(style.tuft().getAttribute('color'), style.id).toBeDefined();
      for (const item of style.items) expect(item.build().getAttribute('color')).toBeDefined();
    }
  });

  it('bends the worker spine at the chest: shoulders and neck ride on it', () => {
    const m = WORKER_VARIANTS[0]!.build(0x3a6fd8);
    expect(m.joints.chest.parent).toBe(m.joints.torso);
    for (const joint of ['neck', 'lShoulder', 'rShoulder'] as const) {
      expect(m.joints[joint].parent, joint).toBe(m.joints.chest);
    }
    // The chop twist is shared by waist and chest, not all at the waist.
    animateHuman(m, { action: 'chop', walkPhase: 0, swing: 0.72, time: 0 });
    expect(Math.abs(m.joints.chest.rotation.y)).toBeGreaterThan(0.2);
    expect(Math.abs(m.joints.torso.rotation.y)).toBeGreaterThan(0.2);
  });

  it('varies the low-poly boulder clusters in size and layout', () => {
    const style = ROCK_STYLES.find((s) => s.id === 'lowpoly-boulders')!;
    const sizes = Array.from({ length: 12 }, (_, i) => {
      const box = style.build(i * 101 + 7).boundingBox!.getSize(new Vector3());
      return Math.max(box.x, box.y, box.z);
    });
    expect(Math.max(...sizes) / Math.min(...sizes)).toBeGreaterThan(1.6);
  });

  it('keeps the low-poly boulders stout (no thin stones standing on edge)', () => {
    const style = ROCK_STYLES.find((s) => s.id === 'lowpoly-boulders')!;
    for (let i = 0; i < 40; i++) {
      const box = style.build(i * 37 + 3).boundingBox!.getSize(new Vector3());
      expect(box.y / Math.max(box.x, box.z), `seed ${i}`).toBeLessThan(1.6);
    }
  });

  it('gives the round 3 mountains a height gradient and warm/cool light', () => {
    const round3 = MOUNTAIN_STYLES.filter((m) => m.round === 3);
    expect(round3.length).toBeGreaterThanOrEqual(4);
    for (const m of round3) {
      expect(m.gradient?.top, m.id).toBeGreaterThan(5);
      expect(m.light?.strength, m.id).toBeGreaterThan(0);
    }
  });

  it('carves the round 4 mountains like the deposit cliff', () => {
    const round4 = MOUNTAIN_STYLES.filter((m) => m.round === 4);
    expect(round4.length).toBeGreaterThanOrEqual(3);
    for (const m of round4) {
      expect(m.carve?.ledge, m.id).toBeGreaterThan(0.5);
      expect(m.facets, m.id).toBeUndefined();
      // Builds rock for every massif, flat-shaded triangles with per-face color.
      const rock = createMountainRock(createTerrainSpec(1, 'frontier'), m)!;
      expect(rock.children.length, m.id).toBe(createTerrainSpec(1, 'frontier').massifs.length);
      for (const child of rock.children) {
        const geo = (child as Mesh).geometry;
        expect(geo.getAttribute('position').count, m.id).toBeGreaterThan(300);
        expect(geo.getAttribute('color').count, m.id).toBe(geo.getAttribute('position').count);
      }
    }
  });

  it('gives the round 3 grounds facets, some marking unwalkable ground', () => {
    const round3 = GROUND_STYLES.filter((g) => g.round === 3);
    expect(round3.length).toBeGreaterThanOrEqual(4);
    for (const g of round3) expect(g.facets?.size, g.id).toBeGreaterThan(1);
    expect(round3.filter((g) => g.walkable).length).toBeGreaterThanOrEqual(2);
  });

  it('builds the low-poly boulders from subdivided stones (more facets)', () => {
    const style = ROCK_STYLES.find((s) => s.id === 'lowpoly-boulders')!;
    for (let i = 0; i < 12; i++) {
      // Even a lone boulder has at least one 80-face stone.
      const triangles = style.build(i * 101 + 7).getAttribute('position').count / 3;
      expect(triangles).toBeGreaterThanOrEqual(80);
    }
  });

  it('gives the round 2 mountains rock facets', () => {
    for (const id of ['alpine-crags', 'alpine-shards', 'alpine-chiseled']) {
      const m = MOUNTAIN_STYLES.find((s) => s.id === id);
      expect(m?.facets?.size, id).toBeGreaterThan(1);
    }
  });

  it('gives every ground style tuft shades', () => {
    for (const g of GROUND_STYLES) expect(g.tuftShades.length, g.id).toBeGreaterThan(0);
  });
});

describe('trench earthworks', () => {
  it('builds a bank and the dressing for every trench look', () => {
    for (const style of TRENCH_STYLES) {
      const world = createWorld(1, 'starter');
      const a = { x: -4, z: 12 };
      const b = { x: 4, z: 14 };
      for (const k of lineCells(world.nav, a, b, 1.2)) setSurface(world, k, 'trench');
      world.structures.push({ kind: 'trench', owner: 0, from: a, to: b });
      const view = new TrenchesView(new Scene(), style);
      view.update(world);
      const box = new Box3().setFromObject(view.root);
      expect(box.isEmpty(), style.id).toBe(false);
      // The bank rises above the ground beside the trench.
      expect(box.max.y, style.id).toBeGreaterThan(terrainHeight(world.terrain, 0, 13) + 0.15);
    }
  });
});

describe('building grounds', () => {
  it('builds every foundation look, reaching past the footprint and staying flat', () => {
    const box = { minX: -1.8, maxX: 1.8, minZ: -1.5, maxZ: 1.5 };
    for (const style of FOUNDATION_STYLES) {
      for (const level of [1, 2, 3]) {
        const b = new Box3().setFromObject(style.build(box, 3, level));
        expect(b.max.x, `${style.id} ${level}`).toBeGreaterThan(box.maxX + 0.3);
        expect(b.max.y, `${style.id} ${level}`).toBeLessThan(0.3);
      }
    }
  });

  it('changes the packed earth yard at every level (user: wood and stone levels looked alike)', () => {
    const style = FOUNDATION_STYLES.find((f) => f.id === 'packed-earth')!;
    const box = { minX: -1.8, maxX: 1.8, minZ: -1.5, maxZ: 1.5 };
    const count = (level: number): number => {
      let n = 0;
      style.build(box, 3, level).traverse((o) => {
        const mesh = o as Mesh;
        if (mesh.isMesh) n += mesh.geometry.getAttribute('position').count;
      });
      return n;
    };
    const counts = [1, 2, 3, 4, 5].map(count);
    expect(new Set(counts).size).toBe(5);
    // From II on there is always something built on the yard, not just earth.
    for (const n of counts.slice(1)) expect(n).toBeGreaterThan(counts[0]! / 2);
  });
});

describe('far-away people', () => {
  it('every look builds every role: small, standing on the ground, people-sized', () => {
    for (const style of FAR_FIGURE_STYLES)
      for (const role of FAR_ROLES) {
        const figure = style.build(role);
        const tris =
          (figure.plain.getAttribute('position').count + figure.team.getAttribute('position').count) / 3;
        expect(tris, `${style.id} ${role}`).toBeGreaterThan(10);
        expect(tris, `${style.id} ${role}`).toBeLessThan(500);
        figure.plain.computeBoundingBox();
        const box = figure.plain.boundingBox;
        expect(box?.min.y ?? -1, `${style.id} ${role}`).toBeGreaterThanOrEqual(-0.01);
        expect(box?.max.y ?? 0, `${style.id} ${role}`).toBeGreaterThan(1.4);
        expect(box?.max.y ?? 9, `${style.id} ${role}`).toBeLessThan(3.4);
        // The team color shows on every person (a wild horse has none).
        if (role !== 'horse') expect(figure.team.getAttribute('position').count).toBeGreaterThan(0);
      }
  });
});

describe('hawks', () => {
  it('every look builds in each coat, perches (feet down, wings folded) and flies again', () => {
    for (const v of HAWK_VARIANTS)
      for (let coat = 0; coat < 4; coat++) {
        const hawk = v.build(coat);
        const span = (): number => new Box3().setFromObject(hawk.root).getSize(new Vector3()).x;
        const open = span();
        hawk.perch(true);
        expect(span(), `${v.id} folds its wings`).toBeLessThan(open * 0.6);
        expect(hawk.feet).toBeGreaterThan(0);
        hawk.perch(false);
        expect(span()).toBeCloseTo(open, 5);
      }
  });

  it('round 2 looks give different scouts differently colored birds', () => {
    for (const v of HAWK_VARIANTS.filter((h) => h.round >= 2)) {
      const colors = (coat: number): string => {
        const out: number[] = [];
        v.build(coat).root.traverse((o) => {
          const m = (o as Mesh).material as { color?: { getHex(): number } } | undefined;
          if (m?.color) out.push(m.color.getHex());
        });
        return out.join(',');
      };
      expect(colors(0), v.id).not.toBe(colors(1));
    }
  });
});
