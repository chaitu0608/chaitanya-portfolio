import {
  ACESFilmicToneMapping,
  CanvasTexture,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  type Material,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  SRGBColorSpace,
  Texture,
  Scene,
  WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { ScreenCompositor } from "./laptop-screen";

// The projects laptop: a Blender model (assets/blender/scripts/build_laptop.py)
// whose lid opens as the chapter scrolls in and whose screen is a live canvas
// texture. Renders only when something changes.

const MODEL_URL = "/studio/laptop/laptop.glb";
const OPEN = 1.94; // lid angle when fully open, radians (about 111 degrees)

export type LaptopState = {
  /** 0 → 1 as the chapter scrolls from entering to pinned */
  enter: number;
  /** 0 → 1 across the pinned stretch */
  progress: number;
  /** pointer, -1..1 in each axis */
  px: number;
  py: number;
  /** the current project type's colour */
  tint: string;
};

const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);

export class LaptopStage {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(26, 1, 0.05, 10);
  private rig = new Group();
  private lid: Object3D | null = null;
  private screenTex: CanvasTexture;
  private glowLight = new PointLight(0xffffff, 0, 1.2, 2);
  private backlight: MeshStandardMaterial | null = null;
  private target: LaptopState = { enter: 0, progress: 0, px: 0, py: 0, tint: "#ff5b3a" };
  private cur = { open: 0, yaw: 0, pitch: 0 };
  private screenDirty = true;
  private tint = new Color("#ff5b3a");
  private tintTarget = new Color("#ff5b3a");
  private raf = 0;
  private last = 0;
  private visible = true;
  private disposed = false;
  readonly ready: Promise<void>;

  constructor(
    private canvas: HTMLCanvasElement,
    private screen: ScreenCompositor,
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(1.75, devicePixelRatio));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setClearColor(0x000000, 0);

    const pmrem = new PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(room, 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    room.dispose();
    pmrem.dispose();

    this.scene.add(new HemisphereLight(0xdfe6ff, 0x16110d, 0.5));
    const key = new DirectionalLight(0xfff1e2, 2.2);
    key.position.set(0.6, 1.1, 0.9);
    const rimL = new DirectionalLight(0xff5b3a, 1.6); // coral edge, left
    rimL.position.set(-1.2, 0.5, -0.6);
    const rimR = new DirectionalLight(0x7d8dff, 1.4); // cobalt edge, right
    rimR.position.set(1.2, 0.4, -0.8);
    this.scene.add(key, rimL, rimR, this.rig);

    // Soft contact shadow: one gradient quad, no shadow maps.
    const shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = shadowCanvas.height = 128;
    const g = shadowCanvas.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, "rgba(0,0,0,0.72)");
    grad.addColorStop(0.55, "rgba(0,0,0,0.32)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const shadowTex = new CanvasTexture(shadowCanvas);
    const shadow = new Mesh(
      new PlaneGeometry(0.52, 0.38),
      new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -0.0006;
    this.rig.add(shadow);

    this.screenTex = new CanvasTexture(screen.canvas);
    this.screenTex.colorSpace = SRGBColorSpace;
    this.screenTex.flipY = false; // glTF UV convention
    this.screenTex.anisotropy = 4;

    // The screen's own light spills onto the keys in the project's colour.
    this.glowLight.position.set(0, 0.12, -0.05);
    this.rig.add(this.glowLight);

    this.ready = new GLTFLoader().loadAsync(MODEL_URL).then(async (gltf) => {
      if (this.disposed) return;
      const model = gltf.scene;
      model.traverse((o) => {
        const mesh = o as Mesh;
        if (!mesh.isMesh) return;
        const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as Material[];
        for (const m of mats) if (m.name === "backlight") this.backlight = m as MeshStandardMaterial;
        if (o.name === "Screen") {
          mesh.material = new MeshBasicMaterial({ map: this.screenTex, toneMapped: false });
        }
      });
      this.lid = model.getObjectByName("Lid") ?? null;
      this.rig.add(model);
      await this.renderer.compileAsync(this.scene, this.camera);
      this.request();
    });
    this.resize();
  }

  set(state: Partial<LaptopState>) {
    Object.assign(this.target, state);
    if (state.tint) this.tintTarget.set(state.tint);
    this.request();
  }

  /** The compositor drew something new. */
  screenChanged() {
    this.screenDirty = true;
    this.request();
  }

  setVisible(v: boolean) {
    this.visible = v;
    if (v) this.request();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Fit the open laptop (about 0.34 m across, 0.32 m tall) with margin.
    const fitH = 0.36 / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
    const fitW = 0.43 / (2 * Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect);
    const dist = Math.max(fitH, fitW);
    this.camera.position.set(0, 0.2, dist);
    this.camera.lookAt(0, 0.085, 0);
    this.camera.updateProjectionMatrix();
    this.request();
  }

  request = () => {
    if (!this.raf && this.visible && !this.disposed) this.raf = requestAnimationFrame(this.frame);
  };

  private frame = (now: number) => {
    this.raf = 0;
    const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 1 / 60);
    this.last = now;
    const t = this.target;
    const c = this.cur;
    // Lid opens over the first part of the entrance; the body sweeps a gentle
    // turn across the pinned stretch so every project gets a new angle.
    const openTo = OPEN * Math.min(1, Math.max(0, (t.enter - 0.15) / 0.7));
    const yawTo = -0.42 + t.progress * 0.84 + t.px * 0.12;
    const pitchTo = t.py * 0.05;
    c.open = damp(c.open, openTo, 9, dt);
    c.yaw = damp(c.yaw, yawTo, 6, dt);
    c.pitch = damp(c.pitch, pitchTo, 6, dt);
    if (this.lid) this.lid.rotation.x = -c.open;
    this.rig.rotation.set(c.pitch, c.yaw, 0);

    this.tint.lerp(this.tintTarget, 1 - Math.exp(-8 * dt));
    this.glowLight.color.copy(this.tint);
    this.glowLight.intensity = 0.06 * Math.min(1, c.open / OPEN);
    if (this.backlight) {
      this.backlight.emissive.copy(this.tint);
      this.backlight.emissiveIntensity = 0.5 + 0.5 * Math.min(1, c.open / OPEN);
    }

    const wasWiping = this.screen.animating;
    const wiping = this.screen.step(dt * 1000);
    if (wasWiping || this.screenDirty) {
      this.screenTex.needsUpdate = true;
      this.screenDirty = false;
    }
    this.renderer.render(this.scene, this.camera);

    const settling =
      Math.abs(c.open - openTo) > 0.002 ||
      Math.abs(c.yaw - yawTo) > 0.0015 ||
      Math.abs(c.pitch - pitchTo) > 0.0015 ||
      Math.abs(this.tint.r - this.tintTarget.r) + Math.abs(this.tint.g - this.tintTarget.g) > 0.004;
    if (wiping || settling) this.request();
    else this.last = 0;
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.scene.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        for (const v of Object.values(m) as unknown[]) if (v instanceof Texture) (v as Texture).dispose();
        m.dispose();
      }
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
