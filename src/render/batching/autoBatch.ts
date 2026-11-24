/**
 * Adaptive static batching for one model (a building, a unit…).
 *
 * The catalog builds models out of many small meshes (a storehouse is ~550,
 * a worker ~80), and three.js pays for each one every frame: a matrix
 * update, a frustum test and a draw call, twice with shadows. Most of those
 * meshes never move relative to their parent joint, so AutoBatch watches the
 * model and merges every mesh that holds still into one mesh per material
 * kind (material colors baked into vertex colors), attached to the nearest
 * node that moves (a "scope": the model root, a joint, a door…). The
 * originals are taken out of the scene graph so three.js skips them.
 *
 * Nothing in the catalog has to know: the batch notices what changes.
 * - A node whose transform changes twice within a short window is "live"
 *   (a joint, a swinging sign): it becomes a scope of its own.
 * - A mesh that keeps changing (transform, geometry, material) stays a live
 *   mesh and draws as before; so do self-animating meshes (`onBeforeRender`,
 *   chimney smoke), transparent or textured ones and anything under a node
 *   with `userData.noBatch`.
 * - A visibility change or a one-off move (a level piece, a carried log, a
 *   stock item) just re-merges that scope: merged geometry is cached by
 *   content and shared, so identical units cost one buffer, not one each.
 * - A change in the tree's structure (a child added or removed) undoes the
 *   batch and starts watching again.
 *
 * Render-only, never touches the World.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  type Material,
  Matrix3,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  NormalBlending,
  Object3D,
  type Bone,
  Skeleton,
  SkinnedMesh,
  Sphere,
  Uint16BufferAttribute,
  Vector3,
} from 'three';

/** Updates spent only watching before the first merge (joints show they move). */
const WARMUP_UPDATES = 4;
/**
 * Every this many checks, a full one (transforms, vertices, colors); the
 * others only look at visibility. Shown/hidden must show at once (a tool,
 * a carried log); a still part moving is rare and may show a few frames late.
 */
const FULL_EVERY = 4;
/** Two changes this many updates apart (or closer) make a node live. */
const LIVE_WINDOW = 45;

/** Running totals for the debug overlay and benchmarks. */
export const autoBatchStats = { bakes: 0, merges: 0, resets: 0, lives: 0 };

/** Global switch (dev: `?batch=0` compares against unbatched rendering). */
let enabled = true;
export function setAutoBatching(on: boolean): void {
  enabled = on;
}
export function autoBatchingEnabled(): boolean {
  return enabled;
}

interface Tracked {
  index: number;
  node: Object3D;
  /** Index of the parent entry (-1 for the batch root). */
  parent: number;
  mesh: Mesh | null;
  /** A mesh that could be merged (material and geometry allow it). */
  mergeable: boolean;
  /** Mergeable, not live, and so is everything under it: can leave the scene graph. */
  detachable: boolean;
  /** Transform keeps changing: a scope (non-mesh) or a live mesh. */
  live: boolean;
  /** Always a scope (the pick target, a joint): set by the owner. */
  forced: boolean;
  /** Its transform has changed (not just its vertices): matrices must follow it. */
  moves: boolean;
  lastChange: number;
  /** Taken out of its parent (merged); its home is `node.parent` before. */
  home: Object3D | null;
  /** Index of the scope it merges into (meshes only, -1 = none). */
  scope: number;
  /** Merged meshes we hung under this node (not counted as its children). */
  mergedHere: number;
  /** Has children we don't track (`noBatch`): it must stay in the scene graph. */
  opaque: boolean;
}

/** Per node: position xyz, quaternion xyzw, scale xyz, visible, child count, extra (see snapshot). */
const STRIDE = 16;

interface Merged {
  mesh: Mesh;
  key: string;
}

/** One mesh going into a merge: where it sits in its scope and which bone (skin mode) it follows. */
interface MergePart {
  index: number;
  matrix: Matrix4;
  slot: number;
}

