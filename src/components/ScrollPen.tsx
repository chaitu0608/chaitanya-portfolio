import { useEffect, useRef } from "react";

// A pen line that draws itself down the page as you scroll. It underlines the
// headline, drops into the margin, loops once beside every chapter heading
// (leaving a small pixel spark), swaps margins between chapters and ends in an
// arrow at the contact form. One fixed canvas; it only repaints on scroll.

type Pt = { x: number; y: number };
type Stamp = Pt & { share: number; kind: number };
type Path = { poly: Pt[]; cum: number[]; reach: number[]; total: number; stamps: Stamp[]; arrow: Pt[] | null };

const INK = "#ff5b3a";
const INK_DIM = "rgba(255, 91, 58, 0.34)";
const SPARK = "#ffc94d";
// Pixel sparks: 1 = filled cell, on a 3px grid.
const SPARKS = [
  ["..#..", "..#..", "##.##", "..#..", "..#.."],
  ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"],
];

/** Catmull-Rom through the control points, sampled as a polyline. */
function smooth(points: Pt[], steps = 14): Pt[] {
  if (points.length < 2) return points.slice();
  const out: Pt[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const u = 1 - t;
      out.push({
        x: u * u * u * p1.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p2.x,
        y: u * u * u * p1.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p2.y,
      });
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

function build(): Path | null {
  const width = document.documentElement.clientWidth;
  const narrow = width < 760;
  const page = (el: Element) => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height };
  };
  const firstHead = document.querySelector(".chapter > header h2");
  const heroText = document.querySelector("#hero .hero-copy");
  const gutter = Math.min(firstHead ? page(firstHead).x : 40, heroText ? page(heroText).x : 40);
  const left = Math.max(10, Math.min(gutter / 2 - 2, 56));
  const right = width - left;
  const loopR = Math.max(7, Math.min(22, gutter / 2 - 8));
  const pts: Pt[] = [];
  const stamps: { x: number; y: number; ax: number; ay: number; kind: number }[] = [];

  const h1 = document.querySelector("#hero h1");
  if (h1) {
    const r = page(h1);
    const base = r.y + r.h - (narrow ? 4 : 8);
    // Underline right to left, then slip out into the left margin so the
    // stroke never crosses the paragraph below.
    pts.push({ x: r.x + r.w * 0.9, y: base - 2 }, { x: r.x + r.w * 0.62, y: base + 6 }, { x: r.x + r.w * 0.3, y: base + 1 }, { x: r.x + 4, y: base + 6 });
    pts.push({ x: (r.x + left) / 2, y: base + 18 }, { x: left, y: base + (narrow ? 70 : 120) });
  }

  let onLeft = true;
  const chapters = [...document.querySelectorAll("main > section.chapter")];
  chapters.forEach((sec, i) => {
    const head = sec.querySelector("h2");
    if (!head) return;
    const s = page(sec);
    const h = page(head);
    const wantLeft = i % 2 === 0;
    if (wantLeft !== onLeft) {
      // Cross the page in the gap above the chapter.
      pts.push({ x: onLeft ? left : right, y: s.y - 50 }, { x: width * 0.5, y: s.y - 10 }, { x: wantLeft ? left : right, y: s.y + 30 });
      onLeft = wantLeft;
    }
    const x = onLeft ? left : right;
    const y = Math.max(s.y + 70, h.y + h.h * 0.4);
    const dir = onLeft ? 1 : -1;
    pts.push({ x, y: y - 2.6 * loopR });
    // A single loop beside the heading.
    pts.push({ x: x - dir * loopR, y: y - 0.1 * loopR }, { x, y: y - loopR }, { x: x + dir * loopR, y }, { x, y: y + loopR }, { x: x - dir * loopR * 0.6, y: y + 0.35 * loopR });
    stamps.push({ x: x + dir * (narrow ? 0 : 0.3 * loopR), y: y - loopR - (narrow ? 18 : 26), ax: x, ay: y + loopR, kind: stamps.length % 2 });
    const wobble = narrow ? 2 : 7;
    pts.push({ x: x + wobble, y: y + 3 * loopR }, { x: x - wobble, y: s.y + s.h * 0.55 }, { x, y: s.y + s.h - 60 });
  });

  let arrow: Pt[] | null = null;
  const form = document.querySelector("#contact form, #contact .chapter-body, #contact");
  if (form) {
    const f = page(form);
    const tip = narrow ? { x: f.x + 22, y: f.y - 12 } : { x: onLeft ? f.x - 12 : f.x + f.w + 12, y: f.y + 48 };
    const from = onLeft ? left : right;
    pts.push({ x: from, y: tip.y - (narrow ? 120 : 200) }, { x: narrow ? from + 10 : onLeft ? tip.x - 70 : tip.x + 70, y: tip.y - (narrow ? 40 : 24) }, tip);
    const a = narrow ? 9 : 13;
    const d = narrow || onLeft ? 1 : -1;
    arrow = [{ x: tip.x - d * a, y: tip.y - 0.85 * a }, tip, { x: tip.x - d * a * 1.05, y: tip.y + 0.6 * a }];
  }

  if (pts.length < 2) return null;
  const poly = smooth(pts);
  const cum = [0];
  for (let i = 1; i < poly.length; i++) cum.push(cum[i - 1] + Math.hypot(poly[i].x - poly[i - 1].x, poly[i].y - poly[i - 1].y));
  const total = cum[cum.length - 1] || 1;
  // reach[i]: the deepest y reached by the path up to point i, so progress
  // follows the reader's scroll even where the line climbs back up.
  const reach: number[] = [];
  let deepest = -Infinity;
  for (const p of poly) reach.push((deepest = Math.max(deepest, p.y)));
  const nearest = (x: number, y: number) => {
    let best = 0;
    let dist = Infinity;
    poly.forEach((p, i) => {
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < dist) {
        dist = d;
        best = i;
      }
    });
    return best;
  };
  return {
    poly,
    cum,
    reach,
    total,
    stamps: stamps.map((s) => ({ x: s.x, y: s.y, kind: s.kind, share: cum[nearest(s.ax, s.ay)] / total })),
    arrow,
  };
}

