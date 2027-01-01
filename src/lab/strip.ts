/**
 * Frame strips (user: "create a strip of frame by frame for stuff you are not
 * sure how it looks, and look at it as an image"): one still image that shows
 * a motion or a growth over time, the important moments side by side, so a
 * single headless screenshot can be checked. Dev tool, not part of the game.
 *
 *   /strip.html?unit=spearman&action=thrust&frames=6&blows=3[&view=side|front|three]
 *     rows = blows in turn (attack variants), columns = moments of the swing (0 = impact)
 *   /strip.html?town=hamlet-streets&times=20,60,120,200
 *     the lab's growing town at those game seconds, side by side
 *   /strip.html?houses=web-town
 *     every stage (rows) and shape (columns) of a town-house style
 *
 * Uses the picks in design/choices.json, like the lab; `motion=<id>` and
 * `militia=<id>` try another option.
 */
import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshLambertMaterial,
  type Object3D,
  OrthographicCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { designFromChoices } from '../design/design';
import { parseChoices, resolveVariant } from '../design/choices';
import { COTTAGE_STYLES } from '../render/catalog/cottages';
import type { MilitiaKind } from '../render/catalog/militia';
import { MILITIA_VARIANTS } from '../render/catalog/militia';
import { MOTION_STYLES } from '../render/catalog/motionSets';
import {
  ARCHER_VARIANTS,
  BAGPIPER_VARIANTS,
  BANNER_BEARER_VARIANTS,
  SHIELD_LOOK_VARIANTS,
  type UnitLookModel,
} from '../render/catalog/newUnits';

import { setColorSwap } from '../render/models/geometryKit';
import { animateHuman, BLOW_TURN, type HumanAction } from '../render/models/humanAnimation';
import type { HumanModel } from '../render/models/humanRig';
import { setMotionSet } from '../render/models/motionClips';
import { setPeopleShape } from '../render/models/peopleShape';
import { PAINTED_FLAT } from '../render/models/geometryKit';
import { TownLife } from '../render/townLife';
import { lineCenter, lineFootprint } from '../sim/buildings';
import { createTestWorld } from '../sim/testUtils';
import { spawnBuilding } from '../sim/world';

const params = new URLSearchParams(window.location.search);
const TEAM = 0x3a6fd8;

interface Label {
  at: Vector3;
  text: string;
  big?: boolean;
}