/** Meshes of one material kind on their way into a merge, with their cache-key entries. */
interface Group {
  entries: string[];
  meshes: MergePart[];
}

const IDENTITY = new Matrix4();
/** Extra bounding radius (m) for a skinned figure's swinging limbs and tools. */
const SKIN_SLACK = 0.6;

interface CacheEntry {
  geometry: BufferGeometry;
  refs: number;
}

const geometryCache = new Map<string, CacheEntry>();
const materialCache = new Map<string, MeshStandardMaterial>();
const MERGED_TAG = 'autoBatchMerged';

const defaultBeforeRender = Object3D.prototype.onBeforeRender;

/** How a material merges: 'v|…' = generic (color into vertex colors), 'm|uuid' = only with itself, null = never. */
function materialKey(material: Material): string | null {
  if (material.transparent || material.opacity < 1 || material.alphaTest > 0) return null;
  if (material.clippingPlanes?.length) return null;
  if (!material.depthTest || !material.depthWrite || !material.colorWrite) return null;
  if (material.polygonOffset || material.blending !== NormalBlending) return null;
  if (material.onBeforeCompile !== MeshStandardMaterial.prototype.onBeforeCompile) return null;
  const textured = material as unknown as Partial<Record<string, unknown>>;
  for (const map of [
    'map',
    'normalMap',
    'emissiveMap',
    'roughnessMap',
    'metalnessMap',
    'alphaMap',
    'aoMap',
    'bumpMap',
    'lightMap',
    'envMap',
    'displacementMap',
  ])
    if (textured[map]) return null;
  if (
    material instanceof MeshStandardMaterial &&
    material.type === 'MeshStandardMaterial' &&
    !material.wireframe
  ) {
    if (material.emissive.r === 0 && material.emissive.g === 0 && material.emissive.b === 0)
      return `v|${material.roughness}|${material.metalness}|${material.flatShading ? 1 : 0}|${material.side}`;
  }
  return `m|${material.uuid}`;
}

function mergeableMesh(o: Object3D): o is Mesh {
  if (!(o instanceof Mesh)) return false;
  const m = o as Mesh & { isSkinnedMesh?: boolean; isInstancedMesh?: boolean; isBatchedMesh?: boolean };
  if (m.isSkinnedMesh || m.isInstancedMesh || m.isBatchedMesh) return false;
  if (Array.isArray(o.material)) return false;
  if (o.onBeforeRender !== defaultBeforeRender) return false;
  if (o.layers.mask !== 1 || o.renderOrder !== 0 || !o.frustumCulled) return false;
  const g = o.geometry;
  if (!g.attributes['position'] || Object.keys(g.morphAttributes).length > 0) return false;
  if (g.drawRange.start !== 0 || g.drawRange.count !== Infinity) return false;
  return materialKey(o.material) !== null;
}

/** A stable description of a geometry: primitives by their parameters (they're rebuilt per model), others by identity. */
function geometryKey(g: BufferGeometry): string {
  const params = (g as BufferGeometry & { parameters?: unknown }).parameters;
  return params ? `${g.type}${JSON.stringify(params)}` : g.uuid;
}

export interface AutoBatchOptions {
  /** Nodes that always get their own merged meshes (pick targets, joints). */
  scopes?: readonly Object3D[];
  /**
   * Look for changes every this many updates (1 = every frame). Walking the
   * whole tree every frame cost more than drawing it merged saved; a stock
   * item or a tool showing a few frames late can't be seen.
   */
  checkEvery?: number;
  /**
   * Skin mode: everything merges into one GPU-skinned mesh (per material
   * kind) hung under `skin`, each part following its scope as a bone. One
   * draw per model instead of one per joint. For animated figures.
   */
  skin?: Object3D;
}

/** Spreads the batches' check frames out so they don't all land on one frame. */
let nextPhase = 0;

