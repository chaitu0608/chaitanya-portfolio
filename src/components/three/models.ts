import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,

  Group,
  InstancedMesh,
  LatheGeometry,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,

  SphereGeometry,
  SpotLight,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { buildStudio } from "./studio";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  contactShadowTexture,
  feltTexture,
  idCardTexture,
  terminalTexture,

  weaveTextures,
} from "./textures";

// Workstation diorama, modelled procedurally in metres: a graphite desk on a
// graphite sled frame, a laptop, a 75% keyboard with instanced
// keycaps, an architect lamp, headphones on a stand, a mesh office chair,
// an ID card on its lanyard, a mug, a notebook and a small succulent.

export const DESK = { W: 1.6, D: 0.78, T: 0.032, H: 0.74 };
const H = DESK.H;
const Y = new Vector3(0, 1, 0);

type Disposable = { dispose: () => void };

export type KeyInfo = { x: number; z: number; w: number; press: number };

export type Workstation = {
  root: Group;
  /** Every mesh that should be part of the swarm assembly. */
  solids: Group;
  screen: Mesh;
  terminal: ReturnType<typeof terminalTexture>;
  card: Group;
  lanyard: Mesh;
  keyboard: { mesh: InstancedMesh; keys: KeyInfo[]; base: Matrix4[]; group: Group };
  chair: Group;
  lamp: { light: SpotLight; bulb: MeshStandardMaterial; head: Group; parts: Object3D[] };
  headphones: Group;
  anchors: Record<"monitor" | "card" | "lamp" | "headphones" | "keyboard" | "chair", Vector3>;
  disposables: Disposable[];
};

function rounded(w: number, h: number, d: number, r: number, seg = 3) {
  return new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2) * 0.999);
}

/** A flat strip that follows a curve lying on a horizontal plane. */
function ribbonGeometry(points: Vector3[], width: number, segments: number) {
  const curve = new CatmullRomCurve3(points, false, "centripetal");
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const side = new Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    side.crossVectors(tan, Y).normalize().multiplyScalar(width / 2);
    pos.push(p.x - side.x, p.y, p.z - side.z, p.x + side.x, p.y, p.z + side.z);
    nrm.push(0, 1, 0, 0, 1, 0);
    uv.push(t, 0, t, 1);
    if (i < segments) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  return g;
}

