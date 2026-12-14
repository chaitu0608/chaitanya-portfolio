import {
  BufferGeometry,
  CanvasTexture,
  Color,
  ExtrudeGeometry,
  type Material,
  Mesh,
  MeshPhysicalMaterial,
  type Object3D,
  RepeatWrapping,
  Shape,
  SRGBColorSpace,
  type Texture,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Shared building blocks for every plinth: the plinth itself, a disposal
// tracker, and canvas textures painted in code so nothing extra downloads.

export type Disposable = { dispose: () => void };

export class Bin {
  items: Disposable[] = [];
  add<T extends Disposable>(item: T): T {
    this.items.push(item);
    return item;
  }
  dispose() {
    for (const item of this.items) item.dispose();
    this.items.length = 0;
  }
}

export const PLINTH = { size: 2, height: 0.16, bevel: 0.035 };

export function rounded(w: number, h: number, d: number, r: number, seg = 2) {
  return new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2) * 0.999);
}

/** A square charcoal tile with a 45-degree chamfer, top face at y = 0. */
export function buildPlinth(bin: Bin) {
  const s = PLINTH.size / 2 - PLINTH.bevel;
  const r = 0.03;
  const shape = new Shape();
  shape.moveTo(-s + r, -s);
  shape.lineTo(s - r, -s);
  shape.quadraticCurveTo(s, -s, s, -s + r);
  shape.lineTo(s, s - r);
  shape.quadraticCurveTo(s, s, s - r, s);
  shape.lineTo(-s + r, s);
  shape.quadraticCurveTo(-s, s, -s, s - r);
  shape.lineTo(-s, -s + r);
  shape.quadraticCurveTo(-s, -s, -s + r, -s);
  const depth = PLINTH.height - PLINTH.bevel * 2;
  const geo = bin.add(
    new ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: PLINTH.bevel,
      bevelSize: PLINTH.bevel,
      bevelSegments: 1,
      curveSegments: 6,
    }),
  );
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -depth - PLINTH.bevel, 0);
  const mat = bin.add(
    new MeshPhysicalMaterial({
      color: 0x121315,
      roughness: 0.7,
      metalness: 0,
      clearcoat: 0.28,
      clearcoatRoughness: 0.38,
    }),
  );
  const mesh = new Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = "plinth";
  return mesh;
}

export function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d") as CanvasRenderingContext2D;
  return { c, ctx };
}

export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function colorTexture(c: HTMLCanvasElement, repeat?: [number, number]) {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

export function dataTexture(c: HTMLCanvasElement, repeat?: [number, number]) {
  const t = new CanvasTexture(c);
  if (repeat) {
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

/** Weathered crate timber: long grain, darker knots, faded saw marks. */
export function crateWood(bin: Bin): Texture {
  const { c, ctx } = canvas(512, 128);
  const rnd = seeded(7);
  ctx.fillStyle = "#6b5440";
  ctx.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 90; i++) {
    const y = rnd() * 128;
    ctx.strokeStyle = `rgba(${40 + rnd() * 30},${28 + rnd() * 20},${18 + rnd() * 12},${0.25 + rnd() * 0.35})`;
    ctx.lineWidth = 0.6 + rnd() * 1.8;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 2.4);
    ctx.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const x = 60 + rnd() * 400;
    const y = 20 + rnd() * 88;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 9);
    g.addColorStop(0, "rgba(35,22,12,0.8)");
    g.addColorStop(1, "rgba(35,22,12,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(230,215,190,0.07)";
  for (let i = 0; i < 400; i++) ctx.fillRect(rnd() * 512, rnd() * 128, 2, 1);
  return bin.add(colorTexture(c));
}

/** A plastic crate wall: rectangular slots in a lattice, as an alpha map. */
export function latticeAlpha(bin: Bin, cols: number, rows: number) {
  const { c, ctx } = canvas(256, 128);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = "#000";
  const gx = 256 / cols;
  const gy = 128 / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      if (j === 0) continue; // solid top rim
      ctx.beginPath();
      ctx.roundRect(i * gx + gx * 0.22, j * gy + gy * 0.18, gx * 0.56, gy * 0.64, 3);
      ctx.fill();
    }
  }
  return bin.add(dataTexture(c));
}


export function tint(hex: number, amount: number) {
  return new Color(hex).offsetHSL(0, 0, amount);
}

export function setShadows(root: Object3D, cast = true) {
  root.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    m.castShadow = cast;
    m.receiveShadow = true;
  });
}

export function meshOf(geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0) {
  const m = new Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
}
