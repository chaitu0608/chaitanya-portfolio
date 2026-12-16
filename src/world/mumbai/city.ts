/**
 * The Mumbai miniature at dusk, built in code so it costs no download:
 * coastline, creek and sea, a lit city of instanced towers, traffic on the
 * main roads, the sea link, and the five places of the story.
 */
import * as THREE from "three";
import { geo, PLACES } from "./places";

type XZ = [number, number];
const G = (lon: number, lat: number): XZ => geo(lon, lat);

// ── coastlines (lon, lat), stylised but true to the shape ─────────────────
const ISLAND: XZ[] = [
  G(72.83, 19.26), G(72.8, 19.2), G(72.808, 19.15), G(72.822, 19.12), G(72.822, 19.09),
  G(72.83, 19.06), G(72.842, 19.05), G(72.84, 19.037), G(72.826, 19.028), G(72.816, 19.014),
  G(72.812, 18.995), G(72.818, 18.975), G(72.806, 18.955), G(72.815, 18.93), G(72.835, 18.92),
  G(72.85, 18.93), G(72.862, 18.955), G(72.88, 18.98), G(72.905, 19.005), G(72.93, 19.03),
  G(72.952, 19.055), G(72.962, 19.09), G(72.965, 19.13), G(72.972, 19.17), G(72.975, 19.26),
];
const NAVI: XZ[] = [
  G(72.995, 19.26), G(72.992, 19.18), G(72.988, 19.13), G(72.984, 19.1), G(72.988, 19.06),
  G(72.998, 19.02), G(73.015, 18.98), G(73.03, 18.93), G(73.15, 18.93), G(73.15, 19.26),
];

