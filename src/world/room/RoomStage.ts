import {
  Box3,
  Plane,
  Ray,
  ACESFilmicToneMapping,
  type CanvasTexture,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PCFShadowMap,
  PointLight,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
  Scene,
  SpotLight,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { idFace, sketchFace, terminal, TYPED_END } from "@/components/three/desk-faces";
import type { Project } from "@/types";
import { bakedMaterial, torchUniforms } from "./baked";
import { Bench } from "./bench";
import { NOTES, noteTexture, skylineTexture } from "./textures";

// The night room: one renderer for the whole site. A long loft built in
// Blender (assets/blender/scripts/build_room.py) with the hero desk at stop 0.
// Scroll drives the camera along a rail of stops; the cursor is a torch.
// Frames are drawn only when something changed.

const ROOM_URL = "/studio/room/room.glb";
const DESK_URL = "/studio/desk/desk.glb";
/** Cycles lightmaps for the joined room meshes (see build_room.py, bake mode). */
const ATLAS = {
  baked_shell: "/studio/room/bake_shell.webp",
  baked_props: "/studio/room/bake_props.webp",
  baked_desk: "/studio/room/bake_desk.webp",
} as const;

/** Camera pose for each stop, in three.js metres (y up, back wall at z = -2). */
export const STOPS: { pos: [number, number, number]; look: [number, number, number] }[] = [
  { pos: [0.9, 1.55, 1.9], look: [-0.9, 0.8, -1.3] }, // 0 desk
  { pos: [3.35, 1.6, 1.75], look: [1.75, 1.4, -2.0] }, // 1 pinboard
  { pos: [5.55, 1.3, 0.6], look: [4.35, 0.9, -1.45] }, // 2 bench
  { pos: [8.45, 1.55, 1.75], look: [6.9, 1.35, -1.9] }, // 3 shelf
  { pos: [10.75, 1.45, 1.6], look: [9.35, 1.55, -2.0] }, // 4 window
  { pos: [12.6, 1.4, 1.7], look: [11.5, 1.15, -2.0] }, // 5 door
];

// Dev only: ?cam=x,y,z,lx,ly,lz overrides stop 0, for framing shots.
if (import.meta.env.DEV) {
  const q = new URLSearchParams(location.search).get("cam");
  if (q) {
    const v = q.split(",").map(Number);
    STOPS[0] = { pos: [v[0], v[1], v[2]], look: [v[3], v[4], v[5]] };
  }
}

const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
const smooth = (u: number) => u * u * (3 - 2 * u);

export class RoomStage {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(40, 1, 0.05, 40);
  private torch = new SpotLight(0xffd7a8, 14, 9, 0.3, 0.55, 1.6);
  private deskLamp: SpotLight | null = null;
  private stopLights: SpotLight[] = [];
  private pickables: Object3D[] = [];
  private raycaster = new Raycaster();
  private ndc = new Vector2(0, 0);
  private aim = new Vector3();
  /** What the torch can land on: the room's planes and the big furniture boxes. */
  private aimPlanes = [
    new Plane(new Vector3(0, 1, 0), 0), // floor
    new Plane(new Vector3(0, -1, 0), 3.1), // ceiling
    new Plane(new Vector3(0, 0, 1), 2), // back wall
  ];
  private aimBoxes: Box3[] = [];
  private hitTmp = new Vector3();
  /** Fly-in on load: 1 while the camera is still out in the dark, eases to 0. */
  private intro = 1;
  private still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  private clock = 0;
  /** Recent frame times in ms, for the dev harness. */
  private frameMs: number[] = [];
  private aimTarget = new Vector3();
  private target = { t: 0, px: 0, py: 0 };
  private cur = { t: 0, px: 0, py: 0 };
  private term = terminal();
  private typed = 0;
  private typeTimer = 0;
  private raf = 0;
  private last = 0;
  private visible = true;
  private disposed = false;
  private slow = 0;
  private dpr = Math.min(1.5, devicePixelRatio);
  private textures: Texture[] = [];
  private bench = new Bench(this.scene, () => this.request());
  /** Called when the visitor clicks the wall switch in the room. */
  onSwitch: (() => void) | null = null;
  readonly ready: Promise<void>;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    // Static light and shadow are baked; live shadow maps would only cost frames.
    this.renderer.shadowMap.enabled = false;
    this.renderer.shadowMap.type = PCFShadowMap;

    const night = new Color("#07070b");
    this.scene.background = night;
    this.scene.fog = new Fog(night, 9, 22);
    const pmrem = new PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(room, 0.04).texture;
    this.scene.environmentIntensity = 0.06; // a hint of reflection, not light
    room.dispose();
    pmrem.dispose();

    // Night: a faint blue fill, moonlight through the window, the torch.
    this.scene.add(new HemisphereLight(0x9aa4c8, 0x2a1c12, 0.55));
    const moon = new DirectionalLight(0x9fb4ff, 0.55);
    moon.position.set(10.2, 3.5, -4);
    moon.target.position.set(7, 0, 0);
    this.scene.add(moon, moon.target);
    // The pendant over the desk: matches the baked one, so the live desk
    // gets the same warm overhead light the room was baked with.
    const pendant = new PointLight(0xffc48a, 9, 4.5, 1.6);
    pendant.position.set(0.05, 2.12, -1.05);
    pendant.castShadow = false;
    pendant.shadow.mapSize.set(1024, 1024);
    pendant.shadow.bias = -0.0005;
    pendant.shadow.radius = 4;
    this.scene.add(pendant);

    this.torch.castShadow = false;
    this.torch.shadow.mapSize.set(1024, 1024);
    this.torch.shadow.bias = -0.0004;
    this.torch.shadow.normalBias = 0.01;
    this.scene.add(this.torch, this.torch.target);

    // A warm practical over every stop; each glows up as the camera arrives.
    STOPS.forEach((s, i) => {
      const l = new SpotLight(0xffc48a, 0, 6, 0.6, 0.8, 1.4);
      l.position.set(s.look[0], 2.95, -0.6);
      l.target.position.set(s.look[0], s.look[1] - 0.3, s.look[2]);
      this.scene.add(l, l.target);
      this.stopLights.push(l);
    });

    this.term.draw(0, true);
    this.textures.push(this.term.tex);
    this.ready = this.load();
    this.resize();
  }

  private async load() {
    const loader = new GLTFLoader();
    const tl = new TextureLoader();
    const atlas = async (url: string): Promise<Texture | null> => {
      const t = await tl.loadAsync(url).catch(() => null);
      if (!t) return null; // not baked yet: the room keeps its own materials
      t.flipY = false; // glTF UVs
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      this.textures.push(t);
      return t;
    };
    const [room, shell, props, deskAtlas] = await Promise.all([
      loader.loadAsync(ROOM_URL),
      atlas(ATLAS.baked_shell),
      atlas(ATLAS.baked_props),
      atlas(ATLAS.baked_desk),
    ]);
    if (this.disposed) return;
    const baked: Record<string, Texture | null> = { baked_shell: shell, baked_props: props, baked_desk: deskAtlas };
    // The desk is baked into the room file; older builds still need its own model.
    const bakedDesk = !!room.scene.getObjectByName("baked_desk") && !!deskAtlas;
    const desk = bakedDesk ? null : await loader.loadAsync(DESK_URL);
    if (this.disposed) return;

    room.scene.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      m.receiveShadow = true;
      m.castShadow = !/^(floor|wall|sky|window_glass|rug)/.test(o.name);
      const mat = m.material as MeshStandardMaterial;
      // Baked surfaces: Cycles already lit and shadowed them.
      const atlasTex = baked[mat.name];
      if (atlasTex) {
        m.material = bakedMaterial(atlasTex);
        m.receiveShadow = false;
        m.castShadow = false;
        return;
      }
      if (mat.name === "night_sky") {
        // Boxes from Blender carry no UVs: show the skyline on a plane instead.
        const sky = skylineTexture();
        this.textures.push(sky);
        m.visible = false;
        const plane = new Mesh(
          new PlaneGeometry(3.4, 2.55),
          new MeshBasicMaterial({ map: sky, toneMapped: false, fog: false }),
        );
        plane.position.set(10.2, 1.75, -2.85);
        this.scene.add(plane);
      }
      if (mat.name === "window_glass") {
        mat.transparent = true;
        mat.opacity = 0.18;
        mat.depthWrite = false;
      }
      if (o.name === "light_switch" || o.name === "light_switch_rocker") this.pickables.push(o);
    });
    this.scene.add(room.scene);

    // The hero desk: baked in place, or (older builds) its own model moved
    // off its plinth against the back wall.
    const d = desk ? desk.scene : room.scene;
    if (desk) d.position.set(0, 0, -1.17);
    d.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      const mat = m.material as MeshStandardMaterial;
      if (!mat || mat.type === "MeshBasicMaterial") return;
      if (o.name === "plinth" || mat.name === "plinth") {
        o.visible = false;
        return;
      }
      if (mat.name === "floor_ao") {
        mat.depthWrite = false;
        mat.polygonOffset = true;
        mat.polygonOffsetFactor = -2;
        m.renderOrder = 1;
        m.position.y += 0.002;
        return;
      }
      const glows = ["led_strip", "screen", "lamp_bulb", "bar_led", "power_led", "lamp_inner"].includes(mat.name);
      m.castShadow = !glows;
      m.receiveShadow = !glows;
      if (mat.name === "chair_mesh") {
        mat.transparent = false;
        mat.alphaTest = 0.45;
      }
      if (/lamp/.test(o.name) || /lamp/.test(mat.name)) this.pickables.push(o);
    });
    this.dressDesk(d);
    if (desk) this.scene.add(d);

    // Warm pool under the desk lamp; clicking the lamp switches it.
    const bulb = d.getObjectByName("lamp_bulb");
    if (bulb) {
      d.updateMatrixWorld(true);
      const at = bulb.getWorldPosition(new Vector3());
      const lamp = new SpotLight(0xffb978, 7, 1.8, 0.9, 0.7, 1.5);
      lamp.position.copy(at).add(new Vector3(0, -0.01, 0));
      lamp.target.position.copy(at).add(new Vector3(0, -1, 0.15));
      this.scene.add(lamp, lamp.target);
      this.deskLamp = lamp;
    }

    // Notes on the walls, in pale chalk: lit only by the torch.
    for (const note of NOTES) {
      const tex = noteTexture(note.text);
      this.textures.push(tex);
      const mesh = new Mesh(
        new PlaneGeometry(note.w, note.w * 0.32),
        new MeshStandardMaterial({ map: tex, transparent: true, roughness: 1, depthWrite: false }),
      );
      mesh.position.set(...note.at);
      mesh.rotation.z = note.tilt;
      this.scene.add(mesh);
    }

    await this.bench.load(loader);
    // Torch targets: per-piece boxes for the big furniture, so aiming costs
    // a handful of box tests a frame instead of every triangle in the room.
    this.scene.updateMatrixWorld(true);
    const furniture = /^(desk_top|desk_mat|bench|pinboard|shelf|shelves|cabinet|radiator|door|lounge|stool|keyboard_base|monitor_bezel)/;
    this.scene.traverse((o) => {
      if ((o as Mesh).isMesh && furniture.test(o.name)) this.aimBoxes.push(new Box3().setFromObject(o));
    });
    // Upload every texture and program now, so the first scroll never hitches.
    for (const t of this.textures) this.renderer.initTexture(t);
    await this.renderer.compileAsync(this.scene, this.camera);
    this.startTyping();
    this.request();
  }

  /** Live faces on the desk: terminal on the monitor, the sketch, the ID card. */
  private dressDesk(d: Object3D) {
    const overlay = (name: string, map: CanvasTexture, basic: boolean, upright: boolean) => {
      const base = d.getObjectByName(name) as Mesh | undefined;
      if (!base) return;
      base.geometry.computeBoundingBox();
      const b = base.geometry.boundingBox!;
      const w = b.max.x - b.min.x;
      const h = upright ? b.max.y - b.min.y : b.max.z - b.min.z;
      const mat = basic
        ? new MeshBasicMaterial({ map, toneMapped: false })
        : new MeshStandardMaterial({ map, roughness: 0.6 });
      const plane = new Mesh(new PlaneGeometry(w - 0.002, h - 0.002), mat);
      if (upright) plane.position.set((b.max.x + b.min.x) / 2, (b.max.y + b.min.y) / 2, b.max.z + 0.0004);
      else {
        plane.rotation.x = -Math.PI / 2;
        plane.position.set((b.max.x + b.min.x) / 2, b.max.y + 0.0004, (b.max.z + b.min.z) / 2);
      }
      plane.receiveShadow = !basic;
      base.add(plane);
      this.textures.push(map);
    };
    overlay("screen", this.term.tex, true, true);
    overlay("sketch_paper", sketchFace(), false, false);
    overlay("id_card", idFace(), false, false);
    for (const n of ["id_photo", "id_line_0", "id_line_1", "id_line_2"]) {
      const o = d.getObjectByName(n);
      if (o) o.visible = false;
    }
  }

  private startTyping() {
    const tick = () => {
      if (this.disposed || this.typed >= TYPED_END) return;
      this.typed++;
      this.term.draw(this.typed, true);
      this.request();
      this.typeTimer = window.setTimeout(tick, 60);
    };
    this.typeTimer = window.setTimeout(tick, 600);
  }

  /** The flagship projects for the bench, and which one is being read. */
  setBench(projects: Project[], active: number) {
    this.bench.set(projects, active);
  }

  /** Scroll position along the rail, 0 … STOPS.length - 1. */
  setRail(t: number, instant = false) {
    this.target.t = Math.max(0, Math.min(STOPS.length - 1, t));
    if (instant) this.cur.t = this.target.t;
    this.request();
  }

  setPointer(x: number, y: number) {
    this.target.px = x;
    this.target.py = y;
    this.ndc.set(x, -y);
    this.request();
  }

  /** Click at the current pointer: switches the desk lamp or the room lights. */
  click(): boolean {
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster.intersectObjects(this.pickables, false)[0];
    if (!hit) return false;
    if (/light_switch/.test(hit.object.name)) {
      this.onSwitch?.();
      return true;
    }
    if (this.deskLamp) {
      this.deskLamp.intensity = this.deskLamp.intensity > 0 ? 0 : 7;
      this.request();
      return true;
    }
    return false;
  }

  /** What the pointer is over in the room, as a one-word verb, or null. */
  hovering(): string | null {
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster.intersectObjects(this.pickables, false)[0];
    if (!hit) return null;
    return /light_switch/.test(hit.object.name) ? "lights" : "lamp";
  }

  /** Dev harness: what the last frame cost and how recent frames ran. */
  stats() {
    const f = [...this.frameMs].sort((a, b) => a - b);
    const pct = (q: number) => (f.length ? f[Math.min(f.length - 1, Math.floor(q * f.length))] : 0);
    const r = this.renderer.info;
    return {
      calls: r.render.calls,
      triangles: r.render.triangles,
      textures: r.memory.textures,
      geometries: r.memory.geometries,
      programs: r.programs?.length ?? 0,
      frames: f.length,
      p50: pct(0.5),
      p95: pct(0.95),
      dpr: this.dpr,
      rail: this.cur.t,
      baked: this.scene.getObjectByName("baked_desk") ? "desk+room" : "room",
    };
  }

  /** Dev harness: drop the frame history before measuring a stop. */
  resetStats() {
    this.frameMs.length = 0;
  }

  setVisible(v: boolean) {
    this.visible = v;
    if (v) this.request();
  }

  resize() {
    const w = innerWidth;
    const h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Narrow screens need a wider lens to keep each stop in frame.
    this.camera.fov = w / h < 1 ? 62 : 40;
    this.camera.updateProjectionMatrix();
    this.request();
  }

  request = () => {
    if (!this.raf && this.visible && !this.disposed) this.raf = requestAnimationFrame(this.frame);
  };

  private pose(t: number, pos: Vector3, look: Vector3) {
    const i = Math.min(STOPS.length - 2, Math.floor(t));
    const f = smooth(t - i);
    const a = STOPS[i];
    const b = STOPS[i + 1];
    pos.set(
      a.pos[0] + (b.pos[0] - a.pos[0]) * f,
      a.pos[1] + (b.pos[1] - a.pos[1]) * f,
      a.pos[2] + (b.pos[2] - a.pos[2]) * f,
    );
    look.set(
      a.look[0] + (b.look[0] - a.look[0]) * f,
      a.look[1] + (b.look[1] - a.look[1]) * f,
      a.look[2] + (b.look[2] - a.look[2]) * f,
    );
    // Step back between stops so the walk has depth, not just a pan.
    const away = Math.sin(Math.PI * f);
    pos.z += 0.7 * away;
    pos.y += 0.08 * away;
  }

  /** Nearest of the room's planes and furniture boxes along the pointer ray. */
  private aimAt(ray: Ray) {
    let best = 6;
    const out = ray.at(best, new Vector3());
    const tryHit = (p: Vector3 | null) => {
      if (!p) return;
      const d = p.distanceTo(ray.origin);
      if (d < best) {
        best = d;
        out.copy(p);
      }
    };
    for (const pl of this.aimPlanes) tryHit(ray.intersectPlane(pl, this.hitTmp));
    for (const b of this.aimBoxes) tryHit(ray.intersectBox(b, this.hitTmp));
    return out;
  }

  private pos = new Vector3();
  private look = new Vector3();

  private frame = (now: number) => {
    this.raf = 0;
    const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 1 / 60);
    this.last = now;
    const c = this.cur;
    const t = this.target;
    c.t = damp(c.t, t.t, 5, dt);
    c.px = damp(c.px, t.px, 7, dt);
    c.py = damp(c.py, t.py, 7, dt);

    const benchMoving = this.bench.step(dt, c.t);
    this.pose(c.t, this.pos, this.look);
    // Arrival: the camera drifts in from further back the first time.
    if (!this.still) this.intro = damp(this.intro, 0, 1.6, dt);
    else this.intro = 0;
    const ease = this.intro * this.intro;
    this.pos.z += 1.6 * ease;
    this.pos.y += 0.35 * ease;
    this.pos.x -= 0.5 * ease;
    // Breathing: a slow handheld drift so the room never sits frozen.
    this.clock += dt;
    if (!this.still) {
      const k = this.clock;
      this.pos.x += Math.sin(k * 0.31) * 0.012 + Math.sin(k * 0.73) * 0.004;
      this.pos.y += Math.sin(k * 0.42 + 1.3) * 0.008;
      this.look.x += Math.sin(k * 0.27 + 0.6) * 0.01;
      this.look.y += Math.sin(k * 0.38 + 2.1) * 0.006;
    }
    const glide = this.bench.cameraShift();
    this.pos.x += glide;
    this.look.x += glide;
    // A little head-turn toward the pointer.
    this.look.x += c.px * 0.35;
    this.look.y -= c.py * 0.18;
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.look);

    // Practicals swell as the camera reaches their stop.
    this.stopLights.forEach((l, i) => {
      l.intensity = (i === 0 ? 14 : 4.5) * Math.max(0, 1 - Math.abs(c.t - i) * 1.4);
    });

    // The torch: held just below and right of the eye, aimed where the
    // pointer ray meets the room, swinging a beat behind the hand.
    this.raycaster.setFromCamera(new Vector2(c.px, -c.py), this.camera);
    this.aimTarget.copy(this.aimAt(this.raycaster.ray));
    this.aim.lerp(this.aimTarget, 1 - Math.exp(-14 * dt));
    this.torch.position.copy(this.camera.position).add(new Vector3(0.12, -0.15, 0).applyQuaternion(this.camera.quaternion));
    this.torch.target.position.copy(this.aim);
    this.torch.target.updateMatrixWorld();
    torchUniforms.uTorchPos.value.copy(this.torch.position);
    torchUniforms.uTorchDir.value.copy(this.aim).sub(this.torch.position).normalize();
    torchUniforms.uTorchStrength.value = 1;

    this.renderer.render(this.scene, this.camera);
    if (import.meta.env.DEV) {
      this.frameMs.push(dt * 1000);
      if (this.frameMs.length > 240) this.frameMs.shift();
    }

    // Adaptive resolution: step the pixel ratio down on sustained slow frames.
    if (dt > 0.024) this.slow++;
    else this.slow = Math.max(0, this.slow - 1);
    if (this.slow > 30 && this.dpr > 1) {
      this.dpr = Math.max(1, this.dpr - 0.25);
      this.renderer.setPixelRatio(this.dpr);
      this.renderer.setSize(innerWidth, innerHeight, false);
      this.slow = 0;
    }

    const moving =
      !this.still ||
      this.intro > 0.001 ||
      benchMoving ||
      Math.abs(c.t - t.t) > 0.0005 ||
      Math.abs(c.px - t.px) > 0.0008 ||
      Math.abs(c.py - t.py) > 0.0008 ||
      this.aim.distanceToSquared(this.aimTarget) > 1e-6;
    if (moving) this.request();
    else this.last = 0;
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.typeTimer);
    this.scene.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      for (const mat of (Array.isArray(m.material) ? m.material : [m.material]) as Material[]) {
        for (const v of Object.values(mat) as unknown[]) if (v instanceof Texture) (v as Texture).dispose();
        mat.dispose();
      }
    });
    for (const t of this.textures) t.dispose();
    this.bench.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
