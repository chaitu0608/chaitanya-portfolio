import { CanvasTexture, SRGBColorSpace } from "three";

// Canvas textures for the room: the night skyline in the window and the
// chalk notes on the walls that only the torch reveals.

/** Notes chalked on the back wall. Positions are three.js metres (wall at z = -2). */
export const NOTES: { text: string; at: [number, number, number]; w: number; tilt: number }[] = [
  { text: "ship it, then polish it", at: [-1.05, 1.62, -1.985], w: 0.75, tilt: 0.04 },
  { text: "every role, one pin", at: [3.65, 2.3, -1.985], w: 0.7, tilt: -0.05 },
  { text: "three laptops, three bets", at: [6.4, 1.75, -1.985], w: 0.85, tilt: 0.03 },
  { text: "tools I reach for", at: [8.85, 2.3, -1.985], w: 0.65, tilt: -0.03 },
  { text: "mumbai never sleeps", at: [11.1, 2.62, -1.985], w: 0.7, tilt: 0.02 },
  { text: "knock knock →", at: [11.3, 1.2, -1.985], w: 0.55, tilt: -0.06 },
];

export function noteTexture(text: string) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 328;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "rgba(240, 232, 214, 0.92)";
  ctx.font = "italic 400 92px 'Instrument Serif', Georgia, serif";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 24, c.height / 2 - 10, c.width - 48);
  // A hand-drawn underline.
  ctx.strokeStyle = "rgba(255, 140, 105, 0.85)";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  const w = Math.min(c.width - 48, ctx.measureText(text).width);
  ctx.moveTo(28, c.height / 2 + 52);
  ctx.bezierCurveTo(28 + w * 0.3, c.height / 2 + 62, 28 + w * 0.7, c.height / 2 + 44, 28 + w, c.height / 2 + 56);
  ctx.stroke();
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** The view out of the window: deep blue sky, stars, a moon and lit towers. */
export function skylineTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 768;
  const ctx = c.getContext("2d")!;
  const sky = ctx.createLinearGradient(0, 0, 0, c.height);
  sky.addColorStop(0, "#050816");
  sky.addColorStop(0.6, "#101a3c");
  sky.addColorStop(1, "#2a2140");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, c.width, c.height);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.6})`;
    ctx.fillRect(rnd() * c.width, rnd() * c.height * 0.55, 1.6, 1.6);
  }
  const moon = ctx.createRadialGradient(780, 150, 0, 780, 150, 110);
  moon.addColorStop(0, "rgba(255,244,220,1)");
  moon.addColorStop(0.32, "rgba(255,240,210,0.95)");
  moon.addColorStop(0.36, "rgba(200,210,255,0.18)");
  moon.addColorStop(1, "rgba(200,210,255,0)");
  ctx.fillStyle = moon;
  ctx.fillRect(640, 20, 280, 280);
  // Two rows of towers: far and pale, near and dark, with lit windows.
  for (const [base, tone, lit] of [
    [0.62, "#1a2142", 0.25],
    [0.74, "#0b0e1c", 0.42],
  ] as const) {
    let x = -20;
    while (x < c.width) {
      const w = 40 + rnd() * 70;
      const h = c.height * (0.12 + rnd() * (base > 0.7 ? 0.38 : 0.3));
      const top = c.height - h - (1 - base) * 40;
      ctx.fillStyle = tone;
      ctx.fillRect(x, top, w, c.height - top);
      for (let wy = top + 10; wy < c.height - 10; wy += 14) {
        for (let wx = x + 6; wx < x + w - 8; wx += 11) {
          if (rnd() < lit) {
            ctx.fillStyle = rnd() < 0.8 ? "rgba(255,200,120,0.85)" : "rgba(160,200,255,0.8)";
            ctx.fillRect(wx, wy, 5, 7);
          }
        }
      }
      x += w + 4 + rnd() * 10;
    }
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}