function inPoly([x, z]: XZ, poly: XZ[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
export function onLand(x: number, z: number) {
  return inPoly([x, z], ISLAND) || inPoly([x, z], NAVI);
}

/** Drive mode: towers near the camera or the rickshaw step aside. */
export const DRIVE = { on: { value: 0 }, focus: { value: new THREE.Vector3() } };

// small deterministic random
let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// ── shared shader bits ────────────────────────────────────────────────────
const HASH = /* glsl */ `
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
`;

export const SKY = {
  zenith: new THREE.Color("#141433"),
  mid: new THREE.Color("#3c3f78"),
  horizon: new THREE.Color("#c9839a"),
  glow: new THREE.Color("#ff9a62"),
  fog: new THREE.Color("#5b4d7c"),
};
/** Direction the sun set in (west-north-west), for glow and water glints. */
export const SUN_DIR = new THREE.Vector3(-1, 0.06, -0.25).normalize();

function sky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      zenith: { value: SKY.zenith },
      mid: { value: SKY.mid },
      horizon: { value: SKY.horizon },
      glow: { value: SKY.glow },
      sun: { value: SUN_DIR },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z = gl_Position.w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 zenith, mid, horizon, glow, sun;
      varying vec3 vDir;
      ${HASH}
      void main(){
        float h = max(vDir.y, 0.0);
        vec3 c = mix(horizon, mid, smoothstep(0.0, 0.18, h));
        c = mix(c, zenith, smoothstep(0.18, 0.7, h));
        float s = max(dot(normalize(vec3(vDir.x,0.,vDir.z)), normalize(vec3(sun.x,0.,sun.z))), 0.0);
        c += glow * pow(s, 6.0) * exp(-h*9.0) * 0.9;
        // a few early stars high up
        vec2 sp = vDir.xz / (vDir.y + 0.3) * 160.0;
        float st = step(0.9965, h21(floor(sp))) * smoothstep(0.35, 0.8, h);
        c += vec3(st) * 0.7;
        if (vDir.y < 0.0) c = mix(horizon, vec3(0.357,0.302,0.486), smoothstep(0.0,-0.05,vDir.y));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat);
  m.renderOrder = -10;
  m.frustumCulled = false;
  return m;
}

// ── water ─────────────────────────────────────────────────────────────────
function water(time: { value: number }) {
  const mat = new THREE.ShaderMaterial({
    fog: true,
    uniforms: {
      ...THREE.UniformsLib.fog,
      time,
      deep: { value: new THREE.Color("#070a1a") },
      skyC: { value: SKY.horizon },
      glow: { value: SKY.glow },
      sun: { value: SUN_DIR },
    },
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vW;
      void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz;
        vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float time; uniform vec3 deep, skyC, glow, sun;
      varying vec3 vW;
      ${HASH}
      void main(){
        vec2 p = vW.xz;
        float n1 = vnoise(p*0.35 + vec2(time*0.12, time*0.05));
        float n2 = vnoise(p*1.1 - vec2(time*0.2, -time*0.1));
        vec3 nrm = normalize(vec3((n1-0.5)*0.18 + (n2-0.5)*0.1, 1.0, (n2-0.5)*0.18));
        vec3 v = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(dot(v, nrm), 0.0), 4.0);
        vec3 r = reflect(-v, nrm);
        float spec = pow(max(dot(r, normalize(sun + vec3(0.,0.12,0.))), 0.0), 80.0);
        vec3 c = mix(deep, skyC*0.42, fres);
        c += glow * spec * 1.6;
        // fine glitter
        gl_FragColor = vec4(c, 1.0);
        #include <fog_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), mat);
  m.rotation.x = -Math.PI / 2;
  return m;
}

// ── land: extruded coast with a glowing street grid ───────────────────────
function landMaterial() {
  const mat = new THREE.MeshStandardMaterial({ color: "#2a2836", roughness: 0.95, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWp;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWp = (modelMatrix*vec4(transformed,1.)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vWp;\n${HASH}`)
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
        {
          vec2 p = vWp.xz;
          // parks and open ground: darker green patches
          float park = smoothstep(0.62, 0.7, vnoise(p*0.08));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07,0.11,0.08), park);
          // street grid, slightly bent, sodium orange
          vec2 q = p + vec2(vnoise(p*0.05), vnoise(p*0.05+7.))*6.0;
          vec2 g = abs(fract(q/2.2 - 0.5) - 0.5) * 2.2;
          float fw = fwidth(q.x);
          float line = (1.0 - smoothstep(0.0, 0.035 + fw, min(g.x, g.y))) * clamp(0.06 / (fw + 0.06), 0.0, 1.0);
          float major = 1.0 - smoothstep(0.0, 0.07 + fw, min(abs(fract(q.x/13.)-0.5)*13., abs(fract(q.y/9.)-0.5)*9.));
          float dens = smoothstep(0.25, 0.75, vnoise(p*0.03 + 3.0));
          float lit = (line*0.22*dens + major*0.7) * (1.0-park*0.9) * step(vWp.y, 0.2);
          totalEmissiveRadiance += vec3(1.0, 0.42, 0.12) * lit * (0.35 + 0.3*h21(floor(q/2.2)));
          // the ground between buildings is lit faintly by the city
          totalEmissiveRadiance += vec3(0.35,0.22,0.16) * 0.08 * dens * (1.0-park);
        }`,
      );
  };
  return mat;
}

function landMesh(poly: XZ[], mat: THREE.Material) {
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geom = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false });
  geom.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geom, mat);
  m.position.y = -0.04;
  return m;
}

function mangroves() {
  // dark green fringe along the creek banks
  const pts: number[] = [];
  for (let i = 0; i < 2600; i++) {
    const lat = 18.97 + rnd() * 0.28;
    const lon = 72.955 + rnd() * 0.045;
    const [x, z] = G(lon, lat);
    if (!onLand(x, z)) continue;
    // keep to within ~1.2 units of the water
    let near = false;
    for (const [dx, dz] of [[1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]]) if (!onLand(x + dx, z + dz)) near = true;
    if (near) pts.push(x, 0.12, z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color: "#0d2016", size: 1.6, sizeAttenuation: true }));
}

