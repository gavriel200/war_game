/**
 * Small billboard bar showing how much of something is left (e.g. wood in a
 * tree). Green when full, shifting to orange-red when nearly empty.
 */
import { Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, type Quaternion } from 'three';

const PLANE = new PlaneGeometry(1, 1);
const FULL = new Color(0x7ddc5a);
const HALF = new Color(0xf2cf4a);
const EMPTY = new Color(0xe8663a);

export class AmountBar {
  readonly root = new Group();
  private readonly fill: Mesh;
  private readonly bgMaterial: MeshBasicMaterial;
  private readonly fillMaterial: MeshBasicMaterial;

  constructor(
    private readonly width = 1.1,
    height = 0.14,
    /** One colour all the way (a progress bar), instead of green to red by how full. */
    private readonly color: number | null = null,
  ) {
    this.bgMaterial = new MeshBasicMaterial({ color: 0x1d1712, transparent: true, depthTest: false });
    this.fillMaterial = new MeshBasicMaterial({ transparent: true, depthTest: false });
    const bg = new Mesh(PLANE, this.bgMaterial);
    bg.scale.set(width + 0.08, height + 0.08, 1);
    this.fill = new Mesh(PLANE, this.fillMaterial);
    this.fill.scale.set(width, height, 1);
    this.fill.position.z = 0.001;
    bg.renderOrder = 10;
    this.fill.renderOrder = 11;
    this.root.add(bg, this.fill);
    this.root.visible = false;
  }

  /** @param opacity 0 hides the bar. */
  update(fraction: number, opacity: number, cameraQuaternion: Quaternion): void {
    this.root.visible = opacity > 0.01;
    if (!this.root.visible) return;
    const f = Math.max(0, Math.min(1, fraction));
    this.root.quaternion.copy(cameraQuaternion);
    this.fill.scale.x = Math.max(0.001, this.width * f);
    this.fill.position.x = (-this.width * (1 - f)) / 2;
    const c = this.fillMaterial.color;
    if (this.color !== null) c.setHex(this.color);
    else if (f > 0.5) c.lerpColors(HALF, FULL, (f - 0.5) * 2);
    else c.lerpColors(EMPTY, HALF, f * 2);
    this.fillMaterial.opacity = opacity;
    this.bgMaterial.opacity = opacity * 0.7;
  }
}