export class AutoBatch {
  private tracked: Tracked[] = [];
  private snap = new Float64Array(0);
  /** Merged meshes per scope index. */
  private merged = new Map<number, Merged[]>();
  private dirty = new Set<number>();
  private updates = 0;
  private baked = false;
  /** Merged meshes were rebuilt in the last update (a frozen owner must refresh matrices). */
  changed = false;
  /** Nodes found live before a reset (kept live after it). */
  private readonly liveNodes = new WeakSet<Object3D>();
  private readonly forcedScopes: Set<Object3D>;
  private readonly checkEvery: number;
  private phase: number;
  private readonly skinParent: Object3D | null;

  constructor(
    readonly root: Object3D,
    options: AutoBatchOptions = {},
  ) {
    this.forcedScopes = new Set(options.scopes ?? []);
    this.checkEvery = Math.max(1, Math.floor(options.checkEvery ?? 1));
    this.skinParent = options.skin ?? null;
    this.phase = nextPhase++ % this.checkEvery;
    this.track();
  }

  /** Meshes currently drawn merged (for the debug overlay). */
  get mergedMeshCount(): number {
    let n = 0;
    for (const t of this.tracked) if (t.home) n++;
    return n;
  }

  /** Call once a frame after the view has posed and updated the model. */
  update(): void {
    this.changed = false;
    if (!enabled) {
      if (this.baked) this.unbake();
      return;
    }
    if (this.baked && ++this.phase < this.checkEvery) return;
    this.phase = 0;
    this.updates++;
    if (!this.compare()) {
      // The tree changed shape: start over (live nodes stay live).
      autoBatchStats.resets++;
      this.unbake();
      this.track();
      return;
    }
    if (this.updates < WARMUP_UPDATES) return;
    if (!this.baked) {
      this.baked = true;
      this.partition();
      for (const t of this.tracked) if (this.isScope(t)) this.dirty.add(t.index);
    }
    if (this.dirty.size > 0) this.changed = true;
    if (this.skinParent) {
      if (this.dirty.size > 0) this.bakeSkinned();
    } else for (const s of this.dirty) this.bakeScope(s);
    this.dirty.clear();
  }

  /**
   * Something shown keeps moving (a drilling soldier, a pulsing ring), so its
   * matrices must be recomputed every frame. Vertex-only animation (a waving
   * flag) and self-updating meshes (smoke) don't count.
   */
  get hasMovingParts(): boolean {
    for (const t of this.tracked) if (t.live && t.moves && t.node.visible) return true;
    return false;
  }

  /** Puts every original mesh back and drops the merged ones (before disposing the view). */
  dispose(): void {
    this.unbake();
    this.tracked = [];
  }

  // --- tracking -------------------------------------------------------------

  private track(): void {
    this.tracked = [];
    this.updates = 0;
    this.baked = false;
    const visit = (node: Object3D, parent: number): void => {
      if (node.userData['noBatch'] || node.userData[MERGED_TAG]) return;
      const index = this.tracked.length;
      const mesh = node instanceof Mesh ? node : null;
      this.tracked.push({
        index,
        node,
        parent,
        mesh,
        mergeable: mergeableMesh(node),
        detachable: false,
        live: this.liveNodes.has(node),
        forced: this.forcedScopes.has(node),
        moves: this.liveNodes.has(node),
        lastChange: -Infinity,
        home: null,
        scope: -1,
        mergedHere: 0,
        opaque: false,
      });
      let kids = 0;
      for (const child of node.children) {
        const known = this.tracked.length;
        visit(child, index);
        if (this.tracked.length > known) kids++;
      }
      const t = this.tracked[index];
      if (t && kids < node.children.length) t.opaque = true;
    };
    visit(this.root, -1);
    this.snap = new Float64Array(this.tracked.length * STRIDE);
    for (let i = 0; i < this.tracked.length; i++) this.write(i);
  }

