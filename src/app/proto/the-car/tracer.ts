import {
  CustomBlending,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  type BufferAttribute,
  type Camera,
  type MeshPhysicalMaterial,
  type Scene,
  type Texture,
  type WebGLRenderer,
} from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { GenerateMeshBVHWorker } from "three-mesh-bvh/worker";
import { DenoiseMaterial, WebGLPathTracer } from "three-gpu-pathtracer";

/*
  PROTOTYPE. Path-traces the car once it holds still, so light bounces between the parts
  and the contact shading is real, then fades that in over the live render. Any pose change
  stops it and the live render takes straight back over.

  The tracer sees the car scene only. The ground shadow stays the live render's (Blender's
  shadow catcher has no path-traced equivalent here), drawn underneath, and the traced car,
  on a transparent background, goes over it.
*/

/*
  Tuned on an M1 Pro at 1360 px square (the desktop stage at 2x): the whole car shows its trace
  about 5 s after it stops and finishes at about 20 s; a single part, about 3 s and 13 s.
*/
const MIN_SAMPLES = 24; // grainy below this: keep the live render until then
const MAX_SAMPLES = 96; // clean enough with the denoise; stop and leave the GPU (and battery) alone
const FADE_MS = 700;
const MAX_BATCH = 6;
const DENOISE_EDGE = 0.1; // how different a neighbour may be and still be blended in

export type Tracer = {
  /**
   * Trace the current pose. `drawBelow` clears and paints what goes under the traced car,
   * `drawLive` the whole live car, `drawFaded` just its faded parts, depth-tested against the rest.
   */
  start: (drawBelow: () => void, drawLive: () => void, drawFaded: () => void) => void;
  stop: () => void;
  dispose: () => void;
};

