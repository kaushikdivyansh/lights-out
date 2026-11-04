"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { flushSync } from "react-dom";
import {
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { TrackLabels, type LabelPoints } from "./TrackLabels";

/*
  A track model you can turn: the same clean model as the still render, with its
  studio light baked into the colours by blender/export_track_glb.py, so it's drawn
  unlit and looks like the still from any side. It opens on exactly the still's
  view, so it can take over from the image without a jump. Drag (or the arrow keys)
  turns it; on touch only sideways drags do, so the page still scrolls.
*/

type Vec = [number, number, number];
type Anchors = { corners: { n: number; p: Vec }[]; start: Vec; shadow: { x: [number, number]; z: [number, number] }; fit: Vec[] };

const DEG = Math.PI / 180;
const HOME = { az: 0, el: 52 * DEG }; // the still's camera: looking north, 52° above the ground
const EL_MIN = 18 * DEG;
const EL_MAX = 88 * DEG;
const MARGIN = 1.12; // as render_track.py frames the still
const UP = new Vector3(0, 1, 0);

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

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export default function TrackModel({ slug, name, onReady }: { slug: string; name: string; onReady: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const view = useRef({ ...HOME });
  const draw = useRef<() => void>(() => {});
  const motion = useRef(0); // the running animation frame, if any
  const drag = useRef<{ id: number; x: number; y: number; t: number; v: number; touch: boolean } | null>(null);
  const [ready, setReady] = useState(false);
  const [labels, setLabels] = useState<LabelPoints | null>(null);
  const [turned, setTurned] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let gone = false;
    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const canvas = renderer.domElement;
    canvas.className = "absolute inset-0 size-full";
    host.prepend(canvas);
    const scene = new Scene();
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    const ray = new Raycaster();
    let model: Object3D | null = null;
    let anchors: Anchors | null = null;
    let fit: Vector3[] = [];

    const f = new Vector3();
    const right = new Vector3();
    const up = new Vector3();
    const centre = new Vector3();
    const p = new Vector3();

    // whether a point on the track is hidden behind another part of it, seen from the camera
    const hidden = (at: Vector3) => {
      if (!model) return false;
      ray.set(p.copy(at).addScaledVector(f, -60), f);
      const hit = ray.intersectObject(model, true)[0];
      return !!hit && hit.distance < 60 - 0.02;
    };
    const onScreen = (at: Vec) => {
      const v = new Vector3(...at);
      if (hidden(v)) return null;
      v.project(camera);
      return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 };
    };

    draw.current = () => {
      // nothing to frame until the model is in and the frame has a size
      if (!model || !anchors || !host.clientWidth || !host.clientHeight) return;
      const { az, el } = view.current;
      f.set(Math.sin(az) * Math.cos(el), -Math.sin(el), -Math.cos(az) * Math.cos(el));
      right.crossVectors(f, UP).normalize();
      up.crossVectors(right, f).normalize();
      // frame the track the way the still does: its extent across and up the view, with a margin.
      // Tilted lower than the still, the walls' feet come into the frame too, eased in so the
      // home view stays exactly the still's
      const low = Math.max(0, (HOME.el - el) / (HOME.el - EL_MIN));
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (const q of fit) {
        const u = q.dot(right);
        const v = q.dot(up);
        const foot = v - q.y * low * up.y;
        u0 = Math.min(u0, u);
        u1 = Math.max(u1, u);
        v0 = Math.min(v0, v, foot);
        v1 = Math.max(v1, v);
      }
      const aspect = host.clientWidth / host.clientHeight;
      const s = Math.max(u1 - u0, (v1 - v0) * aspect) * MARGIN;
      camera.left = -s / 2;
      camera.right = s / 2;
      camera.top = s / 2 / aspect;
      camera.bottom = -s / 2 / aspect;
      centre.copy(right).multiplyScalar((u0 + u1) / 2).addScaledVector(up, (v0 + v1) / 2);
      camera.position.copy(centre).addScaledVector(f, -60);
      camera.up.copy(up);
      camera.lookAt(centre);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      renderer.render(scene, camera);
      const corners = anchors.corners.flatMap((c) => {
        const at = onScreen(c.p);
        return at ? [{ n: c.n, ...at }] : [];
      });
      const start = onScreen(anchors.start);
      // the labels go on screen in the same frame as the model, or they trail behind it as it turns
      flushSync(() => {
        setLabels({ corners, start });
        setTurned(Math.abs(wrap(az - HOME.az)) > DEG || Math.abs(el - HOME.el) > DEG);
      });
    };

    const resize = () => {
      renderer.setSize(host.clientWidth, host.clientHeight, false);
      draw.current();
    };
    const ro = new ResizeObserver(resize);

    Promise.all([
      gltfLoader().loadAsync(`/tracks/3d/${slug}.glb`),
      fetch(`/tracks/3d/${slug}.json`).then((r) => r.json() as Promise<Anchors>),
      new TextureLoader().loadAsync(`/tracks/3d/${slug}-shadow.webp`),
    ])
      .then(([gltf, a, shadowTex]) => {
        if (gone) return;
        // the light is in the colours already: draw them as they are
        gltf.scene.traverse((o) => {
          if (o instanceof Mesh) o.material = new MeshBasicMaterial({ vertexColors: true });
        });
        model = gltf.scene;
        anchors = a;
        fit = a.fit.map((q) => new Vector3(...q));
        shadowTex.colorSpace = SRGBColorSpace;
        const [x0, x1] = a.shadow.x;
        const [z0, z1] = a.shadow.z;
        const shadow = new Mesh(new PlaneGeometry(x1 - x0, z1 - z0), new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.set((x0 + x1) / 2, -0.001, (z0 + z1) / 2);
        scene.add(shadow, model);
        ro.observe(host);
        resize();
        setReady(true);
      })
      .catch(() => {}); // no model: the still stays

    return () => {
      gone = true;
      cancelAnimationFrame(motion.current);
      ro.disconnect();
      scene.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          const m = o.material as MeshBasicMaterial;
          m.map?.dispose();
          m.dispose();
        }
      });
      renderer.dispose();
      // give the context back now, not when it's collected: browsers keep only a few alive
      renderer.forceContextLoss();
      canvas.remove();
      draw.current = () => {};
    };
  }, [slug]);

  // hand over from the still once the model has faded in over it
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(onReady, 220);
    return () => clearTimeout(t);
  }, [ready, onReady]);

  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const animateTo = (az: number, el: number) => {
    cancelAnimationFrame(motion.current);
    const from = { ...view.current };
    const daz = wrap(az - from.az);
    if (reduced()) {
      view.current = { az: from.az + daz, el };
      draw.current();
      return;
    }
    const t0 = performance.now();
    const step = (now: number) => {
      const k = easeOut(Math.min((now - t0) / 350, 1));
      view.current = { az: from.az + daz * k, el: from.el + (el - from.el) * k };
      draw.current();
      if (k < 1) motion.current = requestAnimationFrame(step);
    };
    motion.current = requestAnimationFrame(step);
  };

  const turnBy = (dAz: number, dEl: number) => {
    const v = view.current;
    v.az += dAz;
    v.el = Math.min(EL_MAX, Math.max(EL_MIN, v.el + dEl));
    draw.current();
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    cancelAnimationFrame(motion.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, v: 0, touch: e.pointerType === "touch" };
    setTouched(true);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const w = e.currentTarget.clientWidth;
    // a full drag across the frame turns it half way round
    const dAz = ((e.clientX - d.x) / w) * Math.PI;
    // on touch, up and down belong to the page's scroll
    const dEl = d.touch ? 0 : ((e.clientY - d.y) / w) * Math.PI * 0.6;
    const dt = Math.max(e.timeStamp - d.t, 1);
    d.v = 0.8 * (dAz / dt) + 0.2 * d.v;
    d.x = e.clientX;
    d.y = e.clientY;
    d.t = e.timeStamp;
    turnBy(dAz, dEl);
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    // a flick keeps it turning, slowing to a stop; a cancel (the page taking the touch to
    // scroll) leaves it where it is
    let v = e.type === "pointerup" && e.timeStamp - d.t < 80 ? d.v : 0;
    if (Math.abs(v) < 0.0004 || reduced()) return;
    let last = performance.now();
    const coast = (now: number) => {
      const dt = now - last;
      last = now;
      turnBy(v * dt, 0);
      v *= 0.9 ** (dt / 16);
      if (Math.abs(v) > 0.00005) motion.current = requestAnimationFrame(coast);
    };
    motion.current = requestAnimationFrame(coast);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const v = view.current;
    const keys: Record<string, [number, number]> = {
      ArrowLeft: [v.az - 20 * DEG, v.el],
      ArrowRight: [v.az + 20 * DEG, v.el],
      ArrowUp: [v.az, Math.min(EL_MAX, v.el + 10 * DEG)],
      ArrowDown: [v.az, Math.max(EL_MIN, v.el - 10 * DEG)],
      Home: [HOME.az, HOME.el],
    };
    const to = keys[e.key];
    if (!to) return;
    e.preventDefault();
    setTouched(true);
    animateTo(...to);
  };

  return (
    <div
      ref={hostRef}
      role="img"
      tabIndex={0}
      aria-label={`${name} in 3D. Drag, or use the arrow keys, to turn it; Home turns it back.`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      className={`absolute inset-0 cursor-grab touch-pan-y select-none outline-none transition-opacity duration-200 ease-out focus-visible:ring-2 focus-visible:ring-ink/40 focus-visible:ring-inset active:cursor-grabbing motion-reduce:transition-none ${ready ? "opacity-100" : "opacity-0"}`}
    >
      {labels && <TrackLabels render={labels} />}
      <div className="pointer-events-none absolute top-full right-3 mt-1.5 flex h-8 items-center">
        {turned ? (
          <button
            type="button"
            onClick={() => {
              animateTo(HOME.az, HOME.el);
              // the button goes once the view is home: keep focus on the model, not the page
              hostRef.current?.focus({ preventScroll: true });
            }}
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto relative rounded-full border border-line-strong bg-surface px-3 py-1 text-xs font-medium text-ink-2 transition-[color,transform] duration-150 active:scale-[0.97] before:absolute before:-inset-[9px] before:content-[''] hover:text-ink"
          >
            Reset view
          </button>
        ) : (
          !touched && <span className="label rounded-full bg-surface/80 px-2.5 py-1">Drag to turn</span>
        )}
      </div>
    </div>
  );
}
