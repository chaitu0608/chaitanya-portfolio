import {
  CanvasTexture,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  type Intersection,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { Bin, buildPlinth, canvas, rounded } from "../kit";
import type { Level } from "../types";

// The lab: three of Chaitanya's builds on one tile. The RxGPT clinical
// workstation (twin monitors with a live ECG, small tower), Verifyr's phone on
// its charging stand running parity checks, and ShieldEye's radar console.
// Click each to run it.

function ecgScreen(bin: Bin, title: string, hue: string) {
  const { c, ctx } = canvas(384, 240);
  const texture = bin.add(new CanvasTexture(c));
  texture.colorSpace = SRGBColorSpace;
  let phase = Math.random() * 400;
  let bpm = 72;
  const trace: number[] = [];
  const beat = (x: number) => {
    // A PQRST complex over one 0..1 beat.
    const p = Math.exp(-((x - 0.12) ** 2) / 0.0012) * 0.12;
    const q = -Math.exp(-((x - 0.26) ** 2) / 0.00015) * 0.12;
    const r = Math.exp(-((x - 0.29) ** 2) / 0.00018) * 0.95;
    const sW = -Math.exp(-((x - 0.32) ** 2) / 0.00022) * 0.22;
    const t = Math.exp(-((x - 0.55) ** 2) / 0.003) * 0.22;
    return p + q + r + sW + t;
  };
  const draw = (dt: number) => {
    phase += dt * (bpm / 60) * 120;
    trace.length = 0;
    for (let i = 0; i < 300; i++) {
      const x = ((phase + i) % 120) / 120;
      trace.push(beat(x));
    }
    ctx.fillStyle = "#050807";
    ctx.fillRect(0, 0, 384, 240);
    ctx.strokeStyle = "rgba(124,240,198,0.07)";
    ctx.lineWidth = 1;
    for (let x = 0; x < 384; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 240);
      ctx.stroke();
    }
    for (let y = 0; y < 240; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(384, y);
      ctx.stroke();
    }
    ctx.fillStyle = "#9fb0aa";
    ctx.font = "500 15px 'JetBrains Mono', monospace";
    ctx.fillText(title, 16, 26);
    ctx.fillStyle = hue;
    ctx.font = "600 34px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(String(Math.round(bpm)), 368, 34);
    ctx.font = "500 12px 'JetBrains Mono', monospace";
    ctx.fillText("BPM", 368, 50);
    ctx.textAlign = "left";
    ctx.strokeStyle = hue;
    ctx.lineWidth = 2.4;
    ctx.shadowColor = hue;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    trace.forEach((v, i) => {
      const x = 16 + i * 1.2;
      const y = 150 - v * 90;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#5d6b66";
    ctx.font = "500 12px 'JetBrains Mono', monospace";
    ctx.fillText("SpO2 98%   NIBP 118/76   RR 14", 16, 222);
    texture.needsUpdate = true;
  };
  draw(0);
  return {
    texture,
    draw,
    excite() {
      bpm = 118;
    },
    settle(dt: number) {
      bpm += (72 - bpm) * Math.min(1, dt * 0.6);
    },
  };
}

function phoneScreen(bin: Bin) {
  const { c, ctx } = canvas(200, 400);
  const texture = bin.add(new CanvasTexture(c));
  texture.colorSpace = SRGBColorSpace;
  const checks = ["login flow", "cart total = API", "price parity", "checkout"];
  const draw = (progress: number) => {
    ctx.fillStyle = "#0b0d0e";
    ctx.fillRect(0, 0, 200, 400);
    ctx.fillStyle = "#e9ece9";
    ctx.font = "600 18px Geist, sans-serif";
    ctx.fillText("Verifyr", 18, 44);
    ctx.fillStyle = "#6f7a76";
    ctx.font = "500 11px 'JetBrains Mono', monospace";
    ctx.fillText("agent run · pixel 8 emu", 18, 64);
    checks.forEach((label, i) => {
      const y = 104 + i * 58;
      const done = progress * checks.length > i + 0.6;
      const active = !done && progress * checks.length > i;
      ctx.fillStyle = done ? "rgba(31,143,99,0.18)" : "#15191a";
      ctx.beginPath();
      ctx.roundRect(14, y - 20, 172, 44, 8);
      ctx.fill();
      ctx.fillStyle = done ? "#7cf0c6" : active ? "#f3c484" : "#4a5450";
      ctx.font = "600 12px 'JetBrains Mono', monospace";
      ctx.fillText(done ? "✓ PASS" : active ? "… run" : "○ wait", 26, y + 6);
      ctx.fillStyle = "#c9d2cc";
      ctx.font = "500 12px Geist, sans-serif";
      ctx.fillText(label, 92, y + 6);
    });
    ctx.fillStyle = "#1f8f63";
    ctx.fillRect(14, 360, 172 * progress, 4);
    texture.needsUpdate = true;
  };
  draw(1);
  return { texture, draw };
}

function chipTexture(bin: Bin) {
  const { c, ctx } = canvas(256, 96);
  ctx.fillStyle = "rgba(14,40,31,0.92)";
  ctx.beginPath();
  ctx.roundRect(4, 4, 248, 88, 18);
  ctx.fill();
  ctx.strokeStyle = "#7cf0c6";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeRect(28, 30, 36, 36);
  ctx.beginPath();
  ctx.moveTo(35, 48);
  ctx.lineTo(44, 58);
  ctx.lineTo(60, 36);
  ctx.stroke();
  ctx.fillStyle = "#7cf0c6";
  ctx.font = "700 44px 'JetBrains Mono', monospace";
  ctx.fillText("PASS", 84, 64);
  const t = bin.add(new CanvasTexture(c));
  t.colorSpace = SRGBColorSpace;
  return t;
}

function radarMaterial(bin: Bin) {
  return bin.add(
    new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPing: { value: -10 } },
      transparent: true,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uPing;
        float ring(float r, float at, float w) { return smoothstep(w, 0.0, abs(r - at)); }
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float a = atan(p.y, p.x);
          vec3 base = vec3(0.016, 0.03, 0.026);
          vec3 green = vec3(0.39, 0.92, 0.7);
          vec3 red = vec3(0.95, 0.32, 0.3);
          float grid = ring(r, 0.33, 0.006) + ring(r, 0.66, 0.006) + ring(r, 0.97, 0.01);
          grid += smoothstep(0.006, 0.0, abs(p.x)) + smoothstep(0.006, 0.0, abs(p.y));
          float sweepA = mod(uTime * 1.4, 6.28318);
          float d = mod(sweepA - a + 6.28318, 6.28318);
          float sweep = smoothstep(1.6, 0.0, d) * 0.55 + smoothstep(0.04, 0.0, d) * 0.6;
          // Two contacts: a safe one and a flagged one.
          vec2 b1 = vec2(0.42, 0.31); vec2 b2 = vec2(-0.5, -0.38);
          float lit1 = exp(-mod(sweepA - atan(b1.y, b1.x) + 6.28318, 6.28318) * 1.3);
          float lit2 = exp(-mod(sweepA - atan(b2.y, b2.x) + 6.28318, 6.28318) * 1.3);
          float blip1 = smoothstep(0.05, 0.0, length(p - b1)) * (0.3 + lit1);
          float blip2 = smoothstep(0.06, 0.0, length(p - b2)) * (0.3 + lit2);
          float ping = ring(r, (uTime - uPing) * 0.9, 0.03) * step(0.0, uTime - uPing) * smoothstep(1.4, 0.4, uTime - uPing);
          vec3 col = base + green * (grid * 0.28 + sweep * 0.5 + blip1 + ping * 0.8) + red * blip2;
          col *= smoothstep(1.0, 0.92, r) * 0.9 + 0.1;
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
}

export function buildLab(): Level {
  const bin = new Bin();
  const scene = new Scene();
  const solids = new Group();
  scene.add(solids, buildPlinth(bin));

  const graphite = bin.add(new MeshStandardMaterial({ color: 0x1c1f22, roughness: 0.4, metalness: 0.55 }));
  const satin = bin.add(new MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.55, metalness: 0.2 }));
  const alloy = bin.add(new MeshStandardMaterial({ color: 0xc8cdd2, roughness: 0.26, metalness: 1 }));
  const glass = bin.add(
    new MeshPhysicalMaterial({ color: 0x0c0f11, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.35, depthWrite: false }),
  );
  const rubber = bin.add(new MeshStandardMaterial({ color: 0x0b0c0d, roughness: 0.9 }));
  const mint = bin.add(new MeshBasicMaterial({ color: 0x7cf0c6, toneMapped: false }));

  const box = (mat: MeshStandardMaterial | MeshPhysicalMaterial, parent: Group, x: number, y: number, z: number, w: number, h: number, d: number, r = 0.006) => {
    const m = new Mesh(bin.add(rounded(w, h, d, r)), mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // --- RxGPT clinical workstation: a raised desk at the back of the tile ------------
  const rx = new Group();
  rx.position.set(-0.12, 0, -0.48);
  solids.add(rx);
  box(satin, rx, 0, 0.012, 0, 0.84, 0.024, 0.5, 0.01); // dais
  box(graphite, rx, 0, 0.21, -0.02, 0.62, 0.018, 0.3); // desktop
  for (const sx of [-1, 1]) {
    box(graphite, rx, sx * 0.28, 0.115, -0.02, 0.02, 0.18, 0.26);
    box(graphite, rx, sx * 0.28, 0.03, -0.02, 0.05, 0.012, 0.3);
  }
  const ecgA = ecgScreen(bin, "ICU · BED 04", "#7cf0c6");
  const ecgB = ecgScreen(bin, "RxGPT · VITALS", "#7cf0c6");
  const screens: Mesh[] = [];
  [
    [-0.13, ecgA, 0.18],
    [0.14, ecgB, -0.18],
  ].forEach(([x, ecg, ry]) => {
    const mon = new Group();
    mon.position.set(x as number, 0.22, -0.08);
    mon.rotation.y = ry as number;
    rx.add(mon);
    box(graphite, mon, 0, 0.004, 0.02, 0.1, 0.008, 0.07, 0.004);
    box(alloy, mon, 0, 0.06, 0.01, 0.018, 0.11, 0.008, 0.003);
    box(graphite, mon, 0, 0.15, 0, 0.26, 0.165, 0.014, 0.006);
    const screen = new Mesh(
      bin.add(new PlaneGeometry(0.244, 0.15)),
      bin.add(new MeshBasicMaterial({ map: (ecg as ReturnType<typeof ecgScreen>).texture, toneMapped: false })),
    );
    screen.position.set(0, 0.15, 0.0075);
    mon.add(screen);
    const cover = new Mesh(bin.add(new PlaneGeometry(0.248, 0.154)), glass);
    cover.position.set(0, 0.15, 0.008);
    mon.add(cover);
    screens.push(screen);
  });
  // Keyboard with an instanced keycap field, and a mouse.
  const kb = new Group();
  kb.position.set(0, 0.22, 0.07);
  rx.add(kb);
  box(graphite, kb, 0, 0.004, 0, 0.2, 0.008, 0.07, 0.003);
  const caps = new InstancedMesh(bin.add(rounded(0.0105, 0.004, 0.0105, 0.0015, 1)), satin, 14 * 4);
  let k = 0;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) caps.setMatrixAt(k++, new Matrix4().makeTranslation(-0.087 + c * 0.0134, 0.01, -0.024 + r * 0.0134));
  caps.castShadow = true;
  kb.add(caps);
  box(satin, rx, 0.15, 0.226, 0.08, 0.03, 0.012, 0.045, 0.006);
  // Small-form-factor tower with a glass side and a lit fan.
  const tower = new Group();
  tower.position.set(0.37, 0.024, -0.05);
  rx.add(tower);
  box(alloy, tower, 0, 0.16, 0, 0.11, 0.32, 0.26, 0.008);
  const side = new Mesh(bin.add(new PlaneGeometry(0.22, 0.28)), glass);
  side.rotation.y = -Math.PI / 2;
  side.position.set(-0.0555, 0.16, 0);
  tower.add(side);
  box(graphite, tower, -0.02, 0.16, 0, 0.06, 0.3, 0.24);
  const fan = new Mesh(bin.add(new TorusGeometry(0.035, 0.0025, 8, 40)), mint);
  fan.rotation.y = Math.PI / 2;
  fan.position.set(-0.054, 0.22, 0.05);
  tower.add(fan);
  for (let i = 0; i < 3; i++) {
    const led = new Mesh(bin.add(rounded(0.002, 0.006, 0.02, 0.001)), mint);
    led.position.set(0.056, 0.27 - i * 0.02, 0.1);
    tower.add(led);
  }

  // --- Verifyr: phone on an aluminium stand, PASS chips hovering ---------------------
  const vf = new Group();
  vf.position.set(-0.52, 0, 0.34);
  vf.rotation.y = 0.5;
  solids.add(vf);
  box(alloy, vf, 0, 0.012, 0, 0.22, 0.024, 0.2, 0.01);
  const arm = box(alloy, vf, 0, 0.1, -0.04, 0.12, 0.16, 0.014, 0.005);
  arm.rotation.x = -0.28;
  const phone = new Group();
  phone.position.set(0, 0.16, -0.018);
  phone.rotation.x = -0.28;
  vf.add(phone);
  box(graphite, phone, 0, 0, 0, 0.1, 0.2, 0.012, 0.014);
  const phoneUi = phoneScreen(bin);
  const phoneScreenMesh = new Mesh(bin.add(new PlaneGeometry(0.09, 0.18)), bin.add(new MeshBasicMaterial({ map: phoneUi.texture, toneMapped: false })));
  phoneScreenMesh.position.z = 0.0062;
  phone.add(phoneScreenMesh);
  const chipMat = bin.add(new MeshBasicMaterial({ map: chipTexture(bin), transparent: true, toneMapped: false, side: DoubleSide }));
  const chips: Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const chip = new Mesh(bin.add(new PlaneGeometry(0.11, 0.041)), chipMat);
    chip.position.set(0.1, 0.22 + i * 0.06, 0.02);
    vf.add(chip);
    chips.push(chip);
  }

  // --- ShieldEye: radar console --------------------------------------------------------
  const se = new Group();
  se.position.set(0.36, 0, 0.32);
  solids.add(se);
  const radius = 0.34;
  const base = new Mesh(bin.add(new CylinderGeometry(radius + 0.03, radius + 0.04, 0.05, 72)), graphite);
  base.position.y = 0.025;
  base.castShadow = base.receiveShadow = true;
  se.add(base);
  const bezel = new Mesh(bin.add(new TorusGeometry(radius + 0.012, 0.012, 12, 96)), alloy);
  bezel.rotation.x = Math.PI / 2;
  bezel.position.y = 0.052;
  se.add(bezel);
  const radar = radarMaterial(bin);
  const disc = new Mesh(bin.add(new PlaneGeometry(radius * 2, radius * 2)), radar);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.0515;
  se.add(disc);
  const lens = new Mesh(bin.add(new CylinderGeometry(radius, radius, 0.004, 72)), glass);
  lens.position.y = 0.054;
  se.add(lens);
  const bolts = new InstancedMesh(bin.add(new CylinderGeometry(0.01, 0.01, 0.012, 14)), alloy, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    bolts.setMatrixAt(i, new Matrix4().makeTranslation(Math.cos(a) * (radius + 0.022), 0.056, Math.sin(a) * (radius + 0.022)));
  }
  se.add(bolts);
  const knob = new Mesh(bin.add(new CylinderGeometry(0.018, 0.018, 0.02, 24)), rubber);
  knob.position.set(radius * 0.72, 0.06, radius * 0.72);
  se.add(knob);

  // Cables: phone stand to the console, console to the tower.
  const cable = (pts: [number, number, number][]) => {
    const curve = new CatmullRomCurve3(pts.map(([x, y, z]) => new Vector3(x, y, z)));
    const m = new Mesh(bin.add(new TubeGeometry(curve, 64, 0.006, 8, false)), rubber);
    m.castShadow = true;
    solids.add(m);
  };
  cable([
    [-0.45, 0.01, 0.28],
    [-0.3, 0.006, 0.42],
    [-0.08, 0.006, 0.5],
    [0.02, 0.006, 0.36],
  ]);
  cable([
    [0.26, 0.006, 0.0],
    [0.24, 0.006, -0.12],
    [0.22, 0.03, -0.3],
  ]);

  // Props are modelled at desk scale; the tile shows them a size up.
  solids.scale.setScalar(1.32);

  const accent = new PointLight(0x7cf0c6, 0.35, 1.2, 2);
  accent.position.set(0.36, 0.25, 0.32);
  scene.add(accent);

  // --- Interaction -----------------------------------------------------------------------
  let runStart = -1;
  let lastTime = 0;
  let pingAt = -10;
  const t0 = performance.now();

  return {
    id: "lab",
    scene,
    solids,
    radius: 1.05,
    focusY: 0.12,
    pickables: [rx, vf, se],
    hover(hit) {
      if (!hit) return null;
      if (isIn(hit, rx)) return { cursor: "pointer", label: "RxGPT · spike the vitals" };
      if (isIn(hit, vf)) return { cursor: "pointer", label: "Verifyr · run the agent" };
      return { cursor: "pointer", label: "ShieldEye · ping" };
    },
    click(hit: Intersection) {
      const now = performance.now();
      if (isIn(hit, rx)) {
        ecgA.excite();
        ecgB.excite();
      } else if (isIn(hit, vf)) {
        runStart = now;
        chips.forEach((c) => (c.visible = false));
      } else {
        pingAt = (now - t0) / 1000;
      }
    },
    update(now) {
      const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
      lastTime = now;
      const t = (now - t0) / 1000;
      radar.uniforms.uTime.value = t;
      radar.uniforms.uPing.value = pingAt;
      ecgA.settle(dt);
      ecgB.settle(dt);
      ecgA.draw(dt);
      ecgB.draw(dt);
      fan.rotation.z = t * 0.6;
      chips.forEach((c, i) => {
        c.position.y = 0.22 + i * 0.06 + Math.sin(t * 1.6 + i) * 0.006;
        c.lookAt(c.position.x + 1, c.position.y, c.position.z + 1);
      });
      if (runStart >= 0) {
        const u = Math.min(1, (now - runStart) / 2600);
        phoneUi.draw(u);
        chips.forEach((c, i) => (c.visible = u > 0.55 + i * 0.25));
        if (u >= 1) runStart = -1;
      }
      // Monitors, radar and chips animate continuously while the plinth is on
      // screen; the engine stops calling update when it scrolls away.
      return true;
    },
    dispose() {
      bin.dispose();
    },
  };
}

function isIn(hit: Intersection, group: Group) {
  let o: typeof hit.object | null = hit.object;
  while (o) {
    if (o === group) return true;
    o = o.parent;
  }
  return false;
}
