import { useCallback, useEffect, useRef, useState } from "react";
import {
  ACESFilmicToneMapping,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DirectionalLight,
  EdgesGeometry,
  Group,
  HemisphereLight,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  OrthographicCamera,
  PCFShadowMap,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Points,
  PointsMaterial,
  Raycaster,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,

  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { scrollToTarget } from "@/lib/scroll/lenis";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";
import { buildWorkstation, DESK, type Workstation } from "./models";

// The workstation level. One WebGL canvas, an orthographic isometric camera,
// on-demand rendering, and a cursor swarm that assembles the desk.

const APPLE_MUSIC_URL = "https://music.apple.com/in/playlist/chaitu101/pl.u-AkAm81pUx87R2zE";
const SWARM_MS = 1450;
const CONSTRUCTION_MS = 640;
const SAMPLES_PER_MESH = 12;
const CURSOR_COLORS = [0x7cf0c6, 0xff9a52, 0xff6fa8, 0xa98bff];
const TARGET = new Vector3(0, 0.546, 0.25);
// Half-extents the camera must always show: the desk, chair and island rim.
const FIT_HALF_WIDTH = 1.43;
const FIT_HALF_HEIGHT = 1.04;

/** Camera presets: front right (default), front left, high three-quarter. */
const ANGLES = [
  new Vector3(0.94, 0.9, 1.1),
  new Vector3(-1.05, 0.9, 1),
  new Vector3(0.35, 1.55, 1),
];

type LabelId = "monitor" | "card" | "lamp" | "headphones" | "keyboard" | "chair";
const LABELS: { id: LabelId; text: string; dx: number; dy: number }[] = [
  { id: "monitor", text: "Open computer", dx: 108, dy: -109 },
  { id: "card", text: "Inspect ID", dx: 116, dy: 87 },
];

type IntroWindow = Window & { __portfolioIntroSettled?: boolean };
type Tween = { from: number; to: number; start: number; ms: number; set: (v: number) => void; ease: (t: number) => number; done?: () => void };

const easeInOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const easeOutBack = (u: number) => 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2);

