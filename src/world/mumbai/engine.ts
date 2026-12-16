/**
 * One WebGL view for the whole site. It renders the Mumbai miniature, flies
 * the camera between places, and when the camera arrives it crossfades to
 * that place's Cycles render, with depth parallax and shimmering water.
 * A drive mode hands the camera to an auto-rickshaw you steer yourself.
 */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { HorizontalTiltShiftShader } from "three/addons/shaders/HorizontalTiltShiftShader.js";
import { VerticalTiltShiftShader } from "three/addons/shaders/VerticalTiltShiftShader.js";
import { buildCity, DRIVE, onLand, type City } from "./city";
import { PLACES, type PlaceId } from "./places";

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const damp = (a: number, b: number, k: number, dt: number) => THREE.MathUtils.damp(a, b, k, dt);

const COMPOSITE = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    plate: { value: null as THREE.Texture | null },
    depth: { value: null as THREE.Texture | null },
    opacity: { value: 0 },
    time: { value: 0 },
    aspect: { value: 1 },
    plateAspect: { value: 16 / 9 },
    pointer: { value: new THREE.Vector2() },
    zoom: { value: 1 },
    waterY: { value: -1 },
    focusX: { value: 0.62 },
  },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse, plate, depth;
    uniform float opacity, time, aspect, plateAspect, zoom, waterY, focusX;
    uniform vec2 pointer;
    varying vec2 vUv;
    float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
    void main(){
      vec3 city = texture2D(tDiffuse, vUv).rgb;
      vec3 col = city;
      if (opacity > 0.001) {
        // cover-fit the plate, keeping its right-hand subject in frame
        vec2 uv = vUv;
        vec2 s = aspect > plateAspect ? vec2(1.0, plateAspect/aspect) : vec2(aspect/plateAspect, 1.0);
        vec2 c = vec2(aspect > plateAspect ? 0.5 : focusX, 0.5);
        uv = (uv - 0.5) * s / zoom + c;
        uv.x = clamp(uv.x, 0.0, 1.0);
        float d = texture2D(depth, uv).r;
        uv += (d - 0.35) * pointer * vec2(0.012, 0.008);
        if (uv.y < waterY) {
          float k = (waterY - uv.y) / waterY;
          uv.x += sin(uv.y * 520.0 + time * 2.2) * 0.0011 * k + sin(uv.y * 140.0 - time * 1.3) * 0.0016 * k;
        }
        vec3 p = texture2D(plate, uv).rgb;
        col = mix(city, p, opacity);
      }
      // film: vignette and a little grain
      vec2 q = vUv - 0.5;
      col *= 1.0 - dot(q, q) * 0.55;
      col += (h21(vUv * 1000.0 + fract(time) * 37.0) - 0.5) * 0.035;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

interface Plate {
  img: THREE.Texture;
  depth: THREE.Texture;
}

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  reducedMotion: boolean;
  mobile: boolean;
  onLabels?: (items: { id: PlaceId; x: number; y: number; visible: boolean }[]) => void;
  onNear?: (id: PlaceId | null) => void;
}

export class MumbaiEngine {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private tiltH: ShaderPass;
  private tiltV: ShaderPass;
  private quad: FullScreenQuad;
  private comp: THREE.ShaderMaterial;
  private camera = new THREE.PerspectiveCamera(36, 1, 0.1, 2000);
  private city: City;
  private timer = new THREE.Timer();
  private plates = new Map<PlaceId, Promise<Plate | null>>();
  private ready = new Map<PlaceId, Plate>();
  private place: PlaceId = "sealink";
  private shown: PlaceId | null = null;
  private flight = { t: 1, dur: 1, fromEye: new THREE.Vector3(), fromLook: new THREE.Vector3(), arc: 0 };
  private eye = new THREE.Vector3();
  private look = new THREE.Vector3();
  private pointer = new THREE.Vector2();
  private pointerS = new THREE.Vector2();
  private arrived = 0;
  private running = false;
  private visible = true;
  private drive = { on: false, pos: new THREE.Vector3(), yaw: 0, speed: 0, keys: new Set<string>() };
  private rickshaw: THREE.Group;
  private headlight: THREE.PointLight;
  private ro?: ResizeObserver;

