// Adapted from Bencho Heat map (MIT), https://bencho.dev/licence
import { useEffect, useRef } from "react";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function rng(seed: number) {
  let t = seed * 9301 + 49297;
  return () => {
    t = (t * 9301 + 49297) % 233280;
    return t / 233280;
  };
}

type Stops = [number, [number, number, number]][];
const FLOOR = 34;

function table(STOPS: Stops) {
  const t = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) {
    if (i < FLOOR) {
      /* under the floor: nothing, so the card shows through */
      t[i * 4 + 3] = 0;
      continue;
    }
    const u = (i - FLOOR) / (255 - FLOOR);
    let k = 0;
    while (k < STOPS.length - 2 && u > STOPS[k + 1][0]) k++;
    const [u0, c0] = STOPS[k];
    const [u1, c1] = STOPS[k + 1];
    const f = clamp((u - u0) / (u1 - u0), 0, 1);
    for (let c = 0; c < 3; c++) t[i * 4 + c] = c0[c] + (c1[c] - c0[c]) * f;
    /* the rim fades in over the first stretch, so the pink is a
       glow at the edge rather than a hard line */
    t[i * 4 + 3] = 255 * clamp((i - FLOOR) / 26, 0, 1);
  }
  return t;
}
// Bencho's rim-to-core palette, tinted with the surrounding section's ink.
function palette(color: string) {
  const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  return table([
    [0, [245, 255, 252]],
    [0.32, [rgb[0], rgb[1], rgb[2]]],
    [0.68, [rgb[0] * .68, rgb[1] * .68, rgb[2] * .68]],
    [1, [12, 29, 40]],
  ]);
}

export function HeatMap({ word, paused = false }: { word?: string; paused?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const host = canvas.parentElement!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (paused) return;
    let frame = 0;
    let tx = 0, ty = 0, x = 0, y = 0, power = 0, target = 0;
    let previous = 0;
    let render: (() => void) | undefined;

    // Only allocate a field for a surface the visitor actually touches.
    function prepare() {
      const style = getComputedStyle(host);
      const scale = word ? Math.min(devicePixelRatio, 2) : Math.min(.55, 340 / host.clientWidth);
      const w = canvas.width = Math.max(1, Math.round(host.clientWidth * scale));
      const h = canvas.height = Math.max(1, Math.round(host.clientHeight * scale));
      const output = canvas.getContext("2d");
      const base = document.createElement("canvas");
      base.width = w;
      base.height = h;
      const g = base.getContext("2d", { willReadFrequently: true });
      if (!g || !output) return;
      const lut = palette(style.getPropertyValue("--ink").trim() || "#4fffc0");
      const image = output.createImageData(w, h);
      const radius = (word ? 76 : 132) * scale;
      const off = w * 3;
      function field(paint: CanvasRenderingContext2D) {
        paint.clearRect(0, 0, w, h);
        // Draw off canvas so only the blurred shadow lands.
        paint.shadowColor = "#fff";
        paint.shadowOffsetX = off;
        paint.shadowBlur = (word ? 2 : 10) * scale;
        paint.fillStyle = "#fff";
        if (word) {
          paint.font = `${style.fontStyle} ${style.fontWeight} ${parseFloat(style.fontSize) * scale}px ${style.fontFamily}`;
          paint.textBaseline = "middle";
          paint.save();
          paint.scale(w / paint.measureText(word).width, 1);
          paint.fillText(word, -off * paint.measureText(word).width / w, h * .53);
          paint.restore();
          return;
        }
        // Keep the seed fixed: dots swell under the hand without shifting.
        const random = rng(1013);
        const step = 26 * scale;
        paint.beginPath();
        for (let j = 0; j < h; j += step) {
          for (let i = 0; i < w; i += step) {
            const dx = i + random() * step * .6;
            const dy = j + random() * step * .6;
            const distance = ((dx - x) ** 2 + (dy - y) ** 2) / (radius * radius);
            const size = (4 + random() * 4) * scale * (1 + .75 * power * Math.exp(-4 * distance));
            paint.moveTo(dx - off + size, dy);
            paint.arc(dx - off, dy, size, 0, Math.PI * 2);
          }
        }
        paint.fill();
      }
      if (word) field(g);
      const letters = word ? g.getImageData(0, 0, w, h).data : null;
      return () => {
        if (!word) field(g);
        const pixels = letters ?? g.getImageData(0, 0, w, h).data;
        const out = image.data;
        out.fill(0);
        for (let j = Math.max(0, Math.floor(y - radius)); j < Math.min(h, y + radius); j++) {
          for (let i = Math.max(0, Math.floor(x - radius)); i < Math.min(w, x + radius); i++) {
            const q = ((i - x) ** 2 + (j - y) ** 2) / (radius * radius);
            if (q >= 1) continue;
            const index = (j * w + i) * 4;
            // The cursor cools the field, opening the saturated cores into rings.
            const t = 1 - q;
            const reveal = power * t * t * (3 - 2 * t);
            const value = Math.round(pixels[index + 3] * (1 - .76 * reveal)) * 4;
            out[index] = lut[value];
            out[index + 1] = lut[value + 1];
            out[index + 2] = lut[value + 2];
            out[index + 3] = lut[value + 3] * reveal;
          }
        }
        output.putImageData(image, 0, 0);
      };
    }

    // The loop runs only while something is moving.
    function tick(now: number) {
      frame = 0;
      const dt = Math.min(.05, (now - previous) / 1000);
      previous = now;
      const ease = 1 - Math.pow(.00001, dt);
      x += (tx - x) * ease;
      y += (ty - y) * ease;
      power += (target - power) * ease;
      render?.();
      if (Math.abs(target - power) > .004 || Math.hypot(tx - x, ty - y) > .25) {
        frame = requestAnimationFrame(tick);
      }
    }
    function aim(event: PointerEvent) {
      if (motion.matches) return;
      render ??= prepare();
      const rect = host.getBoundingClientRect();
      tx = (event.clientX - rect.left) * canvas.width / rect.width;
      ty = (event.clientY - rect.top) * canvas.height / rect.height;
      if (power < .005) { x = tx; y = ty; }
      target = 1;
      if (!frame) frame = requestAnimationFrame(tick);
    }
    function leave() {
      target = 0;
      if (!frame && power > .004) frame = requestAnimationFrame(tick);
    }
    function reset() {
      cancelAnimationFrame(frame);
      frame = power = target = 0;
      render = undefined;
      canvas.width = 1;
    }
    const resize = new ResizeObserver(reset);
    resize.observe(host);
    host.addEventListener("pointermove", aim, { passive: true });
    host.addEventListener("pointerout", leave);
    host.addEventListener("pointercancel", leave);
    host.addEventListener("pointerup", leave);
    motion.addEventListener("change", reset);
    return () => {
      resize.disconnect();
      host.removeEventListener("pointermove", aim);
      host.removeEventListener("pointerout", leave);
      host.removeEventListener("pointercancel", leave);
      host.removeEventListener("pointerup", leave);
      motion.removeEventListener("change", reset);
      reset();
    };
  }, [word, paused]);
  return <canvas ref={ref} width="1" height="1" className="heat-canvas" aria-hidden="true" />;
}