  /** Merged meshes hang under scopes and move with them: the root, forced nodes and live ones. */
  private isScope(t: Tracked): boolean {
    return t.parent === -1 || t.forced || t.live;
  }

  /** Attached children we expect: merged and detached ones don't count. */
  private childCount(t: Tracked): number {
    return t.node.children.length - t.mergedHere;
  }

  private write(i: number): void {
    const t = this.tracked[i];
    if (!t) return;
    const o = t.node;
    const s = this.snap;
    const b = i * STRIDE;
    s[b] = o.position.x;
    s[b + 1] = o.position.y;
    s[b + 2] = o.position.z;
    s[b + 3] = o.quaternion.x;
    s[b + 4] = o.quaternion.y;
    s[b + 5] = o.quaternion.z;
    s[b + 6] = o.quaternion.w;
    s[b + 7] = o.scale.x;
    s[b + 8] = o.scale.y;
    s[b + 9] = o.scale.z;
    s[b + 10] = o.visible ? 1 : 0;
    s[b + 11] = t.home ? -1 : this.childCount(t);
    if (t.mesh) {
      const m = t.mesh.material as Material & { color?: Color };
      s[b + 12] = t.mesh.geometry.id;
      s[b + 13] = positionVersion(t.mesh) + m.id * 1e6;
      s[b + 14] = m.color ? m.color.r + m.color.g * 2 + m.color.b * 4 : 0;
    }
  }

  /**
   * Checks every node against its snapshot; false if the tree changed shape.
   * Marks scopes dirty and nodes live as it goes.
   */
  private compare(): boolean {
    const s = this.snap;
    const now = this.updates;
    // Visibility every check; transforms, geometry and colors only on every FULL_EVERY-th.
    const full = now % FULL_EVERY === 0 || !this.baked;
    for (let i = 0; i < this.tracked.length; i++) {
      const t = this.tracked[i];
      if (!t) continue;
      const o = t.node;
      const b = i * STRIDE;
      // Structure: still where we left it, with the children we know about.
      const parent = t.parent >= 0 ? this.tracked[t.parent] : undefined;
      if (parent && !t.home && o.parent !== parent.node) return false;
      if (!t.home && s[b + 11] !== this.childCount(t)) return false;
      // A scope moving or hiding takes its merged meshes along: nothing to compare.
      if (t.parent === -1 || t.forced || t.live) {
        // Skinned, a hidden scope's parts sit in the one mesh: hiding it means re-merging.
        if (this.skinParent && s[b + 10] !== (o.visible ? 1 : 0)) {
          s[b + 10] = o.visible ? 1 : 0;
          if (this.baked) this.dirty.add(i);
        }
        continue;
      }
      if (!full) {
        if (s[b + 10] !== (o.visible ? 1 : 0)) {
          s[b + 10] = o.visible ? 1 : 0;
          if (this.baked) this.dirty.add(this.scopeOf(i));
        }
        continue;
      }
      const moved =
        s[b] !== o.position.x ||
        s[b + 1] !== o.position.y ||
        s[b + 2] !== o.position.z ||
        s[b + 3] !== o.quaternion.x ||
        s[b + 4] !== o.quaternion.y ||
        s[b + 5] !== o.quaternion.z ||
        s[b + 6] !== o.quaternion.w ||
        s[b + 7] !== o.scale.x ||
        s[b + 8] !== o.scale.y ||
        s[b + 9] !== o.scale.z;
      let changed = moved;
      if (t.mesh) {
        const m = t.mesh.material as Material & { color?: Color };
        changed ||=
          s[b + 12] !== t.mesh.geometry.id ||
          s[b + 13] !== positionVersion(t.mesh) + m.id * 1e6 ||
          s[b + 14] !== (m.color ? m.color.r + m.color.g * 2 + m.color.b * 4 : 0);
      }
      const shown = s[b + 10] !== (o.visible ? 1 : 0);
      if (!changed && !shown) continue;
      this.write(i);
      if (moved && t.node.onBeforeRender === defaultBeforeRender) t.moves = true;
      if (changed && t.parent !== -1) {
        if (!t.live && now - t.lastChange <= LIVE_WINDOW) this.makeLive(i);
        t.lastChange = now;
      }
      if (this.baked && !this.isScope(t)) this.dirty.add(this.scopeOf(i));
    }
    return true;
  }

