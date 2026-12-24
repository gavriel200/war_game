/**
 * Converts KayKit glTF models (CC0, Kay Lousberg) into compact data modules
 * the game draws in its own painted style (render/prebuilt/prebuilt.ts).
 *
 * KayKit colours its models from a palette texture: 8 x 4 swatches, each a
 * vertical gradient. So a triangle's colour is just which swatch its UVs land
 * in and how far down the gradient. We keep exactly that (not RGB): the game
 * maps each swatch to one of *our* palette colours, so the models wear our
 * look, World Colors repaints them, and the team swatches take the player's
 * colour.
 *
 *   node tools/models/importKayKit.ts <KayKit Assets/gltf folder>
 *
 * Jobs (which models, how they're named) are in tools/models/kaykit.json.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

interface Job {
  /** Output name (src/render/prebuilt/data/<id>.ts). */
  id: string;
  /** Path under the gltf folder. */
  file: string;
  /** Node names kept as separate parts (to animate them); the rest is merged. */
  parts?: string[];
}

type Vec3 = [number, number, number];
type Mat = number[]; // column-major 4x4

const root = process.argv[2] ?? '';
if (!root) throw new Error('usage: node tools/models/importKayKit.ts <KayKit Assets/gltf folder>');
const jobs = JSON.parse(readFileSync(join(import.meta.dirname, 'kaykit.json'), 'utf8')) as Job[];

function compose(
  t: Vec3 = [0, 0, 0],
  q: [number, number, number, number] = [0, 0, 0, 1],
  s: Vec3 = [1, 1, 1],
): Mat {
  const [x, y, z, w] = q;
  const [sx, sy, sz] = s;
  return [
    (1 - 2 * (y * y + z * z)) * sx,
    2 * (x * y + z * w) * sx,
    2 * (x * z - y * w) * sx,
    0,
    2 * (x * y - z * w) * sy,
    (1 - 2 * (x * x + z * z)) * sy,
    2 * (y * z + x * w) * sy,
    0,
    2 * (x * z + y * w) * sz,
    2 * (y * z - x * w) * sz,
    (1 - 2 * (x * x + y * y)) * sz,
    0,
    t[0],
    t[1],
    t[2],
    1,
  ];
}

function mul(a: Mat, b: Mat): Mat {
  const o: number[] = new Array(16).fill(0);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++)
        o[c * 4 + r] = (o[c * 4 + r] ?? 0) + (a[k * 4 + r] ?? 0) * (b[c * 4 + k] ?? 0);
  return o;
}

function apply(m: Mat, p: Vec3): Vec3 {
  return [
    (m[0] ?? 0) * p[0] + (m[4] ?? 0) * p[1] + (m[8] ?? 0) * p[2] + (m[12] ?? 0),
    (m[1] ?? 0) * p[0] + (m[5] ?? 0) * p[1] + (m[9] ?? 0) * p[2] + (m[13] ?? 0),
    (m[2] ?? 0) * p[0] + (m[6] ?? 0) * p[1] + (m[10] ?? 0) * p[2] + (m[14] ?? 0),
  ];
}

interface Part {
  name: string;
  /** Pivot (the node's world position), for parts that move. */
  pivot: Vec3;
  positions: number[];
  /** Per triangle: swatch (0–31) and gradient position (0–255). */
  swatch: number[];
  shade: number[];
}

