/**
 * Post-processing for highlights: renders the scene through an EffectComposer
 * with one OutlinePass. Hovered and selected objects get a soft warm-white
 * edge; where they're hidden behind something (a worker behind a tree), the
 * outline shows through in the team color so units are never lost.
 *
 * One pass for everything: each OutlinePass re-renders the scene's depth, so
 * a second pass would double that cost.
 */
import {
  Color,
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
import { OutlinePass } from 'three/examples/jsm/postprocessing/OutlinePass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';

const EDGE_COLOR = 0xfff1d0;

export class Highlighter {
  private readonly composer: EffectComposer;
  private readonly outline: OutlinePass;
  private readonly onResize: () => void;

  constructor(
    private readonly renderer: WebGLRenderer,
    scene: Scene,
    camera: PerspectiveCamera,
    container: HTMLElement,
    teamColor: number,
  ) {
    const size = renderer.getDrawingBufferSize(new Vector2());
    // MSAA render target keeps edges smooth (the canvas' own antialiasing
    // doesn't apply once we render through the composer).
    const target = new WebGLRenderTarget(size.x, size.y, { type: HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, target);
    this.composer.setPixelRatio(renderer.getPixelRatio());
    this.composer.setSize(container.clientWidth, container.clientHeight);
    this.composer.addPass(new RenderPass(scene, camera));

    this.outline = new OutlinePass(new Vector2(container.clientWidth, container.clientHeight), scene, camera);
    this.outline.edgeStrength = 3.2;
    this.outline.edgeGlow = 0.35;
    this.outline.edgeThickness = 1.3;
    this.outline.visibleEdgeColor.set(EDGE_COLOR);
    this.outline.hiddenEdgeColor.copy(new Color(teamColor).lerp(new Color(0xffffff), 0.35));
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
    this.outline.selectedObjects = objects;
    this.outline.enabled = objects.length > 0;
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
