/**
 * Live 3D portraits for the selection panel: after the main frame, the
 * selected unit or building is drawn again, from its own camera, into the
 * patch of the 3D canvas that the panel covers anyway, and that patch is
 * copied (same frame) into the small canvas in the panel's portrait circle.
 * So the panel shows the real model, animated. Only the target is drawn: its
 * objects join PORTRAIT_LAYER for the one render.
 *
 * Cost: one small extra render of a single model a frame (the shadow map is
 * reused, not redrawn).
 */
import { Color, type Object3D, PerspectiveCamera, type Scene, type Vector3, type WebGLRenderer } from 'three';

export const PORTRAIT_LAYER = 5;

/** Which framing: a person from the chest up-ish, a building whole. */
export type PortraitKind = 'unit' | 'building' | 'node';

const BACKDROP = new Color(0x2a2017);

export class PortraitRenderer {
  private readonly camera = new PerspectiveCamera(30, 1, 0.1, 200);
  private readonly saveClear = new Color();

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly scene: Scene,
  ) {
    this.camera.layers.set(PORTRAIT_LAYER);
    // Lights must share the layer to light the portrait.
    scene.traverse((o) => {
      if ((o as { isLight?: boolean }).isLight) o.layers.enable(PORTRAIT_LAYER);
    });
  }

  /**
   * Draws `target` into the client rectangle `rect` (the portrait element);
   * `facing` turns the camera to the model's front (radians, 0 = +z).
   */
  render(
    target: Object3D,
    kind: PortraitKind,
    into: HTMLCanvasElement,
    facing: number,
    time: number,
    /** What to frame: a point at the target's middle and its rough radius (m). */
    frame: { center: Vector3; radius: number },
  ): void {
    const rect = into.getBoundingClientRect();
    const canvas = this.renderer.domElement.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return;
    const center = frame.center;
    // Far enough that the whole radius fits the 30° view with a margin.
    const dist = frame.radius * (kind === 'unit' ? 4.2 : 4.6);
    // A slow sway for buildings so they read as 3D; people face the camera.
    const yaw = kind === 'unit' ? facing + 0.5 : 0.8 + Math.sin(time * 0.25) * 0.25;
    const pitch = kind === 'unit' ? 0.18 : 0.42;
    this.camera.position.set(
      center.x + Math.sin(yaw) * Math.cos(pitch) * dist,
      center.y + Math.sin(pitch) * dist,
      center.z + Math.cos(yaw) * Math.cos(pitch) * dist,
    );
    this.camera.lookAt(center);
    this.camera.aspect = rect.width / rect.height;
    this.camera.updateProjectionMatrix();

    target.traverse((o) => o.layers.enable(PORTRAIT_LAYER));
    const r = this.renderer;
    const x = rect.left - canvas.left;
    const y = canvas.bottom - rect.bottom;
    const autoShadow = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.getClearColor(this.saveClear);
    const alpha = r.getClearAlpha();
    r.setRenderTarget(null);
    r.setScissorTest(true);
    r.setScissor(x, y, rect.width, rect.height);
    r.setViewport(x, y, rect.width, rect.height);
    r.setClearColor(BACKDROP, 1);
    r.clear(true, true, false);
    const background = this.scene.background;
    this.scene.background = BACKDROP;
    r.render(this.scene, this.camera);
    // Copy the patch into the portrait's own canvas before the frame is shown.
    const ratio = r.getPixelRatio();
    const w = Math.round(rect.width * ratio);
    const h = Math.round(rect.height * ratio);
    if (into.width !== w || into.height !== h) {
      into.width = w;
      into.height = h;
    }
    into
      .getContext('2d')
      ?.drawImage(r.domElement, x * ratio, (rect.top - canvas.top) * ratio, w, h, 0, 0, w, h);
    r.setScissorTest(false);
    r.setViewport(0, 0, canvas.width, canvas.height);
    r.setClearColor(this.saveClear, alpha);
    r.shadowMap.autoUpdate = autoShadow;
    target.traverse((o) => o.layers.disable(PORTRAIT_LAYER));
    this.scene.background = background;
  }
}
