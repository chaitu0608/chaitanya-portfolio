import { useCallback, useEffect, useRef, useState } from "react";
import {
  AgXToneMapping,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  OrthographicCamera,
  PCFSoftShadowMap,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Points,
  PointsMaterial,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";
import { scrollToTarget } from "@/lib/scroll/lenis";

// The hero workstation. The model is built in Blender
// (assets/blender/scripts/build_desk.py) and exported as one GLB; this stage
// lights it, paints the live screen and ID card, assembles it from pixels and
// handles the desk's interactions. A Cycles still from the same camera shows
// until the model is live.

const MODEL_URL = "/studio/desk/desk.glb";
const POSTER_URL = "/studio/desk/desk-poster.webp";
const PIXEL_MS = 1500;
// Same direction as the Blender poster camera (azimuth -35°, elevation 32°).
const HOME_DIR = new Vector3(0.486, 0.53, 0.695).normalize();
const TARGET = new Vector3(0, 0.36, -0.02);
const FIT_HALF_WIDTH = 1.36;
const FIT_HALF_HEIGHT = 1.08;

type LabelId = "monitor" | "card" | "chair" | "keyboard";
const LABELS: { id: LabelId; text: string; dx: number; dy: number }[] = [
  { id: "monitor", text: "Open computer", dx: 96, dy: -84 },
  { id: "card", text: "Inspect ID", dx: 92, dy: 70 },
];

type IntroWindow = Window & { __portfolioIntroSettled?: boolean };
type Tween = { from: number; to: number; start: number; ms: number; set: (v: number) => void; ease: (t: number) => number; done?: () => void };

const easeInOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const easeOutBack = (u: number) => 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2);
const TYPED_END = 70;

/** Terminal on the monitor: types `whoami`, answers, then blinks. */
function terminal() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 600;
  const ctx = c.getContext("2d")!;
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  const lines = ["chaitanya dhamdhere", "ai for the problem first,", "the code second."];
  const draw = (typed: number, blink: boolean) => {
    ctx.fillStyle = "#050a08";
    ctx.fillRect(0, 0, c.width, c.height);
    // Faint scanlines: the screen is a lit surface, not a sticker.
    ctx.fillStyle = "rgba(124,240,198,0.025)";
    for (let y = 0; y < c.height; y += 4) ctx.fillRect(0, y, c.width, 1);
    ctx.font = "600 64px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillStyle = "#4dfba9";
    const cmd = "whoami".slice(0, Math.min(6, typed));
    ctx.fillText(cmd, 70, 130);
    let cx = 70 + ctx.measureText(cmd).width + 8;
    let cy = 130;
    if (typed > 8) {
      ctx.font = "500 40px 'JetBrains Mono', ui-monospace, monospace";
      ctx.fillStyle = "rgba(124,240,198,0.82)";
      lines.forEach((l, i) => {
        const shown = l.slice(0, Math.max(0, typed - 8 - i * 6));
        ctx.fillText(shown, 70, 230 + i * 58);
        if (shown.length) {
          cx = 70 + ctx.measureText(shown).width + 8;
          cy = 230 + i * 58;
        }
      });
    }
    if (blink) {
      ctx.fillStyle = "#4dfba9";
      ctx.fillRect(cx, cy - 50, 30, 60);
    }
    tex.needsUpdate = true;
  };
  return { tex, draw };
}

