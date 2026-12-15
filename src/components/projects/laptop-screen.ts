import type { Project } from "@/types";
import { kindOf } from "./kinds";

// Draws what the laptop shows for a project into a 2D canvas: a desktop menu
// bar, then a browser window with the project's address and screenshot. When
// a project has no screenshot (or its host refuses CORS), the window shows a
// card in the project type's colour instead. The same canvas is the WebGL
// screen texture and, without WebGL, the fallback picture.

export const SCREEN_W = 1280;
export const SCREEN_H = 800; // 16:10, the panel's aspect

const BG = "#0c0c0f";
const BAR = "#16161a";
const TEXT = "#ece6da";
const DIM = "#7f7a72";

const images = new Map<string, Promise<HTMLImageElement | null>>();

/** Loads a CORS-clean image once; null if it fails or would taint the canvas. */
/**
 * Screens draw the shot into a canvas, which needs the host to allow
 * cross-origin reads. Same-origin files and these hosts do; others (a
 * site's own Open Graph route, say) keep the painted screen instead.
 */
const CORS_HOSTS = ["res.cloudinary.com", "opengraph.githubassets.com"];
function canvasSafe(src: string) {
  try {
    const u = new URL(src, location.href);
    return u.origin === location.origin || CORS_HOSTS.includes(u.hostname);
  } catch {
    return false;
  }
}

export function loadShot(src: string | undefined): Promise<HTMLImageElement | null> {
  if (!src || !canvasSafe(src)) return Promise.resolve(null);
  let p = images.get(src);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.onload = () => img.decode().then(() => resolve(img), () => resolve(img));
      img.onerror = () => resolve(null);
      img.src = src;
    });
    images.set(src, p);
  }
  return p;
}

const hostOf = (p: Project) => {
  const url = p.liveUrl || p.githubUrl;
  if (!url) return `localhost:5173/${p.title.toLowerCase()}`;
  try {
    const u = new URL(url);
    return (u.host + u.pathname).replace(/\/$/, "");
  } catch {
    return url;
  }
};

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function cover(g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const iw = img.naturalWidth * s;
  const ih = img.naturalHeight * s;
  // Anchor to the top: screenshots keep their header in view.
  g.drawImage(img, x + (w - iw) / 2, y, iw, ih);
}

function card(g: CanvasRenderingContext2D, p: Project, x: number, y: number, w: number, h: number, mono: string) {
  const kind = kindOf(p.type);
  const grad = g.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, kind.deep);
  grad.addColorStop(1, "#0c0c0f");
  g.fillStyle = grad;
  g.fillRect(x, y, w, h);
  // Blueprint grid.
  g.strokeStyle = "rgba(255,255,255,0.07)";
  g.lineWidth = 1;
  for (let gx = x; gx < x + w; gx += 40) {
    g.beginPath();
    g.moveTo(gx + 0.5, y);
    g.lineTo(gx + 0.5, y + h);
    g.stroke();
  }
  for (let gy = y; gy < y + h; gy += 40) {
    g.beginPath();
    g.moveTo(x, gy + 0.5);
    g.lineTo(x + w, gy + 0.5);
    g.stroke();
  }
  g.fillStyle = kind.shell;
  g.font = `700 200px ${mono}`;
  g.textBaseline = "alphabetic";
  g.fillText(kind.code, x + 56, y + h - 70);
  g.fillStyle = TEXT;
  g.font = `600 54px ${mono}`;
  g.fillText(p.title, x + 60, y + 110);
  g.fillStyle = "rgba(236,230,218,0.7)";
  g.font = `400 26px ${mono}`;
  g.fillText(p.subtitle ?? kind.name, x + 60, y + 154, w - 120);
}