  private makeLive(i: number): void {
    const t = this.tracked[i];
    if (!t) return;
    // It was merged into the scope above; from now on it is a scope itself.
    const before = this.scopeOf(i);
    t.live = true;
    autoBatchStats.lives++;
    this.liveNodes.add(t.node);
    if (!this.baked) return;
    this.partition();
    this.dirty.add(before);
    this.dirty.add(i);
  }

  /** The nearest scope at or above node `i` (the scope a mesh under it merges into). */
  private scopeOf(i: number): number {
    let j = i;
    for (;;) {
      const t = this.tracked[j];
      if (!t) return 0;
      if (this.isScope(t)) return j;
      j = t.parent;
    }
  }

  /**
   * Assigns each detachable mesh to its scope; the rest go home. A mesh is
   * detachable only with its whole subtree (taking it out takes its children).
   */
  private partition(): void {
    for (let i = this.tracked.length - 1; i >= 0; i--) {
      const t = this.tracked[i];
      if (!t) continue;
      // Meshes that merge, and plain groups (not scopes) holding only such meshes:
      // out of the graph, three.js doesn't recompose their matrices every frame.
      t.detachable = t.mesh ? t.mergeable && !t.live && !t.forced : !this.isScope(t) && !t.opaque;
    }
    for (let i = this.tracked.length - 1; i >= 0; i--) {
      const t = this.tracked[i];
      if (!t || t.detachable) continue;
      // Not detachable: neither is anything above it.
      for (let j = t.parent; j >= 0;) {
        const up = this.tracked[j];
        if (!up) break;
        up.detachable = false;
        j = up.parent;
      }
    }
    for (const t of this.tracked) {
      if (!t.mesh) {
        // Groups go now (their meshes go when their scope merges, this same update).
        if (t.detachable && !this.tracked[t.parent]?.home) this.detach(t);
        else if (!t.detachable) this.reattach(t);
        continue;
      }
      if (!t.detachable) {
        t.scope = -1;
        this.reattach(t);
        continue;
      }
      t.scope = t.parent >= 0 ? this.scopeOf(t.parent) : -1;
    }
  }

  // --- merging --------------------------------------------------------------

  private reattach(t: Tracked): void {
    if (!t.home) return;
    t.home.add(t.node);
    t.home = null;
    this.recount(t.parent);
    this.recount(t.index);
  }

  private detach(t: Tracked): void {
    if (t.home || !t.node.parent) return;
    t.home = t.node.parent;
    t.node.parent.remove(t.node);
    this.recount(t.parent);
    this.recount(t.index);
  }

  /** Our own moves don't count as the tree changing shape. */
  private recount(i: number): void {
    const t = this.tracked[i];
    if (t) this.snap[i * STRIDE + 11] = t.home ? -1 : this.childCount(t);
  }

  /** Visible all the way up to the scope (hidden meshes simply aren't merged). */
  private shownInScope(i: number, scope: number): boolean {
    let j = i;
    while (j !== scope && j >= 0) {
      const t = this.tracked[j];
      if (!t?.node.visible) return false;
      j = t.parent;
    }
    return true;
  }

