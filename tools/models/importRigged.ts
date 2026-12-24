/* eslint-disable @typescript-eslint/no-non-null-assertion -- a build tool over arrays it just built: the indices are in range. */
/**
 * Converts a rigged character exported by tools/models/blenderExport.py (a
 * Quaternius character: rest-pose triangles, each with its texture colour
 * and the bone that moves it most) into a data module our own rig can wear
 * (render/prebuilt/riggedPerson.ts): every triangle is carried by the joint
 * of ours that matches its bone, so our animations move the ready-made body.
 *
 *   node tools/models/importRigged.ts <export.json> <id> [teamHueFrom] [teamHueTo]
 *
 * Our rig's proportions are taken from the character's skeleton, scaled to
 * our hip height. Arms are turned from the T-pose to hanging. Triangles whose
 * colour falls in the team hue range (degrees, saturated) become team colour.
 * Weapons are left out: our people hold our tools.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

type V3 = [number, number, number];
interface Export {
  bones: Record<string, { head: V3; tail: V3; parent: string | null }>;
  tris: { b: string; v: number[]; w?: [string, number][][]; c: V3; o: string; m?: string }[];
}

/** Per character (tools/models/rigged.json): team materials, recoloured materials, team hue range. */
interface Job {
  id: string;
  team?: string[];
  recolor?: Record<string, string>;
  hue?: [number, number];
  /** Object-name fragment of the garment to wear the team colour: its main fabric (most triangles) only. */
  teamPart?: string;
}

const [file = '', id = ''] = process.argv.slice(2);
if (!file || !id) throw new Error('usage: node tools/models/importRigged.ts <export.json> <id>');
const jobs = JSON.parse(readFileSync(join(import.meta.dirname, 'rigged.json'), 'utf8')) as Job[];
const job: Job = jobs.find((j) => j.id === id) ?? { id };
const hueFrom = job.hue?.[0];
const hueTo = job.hue?.[1];
const data = JSON.parse(readFileSync(file, 'utf8')) as Export;
// Unreal-style skeletons (Quaternius Universal Base Characters and outfits): bone names to the
// RPG-pack names used below; fingers ride the fist, the ball of the foot the foot.
const UE: [RegExp, string][] = [
  [/^root$/, 'Root'],
  [/^pelvis$/, 'Hips'],
  [/^spine_0[12]$/, 'Abdomen'],
  [/^spine_03$/, 'Torso'],
  [/^neck_01$/, 'Neck'],
  [/^Head$/, 'Head'],
  [/^clavicle_([lr])$/, 'Shoulder.$1'],
  [/^upperarm_([lr])$/, 'UpperArm.$1'],
  [/^lowerarm_([lr])$/, 'LowerArm.$1'],
  [/^(hand|index|middle|ring|pinky|thumb)\w*_([lr])$/, 'Fist.$2'],
  [/^thigh_([lr])$/, 'UpperLeg.$1'],
  [/^calf_([lr])$/, 'LowerLeg.$1'],
  [/^(foot|ball)\w*_([lr])$/, 'Foot.$2'],
];
const rename = (n: string): string => {
  for (const [re, to] of UE)
    if (re.test(n)) return n.replace(re, to).replace(/\.l$/, '.L').replace(/\.r$/, '.R');
  return n;
};
if (data.bones.pelvis) {
  const bones: Export['bones'] = {};
  // The first bone of each new name wins (hand_l over the fingers), with its own head and tail.
  for (const [n, b] of Object.entries(data.bones)) {
    const to = rename(n);
    if (!bones[to] || n.startsWith('hand') || n.startsWith('foot'))
      bones[to] = { ...b, parent: b.parent && rename(b.parent) };
  }
  data.bones = bones;
  for (const t of data.tris) {
    t.b = rename(t.b);
    for (const vw of t.w ?? []) for (const e of vw) e[0] = rename(e[0]);
  }
}

const bone = (n: string): V3 => {
  const b = data.bones[n];
  if (!b) throw new Error(`no bone ${n}`);
  return b.head;
};
const end = (n: string): V3 => {
  const b = data.bones[n];
  if (!b) throw new Error(`no bone ${n}`);
  return b.tail;
};
const dist = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// Our side for a source side: our "l" joints stand at -x (render/models/humanRig.ts).
const side = (n: string): 'l' | 'r' => (bone(n)[0] < 0 ? 'l' : 'r');
const L = bone('UpperArm.L')[0] < 0 ? '.L' : '.R';
const R = L === '.L' ? '.R' : '.L';

