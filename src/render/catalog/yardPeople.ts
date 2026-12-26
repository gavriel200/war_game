/**
 * People at work in the building yards (user: "workers not cubes please… if
 * you are adding people who help the horse, make sure they look better than
 * cubes… have them walk"). Real people on our rig, dressed for their trade,
 * doing our real animations (the picked Animation option) by themselves,
 * some at a station, some walking a round of the yard with a load.
 *
 * Each figure batches itself into one skinned draw (AutoBatch skin mode) and
 * is marked `noBatch`, so the building's own batch leaves it alone. Scenery
 * only: nothing in the World knows about them.
 */
import { CircleGeometry, Group, Mesh, MeshLambertMaterial, type Object3D, Vector3 } from 'three';
import { type WorkBlow, workBlows } from '../workBlows';
import { AutoBatch } from '../batching/autoBatch';
import { animateHuman, type HumanAction } from '../models/humanAnimation';
import { dressHuman, type Outfit } from '../models/humanBody';
import { createHumanRig, DEFAULT_PROPORTIONS, type HumanTool } from '../models/humanRig';

/** What a yard person does: a station job, or walking a round (carrying or not). */
export type YardJob =
  | 'chop'
  | 'chopLow'
  | 'hammer'
  | 'pound'
  | 'mine'
  | 'tend'
  | 'pickup'
  | 'idle'
  | 'walk'
  | 'carry'
  /** Soldiers at drill: club, spear, javelin, sling. */
  | 'strike'
  | 'thrust'
  | 'throw'
  | 'sling'
  /** Sitting on a bench or a log about 0.4 m high (resting, watching the drill, at table). */
  | 'sit'
  /** Sawing: both hands on a saw or a frame-saw handle, pushed and pulled (sawpits, saw benches). */
  | 'saw'
  /**
   * Moving goods from one spot to another (path: [from, to]): carries a load over, stoops to set it
   * down, walks back empty and stoops to pick up the next (user: "moving wood side to side").
   */
  | 'shuttle';

/** Who they are: the clothes of their trade. */
export type YardLook = 'labourer' | 'smith' | 'scholar' | 'groom' | 'carter' | 'woman' | 'soldier';

export interface YardPersonSpec {
  job: YardJob;
  look?: YardLook;
  /** Where they stand and which way they face (0 = +z); walkers start at the first path point. */
  x?: number;
  z?: number;
  yaw?: number;
  /** A closed round walked at a stroll (walk / carry), or the two ends of a shuttle. */
  path?: readonly (readonly [number, number])[];
  seed?: number;
  team?: number;
}

const SKINS = [0xe2b48c, 0xc99670, 0xd8a47a] as const;
const HAIRS = [0x4a3020, 0x6a4a2a, 0x2a2018, 0x8a6a3a] as const;
const DIRT = new MeshLambertMaterial({ color: 0x8a7050 });
/** People in the yards are a little smaller than units, so they read as scenery. */
const SCALE = 0.9;
const STRIDE = 1.15;
const SPEED = 0.8;

function outfit(look: YardLook, team: number, seed: number): Outfit {
  const skin = SKINS[seed % SKINS.length] ?? 0xe2b48c;
  const hair = HAIRS[seed % HAIRS.length] ?? 0x4a3020;
  const base: Outfit = {
    build: seed % 3 === 0 ? 'broad' : 'normal',
    skin,
    hair,
    hairStyle: 'short',
    shirt: 0xd9cdb0,
    sleeves: 'rolled',
    trousers: 0x5a4a3a,
    boots: 0x3b2a1e,
    belt: 0x4a3426,
  };
  switch (look) {
    case 'smith':
      return { ...base, build: 'broad', hairStyle: 'bald', beard: hair, apron: 0x5a3a22, shirt: 0x8a7a64 };
    case 'scholar':
      return { ...base, shirt: 0x6a5a48, sleeves: 'long', dress: 0x5a4a3a, hood: team, belt: 0x3a2a1e };
    case 'groom':
      return { ...base, shirt: team, vest: 0x6a4428, hat: { kind: 'straw', color: 0xd9b765 } };
    case 'carter':
      return { ...base, shirt: 0x8a6a48, vest: 0x5e3d24, hat: { kind: 'knitCap', color: team } };
    case 'woman':
      return {
        ...base,
        build: 'slim',
        hairStyle: 'long',
        shirt: team,
        sleeves: 'long',
        dress: 0x6a5a48,
        apron: 0xefe6d0,
        hat: { kind: 'kerchief', color: 0xece0c4 },
      };
    case 'soldier':
      return {
        ...base,
        shirt: team,
        sleeves: 'long',
        tunicSkirt: team,
        vest: 0x6a4428,
        hat: { kind: 'coif', color: team },
      };
    case 'labourer':
      return seed % 2
        ? { ...base, shirt: team, hat: { kind: 'leatherCap', color: 0x6a4428 } }
        : { ...base, vest: 0x6a4428, hat: { kind: 'knitCap', color: team } };
  }
}