  private bakeScope(scope: number): void {
    const st = this.tracked[scope];
    if (!st) return;
    autoBatchStats.bakes++;
    this.dropMerged(scope);
    const groups = new Map<string, Group>();
    for (let i = 0; i < this.tracked.length; i++) {
      const t = this.tracked[i];
      if (!t?.mesh || t.scope !== scope) continue;
      this.detach(t);
      if (!this.shownInScope(i, scope)) continue;
      this.addPart(groups, i, t.mesh, this.relativeMatrix(i, scope), 0);
    }
    const out: Merged[] = [];
    for (const [key, g] of groups) {
      const { geometry, cacheKey } = this.cachedGeometry(key, g, false);
      const first = this.tracked[g.meshes[0]?.index ?? -1]?.mesh;
      if (!first) continue;
      const mesh = new Mesh(geometry, mergedMaterial(key, first.material as Material));
      mesh.castShadow = first.castShadow;
      mesh.receiveShadow = first.receiveShadow;
      mesh.userData[MERGED_TAG] = true;
      mesh.matrixAutoUpdate = false;
      st.node.add(mesh);
      st.mergedHere++;
      out.push({ mesh, key: cacheKey });
    }
    if (out.length) this.merged.set(scope, out);
  }

  /** Skin mode: every shown part into one skinned mesh per material kind, its scope as its bone. */
  private bakeSkinned(): void {
    const parent = this.skinParent;
    if (!parent) return;
    const home = this.tracked.findIndex((t) => t.node === parent);
    if (home < 0) return;
    autoBatchStats.bakes++;
    this.dropMerged(home);
    const slots = new Map<number, number>();
    const bones: Object3D[] = [];
    const groups = new Map<string, Group>();
    for (let i = 0; i < this.tracked.length; i++) {
      const t = this.tracked[i];
      if (!t?.mesh || t.scope < 0) continue;
      this.detach(t);
      if (!this.shownInScope(i, -1)) continue;
      let slot = slots.get(t.scope);
      if (slot === undefined) {
        slot = bones.length;
        slots.set(t.scope, slot);
        bones.push(this.tracked[t.scope]?.node ?? parent);
      }
      this.addPart(groups, i, t.mesh, this.relativeMatrix(i, t.scope), slot);
    }
    if (groups.size === 0) return;
    // Bones are the scope nodes themselves (three.js only reads their matrixWorld).
    const skeleton = new Skeleton(
      bones as Bone[],
      bones.map(() => new Matrix4()),
    );
    const bounds = this.skinBounds(groups, bones, parent);
    const out: Merged[] = [];
    for (const [key, g] of groups) {
      const { geometry, cacheKey } = this.cachedGeometry(key, g, true);
      const first = this.tracked[g.meshes[0]?.index ?? -1]?.mesh;
      if (!first) continue;
      const mesh = new SkinnedMesh(geometry, mergedMaterial(key, first.material as Material));
      // Attached bind with an identity bind matrix: a corner lands at bone.matrixWorld × its local spot.
      mesh.bind(skeleton, IDENTITY);
      mesh.boundingSphere = bounds;
      mesh.castShadow = first.castShadow;
      mesh.receiveShadow = first.receiveShadow;
      mesh.userData[MERGED_TAG] = true;
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
      const pt = this.tracked[home];
      if (pt) pt.mergedHere++;
      out.push({ mesh, key: cacheKey });
    }
    this.merged.set(home, out);
  }

  /**
   * Where the skinned parts can be, in the skin parent's space: each part's
   * sphere placed by its bone's current pose, plus slack for swinging limbs
   * (three.js would otherwise measure one frozen pose).
   */
  private skinBounds(groups: Map<string, Group>, bones: readonly Object3D[], parent: Object3D): Sphere {
    parent.updateWorldMatrix(true, true);
    const toParent = new Matrix4().copy(parent.matrixWorld).invert();
    const boneToParent = bones.map((b) => new Matrix4().multiplyMatrices(toParent, b.matrixWorld));
    const points: Vector3[] = [];
    let partRadius = 0;
    for (const g of groups.values())
      for (const part of g.meshes) {
        const geo = this.tracked[part.index]?.mesh?.geometry;
        if (!geo) continue;
        if (!geo.boundingSphere) geo.computeBoundingSphere();
        const local = geo.boundingSphere;
        const m = boneToParent[part.slot];
        if (!local || !m) continue;
        points.push(local.center.clone().applyMatrix4(part.matrix).applyMatrix4(m));
        partRadius = Math.max(partRadius, local.radius * part.matrix.getMaxScaleOnAxis());
      }
    const sphere = new Sphere().setFromPoints(points);
    sphere.radius += partRadius + SKIN_SLACK;
    return sphere;
  }