function convert(job: Job): void {
  const path = join(root, job.file);
  const gltf = JSON.parse(readFileSync(path, 'utf8'));
  const bin = readFileSync(join(dirname(path), gltf.buffers[0].uri));
  const read = (index: number): { data: Float32Array | Uint16Array | Uint32Array; size: number } => {
    const a = gltf.accessors[index];
    const v = gltf.bufferViews[a.bufferView];
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type as 'SCALAR'] ?? 1;
    const offset = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const n = a.count * size;
    const buf = bin.buffer.slice(bin.byteOffset + offset, bin.byteOffset + offset + n * 4);
    if (a.componentType === 5126) return { data: new Float32Array(buf, 0, n), size };
    if (a.componentType === 5123)
      return {
        data: new Uint16Array(bin.buffer.slice(bin.byteOffset + offset, bin.byteOffset + offset + n * 2)),
        size,
      };
    return { data: new Uint32Array(buf, 0, n), size };
  };
  const merged: Part = { name: 'body', pivot: [0, 0, 0], positions: [], swatch: [], shade: [] };
  const parts: Part[] = [merged];
  const visit = (ni: number, parent: Mat, into: Part): void => {
    const node = gltf.nodes[ni];
    const local = node.matrix ?? compose(node.translation, node.rotation, node.scale);
    const world = mul(parent, local);
    let target = into;
    if (job.parts?.includes(node.name)) {
      target = { name: node.name, pivot: apply(world, [0, 0, 0]), positions: [], swatch: [], shade: [] };
      parts.push(target);
    }
    if (node.mesh !== undefined) {
      for (const prim of gltf.meshes[node.mesh].primitives) {
        const pos = read(prim.attributes.POSITION).data;
        const uv = read(prim.attributes.TEXCOORD_0).data;
        const idx = prim.indices !== undefined ? read(prim.indices).data : null;
        const count = idx ? idx.length : pos.length / 3;
        for (let t = 0; t < count; t += 3) {
          let u = 0;
          let v = 0;
          for (let k = 0; k < 3; k++) {
            const i = idx ? (idx[t + k] ?? 0) : t + k;
            const p = apply(world, [pos[i * 3] ?? 0, pos[i * 3 + 1] ?? 0, pos[i * 3 + 2] ?? 0]);
            // Moving parts keep their vertices around their own pivot.
            target.positions.push(p[0] - target.pivot[0], p[1] - target.pivot[1], p[2] - target.pivot[2]);
            u += (uv[i * 2] ?? 0) / 3;
            v += (uv[i * 2 + 1] ?? 0) / 3;
          }
          const col = Math.min(7, Math.max(0, Math.floor(u * 8)));
          const rowF = Math.min(3.999, Math.max(0, v * 4));
          target.swatch.push(Math.floor(rowF) * 8 + col);
          target.shade.push(Math.round((rowF - Math.floor(rowF)) * 255));
        }
      }
    }
    for (const c of node.children ?? []) visit(c, world, target);
  };
  for (const ni of gltf.scenes[gltf.scene ?? 0].nodes) visit(ni, compose(), merged);

  // Positions as int16 against one scale for the model (about 0.05 mm steps on a 2 m building).
  let max = 0;
  for (const p of parts) for (const x of p.positions) max = Math.max(max, Math.abs(x));
  const q = max / 32767;
  const b64 = (a: ArrayBufferView): string =>
    Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
  const out = parts
    .filter((p) => p.positions.length > 0)
    .map(
      (p) =>
        `    { name: ${JSON.stringify(p.name)}, pivot: [${p.pivot.map((x) => +x.toFixed(4)).join(', ')}], positions: '${b64(
          Int16Array.from(p.positions, (x) => Math.round(x / q)),
        )}', swatch: '${b64(Uint8Array.from(p.swatch))}', shade: '${b64(Uint8Array.from(p.shade))}' },`,
    );
  const tris = parts.reduce((n, p) => n + p.swatch.length, 0);
  writeFileSync(
    join(import.meta.dirname, '../../src/render/prebuilt/data', `${job.id}.ts`),
    `// Generated by tools/models/importKayKit.ts from KayKit ${job.file} (CC0, Kay Lousberg). Do not edit.\n` +
      `// ${tris} triangles.\nimport type { PrebuiltData } from '../prebuilt';\n\n` +
      `export const DATA: PrebuiltData = {\n  quantum: ${q},\n  parts: [\n${out.join('\n')}\n  ],\n};\n`,
  );
  console.warn(`${job.id}: ${tris} triangles, ${parts.length} part(s)`);
}

for (const job of jobs) convert(job);