function hills() {
  // Parsik hill behind Navi Mumbai and the Sanjay Gandhi park hills to the north
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: "#14201b", roughness: 1, flatShading: true });
  const make = (cx: number, cz: number, sx: number, sz: number, h: number) => {
    const geom = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const n = 0.75 + 0.5 * Math.abs(Math.sin(x * 5.1 + z * 3.7) * Math.cos(z * 4.3));
      pos.setY(i, y * n);
    }
    geom.computeVertexNormals();
    const m = new THREE.Mesh(geom, mat);
    m.position.set(cx, 0, cz);
    m.scale.set(sx, h, sz);
    group.add(m);
  };
  const [px, pz] = G(73.045, 19.08);
  make(px, pz, 9, 26, 5);
  const [nx, nz] = G(72.88, 19.2);
  make(nx, nz, 40, 18, 6);
  make(nx - 25, nz - 8, 22, 14, 4.5);
  return group;
}

// ── the lit city: instanced towers with a window shader ───────────────────
function towers() {
  // where the tall clusters are: Lower Parel/Worli, BKC, Powai, Vashi, Ghansoli
  const clusters: [number, number, number][] = [
    [...G(72.826, 19.0), 1.0],
    [...G(72.866, 19.064), 0.9],
    [...G(72.905, 19.12), 0.8],
    [...G(73.0, 19.075), 0.7],
    [...G(73.003, 19.12), 0.55],
    [...G(72.83, 18.93), 0.8],
    [...G(72.84, 19.11), 0.55],
  ];
  const clearR: Record<string, number> = { jio: 7, apmc: 6.5, kjsce: 4, home: 2, sealink: 3 };
  const keepClear = Object.values(PLACES)
    .filter((p) => p.id !== "city")
    .map((p) => [p.at[0], p.at[2], clearR[p.id] ?? 4] as [number, number, number]);
  const items: { x: number; z: number; w: number; d: number; h: number; r: number }[] = [];
  let tries = 0;
  while (items.length < 15000 && tries < 160000) {
    tries++;
    const x = -150 + rnd() * 320;
    const z = -210 + rnd() * 380;
    if (!onLand(x, z)) continue;
    // stay off the coast edge and the landmark sites
    if (!onLand(x + 1.2, z) || !onLand(x - 1.2, z) || !onLand(x, z + 1.2) || !onLand(x, z - 1.2)) continue;
    if (keepClear.some(([px, pz, r]) => Math.hypot(px - x, pz - z) < r)) continue;
    let tall = 0.15;
    for (const [cx, cz, k] of clusters) tall = Math.max(tall, k * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / 260));
    const dens = 0.5 + tall;
    if (rnd() > dens) continue;
    const big = rnd() < tall * 0.5;
    const h = big ? 1.6 + rnd() * 5.5 * (0.5 + tall) : 0.12 + rnd() * rnd() * 1.1;
    const w = big ? 0.5 + rnd() * 0.6 : 0.22 + rnd() * 0.5;
    items.push({ x, z, w, d: w * (0.6 + rnd() * 0.8), h, r: rnd() });
  }
  const geom = new THREE.BoxGeometry(1, 1, 1);
  geom.translate(0, 0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ color: "#5b5866", roughness: 0.75, metalness: 0.1 });
  const rand = new Float32Array(items.length);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDrive = DRIVE.on;
    sh.uniforms.uFocus = DRIVE.focus;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aRand;\nvarying float vRand;\nvarying vec3 vWp;\nvarying vec3 vWn;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvRand = aRand;\nvWp = (modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\nvWn = normalize(mat3(modelMatrix*instanceMatrix)*objectNormal);",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying float vRand;\nvarying vec3 vWp;\nvarying vec3 vWn;\nuniform float uDrive;\nuniform vec3 uFocus;\n${HASH}`)
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
        if (uDrive > 0.5 && (distance(vWp.xz, cameraPosition.xz) < 2.6 || distance(vWp.xz, uFocus.xz) < 1.6)) discard;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
        {
          vec3 n = normalize(vWn);
          float side = 1.0 - step(0.5, abs(n.y));
          // facade colour varies: concrete, glass, painted
          vec3 tint = mix(vec3(0.4,0.4,0.48), vec3(0.28,0.34,0.46), step(0.55, vRand));
          tint = mix(tint, vec3(0.55,0.5,0.44), step(0.85, vRand));
          diffuseColor.rgb = tint * 0.38 * mix(0.45 + 0.25*h21(vec2(vRand*37.0)), 1.0, side);
          vec2 tg = vec2(-n.z, n.x);
          tg = dot(tg, tg) > 0.01 ? normalize(tg) : vec2(1.0, 0.0);
          float u = dot(vWp.xz, tg);
          float col = u / 0.11;
          float row = vWp.y / 0.085;
          vec2 cell = vec2(floor(col), floor(row));
          vec2 f = fract(vec2(col, row));
          float aa = fwidth(col) * 1.5 + 0.02;
          float win = smoothstep(0.18, 0.18+aa, f.x) * smoothstep(0.82, 0.82-aa, f.x) * smoothstep(0.25, 0.25+aa, f.y) * smoothstep(0.75, 0.75-aa, f.y);
          float r = h21(cell + vRand*91.0);
          float lit = step(0.6 - vRand*0.15, r) * side * step(0.06, vWp.y);
          vec3 warm = mix(vec3(1.0,0.62,0.3), vec3(1.0,0.82,0.55), h21(cell*1.7));
          vec3 cool = vec3(0.62,0.78,1.0);
          vec3 wc = mix(warm, cool, step(0.82, h21(cell*3.1)));
          // far away the grid blurs into an average glow
          float far = clamp(fwidth(col)*1.2, 0.0, 1.0);
          float glowv = mix(win*lit*1.8, (0.03 + 0.09*vRand)*side, far);
          totalEmissiveRadiance += mix(wc, vec3(1.0,0.55,0.25), far) * glowv;
          // a rooftop light now and then
          totalEmissiveRadiance += vec3(1.0,0.2,0.15) * step(0.97, vRand) * step(0.5, n.y) * 0.0;
        }`,
      );
  };
  const mesh = new THREE.InstancedMesh(geom, mat, items.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  items.forEach((it, i) => {
    q.setFromAxisAngle(up, (rnd() - 0.5) * 0.5);
    m4.compose(new THREE.Vector3(it.x, 0, it.z), q, new THREE.Vector3(it.w, it.h, it.d));
    mesh.setMatrixAt(i, m4);
    rand[i] = it.r;
  });
  geom.setAttribute("aRand", new THREE.InstancedBufferAttribute(rand, 1));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();

  // aviation lights on the tallest
  const red: number[] = [];
  items.forEach((it) => {
    if (it.h > 4.2) red.push(it.x, it.h + 0.08, it.z);
  });
  const rg = new THREE.BufferGeometry();
  rg.setAttribute("position", new THREE.Float32BufferAttribute(red, 3));
  const reds = new THREE.Points(
    rg,
    new THREE.PointsMaterial({ color: new THREE.Color(4, 0.5, 0.35), size: 0.35, sizeAttenuation: true, toneMapped: false }),
  );
  return { mesh, reds };
}

// ── traffic: head and tail lights moving along the main roads ─────────────
export interface Traffic {
  points: THREE.Points;
  update(t: number): void;
}
function roads(): THREE.CatmullRomCurve3[] {
  const path = (pts: [number, number][], y = 0.1) =>
    new THREE.CatmullRomCurve3(pts.map(([lon, lat]) => {
      const [x, z] = G(lon, lat);
      return new THREE.Vector3(x, y, z);
    }));
  return [
    // Western Express Highway
    path([[72.845, 19.25], [72.85, 19.15], [72.855, 19.1], [72.85, 19.06]]),
    // Eastern Express Highway
    path([[72.965, 19.22], [72.93, 19.13], [72.91, 19.08], [72.87, 19.03], [72.86, 18.97]]),
    // Sion–Panvel across the Vashi bridge
    path([[72.87, 19.04], [72.93, 19.055], [72.96, 19.065], [72.99, 19.07], [73.02, 19.07], [73.1, 19.03]], 0.18),
    // Thane–Belapur road through Ghansoli
    path([[73.01, 19.24], [73.005, 19.15], [73.0, 19.11], [73.012, 19.06], [73.03, 18.99]]),
    // LBS / JVLR across the suburbs
    path([[72.85, 19.12], [72.9, 19.12], [72.935, 19.13]]),
    // the sea link
    path([[72.8165, 19.0145], [72.809, 19.026], [72.812, 19.04], [72.826, 19.047]], 0.62),
    // Marine Drive / Worli seaface
    path([[72.825, 18.94], [72.818, 18.97], [72.814, 19.0], [72.818, 19.014]]),
  ];
}
function traffic(): Traffic {
  const curves = roads();
  const PER = 260;
  const n = curves.length * PER;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const meta: { c: number; u: number; v: number; side: number }[] = [];
  curves.forEach((c, ci) => {
    for (let i = 0; i < PER; i++) {
      const dir = i % 2 ? 1 : -1;
      meta.push({ c: ci, u: rnd(), v: (0.012 + rnd() * 0.01) * dir, side: dir });
      const k = (ci * PER + i) * 3;
      const head = dir > 0;
      col[k] = head ? 3.2 : 3.5;
      col[k + 1] = head ? 2.9 : 0.35;
      col[k + 2] = head ? 2.3 : 0.25;
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const points = new THREE.Points(
    g,
    new THREE.PointsMaterial({ size: 0.22, vertexColors: true, sizeAttenuation: true, toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  points.frustumCulled = false;
  const tmp = new THREE.Vector3();
  const tan = new THREE.Vector3();
  return {
    points,
    update(dt: number) {
      meta.forEach((m, i) => {
        const c = curves[m.c];
        m.u = (m.u + m.v * dt + 1) % 1;
        c.getPointAt(m.u, tmp);
        c.getTangentAt(m.u, tan);
        // keep to the left (India drives on the left)
        tmp.x += -tan.z * 0.12 * m.side;
        tmp.z += tan.x * 0.12 * m.side;
        pos[i * 3] = tmp.x;
        pos[i * 3 + 1] = tmp.y;
        pos[i * 3 + 2] = tmp.z;
      });
      g.attributes.position.needsUpdate = true;
    },
  };
}

// ── landmarks ─────────────────────────────────────────────────────────────
const concrete = new THREE.MeshStandardMaterial({ color: "#b8b2a6", roughness: 0.8 });
const glassBlue = new THREE.MeshStandardMaterial({ color: "#1b2433", roughness: 0.12, metalness: 0.8, emissive: new THREE.Color("#9fc0ff"), emissiveIntensity: 0.07 });
const lampGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.1, 1.2), toneMapped: false });

function seaLink() {
  const group = new THREE.Group();
  const deckCurve = roads()[5];
  const deck = new THREE.Mesh(new THREE.TubeGeometry(deckCurve, 120, 0.28, 4, false), concrete);
  deck.scale.y = 0.35;
  deck.position.y = 0.62 * 0.65;
  group.add(deck);
  // piers
  for (let i = 0; i <= 60; i++) {
    const p = deckCurve.getPointAt(i / 60);
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.12), concrete);
    pier.position.set(p.x, 0.31, p.z);
    group.add(pier);
  }
  // the two cable-stayed towers, inverted Y, with fans of stays
  const stays: number[] = [];
  for (const u of [0.34, 0.6]) {
    const p = deckCurve.getPointAt(u);
    const t = deckCurve.getTangentAt(u);
    const n = new THREE.Vector3(-t.z, 0, t.x);
    const H = u < 0.5 ? 4.2 : 3.0;
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 2.2, 6), concrete);
      leg.position.set(p.x + n.x * 0.22 * s, 1.1, p.z + n.z * 0.22 * s);
      leg.rotation.set(n.z * 0.1 * s, 0, -n.x * 0.1 * s);
      group.add(leg);
    }
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, H - 2.1, 6), concrete);
    shaft.position.set(p.x, 2.1 + (H - 2.1) / 2, p.z);
    group.add(shaft);
    for (let k = 1; k <= 12; k++) {
      for (const d of [-1, 1]) {
        const q = deckCurve.getPointAt(Math.min(0.999, Math.max(0, u + d * k * 0.012)));
        stays.push(p.x, H - 0.1 - k * 0.04, p.z, q.x, 0.45, q.z);
      }
    }
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.Float32BufferAttribute(stays, 3));
  group.add(new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: "#e6d9c6", transparent: true, opacity: 0.8 })));
  // deck lamps
  const lamps: number[] = [];
  for (let i = 0; i <= 90; i++) {
    const p = deckCurve.getPointAt(i / 90);
    lamps.push(p.x, 0.75, p.z);
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute("position", new THREE.Float32BufferAttribute(lamps, 3));
  group.add(new THREE.Points(lg, new THREE.PointsMaterial({ color: new THREE.Color(3, 2.2, 1.3), size: 0.16, toneMapped: false })));
  return group;
}

function campus(at: [number, number, number]) {
  // KJSCE: a ring of low institutional blocks around a courtyard
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: "#c9b79c", roughness: 0.85, emissive: new THREE.Color("#ffb46a"), emissiveIntensity: 0.12 });
  const blocks: [number, number, number, number, number][] = [
    [0, -1.6, 3.6, 0.9, 1.1], [-1.9, 0.3, 0.9, 3.0, 0.9], [1.9, 0.3, 0.9, 3.0, 1.3], [0, 2.0, 2.6, 0.8, 0.8],
  ];
  for (const [x, z, w, d, h] of blocks) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    b.position.set(at[0] + x, h / 2, at[2] + z);
    group.add(b);
  }
  // Room 112: one lit window on the ground floor, late at night
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.14), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 2.8, 3), toneMapped: false }));
  win.position.set(at[0] + 1.44, 0.18, at[2] + 0.6);
  win.rotation.y = -Math.PI / 2;
  group.add(win);
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), new THREE.MeshStandardMaterial({ color: "#1d3322", roughness: 1 }));
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(at[0], 0.09, at[2] + 0.3);
  group.add(lawn);
  return group;
}

function corporatePark(at: [number, number, number]) {
  const group = new THREE.Group();
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), new THREE.MeshStandardMaterial({ color: "#1f3a24", roughness: 1 }));
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(at[0], 0.09, at[2]);
  group.add(lawn);
  const spots: [number, number, number, number][] = [
    [-2.6, -1.8, 2.6, 0.9], [0.6, -2.2, 2.2, 1.1], [2.9, -0.4, 1.4, 0.8], [-2.2, 1.6, 2.0, 0.7], [1.6, 1.8, 2.4, 0.9],
  ];
  for (const [x, z, w, h] of spots) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.55), glassBlue);
    b.position.set(at[0] + x, h / 2 + 0.09, at[2] + z);
    group.add(b);
  }
  // round blue sign
  const sign = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.45, 2.4), toneMapped: false }));
  sign.rotation.x = Math.PI / 2;
  sign.position.set(at[0] + 0.6, 1.6, at[2] - 1.6);
  group.add(sign);
  // palms as little dark tufts
  const palm = new THREE.MeshStandardMaterial({ color: "#163222", roughness: 1 });
  for (let i = 0; i < 26; i++) {
    const t = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), palm);
    t.position.set(at[0] + (rnd() - 0.5) * 8.5, 0.35, at[2] + (rnd() - 0.5) * 6.5);
    group.add(t);
  }
  return group;
}

function market(at: [number, number, number]) {
  const group = new THREE.Group();
  const roof = new THREE.MeshStandardMaterial({ color: "#7d8287", roughness: 0.45, metalness: 0.7 });
  const under = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.9, 2.0), toneMapped: false });
  for (let i = 0; i < 5; i++) {
    const shed = new THREE.Group();
    const L = 6;
    const W = 0.9;
    for (const s of [-1, 1]) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(L, 0.03, W * 0.56), roof);
      pane.position.set(0, 0.55, (s * W) / 4);
      pane.rotation.x = s * 0.32;
      shed.add(pane);
    }
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.96, W * 0.8), under);
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.11;
    shed.add(glow);
    shed.position.set(at[0], 0.0, at[2] - 2.4 + i * 1.2);
    group.add(shed);
  }
  // trucks waiting outside
  const cab = new THREE.MeshStandardMaterial({ color: "#c9a23a", roughness: 0.6 });
  for (let i = 0; i < 9; i++) {
    const tr = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.16), cab);
    tr.position.set(at[0] - 3.6 + rnd() * 0.4, 0.2, at[2] - 2.5 + i * 0.6);
    group.add(tr);
  }
  return group;
}

function home(at: [number, number, number]) {
  const group = new THREE.Group();
  const t = new THREE.Mesh(new THREE.BoxGeometry(1, 3.4, 1), new THREE.MeshStandardMaterial({ color: "#6b6774", roughness: 0.8 }));
  t.position.set(at[0], 1.7, at[2]);
  group.add(t);
  const w = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.1), lampGlow);
  w.position.set(at[0] - 0.2, 2.6, at[2] + 0.505);
  group.add(w);
  return group;
}

// ── beacons over the five places ──────────────────────────────────────────
function beacon(at: [number, number, number], time: { value: number }) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { time, strength: { value: 1 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: /* glsl */ `
      uniform float time, strength; varying vec2 vUv;
      void main(){ float a = (1.0-vUv.y) * pow(1.0-abs(vUv.x-0.5)*2.0, 2.0);
        a *= 0.55 + 0.45*sin(time*1.6 - vUv.y*6.0);
        gl_FragColor = vec4(vec3(1.0,0.78,0.35)*a*0.9*strength, a*strength); }`,
  });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 9, 16, 1, true), mat);
  m.position.set(at[0], 4.5, at[2]);
  return m;
}

export interface City {
  scene: THREE.Scene;
  time: { value: number };
  update(dt: number, t: number): void;
  beacons: THREE.Mesh[];
}

export function buildCity(opts: { mobile: boolean }): City {
  seed = 7;
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(SKY.fog, 0.0034);
  const time = { value: 0 };
  scene.add(sky());
  scene.add(water(time));
  const land = landMaterial();
  scene.add(landMesh(ISLAND, land), landMesh(NAVI, land));
  scene.add(mangroves(), hills());
  const { mesh, reds } = towers();
  if (opts.mobile) mesh.count = Math.floor(mesh.count * 0.6);
  scene.add(mesh, reds);
  const tr = traffic();
  scene.add(tr.points);
  scene.add(seaLink());
  scene.add(campus(PLACES.kjsce.at), corporatePark(PLACES.jio.at), market(PLACES.apmc.at), home(PLACES.home.at));
  const beacons = (["sealink", "kjsce", "jio", "apmc", "home"] as const).map((id) => beacon(PLACES[id].at, time));
  beacons.forEach((b) => scene.add(b));

  // dusk light: a last warm low sun from the west, violet sky fill
  const hemi = new THREE.HemisphereLight("#5d64a8", "#1a1420", 0.65);
  const sun = new THREE.DirectionalLight("#ff9e70", 0.7);
  sun.position.copy(SUN_DIR).multiplyScalar(300).setY(40);
  scene.add(hemi, sun);

  return {
    scene,
    time,
    beacons,
    update(dt, t) {
      time.value = t;
      tr.update(dt);
    },
  };
}
