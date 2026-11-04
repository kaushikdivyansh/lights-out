"use client";

import { useEffect, useImperativeHandle, useRef } from "react";
import {
  Color,
  CustomToneMapping,
  DoubleSide,
  EquirectangularReflectionMapping,
  FrontSide,
  Material,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Scene,
  ShaderChunk,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import type { Tracer } from "./tracer";

/*
  The car as a live three.js model, posed by the scroll exactly as
  blender/render_frames.py poses it for the frames: the same steps, cameras,
  part offsets, ghosting, flap hinges and brake glow, from public/car/3d/motion.json
  (blender/export_car_glb.py). It draws only when the pose changes, and not at all
  while it's off screen.
*/

type Vec = [number, number, number];
type Step = { id: string; explode: number; focus: string[]; cam: Vec; target: Vec; brakes?: number };
type Motion = {
  framesPerStep: number;
  steps: Step[];
  offsets: Record<string, Vec>;
  sideways: string[];
  ghost: number;
  flapTravel: Record<string, number>;
  lens: number;
  sensor: number;
  shadow: { x: [number, number]; y: [number, number] };
  aoTogether?: string[];
};

export type ModelHandle = {
  /** Pose the car at scroll frame `index` (fractional is fine) with the wings at `aero` (0 corner, 1 straight). */
  pose: (index: number, aero: number) => void;
};

/*
  The frames use Blender's AgX with the "Punchy" look; three ships AgX's base curve only. Punchy is
  a power and saturation step between the curve and the outset (the agxLook in the Filament code
  three's AgX comes from, its "punchy" values), so build that as three's CustomToneMapping out of
  three's own AgX. Nothing else on the site uses CustomToneMapping.
*/
function installPunchyAgX() {
  const chunk = ShaderChunk.tonemapping_pars_fragment;
  if (chunk.includes("agxPunchy")) return;
  const agx = chunk.match(/vec3 AgXToneMapping\( vec3 color \) \{[\s\S]*?\n\}\n/)?.[0];
  if (!agx) return; // three changed shape: plain AgX it is
  const punchy = agx
    .replace("vec3 AgXToneMapping(", "vec3 CustomToneMapping(")
    .replace("// v = agxLook(v, look);", "color = agxPunchy( color );");
  ShaderChunk.tonemapping_pars_fragment = chunk.replace(
    "vec3 CustomToneMapping( vec3 color ) { return color; }",
    `vec3 agxPunchy( vec3 v ) {
	float luma = dot( v, vec3( 0.2126, 0.7152, 0.0722 ) );
	v = pow( v, vec3( 1.35 ) );
	return luma + 1.4 * ( v - luma );
}
${punchy}`,
  );
}

const STILL_MS = 300; // how long a pose holds before the path tracer takes over
const TRACE_WHERE = "(pointer: fine) and (min-width: 1024px)";

/*
  Each part's baked occlusion comes twice. The glTF's own is the part alone, right once the car
  is apart; ao/<part>.webp is the part with the whole car around it and the ground under it: the
  floor in the bodywork's shade, the sidepods' undersides dark. Blend from one to the other by
  how assembled the car is, so the whole car looks like the frames and the parts still look right.
*/
function withAssembledShading(mat: MeshPhysicalMaterial, map: Texture, assembled: { value: number }) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.assembledMap = { value: map };
    shader.uniforms.assembled = assembled;
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform sampler2D assembledMap;\nuniform float assembled;\nvoid main() {")
      .replace(
        "#include <aomap_fragment>",
        ShaderChunk.aomap_fragment.replace(
          "float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;",
          `float aoAlone = texture2D( aoMap, vAoMapUv ).r;
	float aoTogether = min( aoAlone, texture2D( assembledMap, vAoMapUv ).r );
	float ambientOcclusion = ( mix( aoAlone, aoTogether, assembled ) - 1.0 ) * aoMapIntensity + 1.0;`,
        ),
      );
  };
  mat.customProgramCacheKey = () => "assembled-shading";
}

// Blender is Z up, glTF Y up: (x, y, z) -> (x, z, -y)
const toThree = ([x, y, z]: Vec) => new Vector3(x, z, -y);
const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