/** Paints one project's full screen into `g`. */
export function paintScreen(g: CanvasRenderingContext2D, p: Project, shot: HTMLImageElement | null, mono: string) {
  const kind = kindOf(p.type);
  g.fillStyle = BG;
  g.fillRect(0, 0, SCREEN_W, SCREEN_H);
  // Wallpaper glow in the project's colour.
  const glow = g.createRadialGradient(SCREEN_W * 0.8, SCREEN_H * 1.1, 10, SCREEN_W * 0.8, SCREEN_H * 1.1, SCREEN_W * 0.9);
  glow.addColorStop(0, kind.shell + "55");
  glow.addColorStop(1, "transparent");
  g.fillStyle = glow;
  g.fillRect(0, 0, SCREEN_W, SCREEN_H);

  // Menu bar.
  g.fillStyle = "rgba(22,22,26,0.92)";
  g.fillRect(0, 0, SCREEN_W, 34);
  g.font = `600 17px ${mono}`;
  g.textBaseline = "middle";
  g.fillStyle = kind.shell;
  g.fillText("●", 18, 18);
  g.fillStyle = TEXT;
  g.fillText("chaitanya", 42, 18);
  g.fillStyle = DIM;
  g.font = `400 16px ${mono}`;
  g.fillText("~/projects/" + p.title.toLowerCase(), 150, 18);
  g.textAlign = "right";
  g.fillText(p.liveUrl ? "● live" : p.githubUrl ? "source" : "private", SCREEN_W - 18, 18);
  g.textAlign = "left";

  // Browser window.
  const wx = 56, wy = 70, ww = SCREEN_W - 112, wh = SCREEN_H - 112;
  g.save();
  g.shadowColor = "rgba(0,0,0,0.6)";
  g.shadowBlur = 40;
  g.shadowOffsetY = 14;
  roundRect(g, wx, wy, ww, wh, 14);
  g.fillStyle = BAR;
  g.fill();
  g.restore();
  g.save();
  roundRect(g, wx, wy, ww, wh, 14);
  g.clip();
  const barH = 46;
  g.fillStyle = BAR;
  g.fillRect(wx, wy, ww, barH);
  ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => {
    g.beginPath();
    g.arc(wx + 24 + i * 22, wy + barH / 2, 7, 0, Math.PI * 2);
    g.fillStyle = c;
    g.fill();
  });
  roundRect(g, wx + 110, wy + 9, ww - 220, barH - 18, 8);
  g.fillStyle = "#0c0c0f";
  g.fill();
  g.fillStyle = DIM;
  g.font = `400 16px ${mono}`;
  g.textBaseline = "middle";
  g.textAlign = "center";
  g.fillText("🔒 " + hostOf(p), wx + ww / 2, wy + barH / 2 + 1, ww - 260);
  g.textAlign = "left";
  const cy = wy + barH;
  const ch = wh - barH;
  if (shot) {
    g.fillStyle = "#fff";
    g.fillRect(wx, cy, ww, ch);
    cover(g, shot, wx, cy, ww, ch);
  } else {
    card(g, p, wx, cy, ww, ch, mono);
  }
  g.restore();
}

/**
 * Holds the screen canvas and cross-fades between projects with a wipe: the
 * next screen slides in behind a bright scan line.
 */
export class ScreenCompositor {
  readonly canvas = document.createElement("canvas");
  private g = this.canvas.getContext("2d")!;
  private prev = document.createElement("canvas");
  private next = document.createElement("canvas");
  private t = 1;
  private token = 0;
  private mono: string;

  constructor(private onDirty: () => void) {
    for (const c of [this.canvas, this.prev, this.next]) {
      c.width = SCREEN_W;
      c.height = SCREEN_H;
    }
    this.mono = getComputedStyle(document.body).fontFamily || "ui-monospace, monospace";
  }

  /** Shows `p`; animates unless `instant`. Resolves the screenshot first. */
  async show(p: Project, instant = false) {
    const token = ++this.token;
    const shot = await loadShot(p.thumbnail);
    if (token !== this.token) return;
    this.prev.getContext("2d")!.drawImage(this.canvas, 0, 0);
    paintScreen(this.next.getContext("2d")!, p, shot, this.mono);
    this.t = instant ? 1 : 0;
    this.compose();
    this.onDirty();
  }

  get animating() {
    return this.t < 1;
  }

  /** Advances the wipe; returns true while it still runs. */
  step(dt: number) {
    if (this.t >= 1) return false;
    this.t = Math.min(1, this.t + dt / 520);
    this.compose();
    return this.t < 1;
  }

  private compose() {
    const g = this.g;
    const e = 1 - Math.pow(1 - this.t, 3);
    const x = Math.round(e * SCREEN_W);
    g.drawImage(this.prev, 0, 0);
    if (x > 0) g.drawImage(this.next, 0, 0, x, SCREEN_H, 0, 0, x, SCREEN_H);
    if (this.t < 1) {
      g.fillStyle = "rgba(255,255,255,0.85)";
      g.fillRect(x - 2, 0, 3, SCREEN_H);
      g.fillStyle = "rgba(255,255,255,0.12)";
      g.fillRect(x - 40, 0, 38, SCREEN_H);
    }
  }
}