// Scale: our default hip height (0.71 m) at the character's hip joints.
const hipJointY = (bone('UpperLeg.L')[1] + bone('UpperLeg.R')[1]) / 2;
const s = 0.71 / hipJointY;
const kneeY = (bone('LowerLeg.L')[1] + bone('LowerLeg.R')[1]) / 2;
const ankleY = (end('LowerLeg.L')[1] + end('LowerLeg.R')[1]) / 2;
const thigh = (hipJointY - kneeY) * s;
const shin = (kneeY - ankleY) * s;
const ankle = Math.max(0.02, hipJointY * s + 0.03 - thigh - shin);
const hipHeight = thigh + shin + ankle;
const chest = bone('Torso')[1] * s - (hipHeight + 0.02);
const torso = bone('Neck')[1] * s - (hipHeight + 0.02);
const proportions = {
  thigh: +thigh.toFixed(4),
  shin: +shin.toFixed(4),
  ankle: +ankle.toFixed(4),
  torso: +torso.toFixed(4),
  chest: +chest.toFixed(4),
  neck: 0.05,
  shoulderHalf: +(Math.abs(bone('UpperArm.L')[0]) * s).toFixed(4),
  hipHalf: +(Math.abs(bone('UpperLeg.L')[0]) * s).toFixed(4),
  upperArm: +(dist(bone('UpperArm.L'), bone('LowerArm.L')) * s).toFixed(4),
  forearm: +(dist(bone('LowerArm.L'), bone('Fist.L')) * s).toFixed(4),
};

/** Which of our joints carries a source bone, and the source point that joint stands at. */
function jointOf(b: string, o: string): { joint: string; pivot: V3; arm: 'l' | 'r' | null } | null {
  const sx = (n: string): 'l' | 'r' => (n.endsWith(L) ? 'l' : n.endsWith(R) ? 'r' : side(n));
  if (/^Weapon/.test(b) || /Bow|Sword|Staff|Dagger|Arrow|Quiver/i.test(o)) return null;
  if (/^(Root|Body|Hips)$/.test(b)) return { joint: 'hips', pivot: bone('Hips'), arm: null };
  if (b === 'Abdomen') return { joint: 'torso', pivot: bone('Abdomen'), arm: null };
  if (b === 'Torso' || /^Shoulder\./.test(b)) return { joint: 'chest', pivot: bone('Torso'), arm: null };
  if (/^(Neck|Head)/.test(b)) return { joint: 'neck', pivot: bone('Neck'), arm: null };
  const n = b.replace(/_end$/, '');
  const ext = n.slice(-2);
  const sd = sx(n);
  if (/^UpperArm/.test(n)) return { joint: `${sd}Shoulder`, pivot: bone(`UpperArm${ext}`), arm: sd };
  if (/^(LowerArm|Fist|Thumb)/.test(n))
    return { joint: `${sd}Elbow`, pivot: bone(`LowerArm${ext}`), arm: sd };
  if (/^UpperLeg/.test(n)) return { joint: `${sd}Hip`, pivot: bone(`UpperLeg${ext}`), arm: null };
  if (/^LowerLeg/.test(n)) return { joint: `${sd}Knee`, pivot: bone(`LowerLeg${ext}`), arm: null };
  if (/^Foot/.test(n)) return { joint: `${sd}Ankle`, pivot: end(`LowerLeg${ext}`), arm: null };
  // Props parented to the armature itself (a cloak, a pouch) ride the chest or the hips.
  if (/cloak|cape|hood|scarf/i.test(o)) return { joint: 'chest', pivot: bone('Torso'), arm: null };
  return { joint: 'hips', pivot: bone('Hips'), arm: null };
}

function hue(c: V3): { h: number; sat: number; lum: number } {
  const [r, g, b] = c;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 0) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, sat: max > 0 ? d / max : 0, lum: 0.3 * r + 0.59 * g + 0.11 * b };
}

