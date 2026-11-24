/**
 * A cheap outline for hovered and selected things. three.js's OutlinePass
 * draws the whole scene twice more (a depth pass, then a mask pass that
 * hides everything else object by object): on the target laptop selecting
 * anything in a busy town cost ~20 ms a frame (53 → 26 fps).
 *
 * This pass draws only the targets (their objects join OUTLINE_LAYER) into a
 * half-resolution mask, then one full-screen quad traces the mask's edge and
 * adds a soft glow over the frame. A few draws instead of a scene. The edge
 * shows through whatever stands in front, so a unit behind a tree is never
 * lost (the old pass tinted that part in the team color).
 */
import {
  AdditiveBlending,
  Color,
  HalfFloatType,
  MeshBasicMaterial,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';

export const OUTLINE_LAYER = 6;

const MASK_MATERIAL = new MeshBasicMaterial({ color: 0xffffff, depthTest: false, depthWrite: false });
const BLACK = new Color(0x000000);

export class SelectionOutlinePass extends Pass {
  private readonly mask: WebGLRenderTarget;
  private readonly quad: FullScreenQuad;
  private readonly material: ShaderMaterial;
  private targets: Object3D[] = [];
  private readonly saveClear = new Color();

  constructor(
    private readonly scene: Scene,
    private readonly camera: PerspectiveCamera,
    size: Vector2,
    color: number,
  ) {
    super();
    this.needsSwap = false;
    this.mask = new WebGLRenderTarget(Math.max(1, size.x >> 1), Math.max(1, size.y >> 1), {
      type: HalfFloatType,
    });
    this.material = new ShaderMaterial({
      uniforms: {
        mask: { value: this.mask.texture },
        texel: { value: new Vector2(1 / Math.max(1, size.x >> 1), 1 / Math.max(1, size.y >> 1)) },
        color: { value: new Color(color) },
        strength: { value: 1.4 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D mask;
        uniform vec2 texel;
        uniform vec3 color;
        uniform float strength;
        varying vec2 vUv;
        void main() {
          float inside = texture2D(mask, vUv).r;
          // Coverage in a ring of 8 taps at two radii: an edge is near coverage outside the shape.
          float near = 0.0;
          float far = 0.0;
          for (int i = 0; i < 8; i++) {
            float a = float(i) * 0.7853982;
            vec2 d = vec2(cos(a), sin(a)) * texel;
            near = max(near, texture2D(mask, vUv + d * 1.5).r);
            far = max(far, texture2D(mask, vUv + d * 3.5).r);
          }
          float edge = clamp(max(near, far * 0.45) - inside, 0.0, 1.0);
          gl_FragColor = vec4(color * edge * strength, edge);
        }`,
      transparent: true,
      blending: AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.material);
  }

  /** What to outline this frame; their objects join OUTLINE_LAYER (and the previous ones leave). */
  setTargets(objects: readonly Object3D[]): void {
    for (const o of this.targets) o.traverse((c) => c.layers.disable(OUTLINE_LAYER));
    this.targets = [...objects];
    for (const o of this.targets) o.traverse((c) => c.layers.enable(OUTLINE_LAYER));
    this.enabled = this.targets.length > 0;
  }

  override setSize(width: number, height: number): void {
    const w = Math.max(1, width >> 1);
    const h = Math.max(1, height >> 1);
    this.mask.setSize(w, h);
    (this.material.uniforms['texel']?.value as Vector2).set(1 / w, 1 / h);
  }

  override render(renderer: WebGLRenderer, _write: WebGLRenderTarget, read: WebGLRenderTarget): void {
    // 1. The targets alone, flat white, into the mask.
    const layers = this.camera.layers.mask;
    const background = this.scene.background;
    const override = this.scene.overrideMaterial;
    renderer.getClearColor(this.saveClear);
    const alpha = renderer.getClearAlpha();
    const autoShadow = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    this.camera.layers.set(OUTLINE_LAYER);
    this.scene.background = null;
    this.scene.overrideMaterial = MASK_MATERIAL;
    renderer.setRenderTarget(this.mask);
    renderer.setClearColor(BLACK, 1);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    this.camera.layers.mask = layers;
    this.scene.background = background;
    this.scene.overrideMaterial = override;
    renderer.setClearColor(this.saveClear, alpha);
    renderer.shadowMap.autoUpdate = autoShadow;
    // 2. Its edge, added over the frame.
    renderer.setRenderTarget(this.renderToScreen ? null : read);
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    this.quad.render(renderer);
    renderer.autoClear = autoClear;
  }

  override dispose(): void {
    this.mask.dispose();
    this.material.dispose();
    this.quad.dispose();
  }
}
