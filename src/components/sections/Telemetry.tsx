import { lightGraphics } from "@/lib/graphics";
import { createScrollInk } from "./scrollInk";
import { useEffect, useRef, useState } from "react";

const mumbai = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export function MumbaiClock() {
  const [time, setTime] = useState(() => mumbai.format());
  useEffect(() => {
    const timer = window.setInterval(() => setTime(mumbai.format()), 30000);
    return () => clearInterval(timer);
  }, []);
  return <time dateTime={time}>{time} IST</time>;
}

// The stars, nebula and hero vortex share one scroll palette.
const HEAT: [number, number, number][] = [
  [79, 255, 192],
  [255, 233, 72],
  [255, 51, 65],
  [255, 175, 48],
];
function heat(t: number): [number, number, number] {
  const x = Math.min(0.9999, Math.max(0, t)) * (HEAT.length - 1);
  const i = Math.floor(x);
  const f = Math.min(1, Math.max(0, (x - i - 0.14) / 0.72));
  const e = f * f * (3 - 2 * f);
  return HEAT[i].map((v, k) => Math.round(v + (HEAT[i + 1][k] - v) * e)) as [
    number,
    number,
    number,
  ];
}

/** The night sky behind the whole page: a faint nebula and the starfield, which drifts as you scroll. */
export function NightSky() {
  const pen = useRef<SVGSVGElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const sky = canvas.current!;
    const trail = pen.current!;
    const ink = createScrollInk(trail);
    // Only the moving star and comet use these colors. Keep the static paths out of style updates.
    const tip = trail.querySelector<SVGGElement>(".pen-tip")!;
    const comet = trail.querySelector<SVGGElement>(".pen-comet")!;
    const cloud = sky.previousElementSibling as HTMLElement | null;
    const imprint = document.querySelector<HTMLElement>(".pass");
    let lastColor = "";
    let lastScroll = -1;
    let frame = 0;
    let range = 1;
    let heroReach = 0;
    let previous = scrollY;
    let lastTime = 0;
    let speed = 0;
    let inked = -1; // Where the pen has got to. It glides after the scroll instead of jumping with the wheel.
    let viewportWidth = 0,
      viewportHeight = 0;
    let field:
      | ReturnType<typeof import("./starfield").createStarfield>
      | undefined;
    let disposed = false;

    let layoutDirty = true;
    let starColor = "";
    let flat = lightGraphics;
    // The stars are drawn once per size, tinted and white apart. A new colour only washes over the tinted ones.
    let layers: HTMLCanvasElement[] = [];
    function drawLayers(w: number, h: number) {
      layers = [0, 1].map(() => Object.assign(document.createElement("canvas"), { width: w, height: h }));
      const inks = layers.map(layer => layer.getContext("2d")!);
      let seed = 608;
      const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < Math.min(1200, w * h / 1050); i++) {
        const ctx = inks[i % 6 ? 0 : 1];
        ctx.fillStyle = "#fff";
        ctx.globalAlpha = .18 + .64 * random();
        ctx.beginPath();
        ctx.arc(w * random(), h * random(), .35 + random() ** 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    function paintStars(color: string) {
      const ctx = sky.getContext("2d");
      if (!ctx) return;
      starColor = color;
      const w = sky.width, h = sky.height;
      if (!w || !h) return;
      if (layers[0]?.width !== w || layers[0].height !== h) drawLayers(w, h);
      ctx.globalCompositeOperation = "copy";
      ctx.drawImage(layers[0], 0, 0);
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(layers[1], 0, 0);
    }
    function measure() {
      layoutDirty = true;
      queue();
    }
    function readLayout() {
      layoutDirty = false;
      const width = document.documentElement.clientWidth;
      const height = innerHeight;
      range = Math.max(1, document.documentElement.scrollHeight - height);
      heroReach = height * 1.5;
      if (!motion.matches) ink.measure(range);
      if (flat && (width !== viewportWidth || Math.abs(height - viewportHeight) > 145)) {
        sky.width = width;
        sky.height = height;
        starColor = "";
        viewportWidth = width;
        viewportHeight = height;
      }
      if (field && (width !== viewportWidth || height !== viewportHeight)) {
        field.resize(width, height);
        viewportWidth = width;
        viewportHeight = height;
      }
      previous = scrollY;
    }
    function setVar(node: HTMLElement | SVGElement | null, name: string, value: string) {
      if (node && node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value);
    }
    function paint(time: number) {
      frame = 0;
      const wasDirty = layoutDirty;
      if (layoutDirty) readLayout();
      // Read the scroll position once, before any write: reading it again afterwards forces a layout.
      const y = scrollY;
      const moved = wasDirty || lastScroll !== y;
      lastScroll = y;
      const progress = Math.max(0, Math.min(range, y)) / range;
      // The nebula follows the same heat ramp as the stars.
      const [r, g, b] = heat(progress);
      // Steps of 3 in 255 can't be seen in glows this faint, and save repainting them every frame.
      const [cr, cg, cb] = [r, g, b].map(v => Math.min(255, Math.round(v / 3) * 3));
      const color = `${cr} ${cg} ${cb}`;
      if (flat) {
        const tint = "rgb(" + [r, g, b].map(v => Math.round(v / 24) * 24).join(" ") + ")";
        if (starColor !== tint) paintStars(tint);
      }
      if (color !== lastColor) {
        lastColor = color;
        cloud?.style.setProperty("--heat", color);
        cloud?.style.setProperty("--heat-deep", `${Math.round(cr * 0.52)} ${Math.round(cg * 0.48)} ${Math.round(cb * 0.5)}`);
        tip.style.setProperty("--heat", color);
        comet.style.setProperty("--heat", color);
      }
      // The hero's contours only need the colour while the hero can be seen.
      if (y < heroReach) setVar(imprint, "--heat", color);
      const dt = Math.max(8, Math.min(50, time - lastTime));
      const velocity = Math.min(1, Math.abs(y - previous) / (dt * 2));
      previous = y;
      lastTime = time;
      speed = motion.matches ? 0 : Math.max(velocity, speed * Math.exp(-dt / 135));
      if (!motion.matches) {
        setVar(tip, "--spark", speed.toFixed(2));
      }
      if (!motion.matches) {
        const target = progress * range;
        inked = inked < 0 || Math.abs(target - inked) > innerHeight * 1.5 ? target : inked + (target - inked) * (1 - Math.exp(-dt / 85));
        if (Math.abs(target - inked) < .4) inked = target;
        ink.draw(inked, y);
        if (inked !== target) queue();
      }
      const travel = motion.matches ? 0 : progress;
      if (moved) cloud?.style.setProperty("--sky-pan", (Math.sin(travel * 9) * 12).toFixed(2) + "vw");
      field?.draw(travel, [r / 255, g / 255, b / 255], speed);
      if (flat && moved && !motion.matches)
        sky.style.transform = `scale(1.07) translateY(${Math.sin(travel * 12) * 2}%)`;
      if (speed > 0.02) queue();
    }
    function queue() {
      if (!frame) frame = requestAnimationFrame(paint);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    document.querySelectorAll("main > section, main .ink-note, .activity-log").forEach(node => observer.observe(node));
    document.fonts.ready.then(() => { if (!disposed) measure(); });
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", queue, { passive: true });
    motion.addEventListener("change", measure);
    measure();
    if (!lightGraphics) import("./starfield").then(({ createStarfield }) => {
      if (disposed) return;
      field = createStarfield(sky);
      flat = !field;
      measure();
    }).catch(() => { if (!disposed) { flat = true; measure(); } });
    return () => {
      disposed = true;
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", queue);
      motion.removeEventListener("change", measure);
      cancelAnimationFrame(frame);
      field?.dispose();
    };
  }, []);
  return (
    <>
      <div className="nebula" aria-hidden="true" data-swarm-exclude="">
        <i />
        <i />
        <i />
      </div>
      <canvas
        className="night-sky"
        ref={canvas}
        aria-hidden="true"
        data-swarm-exclude=""
      />
      <svg ref={pen} className="scroll-ink" aria-hidden="true" data-swarm-exclude="">
        <defs />
        <g fill="none" strokeLinecap="round" />
        <g className="pen-comet" fill="none" strokeLinecap="round"><path /><path /><path /></g>
        <g className="pen-tip">
          <circle className="pen-glow" r="15" />
          <text textAnchor="middle" dominantBaseline="central">✦</text>
          <g className="pen-orbit">
            <ellipse rx="16" ry="6" fill="none" stroke="currentColor" opacity=".4" />
            <circle cx="16" r="2" fill="currentColor" />
            <circle cx="-16" r="1.2" fill="currentColor" />
          </g>
        </g>
      </svg>
    </>
  );
}
