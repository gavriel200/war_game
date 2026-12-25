/**
 * Draws every far-away unit (catalog/farFigures.ts) as instances: per role
 * one instanced mesh for the painted part and one for the team-tinted part,
 * whatever the number of units. Refilled every frame by WorldView (units
 * walk); nothing here reads the World.
 */
import { Color, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import type { FarFigure, FarFigureStyle, FarRole } from './catalog/farFigures';
import type { FarSource } from './farBake';
import { PAINTED_FLAT } from './models/geometryKit';
import { currentPeopleShape } from './models/peopleShape';

interface RoleBatch {
  figure: FarFigure;
  plain: InstancedMesh;
  team: InstancedMesh;
  count: number;
}

const FIRST_CAPACITY = 32;
const UP = new Vector3(0, 1, 0);
const tmpMatrix = new Matrix4();
const tmpQuat = new Quaternion();
const tmpPos = new Vector3();
/** Far figures match near people's size (People Style), set when the crowd is made. */
const tmpScale = new Vector3(1, 1, 1);
const tmpColor = new Color();
const tmpLean = new Quaternion();
const SIDE = new Vector3(1, 0, 0);
const FORWARD = new Vector3(0, 0, 1);

/** How a far figure moves: standing (breathing), walking (bob and waddle), working (a stroke), fighting (lunges). */
export type FarMotion = 'still' | 'walk' | 'work' | 'fight';

export class FarCrowd {
  readonly root = new Group();
  private readonly batches = new Map<FarRole, RoleBatch>();

  /** People Style's overall scale, so far figures match the near models. */
  private readonly size = currentPeopleShape().scale;

  constructor(
    private readonly style: FarFigureStyle,
    private readonly source?: FarSource,
  ) {
    this.root.name = 'far-crowd';
  }

  /** Starts a frame: no one is drawn until added again. */
  begin(): void {
    for (const b of this.batches.values()) b.count = 0;
  }

  /**
   * One far unit this frame: standing at (x, y, z), facing `yaw` (0 = +z), in
   * `teamColor`. `motion` gives a super simple life (user: "they do need some
   * super simple animations"): walking bobs up and down, working sways
   * forward and back; `phase` keeps neighbours out of step.
   */
  add(
    role: FarRole,
    x: number,
    y: number,
    z: number,
    yaw: number,
    teamColor: number,
    motion: FarMotion = 'still',
    time = 0,
    phase = 0,
  ): void {
    let batch = this.batch(role);
    if (batch.count >= batch.plain.instanceMatrix.count) batch = this.grow(role, batch);
    // Big enough to read from afar (user: "the low quality people from afar still need simple
    // animations"): a bob and a side-to-side waddle when walking, a sharp work stroke (slow up,
    // quick down), quick lunges in a fight, a slow breath when standing.
    let lift = 0;
    let lean: number;
    let roll = 0;
    const s = time + phase;
    if (motion === 'walk') {
      lift = Math.abs(Math.sin(s * 7)) * 0.16 * this.size;
      roll = Math.sin(s * 7) * 0.09;
      lean = 0.08;
    } else if (motion === 'work') {
      const u = (s * 0.75) % 1;
      lean = (u < 0.7 ? u / 0.7 : 1 - (u - 0.7) / 0.3) * 0.42 - 0.1;
    } else if (motion === 'fight') {
      lean = Math.max(0, Math.sin(s * 6)) * 0.35;
      lift = Math.abs(Math.sin(s * 3)) * 0.06 * this.size;
    } else lean = Math.sin(s * 1.3) * 0.03;
    tmpQuat.setFromAxisAngle(UP, yaw);
    if (lean !== 0) tmpQuat.multiply(tmpLean.setFromAxisAngle(SIDE, lean));
    if (roll !== 0) tmpQuat.multiply(tmpLean.setFromAxisAngle(FORWARD, roll));
    tmpMatrix.compose(tmpPos.set(x, y + lift, z), tmpQuat, tmpScale.setScalar(this.size));
    batch.plain.setMatrixAt(batch.count, tmpMatrix);
    batch.team.setMatrixAt(batch.count, tmpMatrix);
    batch.team.setColorAt(batch.count, tmpColor.setHex(teamColor));
    batch.count++;
  }

  /** Ends a frame: uploads what was added. */
  end(): void {
    for (const b of this.batches.values()) {
      for (const mesh of [b.plain, b.team]) {
        mesh.count = b.count;
        mesh.visible = b.count > 0;
        if (b.count > 0) mesh.instanceMatrix.needsUpdate = true;
      }
      if (b.count > 0 && b.team.instanceColor) b.team.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const b of this.batches.values()) {
      b.plain.dispose();
      b.team.dispose();
      b.figure.plain.dispose();
      b.figure.team.dispose();
    }
    this.batches.clear();
    this.root.clear();
  }

  private batch(role: FarRole): RoleBatch {
    let b = this.batches.get(role);
    if (b) return b;
    const figure = this.style.build(role, this.source);
    b = { figure, ...this.meshes(figure, FIRST_CAPACITY), count: 0 };
    this.batches.set(role, b);
    return b;
  }

  /** Twice the room, keeping what this frame already added. */
  private grow(role: FarRole, b: RoleBatch): RoleBatch {
    const bigger = this.meshes(b.figure, b.plain.instanceMatrix.count * 2);
    for (let i = 0; i < b.count; i++) {
      b.plain.getMatrixAt(i, tmpMatrix);
      bigger.plain.setMatrixAt(i, tmpMatrix);
      bigger.team.setMatrixAt(i, tmpMatrix);
      b.team.getColorAt(i, tmpColor);
      bigger.team.setColorAt(i, tmpColor);
    }
    this.root.remove(b.plain, b.team);
    b.plain.dispose();
    b.team.dispose();
    const grown = { figure: b.figure, ...bigger, count: b.count };
    this.batches.set(role, grown);
    return grown;
  }

  private meshes(figure: FarFigure, capacity: number): { plain: InstancedMesh; team: InstancedMesh } {
    const make = (geometry: FarFigure['plain']): InstancedMesh => {
      const mesh = new InstancedMesh(geometry, PAINTED_FLAT, capacity);
      mesh.count = 0;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // Instances are spread over the map; WorldView only adds units in view.
      mesh.frustumCulled = false;
      this.root.add(mesh);
      return mesh;
    };
    const plain = make(figure.plain);
    const team = make(figure.team);
    team.setColorAt(0, tmpColor.setHex(0xffffff));
    return { plain, team };
  }
}
