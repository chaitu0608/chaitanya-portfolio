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
  Plane,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  SpotLight,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { scrollToTarget } from "@/lib/scroll/lenis";

// The hero workstation. The model is built in Blender
// (assets/blender/scripts/build_desk.py) and exported as one GLB; this stage
// lights it, paints the live screen and ID card and
// handles the desk's interactions. A Cycles still from the same camera shows
// until the model is live.

const MODEL_URL = "/studio/desk/desk.glb";
const POSTER_URL = "/studio/desk/desk-poster.webp";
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

/** Terminal on the monitor: types `whoami`, answers, then blinks. */
// What the monitor types: each command appears key by key, its output lands
// at once, like a real shell. Colours match the room: coral, cobalt, butter.
const SESSION: { cmd: string; out: { text: string; tone?: "dim" | "hi" | "warm" }[] }[] = [
  { cmd: "whoami", out: [{ text: "chaitanya dhamdhere", tone: "hi" }] },
  { cmd: "cat motto.txt", out: [{ text: "AI for the problem first," }, { text: "the code second.", tone: "warm" }] },
  { cmd: "ls ~/now", out: [{ text: "verifyr/  shieldeye/  spendsense/  mangoes.csv", tone: "dim" }] },
];
const PAUSE = 6; // keystrokes of thinking time after each output
const TYPED_END = SESSION.reduce((n, s) => n + s.cmd.length + PAUSE, 0);

function terminal() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 600;
  const ctx = c.getContext("2d")!;
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  const MONO = "'JetBrains Mono', ui-monospace, monospace";
  const C = { bg: "#0c0c0f", bar: "#16161a", text: "#ece6da", dim: "#7f7a72", coral: "#ff5b3a", cobalt: "#7d8dff", butter: "#ffc94d" };
  const draw = (typed: number, blink: boolean) => {
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, c.width, c.height);
    // Window bar: traffic lights in the room's colours, and the session title.
    ctx.fillStyle = C.bar;
    ctx.fillRect(0, 0, c.width, 54);
    [C.coral, C.butter, C.cobalt].forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(36 + i * 30, 27, 9, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.font = `500 22px ${MONO}`;
    ctx.fillStyle = C.dim;
    ctx.textAlign = "center";
    ctx.fillText("chaitanya@kjsce — ~/portfolio — zsh", c.width / 2, 34);
    ctx.textAlign = "left";
    // Session
    let y = 112;
    let left = typed;
    let cx = 0;
    let cy = y;
    const LINE = 46;
    for (const step of SESSION) {
      // prompt: arrow, path, branch
      ctx.font = `700 30px ${MONO}`;
      ctx.fillStyle = C.coral;
      ctx.fillText("❯", 48, y);
      ctx.font = `500 30px ${MONO}`;
      ctx.fillStyle = C.cobalt;
      ctx.fillText("~/portfolio", 84, y);
      ctx.fillStyle = C.butter;
      ctx.fillText("main", 300, y);
      const shown = step.cmd.slice(0, Math.max(0, left));
      ctx.fillStyle = C.text;
      ctx.fillText(shown, 396, y);
      cx = 396 + ctx.measureText(shown).width + 4;
      cy = y;
      if (left < step.cmd.length) break;
      left -= step.cmd.length;
      for (const line of step.out) {
        y += LINE;
        ctx.font = line.tone === "hi" ? `700 34px ${MONO}` : `400 30px ${MONO}`;
        ctx.fillStyle = line.tone === "dim" ? C.dim : line.tone === "warm" ? C.coral : C.text;
        ctx.fillText(line.text, 48, y);
      }
      y += LINE + 14;
      left -= PAUSE;
      if (left < 0) {
        cx = 48;
        cy = y;
        break;
      }
      cx = 48;
      cy = y;
    }
    if (typed >= TYPED_END) {
      ctx.font = `700 30px ${MONO}`;
      ctx.fillStyle = C.coral;
      ctx.fillText("❯", 48, y);
      cx = 84;
      cy = y;
    }
    if (blink) {
      ctx.fillStyle = C.text;
      ctx.fillRect(cx, cy - 28, 16, 34);
    }
    // Status line
    ctx.fillStyle = C.coral;
    ctx.fillRect(0, c.height - 40, 128, 40);
    ctx.fillStyle = "#1a0700";
    ctx.font = `700 20px ${MONO}`;
    ctx.fillText("NORMAL", 24, c.height - 13);
    ctx.fillStyle = C.bar;
    ctx.fillRect(128, c.height - 40, c.width - 128, 40);
    ctx.fillStyle = C.dim;
    ctx.font = `400 20px ${MONO}`;
    ctx.fillText("utf-8  ·  mumbai  ·  open to work", 150, c.height - 13);
    ctx.textAlign = "right";
    ctx.fillStyle = C.butter;
    ctx.fillText("● online", c.width - 24, c.height - 13);
    ctx.textAlign = "left";
    tex.needsUpdate = true;
  };
  return { tex, draw };
}

