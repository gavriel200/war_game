/**
 * A building's working range drawn on the ground: a soft band following the
 * terrain, with short dashes along it (the Forester's Lodge's planting and
 * watering range). Built once per building; shown while it's selected,
 * hovered or being placed.
 */
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial } from 'three';

const SEGMENTS = 96;

/** Ground height at (x, z), relative to the ring's center (0 for a flat ring). */
export type HeightAt = (x: number, z: number) => number;

export class RangeRing {
  readonly root = new Group();
  private readonly band: MeshBasicMaterial;

  constructor(radius: number, color: number, heightAt: HeightAt = () => 0) {
    this.band = new MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: DoubleSide,
    });
    const dash = new MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      side: DoubleSide,
    });
    this.root.add(this.strip(radius - 0.12, radius + 0.12, this.band, heightAt, 1));
    this.root.add(this.strip(radius - 0.05, radius + 0.05, dash, heightAt, 2));
    this.root.renderOrder = 3;
    this.root.visible = false;
  }

  set visible(on: boolean) {
    this.root.visible = on;
  }

  /** A flat ring band between `inner` and `outer`, every `every`-th segment (1 = solid, 2 = dashed). */
  private strip(
    inner: number,
    outer: number,
    material: MeshBasicMaterial,
    heightAt: HeightAt,
    every: number,
  ): Mesh {
    const pos: number[] = [];
    for (let i = 0; i < SEGMENTS; i += every) {
      const a0 = (i / SEGMENTS) * Math.PI * 2;
      const a1 = ((i + 1) / SEGMENTS) * Math.PI * 2;
      const p = (r: number, a: number): number[] => {
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        return [x, heightAt(x, z) + 0.12, z];
      };
      const [a, b, c, d] = [p(inner, a0), p(outer, a0), p(outer, a1), p(inner, a1)];
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    const mesh = new Mesh(geo, material);
    mesh.renderOrder = 3;
    mesh.raycast = () => undefined;
    return mesh;
  }
}