export function buildWorkstation(): Workstation {
  const disposables: Disposable[] = [];
  const track = <T extends Disposable>(item: T) => {
    disposables.push(item);
    return item;
  };

  // --- Materials, shared across every object that uses them -------------
  const weave = weaveTextures();
  track(weave.map);
  track(weave.alphaMap);
  const mat = {
    desk: track(new MeshStandardMaterial({ color: 0x303736, roughness: 0.52, metalness: 0.25 })),
    graphite: track(new MeshStandardMaterial({ color: 0x424d52, roughness: 0.38, metalness: 0.85 })),
    graphiteDark: track(new MeshStandardMaterial({ color: 0x232b30, roughness: 0.5, metalness: 0.7 })),
    chrome: track(new MeshStandardMaterial({ color: 0x89928d, roughness: 0.36, metalness: 1 })),
    plastic: track(new MeshStandardMaterial({ color: 0x141518, roughness: 0.55, metalness: 0.05 })),
    rubber: track(new MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.9, metalness: 0 })),
    aluminium: track(new MeshStandardMaterial({ color: 0x788988, roughness: 0.56, metalness: 0.56 })),
    seat: track(new MeshPhysicalMaterial({ map: track(feltTexture("#24272b")), roughness: 0.92, sheen: 0.6, sheenRoughness: 0.8, sheenColor: new Color(0x5b6068) })),
    weave: track(new MeshStandardMaterial({ map: weave.map, alphaMap: weave.alphaMap, alphaTest: 0.5, side: DoubleSide, roughness: 0.85 })),
    ceramic: track(new MeshStandardMaterial({ color: 0xd8d2c7, roughness: 0.32 })),
    coffee: track(new MeshStandardMaterial({ color: 0x2a160b, roughness: 0.15 })),
    leather: track(new MeshStandardMaterial({ color: 0x2b2a26, roughness: 0.7 })),
    paper: track(new MeshStandardMaterial({ color: 0xe6dfcf, roughness: 0.9 })),
    accent: track(new MeshStandardMaterial({ color: 0xd97a2b, roughness: 0.45 })),
    keyAlpha: track(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })),
    strap: track(new MeshStandardMaterial({ color: 0x226d54, roughness: 0.8, side: DoubleSide })),
    terracotta: track(new MeshStandardMaterial({ color: 0x9b5a3c, roughness: 0.85 })),
    leaf: track(new MeshStandardMaterial({ color: 0x5f8a5a, roughness: 0.6 })),
    smoked: track(new MeshPhysicalMaterial({ color: 0x0a0c0e, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, transparent: true, opacity: 0.18, depthWrite: false })),
    led: track(new MeshStandardMaterial({ color: 0xff8a3d, emissive: 0xff8a3d, emissiveIntensity: 1.6 })),
  };

  const root = new Group();
  const solids = new Group();
  root.add(solids);
  buildStudio(solids, disposables);

  const add = (geometry: BufferGeometry, material: Material, parent: Object3D, x = 0, y = 0, z = 0, shadow = true) => {
    track(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const rodBetween = (a: Vector3, b: Vector3, r: number, material: Material, parent: Object3D) => {
    const dir = new Vector3().subVectors(b, a);
    const mesh = add(new CylinderGeometry(r, r, dir.length(), 14), material, parent);
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(Y, dir.normalize());
    return mesh;
  };

  // --- Desk ----------------------------------------------------------------
  const desk = new Group();
  solids.add(desk);
  const topY = H - DESK.T / 2;
  add(rounded(DESK.W, DESK.T, DESK.D, 0.008, 4), mat.desk, desk, 0, topY, 0);
  // Sled legs: two posts, a foot rail and a top rail per side, with levellers.
  const postH = H - DESK.T;
  const postGeo = track(rounded(0.045, postH, 0.045, 0.006));
  const footGeo = track(rounded(0.05, 0.026, DESK.D - 0.06, 0.008));
  const railGeo = track(rounded(0.05, 0.034, DESK.D - 0.12, 0.006));
  const levelGeo = track(new CylinderGeometry(0.014, 0.016, 0.012, 16));
  for (const sx of [-1, 1]) {
    const x = sx * (DESK.W / 2 - 0.09);
    for (const sz of [-1, 1]) {
      const post = new Mesh(postGeo, mat.graphite);
      post.position.set(x, postH / 2 + 0.026, sz * (DESK.D / 2 - 0.1));
      post.castShadow = post.receiveShadow = true;
      desk.add(post);
      const leveller = new Mesh(levelGeo, mat.rubber);
      leveller.position.set(x, 0.006, sz * (DESK.D / 2 - 0.05));
      desk.add(leveller);
    }
    const foot = new Mesh(footGeo, mat.graphite);
    foot.position.set(x, 0.025, 0);
    foot.castShadow = foot.receiveShadow = true;
    desk.add(foot);
    const rail = new Mesh(railGeo, mat.graphite);
    rail.position.set(x, H - DESK.T - 0.017, 0);
    rail.castShadow = true;
    desk.add(rail);
  }
  add(rounded(DESK.W - 0.24, 0.05, 0.024, 0.006), mat.graphite, desk, 0, H - DESK.T - 0.05, -DESK.D / 2 + 0.11);
  // Cable tray under the back edge, and a grommet in the top.
  add(rounded(0.82, 0.055, 0.12, 0.006), mat.graphiteDark, desk, 0.05, H - DESK.T - 0.085, -DESK.D / 2 + 0.13);
  const grommet = add(new TorusGeometry(0.022, 0.005, 8, 28), mat.graphite, desk, 0.3, H + 0.001, -DESK.D / 2 + 0.07, false);
  grommet.rotation.x = Math.PI / 2;
  add(new CircleGeometry(0.02, 24), mat.rubber, desk, 0.3, H + 0.0008, -DESK.D / 2 + 0.07, false).rotation.x = -Math.PI / 2;
  // A milled laptop chassis with a recessed keyboard and a separate hinge.
  const laptop = new Group();
  solids.add(laptop);
  laptop.position.set(-0.035, H + 0.002, 0.02);
  laptop.rotation.y = 0.13;
  add(rounded(0.626, 0.026, 0.433, 0.012), mat.aluminium, laptop, 0, 0.013, 0);
  add(rounded(0.23, 0.002, 0.138, 0.001), mat.graphite, laptop, 0, 0.026, 0.122);
  add(rounded(0.226, 0.002, 0.134, 0.001), mat.aluminium, laptop, 0, 0.027, 0.122);
  add(rounded(0.096, 0.006, 0.004, 0.002), mat.graphite, laptop, 0, 0.023, 0.216);
  for (const z of [-0.14, -0.09, 0.14]) {
    add(rounded(0.002, 0.007, 0.025, 0.001), mat.rubber, laptop, 0.313, 0.013, z);
  }
  const hinge = add(new CylinderGeometry(0.012, 0.012, 0.54, 20), mat.graphiteDark, laptop, 0, 0.025, -0.2);
  hinge.rotation.z = Math.PI / 2;
  const monitor = new Group();
  monitor.rotation.x = -0.24;
  monitor.position.set(0, 0.026, -0.201);
  laptop.add(monitor);
  const screenCenterY = 0.206;
  add(rounded(0.626, 0.406, 0.015, 0.007), mat.aluminium, monitor, 0, screenCenterY, -0.006);
  add(rounded(0.618, 0.398, 0.006, 0.003), mat.rubber, monitor, 0, screenCenterY, 0);
  const terminal = terminalTexture();
  track(terminal.texture);
  const screenMat = track(new MeshStandardMaterial({
    map: terminal.texture, emissiveMap: terminal.texture, emissive: 0xffffff,
    emissiveIntensity: 0.85, roughness: 0.27, metalness: 0.36,
  }));
  const screen = add(new PlaneGeometry(0.594, 0.357), screenMat, monitor, 0, screenCenterY, 0.0036, false);
  add(new SphereGeometry(0.0021, 8, 6), mat.led, monitor, 0, 0.395, 0.004, false);
  const kb = new Group();
  kb.position.set(0, 0.017, -0.069);
  kb.scale.set(1.78, 0.38, 1.78);
  laptop.add(kb);
  const U = 0.019;
  add(rounded(0.296, 0.018, 0.119, 0.005, 2), mat.graphiteDark, kb, 0, 0.013, 0);
  const rows: [number, string][][] = [
    [[1, "a"], ...Array.from({ length: 12 }, () => [1, "k"] as [number, string]), [1, "m"], [1, "knob"]],
    [...Array.from({ length: 13 }, () => [1, "k"] as [number, string]), [2, "m"]],
    [[1.5, "m"], ...Array.from({ length: 12 }, () => [1, "k"] as [number, string]), [1.5, "m"]],
    [[1.75, "m"], ...Array.from({ length: 11 }, () => [1, "k"] as [number, string]), [2.25, "a"]],
    [[2.25, "m"], ...Array.from({ length: 10 }, () => [1, "k"] as [number, string]), [1.75, "m"], [1, "m"]],
    [[1.25, "m"], [1.25, "m"], [1.25, "m"], [6.25, "m"], [1, "m"], [1, "m"], [1, "m"], [1, "m"], [1, "m"]],
  ];
  const keys: KeyInfo[] = [];
  const keyColors: number[] = [];
  const palette = { k: 0x23292c, m: 0x303639, a: 0x42675c };
  rows.forEach((row, r) => {
    let x = -7.5 * U;
    const z = (r - 2.5) * U;
    for (const [w, kind] of row) {
      if (kind === "knob") {
        const knob = add(new CylinderGeometry(0.0075, 0.0075, 0.013, 28), mat.chrome, kb, x + (w * U) / 2, 0.031, z);
        knob.castShadow = true;
      } else {
        keys.push({ x: x + (w * U) / 2, z, w, press: 0 });
        keyColors.push(palette[kind as "k" | "m" | "a"]);
      }
      x += w * U;
    }
  });
  const keyGeo = track(rounded(U * 0.84, 0.011, U * 0.84, 0.0026, 2));
  const keyMesh = new InstancedMesh(keyGeo, mat.keyAlpha, keys.length);
  keyMesh.castShadow = true;
  keyMesh.receiveShadow = true;
  const dummy = new Object3D();
  const base: Matrix4[] = [];
  keys.forEach((k, i) => {
    dummy.position.set(k.x, 0.03, k.z);
    dummy.scale.set(1 + (k.w - 1) * (1 / 0.84), 1, 1);
    dummy.updateMatrix();
    base.push(dummy.matrix.clone());
    keyMesh.setMatrixAt(i, dummy.matrix);
    keyMesh.setColorAt(i, new Color(keyColors[i]));
  });
  keyMesh.instanceMatrix.needsUpdate = true;
  if (keyMesh.instanceColor) keyMesh.instanceColor.needsUpdate = true;
  kb.add(keyMesh);

  // --- Mouse ---------------------------------------------------------------
  const mouse = new Group();
  mouse.position.set(0.355, H, 0.054);
  mouse.rotation.y = -0.12;
  solids.add(mouse);
  const shell = add(new SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat.plastic, mouse, 0, 0.002, 0);
  shell.scale.set(0.031, 0.022, 0.056);
  const skirt = add(new CylinderGeometry(1, 1, 1, 32), mat.graphiteDark, mouse, 0, 0.0015, 0);
  skirt.scale.set(0.031, 0.003, 0.056);
  add(new PlaneGeometry(0.0009, 0.028), mat.rubber, mouse, 0, 0.0222, -0.028, false).rotation.x = -Math.PI / 2 + 0.35;
  const wheel = add(new CylinderGeometry(0.0045, 0.0045, 0.004, 16), mat.rubber, mouse, 0, 0.021, -0.024, false);
  wheel.rotation.z = Math.PI / 2;

  // --- Mug, notebook and pen, succulent -----------------------------------
  const mugProfile = [
    [0, 0], [0.034, 0], [0.038, 0.004], [0.039, 0.088], [0.0355, 0.09], [0.0345, 0.01], [0, 0.01],
  ].map(([x, y]) => new Vector2(x, y));
  const mug = new Group();
  mug.position.set(-0.47, H, 0.13);
  solids.add(mug);
  add(new LatheGeometry(mugProfile, 40), mat.ceramic, mug);
  const handle = add(new TorusGeometry(0.022, 0.0055, 10, 24, Math.PI), mat.ceramic, mug, 0.038, 0.045, 0);
  handle.rotation.z = -Math.PI / 2;
  add(new CircleGeometry(0.0345, 32), mat.coffee, mug, 0, 0.074, 0, false).rotation.x = -Math.PI / 2;

  const notebook = new Group();
  notebook.position.set(-0.6, H, -0.1);
  notebook.rotation.y = 0.22;
  solids.add(notebook);
  add(rounded(0.148, 0.016, 0.21, 0.003, 2), mat.leather, notebook, 0, 0.008, 0);
  add(rounded(0.14, 0.012, 0.204, 0.001, 1), mat.paper, notebook, 0.005, 0.008, 0, false);
  add(rounded(0.005, 0.0168, 0.212, 0.0015, 1), mat.accent, notebook, 0.05, 0.008, 0, false);
  const pen = add(new CylinderGeometry(0.004, 0.004, 0.14, 14), mat.graphite, notebook, -0.09, 0.004, 0.01);
  pen.rotation.x = Math.PI / 2;
  pen.rotation.z = 0.25;

  const plant = new Group();
  plant.position.set(0.397, H, -0.26);
  solids.add(plant);
  const potProfile = [[0, 0], [0.038, 0], [0.046, 0.07], [0.05, 0.072], [0.05, 0.078], [0.043, 0.078], [0, 0.06]].map(([x, y]) => new Vector2(x, y));
  add(new LatheGeometry(potProfile, 32), mat.terracotta, plant);
  add(new CircleGeometry(0.043, 24), mat.rubber, plant, 0, 0.07, 0, false).rotation.x = -Math.PI / 2;
  const leafGeo = track(new SphereGeometry(1, 14, 10));
  const leaves = new InstancedMesh(leafGeo, mat.leaf, 11);
  leaves.castShadow = true;
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + (i % 2) * 0.3;
    const tilt = i < 6 ? 0.9 : 0.45;
    dummy.position.set(Math.cos(a) * 0.018, 0.09 + (i < 6 ? 0 : 0.015), Math.sin(a) * 0.018);
    dummy.rotation.set(0, -a, tilt);
    dummy.scale.set(0.034, 0.009, 0.014);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
  }
  plant.add(leaves);

  // --- Architect lamp ------------------------------------------------------
  const lampGroup = new Group();
  solids.add(lampGroup);
  const lampBase = new Vector3(-0.6, H, -0.27);
  add(new CylinderGeometry(0.066, 0.074, 0.022, 36), mat.graphite, lampGroup, lampBase.x, lampBase.y + 0.011, lampBase.z);
  add(new CylinderGeometry(0.008, 0.008, 0.006, 16), mat.accent, lampGroup, lampBase.x + 0.04, lampBase.y + 0.025, lampBase.z + 0.02, false);
  const p0 = new Vector3(lampBase.x, H + 0.04, lampBase.z);
  const p1 = new Vector3(-0.53, H + 0.34, -0.3);
  const p2 = new Vector3(-0.33, H + 0.42, -0.16);
  const lampTarget = new Vector3(-0.39, H, 0.01);
  add(new CylinderGeometry(0.012, 0.012, 0.03, 18), mat.graphiteDark, lampGroup, p0.x, p0.y - 0.012, p0.z);
  for (const off of [-0.011, 0.011]) {
    const o = new Vector3(0, 0, off);
    rodBetween(p0.clone().add(o), p1.clone().add(o), 0.0045, mat.graphite, lampGroup);
    rodBetween(p1.clone().add(o), p2.clone().add(o), 0.0045, mat.graphite, lampGroup);
  }
  // Tension spring alongside the lower arm.
  const springDir = new Vector3().subVectors(p1, p0);
  const springLen = springDir.length() * 0.55;
  springDir.normalize();
  const springStart = p0.clone().addScaledVector(springDir, 0.07).add(new Vector3(0.016, 0, 0));
  const q = new Quaternion().setFromUnitVectors(Y, springDir);
  const helix: Vector3[] = [];
  for (let i = 0; i <= 220; i++) {
    const t = i / 220;
    const a = t * Math.PI * 2 * 22;
    helix.push(new Vector3(Math.cos(a) * 0.0045, t * springLen, Math.sin(a) * 0.0045).applyQuaternion(q).add(springStart));
  }
  add(new TubeGeometry(new CatmullRomCurve3(helix), 440, 0.0009, 5, false), mat.chrome, lampGroup, 0, 0, 0, false);
  const elbow = add(new CylinderGeometry(0.013, 0.013, 0.036, 18), mat.graphiteDark, lampGroup, p1.x, p1.y, p1.z);
  elbow.rotation.x = Math.PI / 2;

  const head = new Group();
  head.position.copy(p2);
  head.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), new Vector3().subVectors(lampTarget, p2).normalize());
  lampGroup.add(head);
  const shadeProfile = [[0.012, 0.03], [0.016, 0.02], [0.03, -0.01], [0.058, -0.075], [0.061, -0.078]].map(([x, y]) => new Vector2(x, y));
  const shadeMat = track(new MeshStandardMaterial({ color: 0xc68e54, roughness: 0.4, metalness: 0.75, side: DoubleSide }));
  add(new LatheGeometry(shadeProfile, 40), shadeMat, head);
  add(new CylinderGeometry(0.018, 0.018, 0.03, 18), mat.graphiteDark, head, 0, 0.042, 0);
  const bulbMat = track(new MeshStandardMaterial({ color: 0xfff1dc, emissive: 0xffc58a, emissiveIntensity: 2.2, toneMapped: true }));
  add(new SphereGeometry(0.022, 20, 14), bulbMat, head, 0, -0.03, 0, false);
  const lampLight = new SpotLight(0xffc68f, 0.19, 2.2, 0.62, 0.7, 2);
  lampLight.position.copy(p2).addScaledVector(new Vector3().subVectors(lampTarget, p2).normalize(), 0.03);
  lampLight.target.position.copy(lampTarget);
  root.add(lampLight, lampLight.target);

  // --- Headphones on a stand ----------------------------------------------
  const phones = new Group();
  phones.position.set(0.67, H, 0.23);
  phones.rotation.y = -0.5;
  solids.add(phones);
  add(new CylinderGeometry(0.055, 0.06, 0.012, 36), mat.graphite, phones, 0, 0.006, 0);
  add(new CylinderGeometry(0.0065, 0.0065, 0.27, 14), mat.graphite, phones, 0, 0.147, 0);
  const saddle = add(new TorusGeometry(0.034, 0.008, 10, 28, Math.PI), mat.rubber, phones, 0, 0.282, 0);
  saddle.rotation.y = Math.PI / 2;
  const bandY = 0.29 - 0.094 + 0.011;
  add(new TorusGeometry(0.094, 0.01, 12, 56, Math.PI), mat.plastic, phones, 0, bandY, 0);
  add(new TorusGeometry(0.087, 0.006, 10, 56, Math.PI), mat.leather, phones, 0, bandY - 0.002, 0);
  for (const sx of [-1, 1]) {
    const cup = new Group();
    cup.position.set(sx * 0.1, bandY - 0.05, 0);
    phones.add(cup);
    add(rounded(0.012, 0.06, 0.016, 0.004), mat.chrome, cup, 0, 0.04, 0);
    const shellCup = add(new CylinderGeometry(0.046, 0.046, 0.03, 36), mat.plastic, cup);
    shellCup.rotation.z = Math.PI / 2;
    const cap = add(new CylinderGeometry(0.03, 0.03, 0.004, 32), mat.graphite, cup, sx * 0.016, 0, 0, false);
    cap.rotation.z = Math.PI / 2;
    const cushion = add(new TorusGeometry(0.035, 0.012, 12, 32), mat.leather, cup, -sx * 0.018, 0, 0);
    cushion.rotation.y = Math.PI / 2;
  }

  // --- Office chair --------------------------------------------------------
  const chair = new Group();
  chair.position.set(-0.16, 0, 0.71);
  chair.rotation.y = Math.PI - 0.3;
  solids.add(chair);
  const legGeo = track(rounded(0.3, 0.032, 0.045, 0.01));
  legGeo.translate(0.15, 0, 0);
  const legs = new InstancedMesh(legGeo, mat.graphite, 5);
  const casterGeo = track(new CylinderGeometry(0.024, 0.024, 0.022, 20));
  casterGeo.rotateX(Math.PI / 2);
  const casters = new InstancedMesh(casterGeo, mat.rubber, 5);
  legs.castShadow = casters.castShadow = true;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    dummy.position.set(0, 0.07, 0);
    dummy.rotation.set(0, a, -0.08);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    legs.setMatrixAt(i, dummy.matrix);
    dummy.position.set(Math.cos(a) * 0.29, 0.024, -Math.sin(a) * 0.29);
    dummy.rotation.set(0, a + Math.PI / 2, 0);
    dummy.updateMatrix();
    casters.setMatrixAt(i, dummy.matrix);
  }
  chair.add(legs, casters);
  add(new CylinderGeometry(0.042, 0.05, 0.05, 24), mat.graphite, chair, 0, 0.08, 0);
  add(new CylinderGeometry(0.03, 0.03, 0.13, 20), mat.plastic, chair, 0, 0.16, 0);
  add(new CylinderGeometry(0.02, 0.02, 0.12, 20), mat.chrome, chair, 0, 0.28, 0);
  add(rounded(0.22, 0.04, 0.2, 0.01), mat.graphiteDark, chair, 0, 0.35, 0);
  add(rounded(0.5, 0.075, 0.48, 0.032, 4), mat.seat, chair, 0, 0.405, 0.01);
  // Back: a tubular frame with a woven mesh panel bent around the sitter.
  const backGroup = new Group();
  backGroup.position.set(0, 0.47, -0.25);
  backGroup.rotation.x = -0.18;
  chair.add(backGroup);
  const bwid = 0.46;
  const bht = 0.52;
  const curve = (x: number) => (x / (bwid / 2)) ** 2 * 0.05;
  const framePts: Vector3[] = [];
  // A squircle: a circle pushed out towards its bounding box.
  for (let i = 0; i < 48; i++) {
    const t = (i / 48) * Math.PI * 2;
    const sx = Math.sign(Math.cos(t)) * Math.min(1, Math.abs(Math.cos(t)) * 1.35) * (bwid / 2);
    const sy = bht / 2 + Math.sign(Math.sin(t)) * Math.min(1, Math.abs(Math.sin(t)) * 1.35) * (bht / 2);
    framePts.push(new Vector3(sx, sy, curve(sx)));
  }
  add(new TubeGeometry(new CatmullRomCurve3(framePts, true), 160, 0.011, 10, true), mat.graphiteDark, backGroup);
  const meshGeo = new PlaneGeometry(bwid - 0.02, bht - 0.02, 20, 1);
  const mp = meshGeo.attributes.position;
  for (let i = 0; i < mp.count; i++) mp.setZ(i, curve(mp.getX(i)));
  meshGeo.translate(0, bht / 2, 0);
  meshGeo.computeVertexNormals();
  add(meshGeo, mat.weave, backGroup);
  const spine = add(rounded(0.05, 0.3, 0.026, 0.01), mat.graphite, chair, 0, 0.5, -0.24);
  spine.rotation.x = -0.25;
  for (const sx of [-1, 1]) {
    add(rounded(0.028, 0.2, 0.05, 0.01), mat.graphite, chair, sx * 0.26, 0.5, -0.02);
    add(rounded(0.07, 0.026, 0.24, 0.012), mat.rubber, chair, sx * 0.26, 0.61, 0.0);
  }

  // --- ID card on its lanyard ---------------------------------------------
  const card = new Group();
  card.position.set(0.416, H + 0.002, 0.258);
  card.rotation.y = 0.36;
  solids.add(card);
  const cw = 0.197;
  const ch = 0.124;
  add(rounded(cw, 0.003, ch, 0.0012, 2), mat.plastic, card, 0, 0, 0);
  for (const side of [1, -1]) {
    const cardTex = track(idCardTexture(side === 1));
    const face = add(new PlaneGeometry(cw - 0.002, ch - 0.002),
      track(new MeshStandardMaterial({ map: cardTex, roughness: 0.62 })),
      card, 0, side * 0.0017, 0, false);
    face.rotation.x = -side * Math.PI / 2;
    if (side === -1) face.rotation.z = Math.PI;
  }
  const clip = add(rounded(0.018, 0.005, 0.016, 0.002), mat.graphite, card, 0, 0.002, -ch / 2 - 0.01);
  clip.castShadow = true;
  const ring = add(new TorusGeometry(0.007, 0.0016, 8, 20), mat.graphite, card, 0, 0.002, -ch / 2 - 0.022, false);
  ring.rotation.x = Math.PI / 2;
  // Lanyard loops across the desk back towards the monitor.
  const lanyard = add(
    ribbonGeometry([
      new Vector3(0, 0, -0.087),
      new Vector3(-0.036, 0, -0.152),
      new Vector3(-0.025, 0, -0.234),
      new Vector3(0.038, 0, -0.253),
      new Vector3(0.069, 0, -0.21),
      new Vector3(0.045, 0, -0.154),
      new Vector3(0, 0, -0.087),
    ], 0.011, 80),
    mat.strap, card, 0, 0.001, 0, false,
  );

  // --- Contact shadows: soft blobs under every grounded object -------------
  const blobTex = track(contactShadowTexture());
  const blobMat = track(new MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.9 }));
  const blobGeo = track(new PlaneGeometry(1, 1));
  blobGeo.rotateX(-Math.PI / 2);
  const blob = (x: number, y: number, z: number, sx: number, sz: number) => {
    const m = new Mesh(blobGeo, blobMat);
    m.position.set(x, y + 0.0012, z);
    m.scale.set(sx, 1, sz);
    m.renderOrder = 1;
    root.add(m);
  };
  blob(-0.035, H, 0.02, 0.95, 0.68);
  blob(0.416, H, 0.258, 0.31, 0.18);
  blob(0.355, H, 0.054, 0.08, 0.12); // mouse
  blob(-0.47, H, 0.13, 0.12, 0.12); // mug
  blob(-0.6, H, -0.27, 0.2, 0.2); // lamp
  blob(0.67, H, 0.23, 0.16, 0.16); // headphones
  blob(0.397, H, -0.26, 0.13, 0.13); // plant
  blob(0.625, H, -0.16, 0.39, 0.55);
  blob(-0.16, 0, 0.71, 0.98, 0.93); // chair
  for (const sx of [-1, 1]) blob(sx * (DESK.W / 2 - 0.09), 0, 0, 0.18, DESK.D + 0.1);

  // Anchors for the overlay labels (world space).
  const anchors = {
    monitor: new Vector3(-0.28, H + screenCenterY + 0.16, -0.23),
    card: card.position.clone().add(new Vector3(0, 0.005, 0)),
    lamp: p2.clone().add(new Vector3(0, 0.03, 0)),
    headphones: new Vector3(0.67, H + 0.3, 0.23),
    keyboard: new Vector3(-0.15, H + 0.03, 0.08),
    chair: new Vector3(-0.24, 0.82, 0.96),
  };

  return {
    root,
    solids,
    screen,
    terminal,
    card,
    lanyard,
    keyboard: { mesh: keyMesh, keys, base, group: kb },
    chair,
    lamp: { light: lampLight, bulb: bulbMat, head, parts: [lampGroup] },
    headphones: phones,
    anchors,
    disposables,
  };
}
