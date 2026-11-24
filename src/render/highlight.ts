/**
 * Post-processing for highlights: renders the scene through an EffectComposer
 * with one cheap outline pass (render/selectionOutline.ts): hovered and
 * selected objects get a soft warm-white edge that shows through whatever
 * stands in front, so units are never lost.
 */
import {
  HalfFloatType,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
  Vector2,
  WebGLRenderTarget,
  type WebGLRenderer,
  UnsignedByteType,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { SelectionOutlinePass } from './selectionOutline';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';

const EDGE_COLOR = 0xfff1d0;

export class Highlighter {
  private readonly composer: EffectComposer;
  private readonly outline: SelectionOutlinePass;
  private readonly onResize: () => void;

  constructor(
    private readonly renderer: WebGLRenderer,
    scene: Scene,
    camera: PerspectiveCamera,
    container: HTMLElement,
    /** Kept for callers; the outline no longer tints hidden parts in the team color. */
    _teamColor: number,
  ) {
    const size = renderer.getDrawingBufferSize(new Vector2());
    // MSAA render target keeps edges smooth (the canvas' own antialiasing
    // doesn't apply once we render through the composer).
    const target = new WebGLRenderTarget(size.x, size.y, { type: HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, target);
    this.composer.setPixelRatio(renderer.getPixelRatio());
    this.composer.setSize(container.clientWidth, container.clientHeight);
    this.composer.addPass(new RenderPass(scene, camera));

    this.outline = new SelectionOutlinePass(scene, camera, size, EDGE_COLOR);
    this.outline.enabled = false;
    this.composer.addPass(this.outline);
    this.composer.addPass(new OutputPass());

    this.onResize = () => this.composer.setSize(container.clientWidth, container.clientHeight);
    window.addEventListener('resize', this.onResize);
  }

  /**
   * Frame buffer quality: MSAA `samples` (0: none) and a half-float or an
   * 8-bit buffer (game/graphicsQuality.ts); `pixelRatio` renders sharper or softer.
   */
  setQuality(samples: number, halfFloat: boolean, pixelRatio: number, container: HTMLElement): void {
    for (const target of [this.composer.renderTarget1, this.composer.renderTarget2]) {
      target.samples = samples;
      target.texture.type = halfFloat ? HalfFloatType : UnsignedByteType;
      target.dispose();
    }
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(container.clientWidth, container.clientHeight);
  }

  /** Objects to outline this frame (hovered + selected). */
  setTargets(objects: Object3D[]): void {
    this.outline.setTargets(objects);
  }

  render(): void {
    this.composer.render();
  }

  dispose(): void {
    window.removeEventListener('resize', this.onResize);
    this.composer.dispose();
    this.renderer.setRenderTarget(null);
  }
}
