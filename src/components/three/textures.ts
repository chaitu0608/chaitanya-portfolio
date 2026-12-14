import {
  CanvasTexture,
  ClampToEdgeWrapping,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";

// Procedural textures, drawn once into canvases. Every colour texture is
// tagged sRGB; data textures (roughness, alpha) keep the default.

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return { c, ctx };
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Perforated chair backing. */
export function weaveTextures() {
  const S = 256;
  const color = canvas(S, S);
  const alpha = canvas(S, S);
  color.ctx.fillStyle = "#1c1f24";
  color.ctx.fillRect(0, 0, S, S);
  alpha.ctx.fillStyle = "#000";
  alpha.ctx.fillRect(0, 0, S, S);

  const step = 8;
  for (let i = 0; i < S; i += step) {
    const shade = (i / step) % 2 === 0 ? "#2b3038" : "#23272e";
    color.ctx.fillStyle = shade;
    color.ctx.fillRect(i, 0, step * 0.62, S);
    color.ctx.fillRect(0, i, S, step * 0.62);
    alpha.ctx.fillStyle = "#fff";
    alpha.ctx.fillRect(i, 0, step * 0.62, S);
    alpha.ctx.fillRect(0, i, S, step * 0.62);
  }

  const map = new CanvasTexture(color.c);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(5, 6);
  const alphaMap = new CanvasTexture(alpha.c);
  alphaMap.wrapS = alphaMap.wrapT = RepeatWrapping;
  alphaMap.repeat.set(5, 6);
  return { map, alphaMap };
}

/** Fine felt noise for the desk mat and the seat cushion. */
export function feltTexture(base: string) {
  const S = 256;
  const { c, ctx } = canvas(S, S);
  const rnd = seeded(42);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 6000; i++) {
    const v = rnd() < 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${0.03 + rnd() * 0.04})`;
    ctx.fillRect(rnd() * S, rnd() * S, 1, 1);
  }
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(4, 4);
  return map;
}

/** Monitor terminal; redraws itself for the cursor blink. */
export function terminalTexture() {
  const { c, ctx } = canvas(1280, 736);
  const texture = new CanvasTexture(c);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;

  const draw = (cursor: boolean) => {
    ctx.fillStyle = "#07090b";
    ctx.fillRect(0, 0, c.width, c.height);
    // Window chrome.
    ctx.fillStyle = "#11161a";
    ctx.fillRect(0, 0, c.width, 54);
    ["#3b4148", "#3b4148", "#3b4148"].forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(34 + i * 28, 27, 8, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = "#59646b";
    ctx.font = "24px JetBrains Mono, ui-monospace, monospace";
    ctx.fillText("chaitu@mumbai: ~", 540, 35);

    const sky = ctx.createLinearGradient(0, 54, 1200, 700);
    sky.addColorStop(0, "#0c2027");
    sky.addColorStop(1, "#071018");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 54, 1280, 682);
    ctx.fillStyle = "#7cf0c6";
    ctx.font = "bold 64px monospace";
    ctx.fillText("$ whoami", 68, 177);
    ctx.font = "bold 121px system-ui";
    ctx.fillStyle = "#f0f7ef";
    ctx.fillText("Chaitanya", 64, 331);
    ctx.font = "italic bold 130px Georgia, serif";
    ctx.fillStyle = "#7cf0c6";
    ctx.fillText("Dhamdhere", 64, 465);
    ctx.font = "36px monospace";
    ctx.fillStyle = "#b8ccd0";
    ctx.fillText("About  Experience  Projects  Beyond  Contact", 68, 632);
    if (cursor) ctx.fillRect(392, 126, 24, 58);
    for (let i = 0; i < 32; i++) {
      ctx.strokeStyle = i % 4 ? "#26736e" : "#71edd0";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(1012, 384, 148, 215, i * 0.112, 0, Math.PI * 2);
      ctx.stroke();
    }
    texture.needsUpdate = true;
  };

  draw(true);
  return { texture, draw };
}

export function idCardTexture(front: boolean) {
  const { c, ctx } = canvas(960, 600);
  ctx.fillStyle = "#132724";
  ctx.fillRect(0, 0, 960, 600);
  ctx.strokeStyle = "#9abbb2";
  ctx.setLineDash([10, 7]);
  ctx.lineWidth = 3;
  ctx.strokeRect(19, 19, 922, 562);
  ctx.setLineDash([]);
  ctx.fillStyle = "#080e0d";
  ctx.fillRect(412, 39, 136, 19);
  ctx.fillStyle = "#91e7c8";
  ctx.font = "30px monospace";
  ctx.fillText("KJSCE  /  MUMBAI", 382, 131);
  ctx.fillStyle = "#fffaf2";
  ctx.font = "bold 78px system-ui";
  ctx.fillText(front ? "Chaitanya" : "chaitu0608", 378, 249);
  ctx.fillText(front ? "Dhamdhere" : "CD / 0608", 378, 337);
  ctx.font = "30px monospace";
  ctx.fillText(front ? "CD / 0608" : "COMPUTER ENGINEERING", 382, 414);
  const rnd = seeded(608);
  for (let x = 382; x < 892; x += 4 + rnd() * 10) ctx.fillRect(x, 464, 2 + rnd() * 5, 63);
  ctx.font = "bold 132px system-ui";
  ctx.fillText("CD", 87, 340);
  const texture = new CanvasTexture(c);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  if (front) {
    const portrait = new Image();
    portrait.onload = () => {
      ctx.drawImage(portrait, 230, 158, 360, 540, 54, 96, 286, 430);
      texture.needsUpdate = true;
    };
    texture.addEventListener("dispose", () => { portrait.onload = null; });
    portrait.src = "/studio/portrait.jpg";
  }
  return texture;
}

/** Soft radial blob for contact shadows. */
export function contactShadowTexture() {
  const S = 128;
  const { c, ctx } = canvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, "rgba(0,0,0,0.75)");
  g.addColorStop(0.5, "rgba(0,0,0,0.35)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const texture = new CanvasTexture(c);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  return texture;
}
