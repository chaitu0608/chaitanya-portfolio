import { CanvasTexture, SRGBColorSpace } from "three";

// Canvas faces for the desk: the live terminal on the monitor, the idea
// sketch on the sheet and the ID card. Shared by the hero desk and the room.

/** Terminal on the monitor: types `whoami`, answers, then blinks. */
// What the monitor types: each command appears key by key, its output lands
// at once, like a real shell. Colours match the room: coral, cobalt, butter.
const SESSION: { cmd: string; out: { text: string; tone?: "dim" | "hi" | "warm" }[] }[] = [
  { cmd: "whoami", out: [{ text: "chaitanya dhamdhere", tone: "hi" }] },
  { cmd: "cat motto.txt", out: [{ text: "AI for the problem first," }, { text: "the code second.", tone: "warm" }] },
  { cmd: "ls ~/now", out: [{ text: "verifyr/  shieldeye/  spendsense/  mangoes.csv", tone: "dim" }] },
];
const PAUSE = 6; // keystrokes of thinking time after each output
export const TYPED_END = SESSION.reduce((n, s) => n + s.cmd.length + PAUSE, 0);

export function terminal() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 600;
  const ctx = c.getContext("2d")!;
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  const MONO = "'JetBrains Mono', ui-monospace, monospace";
  const C = { bg: "#0c0c0f", bar: "#16161a", text: "#ece6da", dim: "#7f7a72", coral: "#ff5b3a", cobalt: "#7d8dff", butter: "#ffc94d" };
  const draw = (typed: number, blink: boolean) => {
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, c.width, c.height);
    // Window bar: traffic lights in the room's colours, and the session title.
    ctx.fillStyle = C.bar;
    ctx.fillRect(0, 0, c.width, 54);
    [C.coral, C.butter, C.cobalt].forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(36 + i * 30, 27, 9, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.font = `500 22px ${MONO}`;
    ctx.fillStyle = C.dim;
    ctx.textAlign = "center";
    ctx.fillText("chaitanya@kjsce — ~/portfolio — zsh", c.width / 2, 34);
    ctx.textAlign = "left";
    // Session
    let y = 112;
    let left = typed;
    let cx = 0;
    let cy = y;
    const LINE = 46;
    for (const step of SESSION) {
      // prompt: arrow, path, branch
      ctx.font = `700 30px ${MONO}`;
      ctx.fillStyle = C.coral;
      ctx.fillText("❯", 48, y);
      ctx.font = `500 30px ${MONO}`;
      ctx.fillStyle = C.cobalt;
      ctx.fillText("~/portfolio", 84, y);
      ctx.fillStyle = C.butter;
      ctx.fillText("main", 300, y);
      const shown = step.cmd.slice(0, Math.max(0, left));
      ctx.fillStyle = C.text;
      ctx.fillText(shown, 396, y);
      cx = 396 + ctx.measureText(shown).width + 4;
      cy = y;
      if (left < step.cmd.length) break;
      left -= step.cmd.length;
      for (const line of step.out) {
        y += LINE;
        ctx.font = line.tone === "hi" ? `700 34px ${MONO}` : `400 30px ${MONO}`;
        ctx.fillStyle = line.tone === "dim" ? C.dim : line.tone === "warm" ? C.coral : C.text;
        ctx.fillText(line.text, 48, y);
      }
      y += LINE + 14;
      left -= PAUSE;
      if (left < 0) {
        cx = 48;
        cy = y;
        break;
      }
      cx = 48;
      cy = y;
    }
    if (typed >= TYPED_END) {
      ctx.font = `700 30px ${MONO}`;
      ctx.fillStyle = C.coral;
      ctx.fillText("❯", 48, y);
      cx = 84;
      cy = y;
    }
    if (blink) {
      ctx.fillStyle = C.text;
      ctx.fillRect(cx, cy - 28, 16, 34);
    }
    // Status line
    ctx.fillStyle = C.coral;
    ctx.fillRect(0, c.height - 40, 128, 40);
    ctx.fillStyle = "#1a0700";
    ctx.font = `700 20px ${MONO}`;
    ctx.fillText("NORMAL", 24, c.height - 13);
    ctx.fillStyle = C.bar;
    ctx.fillRect(128, c.height - 40, c.width - 128, 40);
    ctx.fillStyle = C.dim;
    ctx.font = `400 20px ${MONO}`;
    ctx.fillText("utf-8  ·  mumbai  ·  open to work", 150, c.height - 13);
    ctx.textAlign = "right";
    ctx.fillStyle = C.butter;
    ctx.fillText("● online", c.width - 24, c.height - 13);
    ctx.textAlign = "left";
    tex.needsUpdate = true;
  };
  return { tex, draw };
}