  constructor(private opts: EngineOptions) {
    const { canvas, mobile } = opts;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 1.75));
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.timer.connect(document);

    this.city = buildCity({ mobile });
    this.rickshaw = makeRickshaw();
    this.rickshaw.visible = false;
    this.headlight = new THREE.PointLight("#ffd9a0", 0, 6, 2);
    this.rickshaw.add(this.headlight);
    this.headlight.position.set(0.9, 0.35, 0);
    this.city.scene.add(this.rickshaw);

    this.composer = new EffectComposer(this.renderer);
    this.composer.renderToScreen = false;
    this.composer.addPass(new RenderPass(this.city.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.65, 0.55, 0.82);
    this.composer.addPass(this.bloom);
    this.tiltH = new ShaderPass(HorizontalTiltShiftShader);
    this.tiltV = new ShaderPass(VerticalTiltShiftShader);
    this.tiltH.uniforms.r.value = this.tiltV.uniforms.r.value = 0.5;
    this.composer.addPass(this.tiltH);
    this.composer.addPass(this.tiltV);
    this.composer.addPass(new OutputPass());
    this.comp = new THREE.ShaderMaterial({ ...COMPOSITE, uniforms: THREE.UniformsUtils.clone(COMPOSITE.uniforms), depthTest: false, depthWrite: false });
    this.quad = new FullScreenQuad(this.comp);

    // opening shot: from high over the city down to the sea link
    const start = PLACES.city;
    this.eye.set(...start.eye);
    this.look.set(...start.look);
    this.camera.position.copy(this.eye);
    this.camera.lookAt(this.look);
    this.setPlace("sealink", opts.reducedMotion ? 0 : 3.2);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.resize();
    addEventListener("pointermove", this.onPointer, { passive: true });
    addEventListener("keydown", this.onKey);
    addEventListener("keyup", this.onKey);
    document.addEventListener("visibilitychange", this.onVis);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.renderer.setAnimationLoop(this.frame);
  }

  dispose() {
    this.running = false;
    this.renderer.setAnimationLoop(null);
    this.ro?.disconnect();
    removeEventListener("pointermove", this.onPointer);
    removeEventListener("keydown", this.onKey);
    removeEventListener("keyup", this.onKey);
    document.removeEventListener("visibilitychange", this.onVis);
    this.city.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose());
    });
    this.composer.dispose();
    this.renderer.dispose();
  }

  /** Go to a place. The plate fades out, the camera flies, the plate fades in. */
  setPlace(id: PlaceId, duration?: number) {
    if (id === this.place && this.flight.t < 1) return;
    if (id === this.place && duration === undefined) return;
    this.place = id;
    const to = PLACES[id];
    const dist = this.eye.distanceTo(new THREE.Vector3(...to.eye));
    const dur = duration ?? (this.opts.reducedMotion ? 0 : THREE.MathUtils.clamp(0.9 + dist / 90, 1.2, 2.8));
    this.flight = { t: dur === 0 ? 1 : 0, dur: Math.max(dur, 0.001), fromEye: this.eye.clone(), fromLook: this.look.clone(), arc: Math.min(dist * 0.35, 60) };
    if (dur === 0) {
      this.eye.set(...to.eye);
      this.look.set(...to.look);
    }
    this.loadPlate(id);
    // warm the cache for where people usually go next
    const order: PlaceId[] = ["sealink", "city", "jio", "kjsce", "apmc", "home"];
    const next = order[(order.indexOf(id) + 1) % order.length];
    requestIdleCallback?.(() => this.loadPlate(next));
  }

  setDrive(on: boolean) {
    const d = this.drive;
    if (on === d.on) return;
    d.on = on;
    this.rickshaw.visible = on;
    this.headlight.intensity = on ? 1.5 : 0;
    DRIVE.on.value = on ? 1 : 0;
    if (on) {
      // start on the Worli seaface, the sea link ahead on the left
      const [sx, sz] = [-85.5, 60];
      d.pos.set(sx, 0.12, sz);
      d.yaw = Math.PI / 2;
      this.camera.position.set(sx - 4, 3, sz + 3);
      d.speed = 0;
    } else {
      this.setPlace(this.place, this.opts.reducedMotion ? 0 : 1.4);
    }
  }

  get driving() {
    return this.drive.on;
  }

  private loadPlate(id: PlaceId) {
    const pl = PLACES[id].plate;
    if (!pl || this.plates.has(id)) return;
    const loader = new THREE.TextureLoader();
    const prep = (t: THREE.Texture) => {
      t.colorSpace = THREE.NoColorSpace;
      t.minFilter = THREE.LinearFilter;
      t.generateMipmaps = false;
      return t;
    };
    const p = Promise.all([loader.loadAsync(pl.src), loader.loadAsync(pl.depth)])
      .then(([img, depth]) => {
        const plate = { img: prep(img), depth: prep(depth) };
        this.ready.set(id, plate);
        return plate;
      })
      .catch(() => null);
    this.plates.set(id, p);
  }

  private resize() {
    const c = this.opts.canvas;
    const w = c.clientWidth || innerWidth;
    const h = c.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.comp.uniforms.aspect.value = w / h;
    this.tiltH.uniforms.h.value = 1.6 / w;
    this.tiltV.uniforms.v.value = 1.6 / h;
  }

  private onPointer = (e: PointerEvent) => {
    this.pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  };

  private onKey = (e: KeyboardEvent) => {
    if (!this.drive.on) return;
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d", " "].includes(k)) {
      e.preventDefault();
      if (e.type === "keydown") this.drive.keys.add(k);
      else this.drive.keys.delete(k);
    }
  };

  /** Touch and on-screen buttons press keys too. */
  press(key: string, down: boolean) {
    if (down) this.drive.keys.add(key);
    else this.drive.keys.delete(key);
  }

  private onVis = () => {
    this.visible = document.visibilityState === "visible";
  };

  private frame = () => {
    if (!this.visible) return;
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 1 / 20);
    const t = this.timer.getElapsed();
    this.pointerS.x = damp(this.pointerS.x, this.pointer.x, 4, dt);
    this.pointerS.y = damp(this.pointerS.y, this.pointer.y, 4, dt);

    if (this.drive.on) this.stepDrive(dt);
    else this.stepFlight(dt, t);

    // plate opacity: only once the camera has landed and the plate is loaded
    const plate = this.ready.get(this.place);
    const landed = !this.drive.on && this.flight.t >= 1 && !!plate;
    if (landed && this.shown !== this.place) {
      this.shown = this.place;
      this.comp.uniforms.plate.value = plate!.img;
      this.comp.uniforms.depth.value = plate!.depth;
      const img = plate!.img.image as HTMLImageElement;
      this.comp.uniforms.plateAspect.value = img.width / img.height;
      this.comp.uniforms.waterY.value = PLACES[this.place].plate?.water ?? -1;
      this.arrived = 0;
    }
    const target = landed && this.shown === this.place ? 1 : 0;
    const op = this.comp.uniforms.opacity;
    op.value = target ? damp(op.value, 1, this.opts.reducedMotion ? 20 : 2.4, dt) : damp(op.value, 0, 9, dt);
    if (op.value < 0.002 && !target) this.shown = null;
    this.arrived += dt;
    // land with a slow push-in, then breathe
    this.comp.uniforms.zoom.value = 1.0 + 0.06 * Math.exp(-this.arrived * 0.9) + (this.opts.reducedMotion ? 0 : 0.006 * Math.sin(t * 0.25));
    this.comp.uniforms.pointer.value.copy(this.opts.reducedMotion ? new THREE.Vector2() : this.pointerS);
    this.comp.uniforms.time.value = t;

    const covered = op.value > 0.995;
    if (!covered) {
      this.city.update(dt, t);
      // tilt-shift reads as a miniature from above, fades out at eye level
      const height = this.camera.position.y;
      const tilt = THREE.MathUtils.clamp((height - 4) / 30, 0, 1);
      this.tiltH.enabled = this.tiltV.enabled = tilt > 0.05;
      // street level wants less glow than the view from above
      this.bloom.strength = 0.3 + 0.35 * THREE.MathUtils.clamp((height - 2) / 20, 0, 1);
      this.tiltH.uniforms.h.value = (tilt * 2.2) / this.renderer.domElement.width;
      this.tiltV.uniforms.v.value = (tilt * 2.2) / this.renderer.domElement.height;
      const nearPlace = this.place;
      this.city.beacons.forEach((b, i) => {
        const id = (["sealink", "kjsce", "jio", "apmc", "home"] as const)[i];
        ((b.material as THREE.ShaderMaterial).uniforms.strength.value = id === nearPlace && !this.drive.on ? 0.25 : 1);
      });
      this.composer.render(dt);
      this.labels();
    }
    this.comp.uniforms.tDiffuse.value = this.composer.readBuffer.texture;
    this.renderer.setRenderTarget(null);
    this.quad.render(this.renderer);
  };

  private stepFlight(dt: number, t: number) {
    const to = PLACES[this.place];
    const toEye = new THREE.Vector3(...to.eye);
    const toLook = new THREE.Vector3(...to.look);
    const f = this.flight;
    if (f.t < 1) {
      f.t = Math.min(1, f.t + dt / f.dur);
      const k = ease(f.t);
      this.eye.lerpVectors(f.fromEye, toEye, k);
      this.eye.y += Math.sin(Math.PI * k) * f.arc;
      this.look.lerpVectors(f.fromLook, toLook, k);
    } else {
      this.eye.copy(toEye);
      this.look.copy(toLook);
      if (this.place === "city" && !this.opts.reducedMotion) {
        // a slow drift over the city
        const a = t * 0.03;
        this.eye.x += Math.sin(a) * 25;
        this.eye.z += Math.cos(a) * 10 - 10;
      }
    }
    const sway = this.opts.reducedMotion ? 0 : 1;
    const span = Math.max(1, this.eye.distanceTo(this.look) * 0.04);
    this.camera.position.set(
      damp(this.camera.position.x, this.eye.x + this.pointerS.x * span * sway, 6, dt),
      damp(this.camera.position.y, this.eye.y + this.pointerS.y * span * 0.5 * sway, 6, dt),
      damp(this.camera.position.z, this.eye.z, 6, dt),
    );
    this.camera.lookAt(this.look);
  }

  private stepDrive(dt: number) {
    const d = this.drive;
    const k = d.keys;
    const fwd = (k.has("arrowup") || k.has("w") ? 1 : 0) - (k.has("arrowdown") || k.has("s") ? 1 : 0);
    const steer = (k.has("arrowleft") || k.has("a") ? 1 : 0) - (k.has("arrowright") || k.has("d") ? 1 : 0);
    const brake = k.has(" ");
    const max = 7;
    d.speed = damp(d.speed, fwd * max * (fwd < 0 ? 0.45 : 1), brake ? 6 : fwd ? 1.6 : 1.1, dt);
    d.yaw += steer * dt * 1.9 * THREE.MathUtils.clamp(Math.abs(d.speed) / 2.5, 0, 1) * Math.sign(d.speed || 1);
    const nx = d.pos.x + Math.cos(d.yaw) * d.speed * dt;
    const nz = d.pos.z - Math.sin(d.yaw) * d.speed * dt;
    // the sea stops you; the sea link and bridges are fair game
    if (onLand(nx, nz) || this.onBridge(nx, nz)) {
      d.pos.x = nx;
      d.pos.z = nz;
    } else {
      d.speed *= -0.3;
    }
    d.pos.y = this.onBridge(d.pos.x, d.pos.z) && !onLand(d.pos.x, d.pos.z) ? 0.62 : 0.12;
    this.rickshaw.position.lerp(d.pos, 1 - Math.exp(-dt * 20));
    this.rickshaw.rotation.y = d.yaw;
    DRIVE.focus.value.copy(this.rickshaw.position);
    this.rickshaw.rotation.z = -steer * 0.06 * Math.min(1, Math.abs(d.speed) / max);
    // chase camera
    const back = new THREE.Vector3(-Math.cos(d.yaw), 0, Math.sin(d.yaw));
    const want = d.pos.clone().addScaledVector(back, 5.2).add(new THREE.Vector3(0, 2.4, 0));
    this.camera.position.lerp(want, 1 - Math.exp(-dt * 4));
    this.eye.copy(this.camera.position);
    // look a little ahead of the rickshaw, so the road opens up
    this.look.copy(d.pos).addScaledVector(back, -2.5).add(new THREE.Vector3(0, 0.3, 0));
    this.camera.lookAt(this.look);
    // tell the page which place is close
    let near: PlaceId | null = null;
    for (const p of Object.values(PLACES)) {
      if (p.id !== "city" && Math.hypot(p.at[0] - d.pos.x, p.at[2] - d.pos.z) < 6) near = p.id;
    }
    this.opts.onNear?.(near);
  }

  private bridge?: THREE.Vector3[];
  private onBridge(x: number, z: number) {
    if (!this.bridge) {
      // sample the sea link and the Vashi bridge corridors
      const pts: THREE.Vector3[] = [];
      const add = (a: [number, number], b: [number, number], n: number) => {
        for (let i = 0; i <= n; i++) pts.push(new THREE.Vector3(a[0] + ((b[0] - a[0]) * i) / n, 0, a[1] + ((b[1] - a[1]) * i) / n));
      };
      add([-87, 61], [-95, 49], 40);
      add([-95, 49], [-92, 33], 40);
      add([-92, 33], [-77, 25], 40);
      add([55, 16], [100, 0], 80);
      this.bridge = pts;
    }
    return this.bridge.some((p) => Math.hypot(p.x - x, p.z - z) < 0.9);
  }

  private labelVec = new THREE.Vector3();
  private labels() {
    if (!this.opts.onLabels) return;
    const w = innerWidth;
    const h = innerHeight;
    const showAll = this.place === "city" || this.drive.on;
    const out = (Object.values(PLACES).filter((p) => p.id !== "city")).map((p) => {
      this.labelVec.set(p.at[0], 2.2, p.at[2]).project(this.camera);
      const visible = showAll && this.labelVec.z < 1 && Math.abs(this.labelVec.x) < 1.05 && Math.abs(this.labelVec.y) < 1.05;
      return { id: p.id, x: ((this.labelVec.x + 1) / 2) * w, y: ((1 - this.labelVec.y) / 2) * h, visible };
    });
    this.opts.onLabels(out);
  }
}

