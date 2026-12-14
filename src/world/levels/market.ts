import {
  BufferAttribute,
  Color,
  ConeGeometry,
  DoubleSide,
  Euler,
  Group,
  InstancedMesh,
  type Intersection,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Quaternion,
  Scene,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";
import {
  Bin,
  buildPlinth,
  canvas,
  colorTexture,
  crateWood,
  latticeAlpha,
  rounded,
  seeded,
} from "../kit";
import type { Level } from "../types";

// The family fruit yard at APMC: weathered timber crates of Alphonso mangoes,
// a green field crate, stacked strawberry punnet trays, a bench scale and the
// lot sheet. Click a mango to weigh it, click a top crate to tip it over
// (Rapier physics, loaded on the first tip), click the scale to clear it.

type Crate = {
  group: Group;
  w: number;
  d: number;
  h: number;
  /** Indices into the mango instance list resting in this crate. */
  mangoes: number[];
  tipped: boolean;
  top: boolean;
};

type Mango = {
  home: Matrix4;
  matrix: Matrix4;
  crate: number;
  onScale: boolean;
  /** Arc tween towards a target matrix. */
  hop?: { from: Matrix4; to: Matrix4; start: number; ms: number; lift: number };
  weight: number;
};

const WOOD = { w: 0.5, d: 0.34, h: 0.15, t: 0.011 };
const MANGO = new Vector3(0.048, 0.04, 0.062);

function mangoGeometry() {
  const g = new SphereGeometry(1, 22, 16);
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const base = new Color(0xf6a21e);
  const blush = new Color(0xd9451c);
  const stem = new Color(0x9fb24a);
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Kidney curve, a fuller shoulder and a pointed beak.
    const bent = x + 0.16 * z * z - 0.06;
    const beak = z < -0.4 ? 1 - (z + 0.4) * -0.35 : 1;
    pos.setXYZ(i, bent * beak, y * (0.95 + 0.06 * z), z * (1 + 0.05 * Math.max(0, -x)));
    c.copy(base)
      .lerp(blush, Math.max(0, Math.min(1, x * 0.8 + y * 0.55 + 0.1)))
      .lerp(stem, Math.max(0, z - 0.55) * 1.6);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new BufferAttribute(colors, 3));
  g.computeVertexNormals();
  g.scale(MANGO.x, MANGO.y, MANGO.z);
  return g;
}