  private addPart(
    groups: Map<string, Group>,
    index: number,
    mesh: Mesh,
    matrix: Matrix4,
    slot: number,
  ): void {
    const mat = mesh.material as Material;
    const key = `${materialKey(mat) ?? ''}|${mesh.castShadow ? 1 : 0}${mesh.receiveShadow ? 1 : 0}`;
    let g = groups.get(key);
    if (!g) {
      g = { entries: [], meshes: [] };
      groups.set(key, g);
    }
    const color = (mat as Material & { color?: Color }).color;
    const vc = (mat as Material & { vertexColors?: boolean }).vertexColors ? 1 : 0;
    g.entries.push(
      `${slot}:${geometryKey(mesh.geometry)}#${color ? color.getHexString() : ''}${vc}@${roundedMatrix(matrix)}`,
    );
    g.meshes.push({ index, matrix, slot });
  }

  /** The merged geometry for a group, from the shared cache (built on a miss). */
  private cachedGeometry(
    key: string,
    g: Group,
    skinned: boolean,
  ): { geometry: BufferGeometry; cacheKey: string } {
    const cacheKey = `${skinned ? 's' : 'm'}${key}::${g.entries.join(';')}`;
    let entry = geometryCache.get(cacheKey);
    if (!entry) {
      autoBatchStats.merges++;
      entry = { geometry: this.mergeGeometry(g.meshes, key.startsWith('v|'), skinned), refs: 0 };
      geometryCache.set(cacheKey, entry);
    }
    entry.refs++;
    return { geometry: entry.geometry, cacheKey };
  }

  private dropMerged(scope: number): void {
    const list = this.merged.get(scope);
    if (!list) return;
    for (const m of list) {
      const parent = this.tracked[scope];
      if (parent && m.mesh.parent === parent.node) parent.mergedHere--;
      m.mesh.removeFromParent();
      if (m.mesh instanceof SkinnedMesh) m.mesh.skeleton.dispose();
      release(m.key);
    }
    this.merged.delete(scope);
  }

  private unbake(): void {
    for (const scope of [...this.merged.keys()]) this.dropMerged(scope);
    for (const t of this.tracked) {
      this.reattach(t);
      t.scope = -1;
    }
    this.baked = false;
    this.dirty.clear();
  }

  /** Mesh `i`'s transform in its scope's space (local matrices multiplied up the chain). */
  private relativeMatrix(i: number, scope: number): Matrix4 {
    const m = new Matrix4();
    let j = i;
    while (j !== scope && j >= 0) {
      const t = this.tracked[j];
      if (!t) break;
      t.node.updateMatrix();
      m.premultiply(t.node.matrix);
      j = t.parent;
    }
    return m;
  }