// Blender hands 8-bit image pixels over as stored (sRGB), as our palette is written.
const screen = (x: number): number => Math.min(1, Math.max(0, x));

/**
 * A few flat colours per character (k-means): a hand-painted texture sampled
 * per triangle is a noisy patchwork; our look is clean flat colours.
 */
function palette(colors: V3[], k: number): { centers: V3[]; of: number[] } {
  const centers: V3[] = [];
  // Seeds spread by brightness, deterministic.
  const sorted = [...colors].sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]));
  for (let i = 0; i < k; i++)
    centers.push([...(sorted[Math.floor(((i + 0.5) / k) * sorted.length)] ?? [0.5, 0.5, 0.5])] as V3);
  const of = new Array<number>(colors.length).fill(0);
  for (let round = 0; round < 12; round++) {
    const sum = centers.map(() => [0, 0, 0, 0]);
    colors.forEach((c, i) => {
      let best = 0;
      let bestD = Infinity;
      centers.forEach((m, j) => {
        const d = (c[0] - m[0]) ** 2 + (c[1] - m[1]) ** 2 + (c[2] - m[2]) ** 2;
        if (d < bestD) {
          bestD = d;
          best = j;
        }
      });
      of[i] = best;
      const acc = sum[best]!;
      acc[0]! += c[0];
      acc[1]! += c[1];
      acc[2]! += c[2];
      acc[3]! += 1;
    });
    sum.forEach((acc, j) => {
      if (acc[3]! > 0) centers[j] = [acc[0]! / acc[3]!, acc[1]! / acc[3]!, acc[2]! / acc[3]!];
    });
  }
  return { centers, of };
}

const h0 = hueFrom === undefined ? -1 : Number(hueFrom);
const h1 = hueTo === undefined ? -1 : Number(hueTo);
const kept = data.tris.filter((t) => jointOf(t.b, t.o) !== null);
const hex = (h: string): V3 => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as V3;
// Flat-coloured characters (materials, no texture): one colour per material, recoloured or team
// by the job; textured ones: a small palette (k-means) and team by hue.
const byMaterial =
  kept.every((t) => t.m !== undefined) &&
  kept.some((t) => job.team?.includes(t.m ?? '') || job.recolor?.[t.m ?? '']);
let centers: V3[];
let of: number[];
let teamCluster: boolean[];
let teamOnly: string | null = null;
if (byMaterial) {
  const names = [...new Set(kept.map((t) => t.m ?? ''))];
  centers = names.map((n) => {
    const r = job.recolor?.[n];
    if (r) return hex(r);
    const t = kept.find((x) => x.m === n);
    return t ? ([screen(t.c[0]), screen(t.c[1]), screen(t.c[2])] as V3) : [0.5, 0.5, 0.5];
  });
  of = kept.map((t) => names.indexOf(t.m ?? ''));
  teamCluster = names.map((n) => job.team?.includes(n) ?? false);
} else {
  ({ centers, of } = palette(
    kept.map((t) => [screen(t.c[0]), screen(t.c[1]), screen(t.c[2])] as V3),
    10,
  ));
  teamCluster = centers.map((m) => {
    const { h, sat, lum } = hue(m);
    return h0 >= 0 && sat > 0.2 && lum > 0.08 && (h0 <= h1 ? h >= h0 && h <= h1 : h >= h0 || h <= h1);
  });
}
if (job.teamPart) {
  // The garment's own main colour, and nothing else, becomes the team's.
  const counts = new Map<number, number>();
  kept.forEach((t, i) => {
    if (t.o.includes(job.teamPart ?? '')) counts.set(of[i] ?? 0, (counts.get(of[i] ?? 0) ?? 0) + 1);
  });
  // Every colour making up a good share of the garment (a hood is light and shade of one cloth).
  const total = [...counts.values()].reduce((n, c) => n + c, 0);
  teamCluster = centers.map((_, k) => (counts.get(k) ?? 0) >= total * 0.15);
  // Only on that garment: the same colour elsewhere (boots, a belt) keeps its own.
  teamOnly = job.teamPart;
}
// Our joints, in render/models/humanRig.ts JOINTS order (the skin indices point into it).
const JOINTS = [
  'hips',
  'torso',
  'chest',
  'neck',
  'lShoulder',
  'lElbow',
  'rShoulder',
  'rElbow',
  'lHip',
  'lKnee',
  'lAnkle',
  'rHip',
  'rKnee',
  'rAnkle',
];
const pivots = new Map<string, V3>();
for (const name of Object.keys(data.bones)) {
  const j = jointOf(name, '');
  if (j && !pivots.has(j.joint)) pivots.set(j.joint, j.pivot);
}
// Each joint's pivot from its own bone (the first bone found may be a child, e.g. a hand).
for (const [joint, bn] of [
  ['hips', 'Hips'],
  ['torso', 'Abdomen'],
  ['chest', 'Torso'],
  ['neck', 'Neck'],
] as const)
  pivots.set(joint, bone(bn));