async function main(): Promise<void> {
  const res = await fetch('/__design/choices', { cache: 'no-store' }).catch(() => null);
  const choices = parseChoices(res?.ok ? await res.json() : null);
  const design = designFromChoices(choices);
  setColorSwap(design.worldColors.swap);
  setPeopleShape(design.peopleStyle.shape);
  const motionId = params.get('motion');
  const set = motionId ? resolveVariant(MOTION_STYLES, motionId).set : design.motion.set;
  // mirror=0 plays the clips as retargeted (to compare).
  // clip=<name>: the action plays only that clip (impact 0.5), to look at one clip alone.
  const clip = params.get('clip');
  const action = params.get('action') ?? 'thrust';
  const tried =
    set && clip
      ? {
          ...set,
          variants: {},
          actions: { ...set.actions, [action]: { clip, impact: 0.5, tool: [-Math.PI / 2, 0, 0] as const } },
        }
      : set;
  // grip=x,y,z: the tool's turn in the hand for that action's clip (to find the right one).
  const grip = params.get('grip');
  if (grip && tried) {
    const g = grip.split(',').map(Number) as [number, number, number];
    const use = tried.actions[action];
    if (use)
      (tried as { actions: Record<string, unknown> }).actions = {
        ...tried.actions,
        [action]: { ...use, tool: g },
      };
  }
  const posture = params.get('posture');
  const shaped = tried && posture !== null ? { ...tried, posture: Number(posture) } : tried;
  setMotionSet(shaped && params.get('mirror') === '0' ? { ...shaped, mirror: false } : shaped);

  const scene = new Scene();
  scene.background = new Color(0xdfe8ee);
  scene.add(new HemisphereLight(0xffffff, 0x8a7a5a, 1.6));
  scene.add(new AmbientLight(0xffffff, 0.4));
  const sun = new DirectionalLight(0xffffff, 1.6);
  sun.position.set(4, 8, 6);
  scene.add(sun);

  const labels: Label[] = [];
  const content = new Group();
  scene.add(content);
  let view = new Vector3(-1, 0.15, 0);

  const town = params.get('town');
  const houses = params.get('houses');
  const look = params.get('look');
  if (look) {
    view = lookView();
    lookStrip(content, labels, look, view);
  } else if (houses) {
    view = new Vector3(-0.45, 0.55, 1);
    houseGrid(content, labels, houses);
  } else if (town) {
    view = new Vector3(0, 1.3, 0.75);
    townStrip(content, labels, town, design);
  } else {
    const v = params.get('view') ?? 'side';
    view = v === 'front' ? new Vector3(0, 0.15, 1) : v === 'three' ? new Vector3(-0.8, 0.35, 0.7) : view;
    motionStrip(content, labels, design);
  }

  // An orthographic camera along `view`, fitted to everything shown.
  content.updateMatrixWorld(true);
  const dir = view.clone().normalize();
  const up = new Vector3(0, 1, 0);
  const right = new Vector3().crossVectors(up, dir).normalize();
  const camUp = new Vector3().crossVectors(dir, right).normalize();
  let minR = Infinity;
  let maxR = -Infinity;
  let minU = Infinity;
  let maxU = -Infinity;
  const p = new Vector3();
  // `maxY=<m>` frames only what is below that height (a close look at a person under a tall pole).
  const maxY = Number(params.get('maxY') ?? Infinity);
  const minY = Number(params.get('minY') ?? -Infinity);
  content.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh || !m.geometry) return;
    const pos = m.geometry.getAttribute('position');
    if (!pos) return;
    for (let i = 0; i < pos.count; i += 7) {
      p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      if (p.y > maxY || p.y < minY) continue;
      minR = Math.min(minR, p.dot(right));
      maxR = Math.max(maxR, p.dot(right));
      minU = Math.min(minU, p.dot(camUp));
      maxU = Math.max(maxU, p.dot(camUp));
    }
  });
  for (const l of labels) {
    minR = Math.min(minR, l.at.dot(right));
    maxR = Math.max(maxR, l.at.dot(right));
    if (l.at.y > maxY || l.at.y < minY) continue;
    minU = Math.min(minU, l.at.dot(camUp));
    maxU = Math.max(maxU, l.at.dot(camUp) + 0.4);
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const pad = 0.6;
  let halfW = (maxR - minR) / 2 + pad;
  let halfH = (maxU - minU) / 2 + pad;
  if (halfW / halfH > w / h) halfH = (halfW * h) / w;
  else halfW = (halfH * w) / h;
  const cam = new OrthographicCamera(-halfW, halfW, halfH, -halfH, 0.1, 1000);
  const centre = right
    .clone()
    .multiplyScalar((minR + maxR) / 2)
    .add(camUp.clone().multiplyScalar((minU + maxU) / 2));
  cam.position.copy(centre).addScaledVector(dir, 200);
  cam.up.copy(camUp);
  cam.lookAt(centre);
  cam.updateMatrixWorld();

  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setSize(w, h);
  document.body.appendChild(renderer.domElement);
  renderer.render(scene, cam);

  for (const l of labels) {
    const s = l.at.clone().project(cam);
    const div = document.createElement('div');
    div.className = l.big ? 'label big' : 'label';
    div.textContent = l.text;
    div.style.left = `${((s.x + 1) / 2) * w}px`;
    div.style.top = `${((1 - s.y) / 2) * h}px`;
    document.body.appendChild(div);
  }
  document.title = 'strip ready';
}

/**
 * A new unit look (lab units: archer, banner bearer, piper, shield carriers) doing `action` at the
 * given `times` (s), side by side: `?look=<variant id>[:spearman|clubman]&action=shoot&times=0,0.5,1`.
 */
/**
 * Where a look strip is seen from: `view=side` (the figure's left), `right`, `front`, `back`,
 * `three` (front left, from above), `threeRight`, `top`, or `yaw=<degrees>` round from the front.
 */