/** A toy-scale auto-rickshaw: green tub, yellow rounded canopy, narrow
 *  nose with one headlamp, open sides, three wheels. */
function makeRickshaw() {
  const g = new THREE.Group();
  const black = new THREE.MeshStandardMaterial({ color: "#1a1a1a", roughness: 0.5, metalness: 0.3 });
  const yellow = new THREE.MeshStandardMaterial({ color: "#f2c230", roughness: 0.4, emissive: new THREE.Color("#3a2a05"), emissiveIntensity: 1, side: THREE.DoubleSide });
  const green = new THREE.MeshStandardMaterial({ color: "#2f8a4c", roughness: 0.4, emissive: new THREE.Color("#0c2a16"), emissiveIntensity: 1 });
  const tyre = new THREE.MeshStandardMaterial({ color: "#0b0b0b", roughness: 0.9 });
  // tub: wide at the back seat, tapering to the nose
  const tubShape = new THREE.Shape();
  tubShape.moveTo(-0.32, -0.19);
  tubShape.lineTo(0.12, -0.19);
  tubShape.lineTo(0.42, -0.08);
  tubShape.lineTo(0.42, 0.08);
  tubShape.lineTo(0.12, 0.19);
  tubShape.lineTo(-0.32, 0.19);
  tubShape.closePath();
  const tub = new THREE.Mesh(new THREE.ExtrudeGeometry(tubShape, { depth: 0.16, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), green);
  tub.rotation.x = -Math.PI / 2;
  tub.position.y = 0.1;
  g.add(tub);
  // nose panel up to the windscreen
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.17), green);
  nose.position.set(0.4, 0.36, 0);
  g.add(nose);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.15), new THREE.MeshStandardMaterial({ color: "#0c1220", roughness: 0.05, metalness: 0.6 }));
  screen.position.set(0.37, 0.53, 0);
  screen.rotation.y = Math.PI / 2;
  g.add(screen);
  // rounded canopy: half a cylinder running front to back
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.72, 20, 1, true, 0, Math.PI), yellow);
  canopy.rotation.z = Math.PI / 2;
  canopy.position.set(0.03, 0.56, 0);
  g.add(canopy);
  const backPanel = new THREE.Mesh(new THREE.CircleGeometry(0.21, 20, 0, Math.PI), black);
  backPanel.rotation.y = -Math.PI / 2;
  backPanel.position.set(-0.33, 0.56, 0);
  g.add(backPanel);
  // posts holding the canopy
  for (const [x, z] of [[0.36, 0.09], [0.36, -0.09], [-0.31, 0.19], [-0.31, -0.19]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.32, 6), black);
    post.position.set(x, 0.42, z);
    g.add(post);
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.34), black);
  seat.position.set(-0.2, 0.3, 0);
  g.add(seat);
  for (const [x, z] of [[0.36, 0], [-0.22, 0.2], [-0.22, -0.2]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 16), tyre);
    w.rotation.x = Math.PI / 2;
    w.position.set(x, 0.08, z);
    g.add(w);
  }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.4, 2.4), toneMapped: false }));
  lamp.position.set(0.44, 0.38, 0);
  g.add(lamp);
  const tail = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.4, 0.3), toneMapped: false });
  for (const z of [0.14, -0.14]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.05), tail);
    t.position.set(-0.34, 0.2, z);
    g.add(t);
  }
  g.scale.setScalar(1.4);
  return g;
}