for (const ext of ['.L', '.R']) {
  const sd = side(`UpperArm${ext}`);
  pivots.set(`${sd}Shoulder`, bone(`UpperArm${ext}`));
  pivots.set(`${sd}Elbow`, bone(`LowerArm${ext}`));
  pivots.set(`${sd}Hip`, bone(`UpperLeg${ext}`));
  pivots.set(`${sd}Knee`, bone(`LowerLeg${ext}`));
  pivots.set(`${sd}Ankle`, end(`LowerLeg${ext}`));
}

const offsets: number[] = [];
const anchor: number[] = [];
const skinIndex: number[] = [];
const skinWeight: number[] = [];
const colors: number[] = [];
const team: number[] = [];
kept.forEach((t, i) => {
  const fallback = jointOf(t.b, t.o);
  if (!fallback) return;
  for (let v = 0; v < 3; v++) {
    // The vertex's bones, summed onto our joints (weapons and unknown bones dropped).
    const byJoint = new Map<string, number>();
    for (const [bn, w] of t.w?.[v] ?? [[t.b, 1]]) {
      const j = jointOf(bn, t.o);
      if (j) byJoint.set(j.joint, (byJoint.get(j.joint) ?? 0) + w);
    }
    if (byJoint.size === 0) byJoint.set(fallback.joint, 1);
    const top = [...byJoint].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = top.reduce((n, [, w]) => n + w, 0);
    const main = top[0]?.[0] ?? fallback.joint;
    const pv = pivots.get(main) ?? fallback.pivot;
    for (let k = 0; k < 3; k++) offsets.push((t.v[v * 3 + k]! - pv[k]!) * s);
    anchor.push(JOINTS.indexOf(main));
    for (let k = 0; k < 4; k++) {
      const e = top[k];
      skinIndex.push(e ? JOINTS.indexOf(e[0]) : 0);
      skinWeight.push(e ? Math.round((e[1] / total) * 255) : 0);
    }
  }
  const cluster = of[i] ?? 0;
  const col = centers[cluster] ?? [0.5, 0.5, 0.5];
  colors.push(Math.round(col[0] * 255), Math.round(col[1] * 255), Math.round(col[2] * 255));
  team.push(teamCluster[cluster] && (teamOnly === null || t.o.includes(teamOnly)) ? 1 : 0);
});

let max = 0;
for (const x of offsets) max = Math.max(max, Math.abs(x));
const q = max / 32767;
const b64 = (a: ArrayBufferView): string =>
  Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
writeFileSync(
  join(import.meta.dirname, '../../src/render/prebuilt/data', `${id}.ts`),
  `// Generated by tools/models/importRigged.ts (Quaternius, CC0). Do not edit.
// ${team.length} triangles.
` +
    `import type { RiggedData } from '../riggedPerson';

export const DATA: RiggedData = {
` +
    `  quantum: ${q},
  proportions: ${JSON.stringify(proportions)},
` +
    `  offsets: '${b64(Int16Array.from(offsets, (x) => Math.round(x / q)))}',
` +
    `  anchor: '${b64(Uint8Array.from(anchor))}',
` +
    `  skinIndex: '${b64(Uint8Array.from(skinIndex))}',
` +
    `  skinWeight: '${b64(Uint8Array.from(skinWeight))}',
` +
    `  colors: '${b64(Uint8Array.from(colors))}',
` +
    `  team: '${b64(Uint8Array.from(team))}',
};
`,
);
console.warn(`${id}: ${team.length} triangles; proportions ${JSON.stringify(proportions)}`);