/** Front face of the ID card. The photo is a marked placeholder until /studio/desk/id-photo.jpg exists. */
/** The idea sketch on the sheet beside the keyboard, in pen. */
function sketchFace() {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 540;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f1ece0";
  g.fillRect(0, 0, c.width, c.height);
  // Faint ruled lines.
  g.strokeStyle = "rgba(91,114,255,0.16)";
  g.lineWidth = 2;
  for (let y = 70; y < c.height; y += 36) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(c.width, y);
    g.stroke();
  }
  const hand = "'Bradley Hand', 'Segoe Print', 'Comic Sans MS', cursive";
  g.fillStyle = g.strokeStyle = "#1c2a6b";
  g.lineWidth = 3.5;
  g.lineCap = g.lineJoin = "round";
  g.font = `700 50px ${hand}`;
  g.fillText("Hack idea?", 40, 74);
  const boxAt = (x: number, y: number, w: number, label: string) => {
    g.beginPath();
    g.roundRect(x, y, w, 62, 16);
    g.stroke();
    g.font = `600 32px ${hand}`;
    g.fillText(label, x + 18, y + 42);
  };
  const arrow = (x1: number, y1: number, x2: number, y2: number) => {
    g.beginPath();
    g.moveTo(x1, y1);
    g.quadraticCurveTo((x1 + x2) / 2, y1 - 18, x2, y2);
    g.stroke();
    const a = Math.atan2(y2 - y1, x2 - x1);
    g.beginPath();
    g.moveTo(x2, y2);
    g.lineTo(x2 - 16 * Math.cos(a - 0.5), y2 - 16 * Math.sin(a - 0.5));
    g.moveTo(x2, y2);
    g.lineTo(x2 - 16 * Math.cos(a + 0.5), y2 - 16 * Math.sin(a + 0.5));
    g.stroke();
  };
  boxAt(40, 130, 160, "wallet");
  arrow(205, 160, 285, 160);
  boxAt(290, 130, 150, "agent");
  arrow(445, 160, 525, 160);
  g.font = `600 32px ${hand}`;
  g.fillText("onchain?", 532, 172);
  g.fillStyle = "#ff5b3a";
  g.font = `700 34px ${hand}`;
  [["MVP", true], ["demo", true], ["submit !", false]].forEach(([t, done], i) => {
    const y = 290 + i * 62;
    g.strokeStyle = "#1c2a6b";
    g.strokeRect(48, y - 30, 32, 32);
    if (done) {
      g.strokeStyle = "#ff5b3a";
      g.beginPath();
      g.moveTo(52, y - 14);
      g.lineTo(62, y - 2);
      g.lineTo(84, y - 36);
      g.stroke();
    }
    g.fillStyle = "#1c2a6b";
    g.fillText(t as string, 100, y);
  });
  // A little gateway doodle, bottom right.
  g.strokeStyle = "#1c2a6b";
  g.beginPath();
  g.moveTo(520, 470);
  g.lineTo(520, 360);
  g.quadraticCurveTo(600, 300, 680, 360);
  g.lineTo(680, 470);
  g.moveTo(560, 470);
  g.lineTo(560, 390);
  g.quadraticCurveTo(600, 360, 640, 390);
  g.lineTo(640, 470);
  g.moveTo(500, 470);
  g.lineTo(700, 470);
  g.stroke();
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function idFace(photo?: HTMLImageElement) {
  const c = document.createElement("canvas");
  c.width = 704;
  c.height = 448;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f3f3ef";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#1f8f63"; // matches the green lanyard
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
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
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

    const introPlaying = !!document.querySelector("[data-swarm-loader]") && !(window as IntroWindow).__portfolioIntroSettled;
    let waiting = introPlaying;
    let cardHome = { y: 0, rx: 0, rz: 0 };

    new GLTFLoader().load(
      MODEL_URL,
      (gltf) => {
        if (disposed) return;
        const root = gltf.scene;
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
          const glows = ["led_strip", "screen", "lamp_bulb", "bar_led", "power_led", "lamp_inner"].includes(mat.name);
          m.castShadow = !glows && mat.name !== "desk_mat";
          m.receiveShadow = !glows;
          if (mat.name === "chair_mesh") {
            // Woven back: cut the holes rather than blend, so it sorts and shadows correctly.
            mat.transparent = false;
            mat.alphaTest = 0.45;
            mat.side = DoubleSide;
          }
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

        // The sketch: ink drawn live on a plane over the sheet.
        const sheet = root.getObjectByName("sketch_paper") as Mesh | undefined;
        if (sheet) {
          sheet.geometry.computeBoundingBox();
          const sbx = sheet.geometry.boundingBox!;
          const inkMat = new MeshStandardMaterial({ map: sketchFace(), roughness: 0.9 });
          const ink = new Mesh(new PlaneGeometry(sbx.max.x - sbx.min.x, sbx.max.z - sbx.min.z), inkMat);
          ink.rotation.x = -Math.PI / 2;
          ink.position.set((sbx.max.x + sbx.min.x) / 2, sbx.max.y + 0.0003, (sbx.max.z + sbx.min.z) / 2);
          ink.receiveShadow = true;
          sheet.add(ink);
          disposables.push(inkMat.map!, ink.geometry, inkMat);
        }

        scene.add(root);
        root.updateMatrixWorld(true);

        // Warm pools under the task lamp and the monitor light bar. No shadow
        // maps: the key light already casts the scene's one shadow.
        const pool = (name: string, color: number, intensity: number, angle: number, dist: number) => {
          const src = root.getObjectByName(name);
          if (!src) return;
          const at = src.getWorldPosition(new Vector3());
          const light = new SpotLight(color, intensity, dist, angle, 0.75, 1.6);
          light.position.copy(at).add(new Vector3(0, -0.01, 0));
          light.target.position.copy(at).add(new Vector3(0, -1, 0.12));
          scene.add(light, light.target);
        };
        pool("lamp_bulb", 0xffb978, 2.6, 0.8, 0.62);
        pool("light_bar_led", 0xffe2c4, 1.2, 0.9, 0.6);
        rig = { root, screen, card, lanyard: get("lanyard"), chair: get("chair"), keys: get("keyboard_keys"), monitor: get("monitor") };
        cardHome = { y: card.position.y, rx: card.rotation.x, rz: card.rotation.z };
        renderer.shadowMap.needsUpdate = true;

        // The Cycles still underneath crossfades to the live model.
        setStatus("ready");
        host.dataset.model = "on";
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

    let lastType = 0;
    // Typing renders one frame per keystroke (about 18 a second), not 60.
    let typeTimer = 0;
    const stepTerminal = (time: number) => {
      if (!rig || typed >= TYPED_END) return false;
      if (time - lastType > 55) {
        typed++;
        lastType = time;
        term.draw(typed, true);
      }
      window.clearTimeout(typeTimer);
      if (typed < TYPED_END) typeTimer = window.setTimeout(requestRender, 56);
      return false;
    };

    const velocity = new Vector2();
    let lastStep = 0;
    const stepTweens = (time: number) => {
      // Inertia is per 60 Hz frame; scale by real elapsed time so 120 Hz
      // displays spin the card for the same duration.
      const f = lastStep ? Math.min(4, (time - lastStep) / 16.667) : 1;
      lastStep = time;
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
      if (rig && !grab && Math.abs(spinVel) > 0.00002) {
        // spinVel is radians per ms; it decays like friction on a turntable.
        const ms = f * 16.667;
        rig.root.rotation.y += spinVel * ms;
        spinVel *= Math.pow(0.9, f);
        renderer.shadowMap.needsUpdate = true;
        if (Math.abs(spinVel) <= 0.00002) spinVel = 0;
        return true;
      }
      if (inspect && rig && !drag && velocity.lengthSq() > 0.000001) {
        rig.card.rotation.z += velocity.x * f;
        rig.card.rotation.x += velocity.y * f;
        velocity.multiplyScalar(Math.pow(0.91, f));
        return true;
      }
      if (!tweens.length) lastStep = 0;
      return tweens.length > 0;
    };

    const tick = (time: number) => {
      frame = 0;
      if (!visible) return;
      let moving = stepTweens(time);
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
    // Grab: a press that moves more than a few pixels drags instead of clicks.
    // The chair rolls on the floor, the ID card slides on the desk, and empty
    // space spins the whole diorama.
    type Grab = { x: number; y: number; hit: LabelId | null; mode: "none" | "chair" | "card" | "spin"; offset: Vector3; spin0: number; lastX: number; lastT: number };
    let grab: Grab | null = null;
    let spinVel = 0;
    const floor = new Plane(new Vector3(0, 1, 0), 0);
    const hitOn = (event: PointerEvent, plane: Plane) => {
      const rect = canvas.getBoundingClientRect();
      pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      return raycaster.ray.intersectPlane(plane, new Vector3());
    };
    const clamp = (v: number, a: number) => Math.max(-a, Math.min(a, v));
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
        if (!rig || inspect || host.dataset.mode === "computer") return;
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
        if (!rig || inspect) return;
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
      if (!visible) scrollToTarget("#about");
      else actions.current.monitor();
    };
    window.addEventListener("desktop-open", openComputer);
    window.addEventListener("desktop-return", restore);
    let hoverFrame = 0;
    const onMove = (event: PointerEvent) => {
      if (grab && rig && !inspect) {
        const dx = event.clientX - grab.x;
        const dy = event.clientY - grab.y;
        if (grab.mode === "none" && dx * dx + dy * dy > 25 && !reducedMotion) {
          const target = grab.hit === "chair" ? rig.chair : grab.hit === "card" ? rig.card : null;
          if (target) {
            grab.mode = grab.hit as "chair" | "card";
            const y = target.getWorldPosition(new Vector3()).y;
            const p = hitOn(event, new Plane(new Vector3(0, 1, 0), -y));
            if (p) grab.offset.copy(target.position).sub(target.parent!.worldToLocal(p));
          } else {
            grab.mode = "spin";
            grab.spin0 = rig.root.rotation.y;
          }
          canvas.style.cursor = "grabbing";
          host.dataset.grab = grab.mode;
        }
        if (grab.mode === "spin") {
          const now = performance.now();
          rig.root.rotation.y = grab.spin0 + dx * 0.0065;
          spinVel = clamp(((event.clientX - grab.lastX) * 0.0065) / Math.max(8, now - grab.lastT), 0.0022);
          grab.lastX = event.clientX;
          grab.lastT = now;
        } else if (grab.mode === "chair" || grab.mode === "card") {
          const target = grab.mode === "chair" ? rig.chair : rig.card;
          const y = target.getWorldPosition(new Vector3()).y;
          const p = hitOn(event, grab.mode === "chair" ? floor : new Plane(new Vector3(0, 1, 0), -y));
          if (p) {
            const local = target.parent!.worldToLocal(p).add(grab.offset);
            const before = target.position.x;
            // Keep the chair on the plinth and the card on the desktop.
            target.position.x = clamp(local.x, grab.mode === "chair" ? 0.66 : 0.6);
            target.position.z = clamp(local.z, grab.mode === "chair" ? 0.66 : 0.27);
            if (grab.mode === "chair") target.rotation.y += (target.position.x - before) * 1.6; // casters roll it round
          }
        }
        if (grab.mode !== "none") {
          renderer.shadowMap.needsUpdate = true;
          requestRender();
          return;
        }
      }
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
        canvas.style.cursor = hit === "chair" || hit === "card" ? "grab" : hit ? "pointer" : "grab";
        overlayRef.current?.querySelectorAll("[data-label]").forEach((el) => {
          el.toggleAttribute("data-hot", el.getAttribute("data-label") === hit);
        });
      });
    };
    const onDown = (event: PointerEvent) => {
      if (host.dataset.mode === "computer" || !rig) return;
      if (inspect) {
        velocity.set(0, 0);
        drag = { x: event.clientX, y: event.clientY, rz: rig.card.rotation.z, rx: rig.card.rotation.x };
        canvas.setPointerCapture(event.pointerId);
        return;
      }
      grab = { x: event.clientX, y: event.clientY, hit: pick(event), mode: "none", offset: new Vector3(), spin0: 0, lastX: event.clientX, lastT: performance.now() };
      spinVel = 0;
      canvas.setPointerCapture(event.pointerId);
    };
    const onUp = () => {
      drag = null;
      if (grab) {
        const g = grab;
        grab = null;
        delete host.dataset.grab;
        canvas.style.cursor = "";
        if (g.mode === "none") {
          if (g.hit) actions.current[g.hit]?.();
        } else if (g.mode === "spin" && Math.abs(spinVel) > 0.00005) {
          requestRender(); // let the spin coast
        } else {
          spinVel = 0;
        }
      }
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
    // Double-click eases the diorama back to its home angle.
    const onReset = () => {
      if (!rig || inspect) return;
      const r = rig.root;
      const turns = Math.round(r.rotation.y / (Math.PI * 2));
      spinVel = 0;
      tween(r.rotation.y, turns * Math.PI * 2, 700, (v) => {
        r.rotation.y = v;
        renderer.shadowMap.needsUpdate = true;
      });
      requestRender();
    };
    canvas.addEventListener("dblclick", onReset);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    window.addEventListener("keydown", onKey);

    let blinkOn = true;
    const cursorBlink = reducedMotion
      ? 0
      : window.setInterval(() => {
          if (!visible || inspect || !rig || typed < TYPED_END) return;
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
        state: () => ({ waiting, loaded: !!rig, chair: rig?.chair.position.toArray().map((v) => +v.toFixed(3)), spin: rig ? +rig.root.rotation.y.toFixed(3) : 0 }),
      };
    }

    return () => {
      disposed = true;
      window.removeEventListener("desktop-open", openComputer);
      window.removeEventListener("desktop-return", restore);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(hoverFrame);
      window.clearInterval(cursorBlink);
      window.clearTimeout(typeTimer);
      window.removeEventListener("portfolio-intro-settled", onIntroSettled);
      window.removeEventListener("keydown", onKey);
      canvas.removeEventListener("dblclick", onReset);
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