let loader: GLTFLoader | null = null;
function gltfLoader() {
  if (!loader) {
    const draco = new DRACOLoader();
    draco.setDecoderPath("/draco/");
    loader = new GLTFLoader();
    loader.setDRACOLoader(draco);
  }
  return loader;
}

type Node = {
  o: Object3D;
  part: string;
  side: number;
  rest: Vector3;
  mats: MeshPhysicalMaterial[];
  pivot?: { p: Vector3; axis: Vector3; travel: number };
};

export default function CarModel3D({ ref, onReady }: { ref: React.Ref<ModelHandle>; onReady: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const api = useRef<{ pose: (i: number, aero: number) => void }>({ pose: () => {} });

  useImperativeHandle(ref, () => ({ pose: (i, aero) => api.current.pose(i, aero) }));

  useEffect(() => {
    const host = hostRef.current!;
    const handle = api.current;
    let gone = false;
    const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.outputColorSpace = SRGBColorSpace;
    installPunchyAgX();
    renderer.toneMapping = CustomToneMapping; // AgX, Punchy
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.autoClear = false; // the ground goes down first, then the car
    const canvas = renderer.domElement;
    canvas.className = "absolute inset-0 size-full";
    host.prepend(canvas);

    const scene = new Scene(); // the car
    const ground = new Scene(); // its shadow
    let tracer: Tracer | null = null;
    let still = 0;
    const camera = new PerspectiveCamera(40, 1, 0.05, 60);
    let motion: Motion | null = null;
    let nodes: Node[] = [];
    let shadow: ShaderMaterial | null = null;
    let shadowMaps: Texture[] = [];
    let assembledMaps: Record<string, Texture> = {};
    const assembled = { value: 1 }; // how assembled the car is: 1 together, 0 taken apart
    let want = { index: 0, aero: 0 };
    let visible = true;
    let dirty = true;
    let raf = 0;

    const draw = () => {
      raf = 0;
      if (!motion || !visible || !dirty || !host.clientWidth) return;
      dirty = false;
      const m = motion;
      const last = m.steps.length - 1;
      const f = Math.max(0, Math.min(last * m.framesPerStep, want.index));
      const i = Math.min(Math.floor(f / m.framesPerStep), last);
      const t = i < last ? smooth((f - i * m.framesPerStep) / m.framesPerStep) : 0;
      const a = m.steps[i];
      const b = m.steps[Math.min(i + 1, last)];
      const explode = lerp(a.explode, b.explode, t);
      assembled.value = 1 - explode;
      const brakes = lerp(a.brakes ?? 0, b.brakes ?? 0, t);
      const ghosting = (s: Step, part: string) => (!s.focus.length || s.focus.includes(part) ? 0 : 1);

      const q = new Quaternion();
      const m4 = new Matrix4();
      for (const n of nodes) {
        const off = toThree(m.offsets[n.part]).multiplyScalar(explode);
        if (m.sideways.includes(n.part)) off.z *= n.side; // Blender's Y is three's -Z
        const pos = n.rest.clone().add(off);
        if (n.pivot) {
          // turn about the flap's hinge line, as render_frames does
          q.setFromAxisAngle(n.pivot.axis, (n.pivot.travel * want.aero * Math.PI) / 180);
          n.o.matrix
            .makeTranslation(pos.x + n.pivot.p.x, pos.y + n.pivot.p.y, pos.z + n.pivot.p.z)
            .multiply(m4.makeRotationFromQuaternion(q))
            .multiply(new Matrix4().makeTranslation(-n.pivot.p.x, -n.pivot.p.y, -n.pivot.p.z));
          n.o.matrixWorldNeedsUpdate = true;
        } else {
          n.o.position.copy(pos);
        }
        let dim = lerp(ghosting(a, n.part), ghosting(b, n.part), t);
        if (n.o.name.startsWith("brakes_drum")) dim = Math.max(dim, 0.8 * brakes); // see into the drums while the brakes glow
        const opacity = 1 - m.ghost * dim;
        const faded = opacity < 0.999;
        for (const mat of n.mats) {
          mat.opacity = opacity;
          mat.transparent = faded;
          // a faded part is one thin layer: its nearest faces only, not every face behind them stacked up
          const side = faded ? FrontSide : DoubleSide;
          if (mat.side !== side) {
            mat.side = side;
            mat.needsUpdate = true; // two-sidedness is in the shader; three caches both versions after the first switch
          }
          if (mat.name.startsWith("brake_disc")) mat.emissiveIntensity = 14 * brakes;
        }
        // faded parts stop casting their shadow; here there's no live shadow, so just hide the nearly gone
        n.o.visible = opacity > 0.02 && !(n.o.name.startsWith("engine_bay_deck") && explode > 0.02);
      }
      // each step's own shadow (only its unfaded parts cast one, as in the frames), blended between steps
      if (shadow) {
        shadow.uniforms.a.value = shadowMaps[i];
        shadow.uniforms.b.value = shadowMaps[Math.min(i + 1, last)];
        shadow.uniforms.t.value = t;
      }

      camera.position.copy(toThree(a.cam).lerp(toThree(b.cam), t));
      camera.lookAt(toThree(a.target).lerp(toThree(b.target), t));
      tracer?.stop();
      drawBelow();
      drawLive();
      // once the pose has held for a moment, path-trace it
      clearTimeout(still);
      if (tracer) still = window.setTimeout(() => visible && tracer?.start(drawBelow, drawLive, drawFaded), STILL_MS);
    };
    const drawBelow = () => {
      renderer.clear();
      renderer.render(ground, camera);
    };
    const drawLive = () => renderer.render(scene, camera);
    // the faded parts only: the solid ones go into the depth buffer, not the picture, so a faded
    // part behind a traced one stays hidden, as it would live
    const drawFaded = () => {
      const solid = nodes.flatMap((n) => n.mats).filter((m) => !m.transparent);
      for (const m of solid) m.colorWrite = false;
      renderer.render(scene, camera);
      for (const m of solid) m.colorWrite = true;
    };
    const request = () => {
      dirty = true;
      if (!raf) raf = requestAnimationFrame(draw);
    };
    handle.pose = (index, aero) => {
      want = { index, aero };
      request();
    };

    const resize = () => {
      const side = Math.floor(Math.min(host.clientWidth, host.clientHeight));
      renderer.setSize(side, side, false);
      request();
    };
    const ro = new ResizeObserver(resize);
    // draw nothing while the stage is off screen
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) request();
      else {
        clearTimeout(still);
        tracer?.stop();
      }
    });

    const pmrem = new PMREMGenerator(renderer);
    let equirect: Texture | null = null;
    Promise.all([
      gltfLoader().loadAsync("/car/3d/car.glb"),
      fetch("/car/3d/motion.json").then((r) => r.json() as Promise<Motion>),
      new HDRLoader().loadAsync("/car/3d/studio.hdr"),
    ])
      .then(async ([gltf, m, hdr]) => {
        const tex = new TextureLoader();
        shadowMaps = await Promise.all(m.steps.map((_, k) => tex.loadAsync(`/car/3d/shadow-${k}.webp`)));
        assembledMaps = Object.fromEntries(
          await Promise.all(
            (m.aoTogether ?? []).map(async (part) => {
              const map = await tex.loadAsync(`/car/3d/ao/${part}.webp`);
              map.flipY = false; // on the glTF's own UVs, so the glTF's orientation
              return [part, map] as const;
            }),
          ),
        );
        if (gone) return;
        motion = m;
        hdr.mapping = EquirectangularReflectionMapping;
        scene.environment = pmrem.fromEquirectangular(hdr).texture;
        equirect = hdr; // the path tracer lights from the equirect itself
        // the frames' camera: a 50 mm lens on a 36 mm sensor, square
        camera.fov = (2 * Math.atan(m.sensor / 2 / m.lens) * 180) / Math.PI;
        camera.updateProjectionMatrix();

        const flapName = (name: string) => (name.startsWith("fw_") ? name.replace(/_-?1$/, "") : name);
        gltf.scene.traverse((o) => {
          const d = o.userData as { part?: string; side?: number; pivot?: Vec; axis?: Vec };
          if (!d.part) return;
          const mats: MeshPhysicalMaterial[] = [];
          o.traverse((c) => {
            if (!(c instanceof Mesh)) return;
            // each node gets its own materials, so a node can fade on its own
            const own = (Array.isArray(c.material) ? c.material : [c.material]).map((mat: Material) => {
              const copy = mat.clone() as MeshPhysicalMaterial;
              if (copy.aoMap && assembledMaps[d.part!]) withAssembledShading(copy, assembledMaps[d.part!], assembled);
              if (copy.name.startsWith("brake_disc")) copy.emissive = new Color(1, 0.32, 0.04);
              // rough rubber picks up the studio's big softboxes as a grey haze; the frames' tyres read black
              // (envMapIntensity only counts when the material has its own envMap, not the scene's)
              if (copy.name.startsWith("rubber@")) Object.assign(copy, { envMap: scene.environment, envMapIntensity: 0.3 });
              // the full thin-film rainbow is louder than Cycles' visor
              if (copy.name.startsWith("visor@")) copy.iridescence = 0.35;
              mats.push(copy);
              return copy;
            });
            c.material = Array.isArray(c.material) ? own : own[0];
          });
          const node: Node = { o, part: d.part, side: d.side ?? 1, rest: o.position.clone(), mats };
          if (d.pivot && d.axis) {
            node.pivot = { p: toThree(d.pivot), axis: toThree(d.axis).normalize(), travel: m.flapTravel[flapName(o.name)] ?? 0 };
            o.matrixAutoUpdate = false;
            o.updateMatrix();
          }
          nodes.push(node);
        });

        // the ground shadow, rendered from above in Blender for each step: its strength is the grey value
        const [x0, x1] = m.shadow.x;
        const [y0, y1] = m.shadow.y;
        shadow = new ShaderMaterial({
          uniforms: { a: { value: shadowMaps[0] }, b: { value: shadowMaps[0] }, t: { value: 0 } },
          vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader:
            "uniform sampler2D a; uniform sampler2D b; uniform float t; varying vec2 vUv;" +
            "void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, mix(texture2D(a, vUv).g, texture2D(b, vUv).g, t)); }",
          transparent: true,
          depthWrite: false,
        });
        const plane = new Mesh(new PlaneGeometry(x1 - x0, y1 - y0), shadow);
        plane.rotation.x = -Math.PI / 2;
        plane.position.set((x0 + x1) / 2, 0.001, -(y0 + y1) / 2);
        plane.renderOrder = -1;
        ground.add(plane);
        scene.add(gltf.scene);
        // compile every material now, solid and faded (a faded part is transparent and one-sided:
        // another shader), so the first scroll into a focused step doesn't stall
        renderer.compile(scene, camera);
        const all = nodes.flatMap((n) => n.mats);
        for (const mat of all) Object.assign(mat, { transparent: true, side: FrontSide, needsUpdate: true });
        renderer.compile(scene, camera);
        for (const mat of all) Object.assign(mat, { transparent: false, side: DoubleSide, needsUpdate: true });
        ro.observe(host);
        io.observe(host);
        resize();
        onReady();
        // a big GPU on a desktop only: phones and small screens keep the live render
        if (matchMedia(TRACE_WHERE).matches) {
          import("./tracer").then(({ createTracer }) => {
            if (gone || !equirect) return;
            tracer = createTracer(renderer, scene, camera, equirect);
            request();
          });
        }
      })
      .catch(() => {}); // no model: the still stays

    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      clearTimeout(still);
      tracer?.dispose();
      equirect?.dispose();
      ro.disconnect();
      io.disconnect();
      for (const o of [...scene.children, ...ground.children]) o.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          for (const mat of Array.isArray(o.material) ? o.material : [o.material]) mat.dispose();
        }
      });
      scene.environment?.dispose();
      for (const map of shadowMaps) map.dispose();
      for (const map of Object.values(assembledMaps)) map.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      handle.pose = () => {};
      nodes = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- set up once
  }, []);

  return <div ref={hostRef} className="absolute inset-0" />;
}