/** Front face of the ID card. The photo is a marked placeholder until /studio/desk/id-photo.jpg exists. */
/** The idea sketch on the sheet beside the keyboard, in pen. */
export function sketchFace() {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 540;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f1ece0";
  g.fillRect(0, 0, c.width, c.height);
  // Faint ruled lines.
  g.strokeStyle = "rgba(91,114,255,0.16)";
  g.lineWidth = 2;
  for (let y = 70; y < c.height; y += 36) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(c.width, y);
    g.stroke();
  }
  const hand = "'Bradley Hand', 'Segoe Print', 'Comic Sans MS', cursive";
  g.fillStyle = g.strokeStyle = "#1c2a6b";
  g.lineWidth = 3.5;
  g.lineCap = g.lineJoin = "round";
  g.font = `700 50px ${hand}`;
  g.fillText("Hack idea?", 40, 74);
  const boxAt = (x: number, y: number, w: number, label: string) => {
    g.beginPath();
    g.roundRect(x, y, w, 62, 16);
    g.stroke();
    g.font = `600 32px ${hand}`;
    g.fillText(label, x + 18, y + 42);
  };
  const arrow = (x1: number, y1: number, x2: number, y2: number) => {
    g.beginPath();
    g.moveTo(x1, y1);
    g.quadraticCurveTo((x1 + x2) / 2, y1 - 18, x2, y2);
    g.stroke();
    const a = Math.atan2(y2 - y1, x2 - x1);
    g.beginPath();
    g.moveTo(x2, y2);
    g.lineTo(x2 - 16 * Math.cos(a - 0.5), y2 - 16 * Math.sin(a - 0.5));
    g.moveTo(x2, y2);
    g.lineTo(x2 - 16 * Math.cos(a + 0.5), y2 - 16 * Math.sin(a + 0.5));
    g.stroke();
  };
  boxAt(40, 130, 160, "wallet");
  arrow(205, 160, 285, 160);
  boxAt(290, 130, 150, "agent");
  arrow(445, 160, 525, 160);
  g.font = `600 32px ${hand}`;
  g.fillText("onchain?", 532, 172);
  g.fillStyle = "#ff5b3a";
  g.font = `700 34px ${hand}`;
  [["MVP", true], ["demo", true], ["submit !", false]].forEach(([t, done], i) => {
    const y = 290 + i * 62;
    g.strokeStyle = "#1c2a6b";
    g.strokeRect(48, y - 30, 32, 32);
    if (done) {
      g.strokeStyle = "#ff5b3a";
      g.beginPath();
      g.moveTo(52, y - 14);
      g.lineTo(62, y - 2);
      g.lineTo(84, y - 36);
      g.stroke();
    }
    g.fillStyle = "#1c2a6b";
    g.fillText(t as string, 100, y);
  });
  // A little gateway doodle, bottom right.
  g.strokeStyle = "#1c2a6b";
  g.beginPath();
  g.moveTo(520, 470);
  g.lineTo(520, 360);
  g.quadraticCurveTo(600, 300, 680, 360);
  g.lineTo(680, 470);
  g.moveTo(560, 470);
  g.lineTo(560, 390);
  g.quadraticCurveTo(600, 360, 640, 390);
  g.lineTo(640, 470);
  g.moveTo(500, 470);
  g.lineTo(700, 470);
  g.stroke();
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function idFace(photo?: HTMLImageElement) {
  const c = document.createElement("canvas");
  c.width = 704;
  c.height = 448;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f3f3ef";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#1f8f63"; // matches the green lanyard
  ctx.fillRect(0, 0, c.width, 54);
  ctx.fillStyle = "#f3f3ef";
  ctx.font = "700 26px 'JetBrains Mono', monospace";
  ctx.fillText("CD / 0608", 30, 36);
  ctx.textAlign = "right";
  ctx.fillText("MUM", c.width - 30, 36);
  ctx.textAlign = "left";
  ctx.fillStyle = "#d9dbd6";
  ctx.fillRect(30, 86, 210, 260);
  if (photo) {
    const s = Math.max(210 / photo.width, 260 / photo.height);
    const w = photo.width * s;
    const h = photo.height * s;
    ctx.save();
    ctx.beginPath();
    ctx.rect(30, 86, 210, 260);
    ctx.clip();
    ctx.drawImage(photo, 30 + (210 - w) / 2, 86 + (260 - h) / 2, w, h);
    ctx.restore();
  } else {
    ctx.strokeStyle = "#9da19a";
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 92, 198, 248);
    ctx.setLineDash([]);
    ctx.fillStyle = "#7d817a";
    ctx.font = "600 20px 'JetBrains Mono', monospace";
    ctx.fillText("PHOTO", 100, 222);
  }
  ctx.fillStyle = "#101113";
  ctx.font = "700 40px 'JetBrains Mono', monospace";
  ctx.fillText("CHAITANYA", 270, 140);
  ctx.fillText("DHAMDHERE", 270, 188);
  ctx.fillStyle = "#4b4f4a";
  ctx.font = "500 22px 'JetBrains Mono', monospace";
  ctx.fillText("Engineer · KJSCE '27", 270, 236);
  ctx.fillText("Mumbai, IN", 270, 268);
  ctx.fillStyle = "#101113";
  let x = 270;
  for (let i = 0; i < 52; i++) {
    const w = ((i * 7919) % 5) + 2;
    if (i % 3 !== 1) ctx.fillRect(x, 310, w, 44);
    x += w + 3;
    if (x > c.width - 36) break;
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
