import {
  CanvasTexture,
  Color,
  type Material,
  type Mesh,
  MeshBasicMaterial,
  type Object3D,
  PointLight,
  type Scene,
  SRGBColorSpace,
} from "three";
import type { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { loadShot, paintScreen, SCREEN_H, SCREEN_W } from "@/components/projects/laptop-screen";
import { kindOf } from "@/components/projects/kinds";
import type { Project } from "@/types";

// The projects stop: three laptops on the long bench. Their lids open as the
// camera arrives, each screen shows one project, and the one you are reading
// about is fully open, lit, and the one the camera glides in front of.

const LAPTOP_URL = "/studio/laptop/laptop.glb";
const OPEN = 1.94; // radians, about 111°
const STOP = 2; // rail position of the bench
const BENCH_X = 5.2;
const BENCH_Y = 0.78; // top of the bench
const BENCH_Z = -1.4;
const GAP = 0.78;

type Seat = {
  root: Object3D;
  lid: Object3D | null;
  screen: MeshBasicMaterial;
  canvas: HTMLCanvasElement;
  tex: CanvasTexture;
  open: number;
  shown: string;
};

const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);

export class Bench {
  private seats: Seat[] = [];
  private glow = new PointLight(0xffffff, 0, 1.1, 1.6);
  private projects: Project[] = [];
  private active = 0;
  private shift = 0;
  private mono = getComputedStyle(document.body).fontFamily || "ui-monospace, monospace";

  constructor(
    private scene: Scene,
    private onDirty: () => void,
  ) {
    this.scene.add(this.glow);
  }

  async load(loader: GLTFLoader) {
    const gltf = await loader.loadAsync(LAPTOP_URL);
    for (let i = 0; i < 3; i++) {
      const root = gltf.scene.clone(true);
      // Fan them slightly toward the walkway.
      root.position.set(BENCH_X + (i - 1) * GAP, BENCH_Y, BENCH_Z);
      root.rotation.y = (1 - i) * 0.14;
      const canvas = document.createElement("canvas");
      canvas.width = SCREEN_W;
      canvas.height = SCREEN_H;
      const tex = new CanvasTexture(canvas);
      tex.colorSpace = SRGBColorSpace;
      tex.flipY = false; // glTF UVs
      tex.anisotropy = 4;
      const screen = new MeshBasicMaterial({ map: tex, toneMapped: false, color: new Color(0.35, 0.35, 0.35) });
      root.traverse((o) => {
        const m = o as Mesh;
        if (!m.isMesh) return;
        m.castShadow = true;
        m.receiveShadow = true;
        if (o.name === "Screen") {
          m.material = screen;
          m.castShadow = false;
        }
      });
      const lid = root.getObjectByName("Lid") ?? null;
      if (lid) lid.rotation.x = 0;
      this.scene.add(root);
      this.seats.push({ root, lid, screen, canvas, tex, open: 0, shown: "" });
    }
    this.paint();
  }

  /** The flagship list and which one the reader is on. */
  set(projects: Project[], active: number) {
    this.projects = projects;
    this.active = Math.max(0, Math.min(2, active));
    this.paint();
    this.onDirty();
  }

  /** Which seat a project index sits at: the bench holds the first three. */
  private paint() {
    this.seats.forEach((seat, i) => {
      const p = this.projects[i];
      if (!p || seat.shown === p.title) return;
      seat.shown = p.title;
      const g = seat.canvas.getContext("2d")!;
      paintScreen(g, p, null, this.mono);
      seat.tex.needsUpdate = true;
      void loadShot(p.thumbnail).then((shot) => {
        if (!shot || seat.shown !== p.title) return;
        paintScreen(g, p, shot, this.mono);
        seat.tex.needsUpdate = true;
        this.onDirty();
      });
    });
  }

  /** How far along the rail the camera should slide to face the active seat. */
  cameraShift() {
    return this.shift;
  }

  /** Advances lids, glow and glide. Returns true while anything still moves. */
  step(dt: number, rail: number) {
    const near = Math.max(0, Math.min(1, 1 - Math.abs(rail - STOP) * 1.4));
    let moving = false;
    this.seats.forEach((seat, i) => {
      const on = i === this.active;
      const target = OPEN * near * (on ? 1 : 0.8);
      seat.open = damp(seat.open, target, 6, dt);
      if (Math.abs(seat.open - target) > 0.002) moving = true;
      if (seat.lid) seat.lid.rotation.x = -seat.open;
      const lit = (on ? 1 : 0.4) * Math.min(1, seat.open / OPEN);
      const c = seat.screen.color;
      const next = 0.12 + 0.88 * lit;
      if (Math.abs(c.r - next) > 0.004) {
        c.setScalar(damp(c.r, next, 8, dt));
        moving = true;
      }
    });

    const goal = (this.active - 1) * GAP * near;
    this.shift = damp(this.shift, goal, 4, dt);
    if (Math.abs(this.shift - goal) > 0.0005) moving = true;

    // The active screen throws its project's colour onto the bench.
    const seat = this.seats[this.active];
    const p = this.projects[this.active];
    if (seat && p) {
      this.glow.color.set(kindOf(p.type).shell);
      this.glow.position.set(seat.root.position.x, BENCH_Y + 0.14, BENCH_Z + 0.08);
      this.glow.intensity = 0.5 * Math.min(1, seat.open / OPEN);
    }
    return moving;
  }

  dispose() {
    for (const s of this.seats) {
      s.tex.dispose();
      (s.screen as Material).dispose();
    }
  }
}
