/**
 * Ready-made people on our own rig (user: "go online… fix the clothes… make
 * each figure distinct enough to be seen fast"). A Quaternius character
 * (CC0), converted by tools/models/importRigged.ts, keeps its own bone
 * weights, summed onto our joints, so it bends smoothly at every joint while
 * our animations, tools, loads and shields drive it. It's one skinned mesh
 * (one draw) instead of dozens of parts. Colours become flat painted ones
 * with our jitter and storybook grade; the character's team cloth takes the
 * player's colour, keeping its light and shade.
 *
 * Binding: the source stands in a T-pose, ours hangs its arms. The rig is
 * posed in a T-pose (arms out) to bind, each vertex placed at its anchor
 * joint plus its offset, then the arms go back down: the skin follows.
 */
import { type Bone, BufferAttribute, BufferGeometry, Color, Skeleton, SkinnedMesh, Vector3 } from 'three';
import { hash2Unit } from '../../sim/core/noise';
import { currentColorSwap, PAINTED_FLAT } from '../models/geometryKit';
import {
  createHumanRig,
  type HumanModel,
  type HumanTool,
  JOINTS,
  type Proportions,
} from '../models/humanRig';

export interface RiggedData {
  readonly quantum: number;
  readonly proportions: Proportions;
  /** Int16 x, y, z per vertex (three per triangle): from its anchor joint, T-pose; base64. */
  readonly offsets: string;
  /** Per vertex: its anchor joint (JOINTS index); base64 bytes. */
  readonly anchor: string;
  /** Per vertex: four joints (JOINTS indices) and their weights (of 255); base64 bytes. */
  readonly skinIndex: string;
  readonly skinWeight: string;
  /** RGB bytes per triangle; base64. */
  readonly colors: string;
  /** 1 per triangle in the team colour; base64. */
  readonly team: string;
}

export interface RiggedOptions {
  /** Head size against the character's own (these characters are big-headed); default 0.8. */
  head?: number;
  /** Storybook grade: lift (0–1) brightens the darks, sat (0–1) adds colour; defaults 0.35, 0.2. */
  lift?: number;
  sat?: number;
}

const bytes = (b64: string): Uint8Array => {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
};

const c = new Color();
const teamC = new Color();
const hsl = { h: 0, s: 0, l: 0 };
const p = new Vector3();
const NECK = JOINTS.indexOf('neck');

/** A person in the ready-made body, holding `tool`, the team cloth in `team`. */
export function riggedPerson(
  data: RiggedData,
  team: number,
  tool: HumanTool,
  o: RiggedOptions = {},
): HumanModel {
  const m = createHumanRig(data.proportions, tool);
  const bones = JOINTS.map((j) => m.joints[j]);
  // Bind in the source's T-pose: arms straight out to the sides.
  m.joints.lShoulder.rotation.set(0, 0, -Math.PI / 2);
  m.joints.rShoulder.rotation.set(0, 0, Math.PI / 2);
  m.root.updateMatrixWorld(true);
  const toRoot = m.root.matrixWorld.clone().invert();
  const anchorPos = bones.map((b) => new Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(toRoot));

  const raw = bytes(data.offsets);
  const q = new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2);
  const anchor = bytes(data.anchor);
  const count = anchor.length;
  const pos = new Float32Array(count * 3);
  const head = o.head ?? 0.8;
  for (let v = 0; v < count; v++) {
    const a = anchor[v] ?? 0;
    const k = a === NECK ? head : 1;
    const at = anchorPos[a] ?? p.set(0, 0, 0);
    pos[v * 3] = at.x + (q[v * 3] ?? 0) * data.quantum * k;
    pos[v * 3 + 1] = at.y + (q[v * 3 + 1] ?? 0) * data.quantum * k;
    pos[v * 3 + 2] = at.z + (q[v * 3 + 2] ?? 0) * data.quantum * k;
  }

  const rgb = bytes(data.colors);
  const isTeam = bytes(data.team);
  const col = new Float32Array(count * 3);
  const swap = currentColorSwap();
  teamC.set(team);
  const teamLum = 0.3 * teamC.r + 0.59 * teamC.g + 0.11 * teamC.b;
  for (let t = 0; t < isTeam.length; t++) {
    c.setRGB((rgb[t * 3] ?? 0) / 255, (rgb[t * 3 + 1] ?? 0) / 255, (rgb[t * 3 + 2] ?? 0) / 255, 'srgb');
    if (isTeam[t]) {
      // The player's colour with the cloth's own light and shade.
      const lum = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;
      c.copy(teamC).multiplyScalar(Math.min(1.5, Math.max(0.45, lum / Math.max(0.05, teamLum * 0.8))));
    } else {
      // Our brighter storybook look: lift the darks, a little more colour.
      c.getHSL(hsl, 'srgb');
      const lift = o.lift ?? 0.35;
      c.setHSL(
        hsl.h,
        Math.min(1, hsl.s * (1 + (o.sat ?? 0.2))),
        hsl.l + (1 - hsl.l) * lift * (1 - hsl.l),
        'srgb',
      );
      const swapped = swap?.get(c.getHex());
      if (swapped !== undefined) c.set(swapped);
    }
    c.multiplyScalar(1 + (hash2Unit(t, 3, 17) - 0.5) * 0.08);
    for (let v = 0; v < 3; v++) col.set([c.r, c.g, c.b], (t * 3 + v) * 3);
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('color', new BufferAttribute(col, 3));
  geo.setAttribute('skinIndex', new BufferAttribute(Uint16Array.from(bytes(data.skinIndex)), 4));
  geo.setAttribute(
    'skinWeight',
    new BufferAttribute(
      Float32Array.from(bytes(data.skinWeight), (w) => w / 255),
      4,
    ),
  );
  geo.computeVertexNormals();
  const mesh = new SkinnedMesh(geo, PAINTED_FLAT);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  m.root.add(mesh);
  m.root.updateMatrixWorld(true);
  // Our joints are plain groups; the skeleton only reads their world matrices.
  mesh.bind(new Skeleton(bones as unknown as Bone[]));
  // Arms back down: the skin follows from here on.
  m.joints.lShoulder.rotation.set(0, 0, 0);
  m.joints.rShoulder.rotation.set(0, 0, 0);
  return m;
}