export function createTracer(renderer: WebGLRenderer, scene: Scene, camera: Camera, equirect: Texture): Tracer {
  // its .d.ts resolves "three" to a newer @types/three in pnpm's store than ours; same runtime
  // three either way, so the calls that pass three objects across are cast
  const pt = new WebGLPathTracer(renderer as never);
  // the BVH is rebuilt for every new pose, off the main thread (the parallel worker needs
  // SharedArrayBuffer, which needs cross-origin isolation this site doesn't have)
  const worker = new GenerateMeshBVHWorker();
  pt.setBVHWorker(worker as never);
  pt.renderToCanvas = false; // composited here, over the ground shadow
  pt.rasterizeScene = false;
  pt.renderDelay = 0;
  pt.minSamples = 1;
  // a quarter of the image per step: each fenced step costs a frame, so fewer, bigger tiles
  // converge much faster (16 tiles took twice as long), and one in flight is ~35 ms of GPU
  pt.tiles.set(2, 2);
  pt.bounces = 4; // past this the light left is too little to see; it barely costs time either way
  pt.filterGlossyFactor = 0.5; // calms the fireflies from the bright softboxes
  // the live render lights from a PMREM of the studio; the tracer needs the equirect itself
  const updateEnvironment = pt.updateEnvironment.bind(pt);
  pt.updateEnvironment = () => {
    const live = scene.environment;
    scene.environment = equirect;
    updateEnvironment();
    scene.environment = live;
  };

  /*
    While the tracer reads the materials, two swaps. Its clearcoat lobe comes out black on our
    paint and carbon (with or without the coat normal map, tangents or a roughness floor;
    clearcoat 0 renders right), so the coat becomes a glossier base: the sharp reflection without
    the layer. And carbon loses its anisotropy, by far the noisiest lobe it has.
  */
  const updateMaterials = pt.updateMaterials.bind(pt);
  pt.updateMaterials = () => {
    const undo: (() => void)[] = [];
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const m = o.material as MeshPhysicalMaterial;
      if (!m.clearcoat && !m.anisotropy) return;
      const { clearcoat, roughness, anisotropy } = m;
      if (clearcoat) {
        m.clearcoat = 0;
        m.roughness = Math.min(roughness, 0.08 + 0.3 * roughness);
      }
      m.anisotropy = 0; // the brushed carbon lobe is the noisiest thing here; the weave texture stays
      undo.push(() => Object.assign(m, { clearcoat, roughness, anisotropy }));
    });
    updateMaterials();
    for (const u of undo) u();
  };

  /*
    The traced image goes on screen through the tracer's edge-aware denoise (a smart blur that
    stops at edges and colour changes), with the page's tone mapping. Its output is premultiplied,
    so blend it as such, and let the fade scale the colour along with the alpha.
  */
  const mat = new DenoiseMaterial({ sigma: 2.5, kSigma: 1.5, threshold: DENOISE_EDGE, transparent: true });
  Object.assign(mat, { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  mat.fragmentShader = mat.fragmentShader.replace("gl_FragColor.a *= opacity;", "gl_FragColor *= opacity;");
  const quad = new FullScreenQuad(mat as never);
  let raf = 0;
  let fade = 0;
  let pose = 0; // bumps on every start and stop, so a build that finishes late is dropped
  let building = false;
  let queued: (() => void) | null = null;
  /*
    One traced tile in flight at a time. A frame can ask for the next tile faster than the GPU
    finishes the last, and the queue that builds up sits in front of everything else, scrolling
    included: the car then answers the scroll late. So wait for a fence before the next tile.
  */
  const gl = renderer.getContext() as WebGL2RenderingContext;
  let fence: WebGLSync | null = null;
  const clearFence = () => {
    if (fence) gl.deleteSync(fence);
    fence = null;
  };

  const stop = () => {
    pose++;
    cancelAnimationFrame(raf);
    raf = 0;
    fade = 0;
    queued = null;
    clearFence();
  };

  /*
    What the tracer copies. It reads one UV set, `uv`. The baked livery, tyres, paint and AO are on the
    second (the per-part atlas, TEXCOORD_1); the carbon weave and grain tile on the first. So
    while it copies the geometry, give each mesh the UVs its base colour uses.
  */
  const forTracing = (build: () => Promise<unknown>) => {
    const swapped: [Mesh, BufferAttribute][] = [];
    const hidden: Mesh[] = [];
    scene.traverse((o) => {
      if (!(o instanceof Mesh) || !o.visible) return;
      const m = o.material as MeshPhysicalMaterial;
      if (m.transparent) {
        // a faded part isn't traced: as in the frames it casts nothing, and it's drawn live on top
        o.visible = false;
        hidden.push(o);
        return;
      }
      const uv = o.geometry.attributes.uv as BufferAttribute | undefined;
      const uv1 = o.geometry.attributes.uv1 as BufferAttribute | undefined;
      if (m.map?.channel === 1 && uv && uv1) {
        o.geometry.attributes.uv = uv1;
        swapped.push([o, uv]);
      }
    });
    const done = build(); // the geometry is copied synchronously; only the BVH is awaited
    for (const [o, uv] of swapped) o.geometry.attributes.uv = uv;
    for (const o of hidden) o.visible = true;
    return done;
  };

  const start: Tracer["start"] = (drawBelow, drawLive, drawFaded) => {
    stop();
    const mine = pose;
    if (building) {
      // generateAsync can't take a second build while one runs: go again after it
      queued = () => start(drawBelow, drawLive, drawFaded);
      return;
    }
    building = true;
    forTracing(() => pt.setSceneAsync(scene as never, camera as never)).then(() => {
      building = false;
      if (queued) return queued();
      if (mine !== pose) return; // the car moved while this built
      let last = performance.now();
      let batch = 1; // tiles per frame: more while the GPU keeps up, fewer when it doesn't
      const loop = () => {
        raf = 0;
        if (fence && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) {
          batch = Math.max(1, batch - 1);
          raf = requestAnimationFrame(loop); // the last tiles are still on the GPU
          return;
        }
        if (fence) batch = Math.min(MAX_BATCH, batch + 1);
        clearFence();
        const before = Math.floor(pt.samples);
        for (let k = 0; k < batch && pt.samples < MAX_SAMPLES; k++) pt.renderSample();
        const now = performance.now();
        // the picture only moves on when a whole sample lands (every tile done once); the
        // denoise is the costly part of a composite, so don't redo it in between, except to fade
        const fresh = Math.floor(pt.samples) > before || pt.samples >= MAX_SAMPLES;
        if (pt.samples >= MIN_SAMPLES && (fresh || fade < 1)) {
          fade = Math.min(1, fade + (now - last) / FADE_MS);
          drawBelow();
          if (fade < 1) drawLive(); // cross-fade from the live car
          mat.uniforms.map.value = pt.target.texture as unknown as Texture;
          mat.uniforms.opacity.value = fade;
          // denoise harder while the samples are few, easing to the light touch as they build
          mat.uniforms.threshold.value = DENOISE_EDGE * Math.max(1, Math.sqrt(64 / pt.samples));
          quad.render(renderer);
          if (fade === 1) drawFaded();
        }
        last = now;
        fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        if (pt.samples < MAX_SAMPLES) raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    });
  };

  return {
    start,
    stop,
    dispose: () => {
      stop();
      pt.dispose();
      worker.dispose();
      quad.dispose();
      mat.dispose();
    },
  };
}