/** Front face of the ID card. The photo is a marked placeholder until /studio/desk/id-photo.jpg exists. */
function idFace(photo?: HTMLImageElement) {
  const c = document.createElement("canvas");
  c.width = 704;
  c.height = 448;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f3f3ef";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#1f8f63";
  ctx.fillRect(0, 0, c.width, 54);
  ctx.fillStyle = "#f3f3ef";
  ctx.font = "700 26px 'JetBrains Mono', monospace";
  ctx.fillText("CD / 0608", 30, 36);
  ctx.textAlign = "right";
  ctx.fillText("MUM", c.width - 30, 36);
  ctx.textAlign = "left";
  ctx.fillStyle = "#d9dbd6";
  ctx.fillRect(30, 86, 210, 260);
  if (photo) {
    const s = Math.max(210 / photo.width, 260 / photo.height);
    const w = photo.width * s;
    const h = photo.height * s;
    ctx.save();
    ctx.beginPath();
    ctx.rect(30, 86, 210, 260);
    ctx.clip();
    ctx.drawImage(photo, 30 + (210 - w) / 2, 86 + (260 - h) / 2, w, h);
    ctx.restore();
  } else {
    ctx.strokeStyle = "#9da19a";
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 92, 198, 248);
    ctx.setLineDash([]);
    ctx.fillStyle = "#7d817a";
    ctx.font = "600 20px 'JetBrains Mono', monospace";
    ctx.fillText("PHOTO", 100, 222);
  }
  ctx.fillStyle = "#101113";
  ctx.font = "700 40px 'JetBrains Mono', monospace";
  ctx.fillText("CHAITANYA", 270, 140);
  ctx.fillText("DHAMDHERE", 270, 188);
  ctx.fillStyle = "#4b4f4a";
  ctx.font = "500 22px 'JetBrains Mono', monospace";
  ctx.fillText("Engineer · KJSCE '27", 270, 236);
  ctx.fillText("Mumbai, IN", 270, 268);
  ctx.fillStyle = "#101113";
  let x = 270;
  for (let i = 0; i < 52; i++) {
    const w = ((i * 7919) % 5) + 2;
    if (i % 3 !== 1) ctx.fillRect(x, 310, w, 44);
    x += w + 3;
    if (x > c.width - 36) break;
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

type Rig = {
  root: Object3D;
  screen: Mesh;
  card: Object3D;
  lanyard: Object3D;
  chair: Object3D;
  keys: Object3D;
  monitor: Object3D;
};

export function DesktopSpaceStage() {
  const hostRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const lineRefs = useRef<Record<string, SVGLineElement | null>>({});
  const dotRefs = useRef<Record<string, SVGCircleElement | null>>({});
  const actions = useRef<Record<string, () => void>>({});
  const [status, setStatus] = useState<"loading" | "assembling" | "ready" | "failed">("loading");
  const [inspecting, setInspecting] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "workstation-canvas";
    host.prepend(canvas);

    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      canvas.remove();
      setStatus("failed");
      return;
    }
    let disposed = false;
    let dpr = Math.min(2, window.devicePixelRatio);
    renderer.setPixelRatio(dpr);
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = AgXToneMapping; // the Cycles reference is graded with AgX too
    renderer.toneMappingExposure = 1.25;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;

    const scene = new Scene();
    const pmrem = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envRT = pmrem.fromScene(room, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.42;
    room.dispose();
    pmrem.dispose();
    const disposables: { dispose: () => void }[] = [envRT];

    // Mirrors the Blender rig: a big cool key from the front right, a neutral
    // fill, a cool rim from behind, and the warm spill of the LED lip.
    scene.add(new HemisphereLight(0xdfe6f2, 0x15161a, 0.55));
    const key = new DirectionalLight(0xe6eeff, 2.6);
    key.position.set(1.6, 4.2, 2.2);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -1.3, right: 1.3, top: 1.3, bottom: -1.3, near: 1, far: 9 });
    key.shadow.bias = -0.0002;
    key.shadow.normalBias = 0.002;
    key.shadow.radius = 5;
    scene.add(key);
    const fill = new DirectionalLight(0xf1f3ff, 0.45);
    fill.position.set(-3, 1.8, 0.6);
    scene.add(fill);
    const rim = new DirectionalLight(0xcfe0ff, 1.15);
    rim.position.set(-0.6, 2.6, -3.2);
    scene.add(rim);
    // Soft warm wash on the floor under the lip (the strip itself is emissive).
    const lip = new PointLight(0xff9a52, 0.1, 0.9, 1.5);
    lip.position.set(0.1, 0.5, 0.0);
    scene.add(lip);

    const camera = new OrthographicCamera(-1, 1, 1, -1, 0.05, 40);
    const cam = { target: TARGET.clone(), dir: HOME_DIR.clone(), zoom: 1 };
    const placeCamera = () => {
      camera.position.copy(cam.target).addScaledVector(cam.dir, 10);
      camera.lookAt(cam.target);
      camera.zoom = cam.zoom;
      camera.updateProjectionMatrix();
    };
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rig: Rig | null = null;
    const term = terminal();
    disposables.push(term.tex);
    let typed = reducedMotion ? TYPED_END : 0;
    term.draw(typed, true);

    // --- Pixel assembly: square pixels sampled from the model, snapped to a
    // voxel grid in flight, stacking bottom-up into the solid desk.
    let pixels: { points: Points; from: Float32Array; to: Float32Array; delay: Float32Array; start: number } | null = null;
    const buildPixels = (meshes: Mesh[]) => {
      const to: number[] = [];
      const cols: number[] = [];
      const p = new Vector3();
      const hsl = { h: 0, s: 0, l: 0 };
      for (const m of meshes) {
        const g = m.geometry as BufferGeometry;
        if (!g.index || g.attributes.position.count < 4 || !m.visible) continue;
        const sampler = new MeshSurfaceSampler(m).build();
        const n = Math.max(8, Math.min(140, Math.round(Math.sqrt(g.attributes.position.count) * 3)));
        const mc = ((m.material as MeshStandardMaterial).color ?? new Color(0x888888)).clone().convertLinearToSRGB();
        mc.getHSL(hsl);
        mc.setHSL(hsl.h, hsl.s, Math.max(hsl.l, 0.32)); // near-black parts still read on a dark page
        for (let i = 0; i < n; i++) {
          sampler.sample(p);
          p.applyMatrix4(m.matrixWorld);
          to.push(p.x, p.y, p.z);
          const accent = Math.random() < 0.06;
          cols.push(accent ? 0.3 : mc.r, accent ? 0.98 : mc.g, accent ? 0.66 : mc.b);
        }
      }
      const count = to.length / 3;
      const from = new Float32Array(count * 3);
      const delay = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        from[i * 3] = to[i * 3] + (Math.random() - 0.5) * 2.4;
        from[i * 3 + 1] = to[i * 3 + 1] + 0.6 + Math.random() * 1.4;
        from[i * 3 + 2] = to[i * 3 + 2] + (Math.random() - 0.5) * 2.4;
        delay[i] = Math.min(0.45, Math.max(0, to[i * 3 + 1] * 0.32) + Math.random() * 0.12);
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new BufferAttribute(from.slice(), 3));
      geometry.setAttribute("color", new BufferAttribute(new Float32Array(cols), 3));
      const material = new PointsMaterial({ size: 4, sizeAttenuation: false, vertexColors: true, toneMapped: false });
      const points = new Points(geometry, material);
      points.frustumCulled = false;
      scene.add(points);
      disposables.push(geometry, material);
      return { points, from, to: new Float32Array(to), delay, start: -1 };
    };

    const introPlaying = !!document.querySelector("[data-swarm-loader]") && !(window as IntroWindow).__portfolioIntroSettled;
    let waiting = introPlaying;
    let cardHome = { y: 0, rx: 0, rz: 0 };

    new GLTFLoader().load(
      MODEL_URL,
      (gltf) => {
        if (disposed) return;
        const root = gltf.scene;
        const solids: Mesh[] = [];
        const get = (name: string) => root.getObjectByName(name)!;
        root.traverse((o) => {
          const m = o as Mesh;
          if (!m.isMesh) return;
          const mat = m.material as MeshStandardMaterial;
          if (mat.name === "floor_ao") {
            // Baked contact occlusion from Cycles: a multiply-like dark film on the plinth.
            mat.depthWrite = false;
            mat.polygonOffset = true;
            mat.polygonOffsetFactor = -2;
            m.renderOrder = 1;
            return;
          }
          const glows = mat.name === "led_strip" || mat.name === "screen";
          m.castShadow = !glows && mat.name !== "desk_mat";
          m.receiveShadow = !glows;
          if (mat.name === "chair_mesh") {
            // Woven back: cut the holes rather than blend, so it sorts and shadows correctly.
            mat.transparent = false;
            mat.alphaTest = 0.45;
            mat.side = DoubleSide;
          }
          solids.push(m);
        });

        // glTF boxes carry no UVs, so the live screen and the ID face are
        // planes laid on top of the modelled surfaces.
        const screen = get("screen") as Mesh;
        screen.material = new MeshBasicMaterial({ color: 0x050a08 });
        screen.geometry.computeBoundingBox();
        const sb = screen.geometry.boundingBox!;
        const face = new Mesh(
          new PlaneGeometry(sb.max.x - sb.min.x, sb.max.y - sb.min.y),
          new MeshBasicMaterial({ map: term.tex, toneMapped: false }),
        );
        face.position.set((sb.max.x + sb.min.x) / 2, (sb.max.y + sb.min.y) / 2, sb.max.z + 0.0004);
        screen.add(face);
        disposables.push(face.geometry, face.material as MeshBasicMaterial, screen.material as MeshBasicMaterial);

        const card = get("id_card_root");
        const cardMesh = get("id_card") as Mesh;
        ["id_photo", "id_line_0", "id_line_1", "id_line_2"].forEach((n) => {
          const o = root.getObjectByName(n);
          if (o) o.visible = false;
        });
        cardMesh.geometry.computeBoundingBox();
        const cb = cardMesh.geometry.boundingBox!;
        const idMat = new MeshStandardMaterial({ map: idFace(), roughness: 0.42, metalness: 0 });
        const idPlane = new Mesh(new PlaneGeometry(cb.max.x - cb.min.x - 0.004, cb.max.z - cb.min.z - 0.004), idMat);
        idPlane.rotation.x = -Math.PI / 2;
        idPlane.position.set(cardMesh.position.x, cardMesh.position.y + cb.max.y + 0.0003, cardMesh.position.z);
        idPlane.receiveShadow = true;
        card.add(idPlane);
        disposables.push(idMat.map!, idPlane.geometry, idMat);
        const photo = new Image();
        photo.onload = () => {
          if (disposed) return;
          idMat.map?.dispose();
          idMat.map = idFace(photo);
          idMat.needsUpdate = true;
          disposables.push(idMat.map);
          requestRender();
        };
        photo.src = "/studio/desk/id-photo.jpg";

        scene.add(root);
        root.updateMatrixWorld(true);
        rig = { root, screen, card, lanyard: get("lanyard"), chair: get("chair"), keys: get("keyboard_keys"), monitor: get("monitor") };
        cardHome = { y: card.position.y, rx: card.rotation.x, rz: card.rotation.z };
        renderer.shadowMap.needsUpdate = true;

        if (!reducedMotion && !location.hash) {
          pixels = buildPixels(solids);
          root.visible = false;
        } else {
          setStatus("ready");
          host.dataset.model = "on";
        }
        requestRender();
      },
      undefined,
      () => {
        if (!disposed) setStatus("failed");
      },
    );

    // --- Tweens and on-demand frames ------------------------------------------
    const tweens: Tween[] = [];
    const tween = (from: number, to: number, ms: number, set: (v: number) => void, ease = easeInOut, done?: () => void) => {
      tweens.push({ from, to, ms: reducedMotion ? 1 : ms, set, ease, done, start: -1 });
      requestRender();
    };

    let frame = 0;
    let visible = true;
    const frameTimes: number[] = [];
    let lastFrame = 0;
    const projected = new Vector3();
    const offset = new Vector3();
    const anchor = (id: LabelId, out: Vector3) => {
      if (!rig) return out.set(0, 0, 0);
      if (id === "monitor") return rig.screen.getWorldPosition(out).add(offset.set(-0.16, 0.12, 0));
      return rig.card.getWorldPosition(out).add(offset.set(0, 0.01, 0));
    };
    const updateOverlay = () => {
      if (inspect || !rig) return;
      const w = host.clientWidth;
      const h = host.clientHeight;
      for (const { id, dx, dy } of LABELS) {
        const label = labelRefs.current[id];
        const line = lineRefs.current[id];
        const dot = dotRefs.current[id];
        if (!label || !line || !dot) continue;
        anchor(id, projected).project(camera);
        const x = ((projected.x + 1) / 2) * w;
        const y = ((1 - projected.y) / 2) * h;
        const lx = Math.min(w - 4 - label.offsetWidth, Math.max(4, x + dx));
        const ly = Math.min(h - 8, Math.max(8, y + dy));
        label.style.transform = `translate(${lx}px, ${ly}px) translate(0, -50%)`;
        line.setAttribute("x1", String(x));
        line.setAttribute("y1", String(y));
        line.setAttribute("x2", String(lx));
        line.setAttribute("y2", String(ly));
        dot.setAttribute("cx", String(x));
        dot.setAttribute("cy", String(y));
      }
    };

    const stepPixels = (time: number) => {
      if (!pixels || waiting || !rig) return false;
      if (pixels.start < 0) {
        pixels.start = time;
        setStatus("assembling");
      }
      const t = Math.min(1, (time - pixels.start) / PIXEL_MS);
      const attr = pixels.points.geometry.getAttribute("position") as BufferAttribute;
      const out = attr.array as Float32Array;
      const grid = 0.035;
      for (let i = 0; i < pixels.delay.length; i++) {
        const u = Math.min(1, Math.max(0, (t - pixels.delay[i]) / 0.5));
        const e = easeInOut(u);
        const j = i * 3;
        for (let k = 0; k < 3; k++) {
          const v = pixels.from[j + k] + (pixels.to[j + k] - pixels.from[j + k]) * e;
          out[j + k] = u < 1 ? Math.round(v / grid) * grid * (1 - e) + v * e : v;
        }
      }
      attr.needsUpdate = true;
      const mat = pixels.points.material as PointsMaterial;
      if (t > 0.86) {
        rig.root.visible = true;
        host.dataset.model = "on";
        mat.transparent = true;
        mat.opacity = Math.max(0, 1 - (t - 0.86) / 0.14);
      }
      if (t < 1) return true;
      scene.remove(pixels.points);
      pixels = null;
      renderer.shadowMap.needsUpdate = true;
      setStatus("ready");
      return true;
    };

    let lastType = 0;
    const stepTerminal = (time: number) => {
      if (!rig || pixels || typed >= TYPED_END) return false;
      if (time - lastType > 55) {
        typed++;
        lastType = time;
        term.draw(typed, true);
      }
      return true;
    };

    const velocity = new Vector2();
    const stepTweens = (time: number) => {
      for (let i = tweens.length - 1; i >= 0; i--) {
        const tw = tweens[i];
        if (tw.start < 0) tw.start = time;
        const u = Math.min(1, (time - tw.start) / tw.ms);
        tw.set(tw.from + (tw.to - tw.from) * tw.ease(u));
        if (u >= 1) {
          tweens.splice(i, 1);
          tw.done?.();
        }
      }
      if (inspect && rig && !drag && velocity.lengthSq() > 0.000001) {
        rig.card.rotation.z += velocity.x;
        rig.card.rotation.x += velocity.y;
        velocity.multiplyScalar(0.91);
        return true;
      }
      return tweens.length > 0;
    };

    const tick = (time: number) => {
      frame = 0;
      if (!visible) return;
      let moving = stepPixels(time);
      moving = stepTweens(time) || moving;
      moving = stepTerminal(time) || moving;
      placeCamera();
      renderer.render(scene, camera);
      updateOverlay();
      if (lastFrame && moving) {
        frameTimes.push(time - lastFrame);
        if (frameTimes.length >= 40) {
          const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
          frameTimes.length = 0;
          if (avg > 22 && dpr > 1) {
            dpr = Math.max(1, dpr - 0.25);
            renderer.setPixelRatio(dpr);
            resize();
          }
        }
      }
      lastFrame = moving ? time : 0;
      if (moving) frame = requestAnimationFrame(tick);
    };
    function requestRender() {
      if (!frame && visible) frame = requestAnimationFrame(tick);
    }
    function resize() {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      const aspect = w / h;
      const half = Math.max(FIT_HALF_HEIGHT, FIT_HALF_WIDTH / aspect);
      camera.top = half;
      camera.bottom = -half;
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.updateProjectionMatrix();
      requestRender();
    }

    // --- Interaction ----------------------------------------------------------
    const raycaster = new Raycaster();
    const pointer = new Vector2();
    const pick = (event: PointerEvent): LabelId | null => {
      if (!rig) return null;
      const rect = canvas.getBoundingClientRect();
      pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const targets: [LabelId, Object3D][] = [
        ["monitor", rig.monitor],
        ["card", rig.card],
        ["chair", rig.chair],
        ["keyboard", rig.keys],
      ];
      let best: { id: LabelId; d: number } | null = null;
      for (const [id, o] of targets) {
        const hit = raycaster.intersectObject(o, true).find((h) => h.object.visible);
        if (hit && (!best || hit.distance < best.d)) best = { id, d: hit.distance };
      }
      return best?.id ?? null;
    };

    let inspect = false;
    let chairSide = 1;
    let drag: { x: number; y: number; rz: number; rx: number } | null = null;

    const focusCamera = (target: Vector3, zoom: number, ms: number, done?: () => void) => {
      const from = cam.target.clone();
      const z0 = cam.zoom;
      tween(0, 1, ms, (v) => {
        cam.target.lerpVectors(from, target, v);
        cam.zoom = z0 + (zoom - z0) * v;
      }, easeInOut, done);
    };
    const look = (direction: Vector3, ms: number) => {
      const start = cam.dir.clone();
      tween(0, 1, ms, (t) => cam.dir.lerpVectors(start, direction, t).normalize());
    };
    const moveCard = (y: number, rx: number, rz: number, ms: number) => {
      if (!rig) return;
      const c = rig.card;
      tween(c.position.y, y, ms, (v) => (c.position.y = v));
      tween(c.rotation.x, rx, ms, (v) => (c.rotation.x = v));
      tween(c.rotation.z, rz, ms, (v) => (c.rotation.z = v));
    };
    const restore = () => {
      if (!rig) return;
      tweens.length = 0;
      velocity.set(0, 0);
      drag = null;
      inspect = false;
      setInspecting(false);
      host.dataset.mode = "desk";
      rig.lanyard.visible = true;
      look(HOME_DIR, 620);
      moveCard(cardHome.y, cardHome.rx, cardHome.rz, 620);
      focusCamera(TARGET, 1, 620, () => {
        renderer.shadowMap.needsUpdate = true;
        requestRender();
      });
    };
    const pressKeys = () => {
      if (!rig) return;
      const k = rig.keys;
      const y0 = k.position.y;
      tween(0, 1, 140, (v) => (k.position.y = y0 - 0.0012 * Math.sin(v * Math.PI)), easeInOut, () => (k.position.y = y0));
    };
    actions.current = {
      monitor: () => {
        if (!rig || inspect || pixels || host.dataset.mode === "computer") return;
        host.dataset.mode = "computer";
        const s = rig.screen.getWorldPosition(new Vector3());
        look(new Vector3(0.08, 0.12, 1).normalize(), 950);
        focusCamera(s, 4.2, 950, () => {
          const about = document.getElementById("about")!;
          if (reducedMotion) about.scrollIntoView({ behavior: "instant" });
          else scrollToTarget(about);
        });
      },
      card: () => {
        if (!rig || inspect || pixels) return;
        tweens.length = 0;
        inspect = true;
        setInspecting(true);
        host.dataset.mode = "id-inspect";
        rig.lanyard.visible = false;
        const target = rig.card.getWorldPosition(new Vector3());
        target.y = 0.95;
        focusCamera(target, 7.5, 750);
        look(new Vector3(0.05, 0.62, 1).normalize(), 750);
        moveCard(0.95, 1.05, 0.1, 750);
      },
      closeCard: restore,
      keyboard: pressKeys,
      chair: () => {
        if (!rig) return;
        const c = rig.chair;
        const r0 = c.rotation.y;
        chairSide = -chairSide;
        tween(r0, r0 + chairSide * 0.5, 900, (v) => (c.rotation.y = v), easeOutBack, () => {
          renderer.shadowMap.needsUpdate = true;
          requestRender();
        });
      },
    };

    const openComputer = () => {
      if (inspect) restore();
      if (pixels || !visible) scrollToTarget("#about");
      else actions.current.monitor();
    };
    window.addEventListener("desktop-open", openComputer);
    window.addEventListener("desktop-return", restore);
    let hoverFrame = 0;
    const onMove = (event: PointerEvent) => {
      if (drag && rig) {
        const { x, z } = rig.card.rotation;
        rig.card.rotation.z = drag.rz + (event.clientX - drag.x) * 0.012;
        rig.card.rotation.x = drag.rx + (event.clientY - drag.y) * 0.008;
        if (!reducedMotion) velocity.set(rig.card.rotation.z - z, rig.card.rotation.x - x).clampLength(0, 0.12);
        requestRender();
        return;
      }
      if (hoverFrame) return;
      hoverFrame = requestAnimationFrame(() => {
        hoverFrame = 0;
        const hit = pick(event);
        canvas.style.cursor = hit ? "pointer" : "default";
        overlayRef.current?.querySelectorAll("[data-label]").forEach((el) => {
          el.toggleAttribute("data-hot", el.getAttribute("data-label") === hit);
        });
      });
    };
    const onDown = (event: PointerEvent) => {
      if (pixels || host.dataset.mode === "computer" || !rig) return;
      if (inspect) {
        velocity.set(0, 0);
        drag = { x: event.clientX, y: event.clientY, rz: rig.card.rotation.z, rx: rig.card.rotation.x };
        canvas.setPointerCapture(event.pointerId);
        return;
      }
      const hit = pick(event);
      if (hit) actions.current[hit]?.();
    };
    const onUp = () => {
      drag = null;
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && inspect) {
        actions.current.closeCard();
        return;
      }
      const target = event.target as HTMLElement | null;
      if (!visible || target?.closest("input, textarea, [contenteditable]")) return;
      if (event.key.length === 1) pressKeys();
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    window.addEventListener("keydown", onKey);

    let blinkOn = true;
    const cursorBlink = reducedMotion
      ? 0
      : window.setInterval(() => {
          if (!visible || inspect || pixels || !rig || typed < TYPED_END) return;
          blinkOn = !blinkOn;
          term.draw(typed, blinkOn);
          requestRender();
        }, 530);

    const onIntroSettled = () => {
      waiting = false;
      requestRender();
    };
    window.addEventListener("portfolio-intro-settled", onIntroSettled);
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible && host.dataset.mode === "computer") restore();
      if (visible) requestRender();
    });
    viewport.observe(host);
    placeCamera();
    resize();

    if (import.meta.env.DEV) {
      (window as Window & { __workstation?: unknown }).__workstation = {
        measure() {
          placeCamera();
          renderer.render(scene, camera);
          return {
            calls: renderer.info.render.calls,
            triangles: renderer.info.render.triangles,
            geometries: renderer.info.memory.geometries,
            textures: renderer.info.memory.textures,
            dpr,
          };
        },
        state: () => ({ pixels: !!pixels, waiting, loaded: !!rig }),
      };
    }

    return () => {
      disposed = true;
      window.removeEventListener("desktop-open", openComputer);
      window.removeEventListener("desktop-return", restore);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(hoverFrame);
      window.clearInterval(cursorBlink);
      window.removeEventListener("portfolio-intro-settled", onIntroSettled);
      window.removeEventListener("keydown", onKey);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      resizeObserver.disconnect();
      viewport.disconnect();
      if (rig)
        rig.root.traverse((o) => {
          const m = o as Mesh;
          if (!m.isMesh) return;
          m.geometry.dispose();
          (Array.isArray(m.material) ? m.material : [m.material]).forEach((mt) => mt.dispose());
        });
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      canvas.remove();
    };
  }, []);

  const run = useCallback((id: string) => actions.current[id]?.(), []);

  if (status === "failed")
    return (
      <div className="workstation" data-status="failed">
        <img className="workstation-poster" src={POSTER_URL} alt="" />
      </div>
    );

  return (
    <div ref={hostRef} className="workstation" data-swarm-exclude="" data-status={status}>
      {/* Cycles still from the same camera: instant first paint, hidden once the model is live. */}
      <img className="workstation-poster" src={POSTER_URL} alt="" decoding="async" />
      <div ref={overlayRef} className="workstation-overlay">
        <svg aria-hidden="true" style={{ visibility: inspecting ? "hidden" : "visible" }}>
          {LABELS.map(({ id }) => (
            <g key={id} className="ws-leader">
              <line
                ref={(el) => {
                  lineRefs.current[id] = el;
                }}
                pathLength={1}
              />
              <circle
                ref={(el) => {
                  dotRefs.current[id] = el;
                }}
                r={3}
              />
            </g>
          ))}
        </svg>
        {!inspecting &&
          LABELS.map(({ id, text }) => (
            <button
              key={id}
              type="button"
              data-label={id}
              ref={(el) => {
                labelRefs.current[id] = el;
              }}
              className="ws-label"
              onClick={() => run(id)}
            >
              {text}
            </button>
          ))}
        {inspecting && (
          <div className="ws-inspect">
            <button type="button" className="ws-label ws-close" onClick={() => run("closeCard")}>
              <span aria-hidden="true">×</span> Close
            </button>
            <p>Drag to rotate · Esc to close</p>
          </div>
        )}
      </div>
    </div>
  );
}