function strawberryTexture(bin: Bin) {
  const { c, ctx } = canvas(256, 256);
  const grd = ctx.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, "#c41d22");
  grd.addColorStop(0.75, "#d9302a");
  grd.addColorStop(1, "#e9d6a4");
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 256, 256);
  const rnd = seeded(3);
  for (let row = 0; row < 14; row++) {
    for (let col = 0; col < 18; col++) {
      const x = (col + (row % 2) * 0.5) * (256 / 18) + rnd() * 3;
      const y = 12 + row * 16 + rnd() * 3;
      ctx.fillStyle = "rgba(120,10,12,0.55)";
      ctx.beginPath();
      ctx.ellipse(x, y + 1, 3.2, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f3d36b";
      ctx.beginPath();
      ctx.ellipse(x, y, 1.3, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return bin.add(colorTexture(c));
}

function lcdTexture(bin: Bin) {
  const { c, ctx } = canvas(256, 96);
  const texture = bin.add(colorTexture(c));
  const draw = (kg: number) => {
    ctx.fillStyle = "#0e1a14";
    ctx.fillRect(0, 0, 256, 96);
    ctx.fillStyle = "rgba(124,240,198,0.08)";
    ctx.font = "600 58px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText("8.888", 214, 70);
    ctx.fillStyle = "#7cf0c6";
    ctx.fillText(kg.toFixed(3), 214, 70);
    ctx.font = "500 18px 'JetBrains Mono', monospace";
    ctx.fillText("kg", 246, 70);
    ctx.textAlign = "left";
    ctx.fillStyle = kg > 0 ? "#7cf0c6" : "rgba(124,240,198,0.25)";
    ctx.fillText("● STABLE", 14, 24);
    texture.needsUpdate = true;
  };
  draw(0);
  return { texture, draw };
}

function lotSheetTexture(bin: Bin) {
  const { c, ctx } = canvas(320, 440);
  ctx.fillStyle = "#f4f1e8";
  ctx.fillRect(0, 0, 320, 440);
  ctx.fillStyle = "#1b1d1f";
  ctx.font = "700 26px Geist, sans-serif";
  ctx.fillText("LOT 0608", 24, 56);
  ctx.font = "500 15px 'JetBrains Mono', monospace";
  ctx.fillStyle = "#5c6266";
  ctx.fillText("APMC VASHI · NAVI MUMBAI", 24, 84);
  const rows = [
    ["Alphonso (Hapus)", "4 dz", "export"],
    ["Kesar", "6 dz", "retail"],
    ["Strawberry · Mahabaleshwar", "12 tr", "retail"],
    ["Alphonso · grade A", "8 dz", "export"],
  ];
  ctx.strokeStyle = "#d8d3c5";
  rows.forEach(([a, b, d], i) => {
    const y = 132 + i * 54;
    ctx.beginPath();
    ctx.moveTo(24, y + 16);
    ctx.lineTo(296, y + 16);
    ctx.stroke();
    ctx.fillStyle = "#1b1d1f";
    ctx.font = "500 15px Geist, sans-serif";
    ctx.fillText(a, 24, y);
    ctx.fillStyle = "#5c6266";
    ctx.font = "500 13px 'JetBrains Mono', monospace";
    ctx.fillText(`${b} · ${d}`, 200, y);
  });
  ctx.strokeStyle = "#1f8f63";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(30, 390);
  ctx.bezierCurveTo(70, 350, 90, 420, 130, 380);
  ctx.bezierCurveTo(150, 360, 170, 400, 210, 372);
  ctx.stroke();
  return bin.add(colorTexture(c));
}

function stencilTexture(bin: Bin) {
  const { c, ctx } = canvas(512, 96);
  ctx.clearRect(0, 0, 512, 96);
  ctx.fillStyle = "rgba(236,224,200,0.82)";
  ctx.font = "800 54px 'Arial Black', Geist, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("APMC EXPORT", 256, 68);
  // Stencil bridges.
  ctx.globalCompositeOperation = "destination-out";
  for (let x = 30; x < 500; x += 37) ctx.fillRect(x, 40, 3, 8);
  return bin.add(colorTexture(c));
}

export function buildMarket(): Level {
  const bin = new Bin();
  const scene = new Scene();
  const solids = new Group();
  scene.add(solids);
  scene.add(buildPlinth(bin));

  const unit = bin.add(rounded(1, 1, 1, 0.12, 2));
  const woodTex = crateWood(bin);
  const wood = bin.add(new MeshStandardMaterial({ map: woodTex, roughness: 0.86, metalness: 0 }));
  const woodDark = bin.add(new MeshStandardMaterial({ color: 0x2c2118, roughness: 0.95 }));

  // --- Timber crates ------------------------------------------------------------
  const crates: Crate[] = [];
  const slatMatrices: Matrix4[] = [];
  const slatColors: Color[] = [];
  const slatOwner: number[] = [];
  const rnd = seeded(11);
  const m4 = new Matrix4();
  const q = new Quaternion();
  const s = new Vector3();
  const p = new Vector3();

  const addSlat = (crate: number, x: number, y: number, z: number, w: number, h: number, d: number) => {
    slatMatrices.push(new Matrix4().compose(p.set(x, y, z), q.identity(), s.set(w, h, d)));
    slatColors.push(new Color().setHSL(0.075 + rnd() * 0.02, 0.28 + rnd() * 0.12, 0.42 + rnd() * 0.18));
    slatOwner.push(crate);
  };

  const timberCrate = (x: number, z: number, level: number, rotY: number, top: boolean) => {
    const { w, d, h, t } = WOOD;
    const g = new Group();
    g.position.set(x, level * (h + 0.004), z);
    g.userData.stack = `${x},${z}`;
    g.rotation.y = rotY;
    solids.add(g);
    const idx = crates.length;
    crates.push({ group: g, w, d, h, mangoes: [], tipped: false, top });
    const start = slatMatrices.length;
    // Base boards.
    for (let i = 0; i < 4; i++) addSlat(idx, 0, t / 2, -d / 2 + d * (0.13 + i * 0.25), w - 0.01, t, d * 0.2);
    // Long walls: two boards each, with a gap between them.
    for (const sz of [-1, 1]) {
      addSlat(idx, 0, h * 0.27, sz * (d / 2 - t / 2), w, h * 0.42, t);
      addSlat(idx, 0, h * 0.78, sz * (d / 2 - t / 2), w, h * 0.38, t);
    }
    // End walls with a hand slot between the boards.
    for (const sx of [-1, 1]) {
      addSlat(idx, sx * (w / 2 - t / 2), h * 0.3, 0, t, h * 0.5, d - t * 2);
      addSlat(idx, sx * (w / 2 - t / 2), h * 0.88, 0, t, h * 0.2, d - t * 2);
      // Corner posts.
      for (const sz of [-1, 1]) addSlat(idx, sx * (w / 2 - t * 1.6), h / 2, sz * (d / 2 - t * 1.6), t * 2, h, t * 2);
    }
    // Store slat matrices in crate-local space; they are baked to world below.
    return { idx, start, end: slatMatrices.length };
  };

  const stacks: { x: number; z: number; n: number; rot: number }[] = [
    { x: -0.56, z: 0.3, n: 2, rot: 0 },
    { x: -0.12, z: -0.3, n: 3, rot: 0 },
  ];
  const ranges: ReturnType<typeof timberCrate>[] = [];
  for (const st of stacks) {
    for (let level = 0; level < st.n; level++) ranges.push(timberCrate(st.x, st.z, level, st.rot, level === st.n - 1));
  }
  solids.updateMatrixWorld(true);
  const slats = new InstancedMesh(unit, wood, slatMatrices.length);
  slats.name = "slats";
  slats.castShadow = slats.receiveShadow = true;
  const crateBase: Matrix4[] = [];
  for (const r of ranges) {
    const crateWorld = crates[r.idx].group.matrixWorld;
    for (let i = r.start; i < r.end; i++) {
      const world = new Matrix4().multiplyMatrices(crateWorld, slatMatrices[i]);
      crateBase[i] = slatMatrices[i];
      slats.setMatrixAt(i, world);
      slats.setColorAt(i, slatColors[i]);
    }
  }
  scene.add(slats);

  // Stencil on the middle crate of the tall stack, facing the camera (+z).
  const stencil = new Mesh(
    bin.add(new PlaneGeometry(0.36, 0.068)),
    bin.add(new MeshStandardMaterial({ map: stencilTexture(bin), transparent: true, roughness: 0.9, depthWrite: false })),
  );
  const mid = crates[3].group;
  stencil.position.set(0, WOOD.h * 0.78, WOOD.d / 2 + 0.0015);
  mid.add(stencil);

  // --- Mangoes ------------------------------------------------------------------
  const mangoGeo = bin.add(mangoGeometry());
  const mangoMat = bin.add(
    new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.5, sheen: 0.3, sheenColor: new Color(0xfff0c0) }),
  );
  const mangoes: Mango[] = [];
  const e = new Euler();
  const placeMango = (matrix: Matrix4, crate: number) => {
    const weight = 0.24 + rnd() * 0.09;
    mangoes.push({ home: matrix.clone(), matrix: matrix.clone(), crate, onScale: false, weight });
    if (crate >= 0) crates[crate].mangoes.push(mangoes.length - 1);
  };
  crates.forEach((crate, ci) => {
    const g = crate.group;
    const cols = 5;
    const rows = 3;
    for (let layer = 0; layer < (crate.top ? 2 : 1); layer++) {
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const lx = -WOOD.w / 2 + 0.06 + i * ((WOOD.w - 0.12) / (cols - 1)) + (rnd() - 0.5) * 0.012;
          const lz = -WOOD.d / 2 + 0.07 + j * ((WOOD.d - 0.14) / (rows - 1)) + (rnd() - 0.5) * 0.012;
          const ly = 0.05 + layer * 0.07 + (layer ? 0.01 : 0) + (crate.top && layer ? 0.004 : 0);
          if (layer === 1 && (i + j) % 2 === 1 && rnd() > 0.4) continue;
          e.set((rnd() - 0.5) * 0.5, rnd() * Math.PI * 2, Math.PI / 2 + (rnd() - 0.5) * 0.4);
          q.setFromEuler(e);
          const local = new Matrix4().compose(p.set(lx, ly, lz), q, s.set(1, 1, 1));
          placeMango(new Matrix4().multiplyMatrices(g.matrixWorld, local), ci);
        }
      }
    }
  });
  // Two loose mangoes at the front edge, as in the yard.
  for (const [x, z, r] of [
    [-0.42, 0.7, 0.4],
    [-0.3, 0.78, 2.1],
  ]) {
    e.set(0, r, Math.PI / 2 - 0.1);
    q.setFromEuler(e);
    placeMango(new Matrix4().compose(p.set(x, MANGO.x * 0.95, z), q, s.set(1.08, 1.08, 1.08)), -1);
  }
  const mangoMesh = new InstancedMesh(mangoGeo, mangoMat, mangoes.length);
  mangoMesh.name = "mangoes";
  mangoMesh.castShadow = mangoMesh.receiveShadow = true;
  mangoes.forEach((m, i) => {
    mangoMesh.setMatrixAt(i, m.matrix);
    mangoMesh.setColorAt(i, new Color().setHSL(0.11 + rnd() * 0.03, 0.25, 0.9 + rnd() * 0.1));
  });
  scene.add(mangoMesh);

  // --- Plastic crates: green field crate and white strawberry trays ---------------
  const plasticCrate = (
    color: number,
    x: number,
    z: number,
    y: number,
    w: number,
    d: number,
    h: number,
    stripe?: number,
  ) => {
    const g = new Group();
    g.position.set(x, y, z);
    solids.add(g);
    const lattice = latticeAlpha(bin, 9, 3);
    const wall = bin.add(
      new MeshStandardMaterial({ color, roughness: 0.55, alphaMap: lattice, alphaTest: 0.5, side: DoubleSide }),
    );
    const solid = bin.add(new MeshStandardMaterial({ color, roughness: 0.55 }));
    const t = 0.008;
    const add = (mat: MeshStandardMaterial, mx: number, my: number, mz: number, sw: number, sh: number, sd: number) => {
      const m = new Mesh(unit, mat);
      m.position.set(mx, my, mz);
      m.scale.set(sw, sh, sd);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      return m;
    };
    add(solid, 0, t / 2, 0, w, t, d);
    for (const sz of [-1, 1]) add(wall, 0, h / 2, sz * (d / 2 - t / 2), w, h, t);
    for (const sx of [-1, 1]) add(wall, sx * (w / 2 - t / 2), h / 2, 0, t, h, d);
    // Rim, and the red bands on the strawberry trays.
    const rim = stripe ? bin.add(new MeshStandardMaterial({ color: stripe, roughness: 0.5 })) : solid;
    for (const sz of [-1, 1]) add(rim, 0, h - 0.006, sz * (d / 2 - t / 2), w + 0.004, 0.012, t * 1.6);
    for (const sx of [-1, 1]) add(rim, sx * (w / 2 - t / 2), h - 0.006, 0, t * 1.6, 0.012, d + 0.004);
    if (stripe) {
      for (const sz of [-1, 1]) add(rim, 0, h * 0.42, sz * (d / 2 - t / 2), w + 0.002, 0.008, t * 1.4);
    }
    return g;
  };

  const green = plasticCrate(0x2d6a43, 0.44, -0.56, 0, 0.5, 0.36, 0.17);
  // Mangoes heaped in the green crate.
  const heap: Matrix4[] = [];
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 3; j++) {
      e.set((rnd() - 0.5) * 0.6, rnd() * 6, Math.PI / 2 + (rnd() - 0.5) * 0.5);
      q.setFromEuler(e);
      heap.push(new Matrix4().compose(p.set(0.44 - 0.19 + i * 0.095, 0.12 + rnd() * 0.02, -0.56 - 0.11 + j * 0.11), q, s.set(1, 1, 1)));
    }
  }
  const heapMesh = new InstancedMesh(mangoGeo, mangoMat, heap.length);
  heap.forEach((h, i) => {
    heapMesh.setMatrixAt(i, h);
    heapMesh.setColorAt(i, new Color().setHSL(0.12 + rnd() * 0.03, 0.25, 0.92));
  });
  heapMesh.castShadow = heapMesh.receiveShadow = true;
  solids.add(heapMesh);
  void green;

  const trayH = 0.1;
  const berryGeo = bin.add(
    new LatheGeometry(
      [
        [0, -1],
        [0.32, -0.82],
        [0.68, -0.35],
        [0.85, 0.15],
        [0.78, 0.55],
        [0.48, 0.8],
        [0, 0.84],
      ].map(([x, y]) => new Vector2(x, y)),
      18,
    ),
  );
  berryGeo.scale(0.022, 0.026, 0.022);
  berryGeo.rotateX(Math.PI); // tip down
  const berryMat = bin.add(new MeshPhysicalMaterial({ map: strawberryTexture(bin), roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 }));
  const calyxGeo = bin.add(new ConeGeometry(0.02, 0.008, 6, 1, true));
  const calyxMat = bin.add(new MeshStandardMaterial({ color: 0x4f8a3a, roughness: 0.7, side: DoubleSide }));
  const berries: Matrix4[] = [];
  for (let level = 0; level < 2; level++) {
    const y = level * (trayH + 0.003);
    plasticCrate(0xf2efe8, 0.64, 0.02, y, 0.38, 0.3, trayH, 0xc7362f);
    if (level === 1) {
      for (let i = 0; i < 7; i++) {
        for (let j = 0; j < 5; j++) {
          e.set((rnd() - 0.5) * 0.8, rnd() * 6, (rnd() - 0.5) * 0.8);
          q.setFromEuler(e);
          berries.push(
            new Matrix4().compose(p.set(0.64 - 0.15 + i * 0.05 + (rnd() - 0.5) * 0.01, y + 0.09 + rnd() * 0.01, 0.02 - 0.11 + j * 0.055), q, s.set(1, 1, 1)),
          );
        }
      }
    }
  }
  const berryMesh = new InstancedMesh(berryGeo, berryMat, berries.length);
  const calyxMesh = new InstancedMesh(calyxGeo, calyxMat, berries.length);
  const up = new Matrix4().makeTranslation(0, 0.024, 0);
  berries.forEach((b, i) => {
    berryMesh.setMatrixAt(i, b);
    calyxMesh.setMatrixAt(i, new Matrix4().multiplyMatrices(b, up));
  });
  berryMesh.castShadow = true;
  solids.add(berryMesh, calyxMesh);

  // --- Bench scale -----------------------------------------------------------------
  const scale = new Group();
  scale.position.set(0.55, 0, 0.56);
  scale.rotation.y = -0.35;
  solids.add(scale);
  const graphite = bin.add(new MeshStandardMaterial({ color: 0x202326, roughness: 0.45, metalness: 0.4 }));
  const steel = bin.add(new MeshStandardMaterial({ color: 0xd2d6da, roughness: 0.28, metalness: 1 }));
  const scaleBody = new Mesh(bin.add(rounded(0.24, 0.05, 0.2, 0.014, 3)), graphite);
  scaleBody.position.y = 0.025;
  const platter = new Mesh(bin.add(rounded(0.21, 0.008, 0.15, 0.004, 2)), steel);
  platter.position.set(0, 0.058, -0.016);
  const lcd = lcdTexture(bin);
  const display = new Mesh(bin.add(new PlaneGeometry(0.11, 0.032)), bin.add(new MeshStandardMaterial({ map: lcd.texture, emissive: 0xffffff, emissiveMap: lcd.texture, emissiveIntensity: 0.7, roughness: 0.3 })));
  display.position.set(-0.03, 0.04, 0.1005);
  const buttons = new InstancedMesh(bin.add(rounded(0.016, 0.006, 0.01, 0.003)), bin.add(new MeshStandardMaterial({ color: 0x9aa1a6, roughness: 0.4 })), 3);
  for (let i = 0; i < 3; i++) buttons.setMatrixAt(i, new Matrix4().makeTranslation(0.05 + i * 0.022, 0.04, 0.101));
  scale.add(scaleBody, platter, display, buttons);
  const scaleTop = new Vector3(0, 0.064, -0.016);

  // --- Lot sheet on a clipboard -------------------------------------------------------
  const clip = new Group();
  clip.position.set(0.08, 0, 0.74);
  clip.rotation.y = 0.28;
  solids.add(clip);
  const board = new Mesh(bin.add(rounded(0.17, 0.007, 0.23, 0.006)), bin.add(new MeshStandardMaterial({ color: 0x8a6846, roughness: 0.7 })));
  board.position.y = 0.0035;
  const sheet = new Mesh(bin.add(new PlaneGeometry(0.15, 0.2)), bin.add(new MeshStandardMaterial({ map: lotSheetTexture(bin), roughness: 0.92 })));
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.set(0, 0.0075, 0.008);
  const clamp = new Mesh(bin.add(rounded(0.07, 0.012, 0.026, 0.004)), steel);
  clamp.position.set(0, 0.012, -0.1);
  const pen = new Mesh(bin.add(rounded(0.006, 0.006, 0.13, 0.003)), bin.add(new MeshStandardMaterial({ color: 0x1f8f63, roughness: 0.35 })));
  pen.position.set(0.1, 0.006, 0.01);
  pen.rotation.y = 0.2;
  clip.add(board, sheet, clamp, pen);

  // Warm practical: the yard's bulb, low and amber.
  const bulb = new PointLight(0xffb36b, 0.9, 2.6, 2);
  bulb.position.set(-0.2, 1.1, 0.6);
  scene.add(bulb);

  solids.traverse((o) => {
    const m = o as Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  // The shared slats and mango meshes live at the scene root but belong to the
  // assembly too.
  const assembly = new Group();
  scene.remove(slats, mangoMesh);
  assembly.add(slats, mangoMesh);
  solids.add(assembly);

  // --- Interaction ------------------------------------------------------------------
  let scaleLoad = 0;
  let animating = false;
  const scaleSlots: number[] = [];

  const scaleWorld = () => {
    scale.updateMatrixWorld(true);
    return scaleTop.clone().applyMatrix4(scale.matrixWorld);
  };

  const hopTo = (i: number, target: Matrix4, now: number, ms = 620) => {
    const m = mangoes[i];
    m.hop = { from: m.matrix.clone(), to: target, start: now, ms, lift: 0.18 };
    animating = true;
  };

  const weigh = (i: number) => {
    const m = mangoes[i];
    if (m.onScale) return;
    const top = scaleWorld();
    const slot = scaleSlots.length;
    const angle = slot * 2.3;
    const r = slot ? 0.035 : 0;
    e.set(0, angle, Math.PI / 2);
    q.setFromEuler(e);
    const target = new Matrix4().compose(
      p.set(top.x + Math.cos(angle) * r, top.y + MANGO.x * 0.9 + Math.floor(slot / 4) * 0.05, top.z + Math.sin(angle) * r),
      q,
      s.set(1, 1, 1),
    );
    m.onScale = true;
    scaleSlots.push(i);
    hopTo(i, target, performance.now());
    scaleLoad += m.weight;
    window.setTimeout(() => lcd.draw(scaleLoad), 640);
  };

  const clearScale = () => {
    const now = performance.now();
    scaleSlots.forEach((i, k) => {
      mangoes[i].onScale = false;
      hopTo(i, mangoes[i].home, now + k * 90);
    });
    scaleSlots.length = 0;
    scaleLoad = 0;
    lcd.draw(0);
  };

  // Rapier: loaded on the first tip, then reused.
  let physics: Awaited<ReturnType<typeof startPhysics>> | null = null;
  let physicsLoading = false;
  let wake = () => {};

  const tipCrate = async (ci: number) => {
    const crate = crates[ci];
    if (!crate.top || crate.tipped || physicsLoading) return;
    crate.tipped = true;
    physicsLoading = true;
    physics = physics ?? (await startPhysics());
    physicsLoading = false;
    liveCrates.add(ci);
    physics.spill(crate, crates, mangoes, (i, matrix) => {
      mangoes[i].matrix.copy(matrix);
      mangoMesh.setMatrixAt(i, matrix);
      mangoMesh.instanceMatrix.needsUpdate = true;
    });
    animating = true;
    wake();
  };

  // Crates whose timber must follow their group this frame.
  const liveCrates = new Set<number>();
  let crateReturn: { ci: number; from: Quaternion; fromPos: Vector3; to: Quaternion; toPos: Vector3; start: number } | null = null;
  const homes = crates.map((c) => ({ pos: c.group.position.clone(), quat: c.group.quaternion.clone() }));

  const syncSlats = (ci: number) => {
    const g = crates[ci].group;
    g.updateMatrixWorld(true);
    const r = ranges.find((x) => x.idx === ci);
    if (!r) return;
    for (let i = r.start; i < r.end; i++) slats.setMatrixAt(i, m4.multiplyMatrices(g.matrixWorld, crateBase[i]));
    slats.instanceMatrix.needsUpdate = true;
  };

  const restoreCrate = (ci: number) => {
    const crate = crates[ci];
    if (!crate.tipped) return;
    physics?.release();
    crate.tipped = false;
    const now = performance.now();
    crateReturn = {
      ci,
      from: crate.group.quaternion.clone(),
      fromPos: crate.group.position.clone(),
      to: homes[ci].quat,
      toPos: homes[ci].pos,
      start: now,
    };
    liveCrates.add(ci);
    crate.mangoes.forEach((i, k) => hopTo(i, mangoes[i].home, now + 250 + k * 22, 700));
    animating = true;
  };

  // Any board of a stack answers for the stack's top crate.
  const stackTop = (ci: number) => {
    const g = crates[ci].group;
    const top = crates.findIndex((c) => c.top && c.group.userData.stack === g.userData.stack);
    return top >= 0 ? top : ci;
  };
  const crateOfSlat = (instance: number) => stackTop(slatOwner[instance]);

  return {
    id: "market",
    scene,
    solids,
    radius: 1.05,
    focusY: 0.12,
    pickables: [mangoMesh, slats, scale],
    wake(request) {
      wake = request;
    },
    hover(hit) {
      if (!hit) return null;
      if (hit.object === mangoMesh && hit.instanceId !== undefined) {
        const m = mangoes[hit.instanceId];
        // Fruit seen through the boards of a lower crate belongs to the stack.
        if (m.crate >= 0 && !crates[m.crate].top) {
          const c = crates[stackTop(m.crate)];
          return { cursor: "pointer", label: c.tipped ? "Repack the crate" : "Tip the crate" };
        }
        return { cursor: "pointer", label: m.onScale ? "On the scale" : "Weigh this mango" };
      }
      if (hit.object === slats && hit.instanceId !== undefined) {
        const c = crates[crateOfSlat(hit.instanceId)];
        if (c.top) return { cursor: "pointer", label: c.tipped ? "Repack the crate" : "Tip the crate" };
        return null;
      }
      return { cursor: "pointer", label: scaleLoad ? "Clear the scale" : "Bench scale" };
    },
    click(hit: Intersection) {
      if (hit.object === mangoMesh && hit.instanceId !== undefined) {
        const m = mangoes[hit.instanceId];
        if (m.crate >= 0 && !crates[m.crate].top) {
          const ci = stackTop(m.crate);
          if (crates[ci].tipped) restoreCrate(ci);
          else void tipCrate(ci);
          return;
        }
        weigh(hit.instanceId);
        return;
      }
      if (hit.object === slats && hit.instanceId !== undefined) {
        const ci = crateOfSlat(hit.instanceId);
        if (crates[ci].tipped) restoreCrate(ci);
        else void tipCrate(ci);
        return;
      }
      if (scaleLoad) clearScale();
    },
    update(now) {
      let moving = false;
      for (let i = 0; i < mangoes.length; i++) {
        const m = mangoes[i];
        if (!m.hop) continue;
        const u = Math.min(1, Math.max(0, (now - m.hop.start) / m.hop.ms));
        const k = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        const a = new Vector3();
        const b = new Vector3();
        const qa = new Quaternion();
        const qb = new Quaternion();
        m.hop.from.decompose(a, qa, s);
        m.hop.to.decompose(b, qb, s);
        a.lerp(b, k);
        a.y += Math.sin(Math.PI * k) * m.hop.lift;
        qa.slerp(qb, k);
        m.matrix.compose(a, qa, s.set(1, 1, 1));
        mangoMesh.setMatrixAt(i, m.matrix);
        if (u >= 1) m.hop = undefined;
        else moving = true;
      }
      if (physics?.running) {
        physics.step();
        moving = true;
      }
      if (crateReturn) {
        const u = Math.min(1, (now - crateReturn.start) / 520);
        const k = 1 - Math.pow(1 - u, 3);
        const g = crates[crateReturn.ci].group;
        g.quaternion.slerpQuaternions(crateReturn.from, crateReturn.to, k);
        g.position.lerpVectors(crateReturn.fromPos, crateReturn.toPos, k);
        if (u >= 1) crateReturn = null;
        moving = true;
      }
      for (const ci of liveCrates) syncSlats(ci);
      if (!moving && !physics?.running) liveCrates.clear();
      mangoMesh.instanceMatrix.needsUpdate = true;
      if (!moving) animating = false;
      return moving || animating;
    },
    dispose() {
      physics?.stop();
      bin.dispose();
    },
  };
}

/** Rapier world for a crate spill: the plinth top, the other crates as static
 *  boxes, the tipping crate as a kinematic body and each mango as a capsule. */
async function startPhysics() {
  const RAPIER = (await import("@dimforge/rapier3d-compat")).default;
  await RAPIER.init();
  let world: InstanceType<typeof RAPIER.World> | null = null;
  let running = false;
  let frames = 0;
  let bodies: { i: number; body: ReturnType<InstanceType<typeof RAPIER.World>["createRigidBody"]> }[] = [];
  let tip: { body: ReturnType<InstanceType<typeof RAPIER.World>["createRigidBody"]>; pivot: Vector3; axis: Vector3; t: number; base: Quaternion; basePos: Vector3 } | null = null;
  let write: (i: number, m: Matrix4) => void = () => {};
  let crateRef: Crate | null = null;
  const tmp = new Matrix4();
  const pos = new Vector3();
  const rot = new Quaternion();
  const one = new Vector3(1, 1, 1);

  const build = (crate: Crate, all: Crate[], mangoes: Mango[]) => {
    world?.free();
    world = new RAPIER.World({ x: 0, y: -9.81 * 0.35, z: 0 });
    // Plinth top, with a lip so fruit stays on the tile.
    world.createCollider(RAPIER.ColliderDesc.cuboid(1, 0.05, 1).setTranslation(0, -0.05, 0).setFriction(0.9));
    // Invisible glass walls just inside the chamfer keep fruit on the tile.
    for (const [x, z, hx, hz] of [
      [0, 0.97, 1, 0.02],
      [0, -0.97, 1, 0.02],
      [0.97, 0, 0.02, 1],
      [-0.97, 0, 0.02, 1],
    ]) {
      world.createCollider(RAPIER.ColliderDesc.cuboid(hx, 0.4, hz).setTranslation(x, 0.4, z).setRestitution(0.05));
    }
    // Every other crate is a static box.
    for (const c of all) {
      if (c === crate) continue;
      c.group.getWorldPosition(pos);
      c.group.getWorldQuaternion(rot);
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(c.w / 2, c.h / 2, c.d / 2)
          .setTranslation(pos.x, pos.y + c.h / 2, pos.z)
          .setRotation({ x: rot.x, y: rot.y, z: rot.z, w: rot.w }),
      );
    }
    // The tipping crate: a kinematic body with five wall colliders.
    crate.group.getWorldPosition(pos);
    crate.group.getWorldQuaternion(rot);
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(pos.x, pos.y, pos.z)
        .setRotation({ x: rot.x, y: rot.y, z: rot.z, w: rot.w }),
    );
    const { w, d, h } = crate;
    const t = 0.006;
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, t, d / 2).setTranslation(0, t, 0), body);
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, t).setTranslation(0, h / 2, -d / 2), body);
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, t).setTranslation(0, h / 2, d / 2), body);
    world.createCollider(RAPIER.ColliderDesc.cuboid(t, h / 2, d / 2).setTranslation(-w / 2, h / 2, 0), body);
    // Tip forward over the front (+z) bottom edge, towards the camera.
    tip = {
      body,
      pivot: new Vector3(0, 0, d / 2).applyQuaternion(rot).add(pos),
      axis: new Vector3(1, 0, 0).applyQuaternion(rot),
      t: 0,
      base: rot.clone(),
      basePos: pos.clone(),
    };
    bodies = crate.mangoes.map((i) => {
      mangoes[i].matrix.decompose(pos, rot, new Vector3());
      const b = world!.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(pos.x, pos.y, pos.z)
          .setRotation({ x: rot.x, y: rot.y, z: rot.z, w: rot.w })
          .setLinearDamping(0.4)
          .setAngularDamping(0.6)
          .setCcdEnabled(true),
      );
      // The mango's long axis is local z (scaled 0.062); a capsule along y,
      // rotated to z, approximates it.
      world!.createCollider(
        RAPIER.ColliderDesc.capsule(0.022, 0.04)
          .setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 })
          .setFriction(0.7)
          .setRestitution(0.15)
          .setDensity(1.2),
        b,
      );
      return { i, body: b };
    });
  };

  return {
    get running() {
      return running;
    },
    spill(crate: Crate, all: Crate[], mangoes: Mango[], onWrite: (i: number, m: Matrix4) => void) {
      crateRef = crate;
      write = onWrite;
      build(crate, all, mangoes);
      frames = 0;
      running = true;
    },
    step() {
      if (!world || !running) return;
      // Tip the crate over ~0.6 s, then hold it on its side.
      if (tip && tip.t < 1) {
        tip.t = Math.min(1, tip.t + 1 / 36);
        const angle = (1 - Math.pow(1 - tip.t, 3)) * 1.25;
        const turn = new Quaternion().setFromAxisAngle(tip.axis, angle);
        const q = turn.clone().multiply(tip.base);
        const p = tip.basePos.clone().sub(tip.pivot).applyQuaternion(turn).add(tip.pivot);
        tip.body.setNextKinematicTranslation({ x: p.x, y: p.y, z: p.z });
        tip.body.setNextKinematicRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
        if (crateRef) {
          crateRef.group.position.copy(p);
          crateRef.group.quaternion.copy(q);
        }
      }
      world.step();
      let awake = 0;
      for (const { i, body } of bodies) {
        const tr = body.translation();
        const r = body.rotation();
        tmp.compose(pos.set(tr.x, tr.y, tr.z), rot.set(r.x, r.y, r.z, r.w), one);
        write(i, tmp);
        if (!body.isSleeping()) awake++;
      }
      frames++;
      if ((awake === 0 && frames > 60) || frames > 600) running = false;
    },
    /** Stop simulating and leave the crate where it lies. */
    release() {
      running = false;
      tip = null;
    },
    stop() {
      running = false;
      tip = null;
      world?.free();
      world = null;
    },
  };
}