  private mergeGeometry(meshes: readonly MergePart[], bakeColor: boolean, skinned: boolean): BufferGeometry {
    const bonesOf: number[] = [];
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    let anyColor = bakeColor;
    for (const { index } of meshes) {
      const mesh = this.tracked[index]?.mesh;
      if (mesh && (mesh.material as Material & { vertexColors?: boolean }).vertexColors) anyColor = true;
    }
    const normalMatrix = new Matrix3();
    const corners = [0, 1, 2].map(() => ({ p: new Vector3(), n: new Vector3(), c: new Color() }));
    const edgeA = new Vector3();
    const edgeB = new Vector3();
    for (const { index, matrix, slot } of meshes) {
      const mesh = this.tracked[index]?.mesh;
      if (!mesh) continue;
      const g = mesh.geometry;
      const mat = mesh.material as Material & { color?: Color; vertexColors?: boolean };
      const position = g.attributes['position'];
      if (!position) continue;
      const normal = g.attributes['normal'];
      const color = mat.vertexColors ? g.attributes['color'] : undefined;
      const tint = bakeColor && mat.color ? mat.color : null;
      normalMatrix.getNormalMatrix(matrix);
      // A mirrored part (negative scale) turns its triangles inside out: swap two corners.
      const order = matrix.determinant() < 0 ? [0, 2, 1] : [0, 1, 2];
      const indexAttr = g.index;
      const count = indexAttr ? indexAttr.count : position.count;
      for (let k = 0; k + 2 < count; k += 3) {
        for (let corner = 0; corner < 3; corner++) {
          const out = corners[order[corner] ?? corner];
          if (!out) continue;
          const src = indexAttr ? indexAttr.getX(k + corner) : k + corner;
          out.p.fromBufferAttribute(position, src).applyMatrix4(matrix);
          if (normal) out.n.fromBufferAttribute(normal, src).applyMatrix3(normalMatrix).normalize();
          if (color) out.c.setRGB(color.getX(src), color.getY(src), color.getZ(src));
          else out.c.setRGB(1, 1, 1);
          if (tint) out.c.multiply(tint);
        }
        const [a, b, c] = corners;
        if (!a || !b || !c) continue;
        if (!normal) {
          edgeA.subVectors(b.p, a.p);
          edgeB.subVectors(c.p, a.p);
          a.n.crossVectors(edgeA, edgeB).normalize();
          b.n.copy(a.n);
          c.n.copy(a.n);
        }
        for (const v of corners) {
          pos.push(v.p.x, v.p.y, v.p.z);
          nor.push(v.n.x, v.n.y, v.n.z);
          if (anyColor) col.push(v.c.r, v.c.g, v.c.b);
          if (skinned) bonesOf.push(slot);
        }
      }
    }
    const out = new BufferGeometry();
    out.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    out.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
    if (anyColor) out.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
    if (skinned) {
      // Rigid skinning: each corner follows exactly one bone (its part's scope).
      const index = new Uint16Array(bonesOf.length * 4);
      const weight = new Float32Array(bonesOf.length * 4);
      bonesOf.forEach((bone, k) => {
        index[k * 4] = bone;
        weight[k * 4] = 1;
      });
      out.setAttribute('skinIndex', new Uint16BufferAttribute(index, 4));
      out.setAttribute('skinWeight', new BufferAttribute(weight, 4));
    }
    out.computeBoundingSphere();
    out.computeBoundingBox();
    return out;
  }
}

/** Bumps whenever someone rewrites the vertices (a waving flag). */
function positionVersion(mesh: Mesh): number {
  const p = mesh.geometry.attributes['position'] as { version?: number } | undefined;
  return p?.version ?? 0;
}

function roundedMatrix(m: Matrix4): string {
  let s = '';
  for (const e of m.elements) s += `${Math.round(e * 1e4)},`;
  return s;
}

function release(key: string): void {
  const entry = geometryCache.get(key);
  if (!entry) return;
  entry.refs--;
  if (entry.refs > 0) return;
  entry.geometry.dispose();
  geometryCache.delete(key);
}

/** One shared vertex-colored material per generic key; others keep their own material. */
function mergedMaterial(groupKey: string, original: Material): Material {
  if (!groupKey.startsWith('v|')) return original;
  const key = groupKey.slice(0, groupKey.lastIndexOf('|'));
  let m = materialCache.get(key);
  if (!m) {
    const src = original as MeshStandardMaterial;
    m = new MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: src.roughness,
      metalness: src.metalness,
      flatShading: src.flatShading,
      side: src.side,
    });
    materialCache.set(key, m);
  }
  return m;
}

/** Cached merged geometries alive right now (debug overlay). */
export function mergedGeometryCount(): number {
  return geometryCache.size;
}