function lookView(): Vector3 {
  const yaw = params.get('yaw');
  if (yaw !== null) {
    const a = (Number(yaw) * Math.PI) / 180;
    return new Vector3(Math.sin(a), Number(params.get('pitch') ?? 0.2), Math.cos(a));
  }
  const views: Record<string, Vector3> = {
    side: new Vector3(-1, 0.15, 0),
    right: new Vector3(1, 0.15, 0),
    front: new Vector3(0, 0.15, 1),
    back: new Vector3(0, 0.15, -1),
    three: new Vector3(-0.8, 0.35, 0.7),
    threeRight: new Vector3(0.8, 0.35, 0.7),
    top: new Vector3(0, 1, 0.25),
  };
  return views[params.get('view') ?? 'side'] ?? new Vector3(-1, 0.15, 0);
}

function lookStrip(root: Group, labels: Label[], spec: string, view: Vector3): void {
  const [id, kind] = spec.split(':');
  const action = params.get('action') ?? 'walk';
  const times = (params.get('times') ?? '0,0.5,1,1.5,2,2.5,3,3.5').split(',').map(Number);
  const build = (): UnitLookModel | null => {
    const shield = SHIELD_LOOK_VARIANTS.find((v) => v.id === id);
    if (shield) return shield.build(TEAM, kind === 'clubman' ? 'clubman' : 'spearman', 3);
    const v = [...ARCHER_VARIANTS, ...BANNER_BEARER_VARIANTS, ...BAGPIPER_VARIANTS].find((x) => x.id === id);
    if (!v) return null;
    const m = v.build(TEAM, 3);
    m.setLevel?.(Number(params.get('level') ?? 1));
    return m;
  };
  times.forEach((t, i) => {
    const m = build();
    if (!m) return;
    m.pose(t, action);
    // Side by side across the view, whatever way it looks.
    const across = new Vector3()
      .crossVectors(new Vector3(0, 1, 0), view)
      .setY(0)
      .normalize();
    const at = across.multiplyScalar(i * Number(params.get('gap') ?? 1.3));
    m.human.root.position.copy(at);
    root.add(m.human.root);
    labels.push({ text: `${t}s`, at: at.clone().setY(2.15), big: false });
  });
}

/** Rows of a unit doing an action: each row one blow in turn, columns the moments of the swing. */
function motionStrip(root: Group, labels: Label[], design: ReturnType<typeof designFromChoices>): void {
  const unit = params.get('unit') ?? 'spearman';
  const action = (params.get('action') ?? 'thrust') as HumanAction;
  const frames = Number(params.get('frames') ?? 6);
  const blows = Number(params.get('blows') ?? 1);
  const militia = params.get('militia');
  const make = (): HumanModel => {
    if (unit === 'worker') return design.worker.build(TEAM);
    if (unit === 'miner') return design.miner.build(TEAM);
    if (unit === 'builder') return design.builder.build(TEAM);
    const look = militia ? resolveVariant(MILITIA_VARIANTS, militia) : design.militia;
    return look.build(TEAM, unit as MilitiaKind, Number(params.get('tier') ?? 1));
  };
  const step = 1.3;
  for (let b = 0; b < blows; b++) {
    const front0 = params.get('view') === 'front';
    labels.push({
      at: new Vector3(front0 ? 1.1 * step : 0, 1.2 - b * 2.2, front0 ? 0 : -1.1 * step),
      text: `blow ${b + 1}`,
      big: true,
    });
    for (let f = 0; f < frames; f++) {
      const swing = f / frames;
      const m = make();
      // Played up to this moment (follow-through eases over time, so a cold pose would lie).
      const end = b + swing;
      for (let i = 0; i <= 40; i++) {
        const t = end - 1 + i / 40;
        animateHuman(m, {
          action,
          walkPhase: t,
          swing: ((t % 1) + 1) % 1,
          blow: Math.floor(t - BLOW_TURN),
          time: 10 + t,
          style: 0.37,
        });
      }
      const z = f * step;
      const y = -b * 2.2;
      // Frames run across the view: along z seen from the side, along x seen from the front.
      const front = params.get('view') === 'front';
      m.root.position.set(front ? -z : 0, y, front ? 0 : z);
      root.add(m.root);
      if (b === 0)
        labels.push({
          at: new Vector3(front ? -z : 0, 2.1, front ? 0 : z),
          text: f === 0 ? 'impact' : `swing ${swing.toFixed(2)}`,
        });
    }
  }
}

