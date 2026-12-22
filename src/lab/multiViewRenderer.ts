/**
 * One WebGL canvas that renders many small 3D views, each into the screen
 * rectangle of its own DOM element (the classic "multiple elements" technique).
 * Much cheaper than one WebGL context per card.
 */
import { advanceWind } from '../render/wind';
import { ACESFilmicToneMapping, PCFShadowMap, WebGLRenderer } from 'three';
import type { PreviewScene } from './previews';

export interface View {
  element: HTMLElement;
  preview: PreviewScene;
  /** Called before each render (e.g. orbit controls). */
  beforeRender?: () => void;
}

export class MultiViewRenderer {
  readonly renderer: WebGLRenderer;
  private readonly views = new Set<View>();
  private exclusive: View | null = null;
  private last = performance.now();
  private time = 0;
  /** Views already caught up to `time` (see `startTime`). */
  private readonly started = new WeakSet<View>();

  /**
   * @param clipElement views are only drawn inside this element's box (the scroll area)
   * @param startTime seconds every preview is played forward on its first frame
   *   (`?time=` in the lab URL: screenshots of an animation at a given moment)
   */
  constructor(
    private readonly clipElement: HTMLElement,
    startTime = 0,
  ) {
    this.time = startTime;
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.className = 'lab-canvas';
    document.body.appendChild(this.renderer.domElement);
    requestAnimationFrame(this.loop);
  }

  add(view: View): void {
    this.views.add(view);
  }

  remove(view: View): void {
    this.views.delete(view);
    if (this.exclusive === view) this.exclusive = null;
  }

  clear(): void {
    this.views.clear();
    this.exclusive = null;
  }

  /** While set, only this view renders (used by the full-screen inspector). */
  setExclusive(view: View | null): void {
    this.exclusive = view;
  }

  private readonly loop = (now: number): void => {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    advanceWind(dt);

    const r = this.renderer;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const canvas = r.domElement;
    if (canvas.clientWidth !== width || canvas.clientHeight !== height) r.setSize(width, height, true);

    // Scenes with a background leave their color as the clear color; reset it
    // so the canvas outside the views stays transparent.
    r.setClearColor(0x000000, 0);
    r.setScissorTest(false);
    r.clear();
    r.setScissorTest(true);

    const clip = this.exclusive
      ? { left: 0, top: 0, right: width, bottom: height }
      : this.clipElement.getBoundingClientRect();

    for (const view of this.views) {
      if (this.exclusive && view !== this.exclusive) continue;
      const rect = view.element.getBoundingClientRect();
      const left = Math.max(rect.left, clip.left);
      const right = Math.min(rect.right, clip.right);
      const top = Math.max(rect.top, clip.top);
      const bottom = Math.min(rect.bottom, clip.bottom);
      if (right <= left || bottom <= top) continue;

      const { preview } = view;
      if (!this.started.has(view)) {
        this.started.add(view);
        for (let t = 0.1; t < this.time; t += 0.1) preview.update(0.1, t);
      }
      preview.update(dt, this.time);
      view.beforeRender?.();
      preview.camera.aspect = rect.width / rect.height;
      preview.camera.updateProjectionMatrix();
      r.setViewport(rect.left, height - rect.bottom, rect.width, rect.height);
      r.setScissor(left, height - bottom, right - left, bottom - top);
      r.render(preview.scene, preview.camera);
    }
    requestAnimationFrame(this.loop);
  };
}