function toolFor(job: YardJob): HumanTool {
  switch (job) {
    case 'chop':
    case 'chopLow':
      return 'axe';
    case 'mine':
      return 'pickaxe';
    case 'hammer':
    case 'pound':
      return 'hammer';
    case 'strike':
      return 'club';
    case 'thrust':
      return 'spear';
    case 'throw':
      return 'javelin';
    case 'sling':
      return 'sling';
    default:
      return 'none';
  }
}

/** The animation for a job (a smith pounds with the pick swing, the hammer in hand). */
function actionFor(job: YardJob): HumanAction {
  switch (job) {
    case 'pound':
      return 'mine';
    case 'walk':
      return 'walk';
    case 'sit':
    case 'saw':
      return 'idle';
    case 'shuttle':
      return 'carry';
    default:
      return job;
  }
}

/** Length of a closed path and the point/heading at distance `d` along it. */
export function along(
  path: readonly (readonly [number, number])[],
  d: number,
): { x: number; z: number; yaw: number } {
  let total = 0;
  const legs: number[] = [];
  for (let i = 0; i < path.length; i++) {
    const a = path[i] ?? [0, 0];
    const b = path[(i + 1) % path.length] ?? [0, 0];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    legs.push(len);
    total += len;
  }
  let rest = ((d % total) + total) % total;
  for (let i = 0; i < path.length; i++) {
    const len = legs[i] ?? 0;
    const a = path[i] ?? [0, 0];
    const b = path[(i + 1) % path.length] ?? [0, 0];
    if (rest <= len || i === path.length - 1) {
      const t = len > 0 ? rest / len : 0;
      return {
        x: a[0] + (b[0] - a[0]) * t,
        z: a[1] + (b[1] - a[1]) * t,
        yaw: Math.atan2(b[0] - a[0], b[1] - a[1]),
      };
    }
    rest -= len;
  }
  return { x: 0, z: 0, yaw: 0 };
}

/** Bends the idle pose into sitting: thighs forward level, shins down, hips lowered onto a 0.4 m seat. */
function sitDown(model: ReturnType<typeof createHumanRig>): void {
  const j = model.joints;
  for (const [hip, knee, spread] of [
    [j.lHip, j.lKnee, -0.12],
    [j.rHip, j.rKnee, 0.12],
  ] as const) {
    hip.rotation.set(-1.5, 0, spread);
    knee.rotation.set(1.45, 0, 0);
  }
  j.lAnkle.rotation.set(0, 0, 0);
  j.rAnkle.rotation.set(0, 0, 0);
  j.hips.position.y = model.hipHeight - 0.27;
}

/** Bends the idle pose into sawing: both arms forward at the saw, pushed and pulled, the body rocking. */
function sawStroke(model: ReturnType<typeof createHumanRig>, time: number): void {
  const j = model.joints;
  const stroke = Math.sin(time * Math.PI * 2);
  for (const [shoulder, elbow, spread] of [
    [j.lShoulder, j.lElbow, 0.12],
    [j.rShoulder, j.rElbow, -0.12],
  ] as const) {
    shoulder.rotation.set(-0.95 - 0.3 * stroke, 0, spread);
    elbow.rotation.set(-0.85 + 0.45 * stroke, 0, 0);
  }
  j.torso.rotation.x = 0.18 + 0.08 * stroke;
  j.lKnee.rotation.x = 0.25;
  j.rKnee.rotation.x = 0.15;
  j.lHip.rotation.x = -0.3 - 0.06 * stroke;
  j.rHip.rotation.x = 0.1 - 0.06 * stroke;
}

/** A working person for a yard (see the module comment). */
/** The sound each station job's blow makes as it lands. */
const BLOW_OF: Partial<Record<YardJob, WorkBlow>> = {
  chop: 'chop',
  chopLow: 'chop',
  mine: 'mine',
  hammer: 'hammer',
  pound: 'hammer',
  strike: 'strike',
  thrust: 'thrust',
  throw: 'throw',
  sling: 'sling',
};
const tmpAt = new Vector3();

