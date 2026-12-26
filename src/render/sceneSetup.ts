/** Renderer, scene, camera, sky and lighting. */
import {
  ACESFilmicToneMapping,
  BackSide,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Vector3,
  WebGLRenderer,
} from 'three';
import type { Daylight } from './catalog/worldColors';
import { PALETTE } from './palette';

export interface SceneContext {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  sun: DirectionalLight;
  hemi: HemisphereLight;
  sky: Mesh;
  /** The daylight the scene was lit with (the World Colors pick's). */
  day: Daylight;
  dispose: () => void;
}

/** Sun direction (relative to the focus point): high and from the left, so shadows fall toward the viewer's right. */
const SUN_OFFSET = { x: -50, y: 75, z: 18 };

/** `light`: the World Colors pick's daylight (catalog/worldColors.ts); the palette's by default. */
export function createSceneContext(container: HTMLElement, light?: Daylight): SceneContext {
  const day: Daylight = light ?? {
    sun: PALETTE.sun,
    sunIntensity: 2.6,
    hemiSky: PALETTE.hemiSky,
    hemiGround: PALETTE.hemiGround,
    hemiIntensity: 1.5,
    skyTop: PALETTE.skyTop,
    skyHorizon: PALETTE.skyHorizon,
  };
  // No antialiasing on the canvas itself: the game draws into the
  // highlighter's multisampled buffer (render/highlight.ts) and the canvas
  // only ever gets one full-screen quad, so its MSAA was pure cost.
  const renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  // Construction sites cut their model off at the height built so far.
  renderer.localClippingEnabled = true;
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  scene.background = new Color(day.skyHorizon);
  scene.fog = new Fog(day.skyHorizon, 120, 280);

  const camera = new PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.5, 700);

  const hemi = new HemisphereLight(day.hemiSky, day.hemiGround, day.hemiIntensity);
  scene.add(hemi);

  const sun = new DirectionalLight(day.sun, day.sunIntensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 220;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const sky = createSkyDome(day.skyTop, day.skyHorizon);
  scene.add(sky);

  const onResize = (): void => {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  };
  window.addEventListener('resize', onResize);

  return {
    renderer,
    scene,
    camera,
    sun,
    hemi,
    sky,
    day,
    dispose: () => {
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    },
  };
}

let currentShadowExtent = 0;

/**
 * Keeps the sun's shadow frustum centered on the camera focus and sized to
 * the zoom level, so shadows stay crisp near the player's view.
 */
export function updateSun(
  sun: DirectionalLight,
  focus: Vector3,
  viewDistance: number,
  offset: { x: number; y: number; z: number } = SUN_OFFSET,
): void {
  sun.position.set(focus.x + offset.x, focus.y + offset.y, focus.z + offset.z);
  sun.target.position.copy(focus);

  const extent = Math.round(Math.min(90, Math.max(28, viewDistance * 1.1)));
  if (extent !== currentShadowExtent) {
    currentShadowExtent = extent;
    const cam = sun.shadow.camera;
    cam.left = -extent;
    cam.right = extent;
    cam.top = extent;
    cam.bottom = -extent;
    cam.updateProjectionMatrix();
  }
}

function createSkyDome(top: number, horizon: number): Mesh {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new Color(top) },
      horizonColor: { value: new Color(horizon) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      varying vec3 vDir;
      void main() {
        float t = smoothstep(-0.02, 0.55, vDir.y);
        gl_FragColor = vec4(mix(horizonColor, topColor, t), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new Mesh(new SphereGeometry(500, 24, 12), material);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  return sky;
}