/** Every stage (rows, first at the back) and shape (columns) of a town-house style. */
function houseGrid(root: Group, labels: Label[], id: string): void {
  const style = resolveVariant(COTTAGE_STYLES, id);
  const tiers = style.tiers ?? 4;
  const shapes = style.shapes ?? 3;
  for (let t = 1; t <= tiers; t++)
    for (let sh = 0; sh < shapes; sh++) {
      const m = new Mesh(style.build(t, sh), PAINTED_FLAT);
      m.position.set(sh * 3.2, 0, (t - tiers) * 3.4);
      root.add(m);
    }
  for (let t = 1; t <= tiers; t++)
    labels.push({ at: new Vector3(-2.2, 0.3, (t - tiers) * 3.4), text: `stage ${t}` });
}

/** The lab's growing town at several game times, side by side. */
function townStrip(
  root: Group,
  labels: Label[],
  id: string,
  design: ReturnType<typeof designFromChoices>,
): void {
  const style = resolveVariant(COTTAGE_STYLES, id);
  const times = (params.get('times') ?? '20,60,120,200').split(',').map(Number);
  const placed = [
    { kind: 'storehouse' as const, x: 10, z: 4, at: 30 },
    { kind: 'woodcutters' as const, x: -10, z: 5, at: 60 },
    { kind: 'miningWorkshop' as const, x: 3, z: -11, at: 90 },
  ];
  const roads = [
    {
      at: 20,
      points: [
        { x: 4.5, z: 1 },
        { x: 21, z: 2 },
      ],
    },
    {
      at: 75,
      points: [
        { x: -1, z: 4.5 },
        { x: -2, z: 21 },
      ],
    },
    {
      at: 130,
      points: [
        { x: -4.5, z: -1 },
        { x: -21, z: -3 },
      ],
    },
  ];
  const groundMat = new MeshLambertMaterial({ color: design.ground.grassMid });
  const roadMat = new MeshLambertMaterial({ color: 0xa88a60 });
  times.forEach((T, i) => {
    const g = new Group();
    g.position.x = i * 42;
    root.add(g);
    const ground = new Mesh(new BoxGeometry(40, 0.1, 40), groundMat);
    ground.position.y = -0.06;
    g.add(ground);
    const world = createTestWorld(7);
    const hall = spawnBuilding(world, 'townHall', 0, { x: 0, z: 0 });
    const hallModel = design.townHall.build(TEAM);
    const levels = design.townHallLevels.build(TEAM);
    hallModel.root.add(levels.root);
    g.add(hallModel.root);
    const life = new TownLife(style);
    g.add(life.root);
    const done = new Set<object>();
    for (let t = 0; t <= T; t++) {
      world.tick = t * 20;
      hall.level = Math.min(5, 2 + Math.floor(t / 45));
      for (const p of placed) {
        if (t < p.at || done.has(p)) continue;
        done.add(p);
        spawnBuilding(world, p.kind, 0, { x: p.x, z: p.z }).level = 2;
        const m: Object3D =
          p.kind === 'storehouse'
            ? design.storehouse.build(TEAM).root
            : p.kind === 'woodcutters'
              ? design.woodcutters.build(TEAM).root
              : design.workshop.build(TEAM).root;
        m.position.set(p.x, 0, p.z);
        g.add(m);
      }
      for (const r of roads) {
        if (t < r.at || done.has(r)) continue;
        done.add(r);
        const [a, b] = r.points as [{ x: number; z: number }, { x: number; z: number }];
        const c = lineCenter(r.points);
        spawnBuilding(world, 'roadDirt', 0, c, true, {
          points: r.points.map((q) => ({ ...q })),
          length: Math.ceil(Math.hypot(b.x - a.x, b.z - a.z)),
          footprint: lineFootprint(r.points, 1.6, c),
          upgradeShare: 0,
        });
        const strip = new Mesh(new BoxGeometry(1.6, 0.03, Math.hypot(b.x - a.x, b.z - a.z)), roadMat);
        strip.position.set(c.x, 0.02, c.z);
        strip.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
        g.add(strip);
      }
      life.update(world, null);
    }
    levels.setLevel(hall.level, false);
    const houses = life.spots.length;
    const upgrading = life.spots.filter((s) => 'upgrading' in s && s.upgrading !== undefined).length;
    labels.push({
      at: new Vector3(i * 42, 0, 21),
      text: `t = ${T}s · hall ${hall.level} · ${houses} houses${upgrading ? ` · ${upgrading} upgrading` : ''}`,
      big: true,
    });
  });
}

void main();