export function yardPerson(spec: YardPersonSpec): Object3D {
  const seed = spec.seed ?? 0;
  const team = spec.team ?? 0x3a6fd8;
  const job = spec.job;
  const model = createHumanRig(DEFAULT_PROPORTIONS, toolFor(job));
  dressHuman(model, outfit(spec.look ?? 'labourer', team, seed));
  const holder = new Group();
  holder.userData['noBatch'] = true;
  // Kit enlarge() moves people and their paths without making them bigger.
  holder.userData['yardPerson'] = true;
  const body = new Group();
  body.scale.setScalar(SCALE);
  body.add(model.root);
  holder.add(body);
  const path = spec.path && spec.path.length > 1 && job !== 'shuttle' ? spec.path : null;
  const ends = job === 'shuttle' && spec.path && spec.path.length > 1 ? spec.path : null;
  if (!path && !ends) {
    holder.position.set(spec.x ?? 0, 0, spec.z ?? 0);
    body.rotation.y = spec.yaw ?? 0;
  }
  // A worn patch under the feet; its draw drives the animation once a frame.
  const patch = new Mesh(new CircleGeometry(0.32, 8).rotateX(-Math.PI / 2), DIRT);
  patch.position.y = 0.012;
  patch.receiveShadow = true;
  body.add(patch);
  const batch = new AutoBatch(body, {
    scopes: [model.root, model.lHand, model.rHand, ...Object.values(model.joints)],
    checkEvery: 3,
    skin: body,
  });
  const style = (((seed * 0.6180339887) % 1) + 1) % 1;
  const offset = seed * 1.7;
  const action = actionFor(job);
  // Its blows are heard (stations only; this only runs while the person is drawn).
  const blowSound = path || ends ? null : (BLOW_OF[job] ?? null);
  let lastSwing = 0;
  let last = -1;
  patch.onBeforeRender = () => {
    const now = performance.now() / 1000;
    if (now === last) return;
    last = now;
    const time = now + offset;
    let walkPhase = 0;
    let act = action;
    if (path) {
      const d = time * SPEED;
      const p = along(path, d);
      body.position.set(p.x, 0, p.z);
      body.rotation.y = p.yaw;
      walkPhase = d / STRIDE;
    } else if (ends) {
      const [a, b] = [ends[0] ?? [0, 0], ends[1] ?? [0, 0]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const walkT = len / SPEED;
      const stoop = 1.5;
      const u = time % (2 * walkT + 2 * stoop);
      const out = u < walkT + stoop;
      const t = out ? u : u - walkT - stoop;
      const k = t < walkT ? t / walkT : 1;
      const [from, to] = out ? [a, b] : [b, a];
      body.position.set(from[0] + (to[0] - from[0]) * k, 0, from[1] + (to[1] - from[1]) * k);
      body.rotation.y = Math.atan2(to[0] - from[0], to[1] - from[1]);
      walkPhase = (t * SPEED) / STRIDE;
      // Over with a load, back empty; a stoop at each end to set it down or pick the next up.
      act = t >= walkT ? 'pickup' : out ? 'carry' : 'walk';
    }
    // Station work swings at about a blow a second and a half.
    const swing = (time / 1.5) % 1;
    // The blow lands as the swing wraps round: heard in the game (render/workBlows.ts).
    if (blowSound && swing < lastSwing && workBlows.listener) {
      holder.getWorldPosition(tmpAt);
      workBlows.listener(blowSound, tmpAt.x, tmpAt.z);
    }
    lastSwing = swing;
    animateHuman(model, {
      action: act,
      walkPhase,
      swing,
      time,
      style,
      load: 'wood',
      blow: Math.floor(time / 1.5 - 0.4),
    });
    if (job === 'sit') sitDown(model);
    else if (job === 'saw') sawStroke(model, time);
    body.updateMatrixWorld(true);
    batch.update();
  };
  return holder;
}

/**
 * A rider for a horse that walks by itself (ranch yards): a real person in the saddle pose, set
 * so the hips sit at `saddle` (the horse's own units); static, the horse carries it.
 */
export function riderOn(saddle: number, look: YardLook, team: number, seed: number): Object3D {
  const model = createHumanRig(DEFAULT_PROPORTIONS, 'none');
  dressHuman(model, outfit(look, team, seed));
  animateHuman(model, { action: 'idle', walkPhase: 0, swing: 0, time: seed, mounted: true });
  model.root.position.y = saddle - model.hipHeight;
  return model.root;
}