function lengthAt(path: Path, y: number) {
  let lo = 0;
  let hi = path.reach.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (path.reach[mid] < y) lo = mid + 1;
    else hi = mid;
  }
  return path.cum[lo];
}

function stroke(ctx: CanvasRenderingContext2D, path: Path, from: number, to: number, top = -Infinity, bottom = Infinity) {
  ctx.beginPath();
  let started = false;
  for (let i = 0; i < path.poly.length; i++) {
    if (path.cum[i] < from) continue;
    // Only the stretch on screen is drawn: off-screen runs break the line.
    const y = path.poly[i].y;
    const prevY = i > 0 ? path.poly[i - 1].y : y;
    if ((y < top && prevY < top) || (y > bottom && prevY > bottom)) {
      started = false;
      if (path.cum[i] > to) break;
      continue;
    }
    if (path.cum[i] > to) {
      // Finish exactly at `to` on the current segment.
      const a = path.poly[i - 1];
      const b = path.poly[i];
      const seg = path.cum[i] - path.cum[i - 1] || 1;
      const t = (to - path.cum[i - 1]) / seg;
      if (a) ctx.lineTo(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
      break;
    }
    const p = path.poly[i];
    if (started) ctx.lineTo(p.x, p.y);
    else {
      ctx.moveTo(p.x, p.y);
      started = true;
    }
  }
  ctx.stroke();
}

export function ScrollPen() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let path: Path | null = null;
    let last = "";
    let frame = 0;
    let rebuild = 0;

    const size = () => {
      const r = Math.min(1.5, devicePixelRatio || 1); // a full-screen overlay: 1.5x is plenty for a 2px line
      canvas.width = Math.round(innerWidth * r);
      canvas.height = Math.round(innerHeight * r);
    };
    const paint = (force = false) => {
      if (!path) return;
      const drawn = reduced ? path.total : lengthAt(path, scrollY + innerHeight * 0.62);
      const key = `${Math.round(drawn)}|${Math.round(scrollY)}|${innerWidth}`;
      if (!force && key === last) return;
      last = key;
      const r = canvas.width / innerWidth;
      ctx.setTransform(r, 0, 0, r, 0, 0);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      ctx.setTransform(r, 0, 0, r, 0, -scrollY * r);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      // The settled ink, then a brighter fresh stroke behind the nib.
      ctx.strokeStyle = INK_DIM;
      ctx.lineWidth = 1.6;
      stroke(ctx, path, 0, drawn, scrollY - 40, scrollY + innerHeight + 40);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      stroke(ctx, path, Math.max(0, drawn - 170), drawn);
      const share = drawn / path.total;
      ctx.fillStyle = SPARK;
      for (const s of path.stamps) {
        if (share < s.share) continue;
        SPARKS[s.kind].forEach((row, y) => {
          for (let x = 0; x < row.length; x++) if (row[x] === "#") ctx.fillRect(Math.round(s.x) - 7 + x * 3, Math.round(s.y) - 7 + y * 3, 3, 3);
        });
      }
      // The nib: a single bright pixel at the head of the line.
      if (share < 0.999) {
        let i = path.cum.findIndex((c) => c >= drawn);
        if (i < 0) i = path.poly.length - 1;
        const p = path.poly[i];
        ctx.fillStyle = "#fff1ec";
        ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 2, 4, 4);
      }
      if (path.arrow && share > 0.985) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(path.arrow[0].x, path.arrow[0].y);
        ctx.lineTo(path.arrow[1].x, path.arrow[1].y);
        ctx.lineTo(path.arrow[2].x, path.arrow[2].y);
        ctx.stroke();
      }
    };
    const measure = () => {
      path = build();
      size();
      paint(true);
    };
    const onScroll = () => {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          paint();
        });
    };
    const later = () => {
      clearTimeout(rebuild);
      rebuild = window.setTimeout(measure, 180);
    };
    measure();
    const settle = window.setTimeout(measure, 1600);
    const ro = new ResizeObserver(later);
    ro.observe(document.body);
    addEventListener("resize", later);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("portfolio-intro-settled", later);
    return () => {
      ro.disconnect();
      removeEventListener("resize", later);
      removeEventListener("scroll", onScroll);
      removeEventListener("portfolio-intro-settled", later);
      clearTimeout(rebuild);
      clearTimeout(settle);
      cancelAnimationFrame(frame);
    };
  }, []);
  return <canvas ref={ref} className="scroll-pen" aria-hidden="true" />;
}