function cursorSprite() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.translate(18, 8);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 40);
    ctx.lineTo(10, 30);
    ctx.lineTo(18, 46);
    ctx.lineTo(24, 43);
    ctx.lineTo(16, 28);
    ctx.lineTo(30, 28);
    ctx.closePath();
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0,0,0,0.85)";
    ctx.stroke();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function gridMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {},
    vertexShader: /* glsl */ `
      varying vec2 vXZ;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vXZ = w.xz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vXZ;
      void main() {
        vec2 p = vXZ - vec2(0., .25);
        vec2 grid = abs(fract(p * 4. + .5) - .5) / fwidth(p * 4.);
        float line = 1. - smoothstep(.0, 1., min(grid.x, grid.y));
        vec2 edge = abs(abs(p) - vec2(1.0, .96));
        float tick = (1. - smoothstep(.002, .006, min(edge.x, edge.y))) *
                     (1. - smoothstep(.07, .13, max(edge.x, edge.y)));
        float fade = 1. - smoothstep(.84, 1.65, length(p));
        gl_FragColor = vec4(.52, .9, .83, (line * .075 + tick * .78) * fade);
      }`,
  });
}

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
    let dpr = Math.min(2, window.devicePixelRatio);
    renderer.setPixelRatio(dpr);
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    const scene = new Scene();
    const pmrem = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envRT = pmrem.fromScene(room, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.31;
    room.dispose();
    pmrem.dispose();

    const ws: Workstation = buildWorkstation();
    scene.add(ws.root);
    const extra: { dispose: () => void }[] = [envRT];

    // Stepped plinth, with a narrow brushed metal reveal between the slabs.
    const slab = (w: number, d: number, y: number, h: number, color: number) => {
      const geometry = new RoundedBoxGeometry(w, h, d, 2, Math.min(h / 3, .012));
      const material = new MeshStandardMaterial({ color, roughness: 0.68 });
      const mesh = new Mesh(geometry, material);
      mesh.position.set(0, y, 0.25);
      mesh.receiveShadow = true;
      scene.add(mesh);
      extra.push(geometry, material);
    };
    slab(1.86, 1.76, -0.032, 0.064, 0x151c20);
    slab(1.84, 1.74, -0.068, 0.008, 0x445854);
    slab(1.8, 1.7, -0.093, 0.042, 0x131c23);
    const gridGeo = new PlaneGeometry(10, 10);
    gridGeo.rotateX(-Math.PI / 2);
    const gridMat = gridMaterial();
    const grid = new Mesh(gridGeo, gridMat);
    grid.position.y = -0.12;
    scene.add(grid);
    extra.push(gridGeo, gridMat);

    // Lights: cool key with a static shadow, low sky fill, rim, the lamp's warm
    // pool (from the model) and a faint glow from the screen.
    scene.add(new HemisphereLight(0xc6e1ec, 0x574231, 0.48));
    const key = new DirectionalLight(0xe1f3ff, 1.35);
    key.position.set(2.2, 3.4, 1.7);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5, near: 0.5, far: 8 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.003;
    key.shadow.radius = 4;
    key.shadow.intensity = 0.85;
    scene.add(key);
    const rim = new DirectionalLight(0xffd3ac, 0.72);
    rim.position.set(-2.5, 2, -2.5);
    scene.add(rim);
    const glow = new PointLight(0x6cfbd1, 0.042, 0.9, 2);
    glow.position.set(0, DESK.H + 0.21, -0.077);
    scene.add(glow);
    const lampFill = new PointLight(0xffaf64, 0.028, 0.8);
    lampFill.position.set(-0.61, 1.23, -0.28);
    scene.add(lampFill);

    // Camera: orthographic, looking along an isometric direction.
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0.05, 40);
    const cam = { target: TARGET.clone(), dir: ANGLES[0].clone().normalize(), zoom: 1 };
    const composer = new EffectComposer(renderer);
    const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.095, 0.26, 1.25);
    const output = new OutputPass();
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(bloom);
    composer.addPass(output);
    extra.push(composer, bloom, output);
    const placeCamera = () => {
      camera.position.copy(cam.target).addScaledVector(cam.dir, 10);
      camera.lookAt(cam.target);
      camera.zoom = cam.zoom;
      camera.updateProjectionMatrix();
    };

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // --- Construction edges: mint outlines that fade once the desk is solid --
    const edgeMat = new LineBasicMaterial({ color: 0x7cf0c6, transparent: true, opacity: 0, toneMapped: false });
    const construction = new Group();
    ws.solids.updateMatrixWorld(true);
    ws.solids.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh || m.parent === ws.card || m === ws.lanyard || (o as InstancedMesh).isInstancedMesh) return;
      const g = m.geometry as BufferGeometry;
      if (!g.attributes.position || g.attributes.position.count > 4000) return;
      const e = new LineSegments(new EdgesGeometry(g, 30), edgeMat);
      e.matrixAutoUpdate = false;
      e.matrix.copy(m.matrixWorld);
      construction.add(e);
    });
    construction.visible = false;
    scene.add(construction);
    extra.push(edgeMat);

    // --- Cursor swarm --------------------------------------------------------
    let swarm: { points: Points; from: Float32Array; to: Float32Array; delay: Float32Array; start: number } | null = null;
    const buildSwarm = () => {
      const to: number[] = [];
      const p = new Vector3();
      ws.solids.traverse((o) => {
        const m = o as Mesh;
        if (!m.isMesh || (o as InstancedMesh).isInstancedMesh || !m.visible) return;
        const g = m.geometry as BufferGeometry;
        if (!g.index && g.attributes.position.count < 3) return;
        const sampler = new MeshSurfaceSampler(m).build();
        for (let i = 0; i < SAMPLES_PER_MESH; i++) {
          sampler.sample(p);
          p.applyMatrix4(m.matrixWorld);
          to.push(p.x, p.y, p.z);
        }
      });
      const count = to.length / 3;
      const from = new Float32Array(count * 3);
      const delay = new Float32Array(count);
      const colors = new Float32Array(count * 3);
      const c = new Vector3();
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 1.6 + Math.random() * 1.4;
        from[i * 3] = Math.cos(a) * r;
        from[i * 3 + 1] = 0.2 + Math.random() * 1.6;
        from[i * 3 + 2] = Math.sin(a) * r;
        delay[i] = Math.random() * 0.4;
        const hex = CURSOR_COLORS[i % CURSOR_COLORS.length];
        c.set(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
        colors.set([c.x, c.y, c.z], i * 3);
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new BufferAttribute(from.slice(), 3));
      geometry.setAttribute("color", new BufferAttribute(colors, 3));
      const sprite = cursorSprite();
      const material = new PointsMaterial({
        size: 13,
        sizeAttenuation: false,
        map: sprite,
        vertexColors: true,
        transparent: true,
        alphaTest: 0.4,
        depthWrite: false,
        toneMapped: false,
      });
      const points = new Points(geometry, material);
      points.frustumCulled = false;
      scene.add(points);
      extra.push(geometry, material, sprite);
      ws.solids.visible = false;
      return { points, from, to: new Float32Array(to), delay, start: -1 };
    };

    const introPlaying =
      !!document.querySelector("[data-swarm-loader]") && !(window as IntroWindow).__portfolioIntroSettled;
    let waiting = introPlaying;
    let constructionStart = -1;
    if (!reducedMotion && !location.hash) swarm = buildSwarm();
    else setStatus("ready");

    // --- Tweens and on-demand frames -----------------------------------------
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
    const updateOverlay = () => {
      if (inspect) return;
      const w = host.clientWidth;
      const h = host.clientHeight;
      for (const { id, dx, dy } of LABELS) {
        const label = labelRefs.current[id];
        const line = lineRefs.current[id];
        const dot = dotRefs.current[id];
        if (!label || !line || !dot) continue;
        projected.copy(ws.anchors[id]).project(camera);
        const x = ((projected.x + 1) / 2) * w;
        const y = ((1 - projected.y) / 2) * h;
        const offset = dx < 0 ? label.offsetWidth : 0;
        const lx = Math.min(w - 4 - label.offsetWidth + offset, Math.max(4 + offset, x + dx));
        const ly = Math.min(h - 8, Math.max(8, y + dy));
        label.style.transform = `translate(${lx}px, ${ly}px) translate(${dx < 0 ? "-100%" : "0"}, -50%)`;
        line.setAttribute("x1", String(x));
        line.setAttribute("y1", String(y));
        line.setAttribute("x2", String(lx));
        line.setAttribute("y2", String(ly));
        dot.setAttribute("cx", String(x));
        dot.setAttribute("cy", String(y));
      }
    };

    const stepKeys = () => {
      let active = false;
      const m = ws.keyboard.mesh;
      ws.keyboard.keys.forEach((k, i) => {
        if (k.press <= 0) return;
        active = true;
        k.press = Math.max(0, k.press - 0.08);
        const mat = ws.keyboard.base[i].clone();
        mat.elements[13] -= 0.004 * Math.sin(k.press * Math.PI * 0.5);
        m.setMatrixAt(i, mat);
        if (k.press === 0) m.setMatrixAt(i, ws.keyboard.base[i]);
      });
      if (active) m.instanceMatrix.needsUpdate = true;
      return active;
    };

    // The card and fabric can move independently of the CAD assembly.
    ws.root.attach(ws.card);

    ws.card.visible = ws.lanyard.visible = !swarm;
    const stepSwarm = (time: number) => {
      if (!swarm || waiting) return false;
      if (swarm.start < 0) {
        swarm.start = time;
        setStatus("assembling");
      }
      const t = Math.min(1, (time - swarm.start) / SWARM_MS);
      const attr = swarm.points.geometry.getAttribute("position") as BufferAttribute;
      const out = attr.array as Float32Array;
      for (let i = 0; i < swarm.delay.length; i++) {
        const u = Math.min(1, Math.max(0, (t - swarm.delay[i]) / 0.6));
        const e = easeInOut(u);
        const j = i * 3;
        out[j] = swarm.from[j] + (swarm.to[j] - swarm.from[j]) * e;
        out[j + 1] = swarm.from[j + 1] + (swarm.to[j + 1] - swarm.from[j + 1]) * e + Math.sin(Math.PI * e) * 0.22;
        out[j + 2] = swarm.from[j + 2] + (swarm.to[j + 2] - swarm.from[j + 2]) * e;
      }
      attr.needsUpdate = true;
      if (t < 1) return true;
      scene.remove(swarm.points);
      swarm = null;
      ws.solids.visible = ws.card.visible = ws.lanyard.visible = true;
      renderer.shadowMap.needsUpdate = true;
      construction.visible = true;
      constructionStart = time;
      return true;
    };

    const stepConstruction = (time: number) => {
      if (constructionStart < 0) return false;
      const t = Math.min(1, (time - constructionStart) / CONSTRUCTION_MS);
      edgeMat.opacity = 0.75 * (1 - t);
      if (t < 1) return true;
      construction.visible = false;
      constructionStart = -1;
      setStatus("ready");
      return false;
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
      if (inspect && !drag && velocity.lengthSq() > 0.000001) {
        ws.card.rotation.y += velocity.x;
        ws.card.rotation.x += velocity.y;
        velocity.multiplyScalar(0.91);
        return true;
      }
      return tweens.length > 0;
    };

    const tick = (time: number) => {
      frame = 0;
      if (!visible) return;
      let moving = stepSwarm(time);
      moving = stepConstruction(time) || moving;
      moving = stepTweens(time) || moving;
      moving = stepKeys() || moving;
      placeCamera();
      composer.render();
      updateOverlay();

      // Adaptive pixel ratio: step down when sustained frames run long.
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
      composer.setPixelRatio(Math.min(1.5, dpr));
      composer.setSize(w, h);
      const aspect = w / h;
      const half = Math.max(FIT_HALF_HEIGHT, FIT_HALF_WIDTH / aspect);
      camera.top = half;
      camera.bottom = -half;
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.updateProjectionMatrix();
      requestRender();
    }

    // --- Interaction -----------------------------------------------------------
    const raycaster = new Raycaster();
    const pointer = new Vector2();
    const hitTargets: { id: LabelId; objects: Object3D[] }[] = [
      { id: "monitor", objects: [ws.screen] },
      { id: "card", objects: [ws.card] },
      { id: "keyboard", objects: [ws.keyboard.mesh] },
      { id: "chair", objects: [ws.chair] },
      { id: "lamp", objects: ws.lamp.parts },
      { id: "headphones", objects: [ws.headphones] },
    ];
    const pick = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      let best: { id: LabelId; distance: number; instanceId?: number } | null = null;
      for (const t of hitTargets) {
        const hit = raycaster.intersectObjects(t.objects, true)[0];
        if (hit && (!best || hit.distance < best.distance)) best = { id: t.id, distance: hit.distance, instanceId: hit.instanceId };
      }
      return best;
    };

    let inspect = false;
    let chairSide = 1;
    let lamp = true;
    const cardHome = { y: ws.card.position.y, rx: ws.card.rotation.x, ry: ws.card.rotation.y };
    let drag: { x: number; y: number; ry: number; rx: number } | null = null;

    const focusCamera = (target: Vector3, zoom: number, ms: number, done?: () => void) => {
      const from = cam.target.clone();
      const z0 = cam.zoom;
      tween(0, 1, ms, (v) => {
        cam.target.lerpVectors(from, target, v);
        cam.zoom = z0 + (zoom - z0) * v;
      }, easeInOut, done);
    };

    const pressKey = (i: number) => {
      const k = ws.keyboard.keys[i];
      if (k) {
        k.press = 1;
        requestRender();
      }
    };

    const homeDir = cam.dir.clone();
    const look = (direction: Vector3, ms: number) => {
      const start = cam.dir.clone();
      tween(0, 1, ms, (t) => cam.dir.lerpVectors(start, direction, t).normalize());
    };
    const moveBadge = (height: number, rx: number, ry: number, duration: number) => {
      tween(ws.card.position.y, height, duration, (v) => (ws.card.position.y = v));
      tween(ws.card.rotation.x, rx, duration, (v) => (ws.card.rotation.x = v));
      tween(ws.card.rotation.y, ry, duration, (v) => (ws.card.rotation.y = v));
    };
    const restore = () => {
      tweens.length = 0;
      velocity.set(0, 0);
      drag = null;
      inspect = false;
      glow.visible = ws.lamp.light.visible = lampFill.visible = true;
      bloom.enabled = true;
      setInspecting(false);
      host.dataset.mode = "desk";
      look(homeDir, 620);
      moveBadge(cardHome.y, cardHome.rx, cardHome.ry, 620);
      focusCamera(TARGET, 1, 620, () => {
        construction.visible = false;
        ws.solids.visible = true;
        renderer.shadowMap.needsUpdate = true;
        requestRender();
      });
    };
    actions.current = {
      monitor: () => {
        if (inspect || swarm || host.dataset.mode === "computer") return;
        host.dataset.mode = "computer";
        const screenWorld = ws.screen.getWorldPosition(new Vector3());
        look(new Vector3(0.13, 0.245, 1).normalize(), 950);
        focusCamera(screenWorld, 4.45, 950, () => {
          const about = document.getElementById("about")!;
          if (reducedMotion) about.scrollIntoView({ behavior: "instant" });
          else scrollToTarget(about);
        });
      },
      card: () => {
        if (inspect || swarm) return;
        tweens.length = 0;
        inspect = true;
        glow.visible = ws.lamp.light.visible = lampFill.visible = false;
        bloom.enabled = false;
        setInspecting(true);
        host.dataset.mode = "id-inspect";
        constructionStart = -1;
        construction.visible = true;
        edgeMat.color.set(0xe9faf7);
        edgeMat.opacity = 0.16;
        ws.solids.visible = false;
        renderer.shadowMap.needsUpdate = true;
        const target = ws.card.position.clone();
        target.y = 1.04;
        focusCamera(target, 9.4, 750);
        look(new Vector3(0, 0.5, 1).normalize(), 750);
        moveBadge(target.y, 1.08, -0.08, 750);
      },
      closeCard: restore,
      keyboard: () => pressKey(Math.floor(Math.random() * ws.keyboard.keys.length)),
      chair: () => {
        const r0 = ws.chair.rotation.y;
        chairSide = -chairSide;
        tween(r0, r0 + chairSide * 0.45, 900, (v) => (ws.chair.rotation.y = v), easeOutBack, () => {
          renderer.shadowMap.needsUpdate = true;
          requestRender();
        });
      },
      lamp: () => {
        lamp = !lamp;

        const i0 = ws.lamp.light.intensity;
        const e0 = ws.lamp.bulb.emissiveIntensity;
        tween(0, 1, 260, (v) => {
          ws.lamp.light.intensity = i0 + ((lamp ? 0.19 : 0) - i0) * v;
          ws.lamp.bulb.emissiveIntensity = e0 + ((lamp ? 2.2 : 0.02) - e0) * v;
        });
      },
      headphones: () => {
        window.open(APPLE_MUSIC_URL, "_blank", "noopener,noreferrer");
      },
    };

    const openComputer = () => {
      if (inspect) restore();
      if (swarm || !visible) scrollToTarget("#about");
      else actions.current.monitor();
    };
    window.addEventListener("desktop-open", openComputer);
    window.addEventListener("desktop-return", restore);
    let hoverFrame = 0;
    const onMove = (event: PointerEvent) => {
      if (drag) {
        const { x, y } = ws.card.rotation;
        ws.card.rotation.y = drag.ry + (event.clientX - drag.x) * 0.012;
        ws.card.rotation.x = drag.rx + (event.clientY - drag.y) * 0.008;
        if (!reducedMotion) velocity.set(ws.card.rotation.y - y, ws.card.rotation.x - x).clampLength(0, 0.12);
        requestRender();
        return;
      }
      if (hoverFrame) return;
      hoverFrame = requestAnimationFrame(() => {
        hoverFrame = 0;
        const hit = pick(event);
        canvas.style.cursor = hit ? "pointer" : "default";
        overlayRef.current?.querySelectorAll("[data-label]").forEach((el) => {
          el.toggleAttribute("data-hot", el.getAttribute("data-label") === hit?.id);
        });
      });
    };
    const onDown = (event: PointerEvent) => {
      if (swarm || host.dataset.mode === "computer") return;
      if (inspect) {
        velocity.set(0, 0);
        drag = { x: event.clientX, y: event.clientY, ry: ws.card.rotation.y, rx: ws.card.rotation.x };
        canvas.setPointerCapture(event.pointerId);
        return;
      }
      const hit = pick(event);
      if (!hit) return;
      if (hit.id === "keyboard" && hit.instanceId !== undefined) pressKey(hit.instanceId);
      else actions.current[hit.id]?.();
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
      if (event.key.length !== 1 && event.key !== "Enter" && event.key !== "Backspace") return;
      let hash = 0;
      for (const ch of event.code) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
      pressKey(hash % ws.keyboard.keys.length);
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
          if (!visible || inspect || swarm) return;
          blinkOn = !blinkOn;
          ws.terminal.draw(blinkOn);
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

    // Dev-only hooks for review: camera angles and measurements.
    if (import.meta.env.DEV) {
      (window as Window & { __workstation?: unknown }).__workstation = {
        setAngle(i: number) {
          cam.dir.copy(ANGLES[i % ANGLES.length]).normalize();
          cam.target.copy(TARGET);
          cam.zoom = 1;
          renderer.shadowMap.needsUpdate = true;
          requestRender();
        },
        measure() {
          placeCamera();
          renderer.render(scene, camera);
          const info = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, points: renderer.info.render.points, lines: renderer.info.render.lines, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs?.length ?? 0 };
          const gl = renderer.getContext();
          const N = 120;
          const t0 = performance.now();
          for (let i = 0; i < N; i++) renderer.render(scene, camera);
          gl.finish();
          const msPerFrame = (performance.now() - t0) / N;
          let texBytes = 0;
          const seen = new Set<unknown>();
          scene.traverse((o) => {
            const mat = (o as Mesh).material as Record<string, unknown> | undefined;
            if (!mat) return;
            for (const v of Object.values(mat)) {
              const tex = v as { isTexture?: boolean; image?: { width?: number; height?: number } };
              if (tex?.isTexture && tex.image?.width && !seen.has(tex)) {
                seen.add(tex);
                texBytes += tex.image.width * (tex.image.height ?? 1) * 4 * 1.33;
              }
            }
          });
          return { ...info, cpuGpuMsPerFrame: +msPerFrame.toFixed(2), pixelRatio: dpr, canvas: `${canvas.width}x${canvas.height}`, textureMB: +(texBytes / 1048576).toFixed(1) };
        },
        state: () => ({ swarm: !!swarm, waiting, solids: ws.solids.visible }),
      };
    }

    return () => {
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
      construction.traverse((o) => (o as LineSegments).geometry?.dispose());
      ws.disposables.forEach((d) => d.dispose());
      extra.forEach((d) => d.dispose());
      renderer.dispose();
      canvas.remove();
    };
  }, []);

  const run = useCallback((id: string) => actions.current[id]?.(), []);

  if (status === "failed") return <a className="desk-fallback" href="#about">Open portfolio ↗</a>;

  return (
    <div ref={hostRef} className="workstation" data-swarm-exclude="" data-status={status}>
      <div ref={overlayRef} className="workstation-overlay">
        <svg aria-hidden="true" style={{ visibility: inspecting ? "hidden" : "visible" }}>
          <defs>
            <marker id="desk-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto">
              <path d="M0 1 7 4 0 7" fill="none" stroke="#99e6d3" />
            </marker>
          </defs>
          {LABELS.map(({ id }) => (
            <g key={id} className="ws-leader">
              <line markerEnd="url(#desk-arrow)" ref={(el) => {
                  lineRefs.current[id] = el;
                }} pathLength={1} />
              <circle ref={(el) => {
                  dotRefs.current[id] = el;
                }} r={3} />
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
            <p><svg viewBox="0 0 34 14" aria-hidden="true"><path d="M2 7H32M7 2 2 7 7 12M27 2 32 7 27 12" fill="none" stroke="currentColor"/></svg> Drag to rotate · Esc to close</p>
          </div>
        )}
      </div>
    </div>
  );
}
