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

/** Warm ramp shared with the starfield shader: copper amber, amber gold, soft gold, champagne (0-255). */
const HEAT: [number, number, number][] = [
  [222, 140, 58],
  [240, 178, 82],
  [242, 200, 121],
  [248, 224, 180],
];
function heat(t: number): [number, number, number] {
  const x = Math.min(0.9999, Math.max(0, t)) * (HEAT.length - 1);
  const i = Math.floor(x);
  const f = x - i;
  const e = f * f * (3 - 2 * f);
  return HEAT[i].map((v, k) => Math.round(v + (HEAT[i + 1][k] - v) * e)) as [
    number,
    number,
    number,
  ];
}

/** The night sky behind the whole page: a faint nebula and the starfield, which drifts as you scroll. */
export function NightSky() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const sky = canvas.current!;
    let frame = 0;
    let range = 1;
    let viewportWidth = 0,
      viewportHeight = 0;
    let field:
      | ReturnType<typeof import("./starfield").createStarfield>
      | undefined;
    let disposed = false;

    function measure() {
      const width = document.documentElement.clientWidth;
      const height = innerHeight;
      range = Math.max(1, document.documentElement.scrollHeight - height);
      if (field && (width !== viewportWidth || height !== viewportHeight)) {
        field.resize(width, height);
        viewportWidth = width;
        viewportHeight = height;
      }
      if (motion.matches) field?.draw(0);
      queue();
    }
    function paint() {
      frame = 0;
      const progress = Math.max(0, Math.min(range, scrollY)) / range;
      // The nebula follows the same heat ramp as the stars.
      const [r, g, b] = heat(progress);
      const root = document.documentElement.style;
      root.setProperty("--heat", `${r} ${g} ${b}`);
      root.setProperty(
        "--heat-deep",
        `${Math.round(r * 0.5)} ${Math.round(g * 0.34)} ${Math.round(b * 0.2)}`,
      );
      if (motion.matches) return;
      field?.draw(progress);
    }
    function queue() {
      if (!frame) frame = requestAnimationFrame(paint);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", queue, { passive: true });
    motion.addEventListener("change", measure);
    measure();
    import("./starfield").then(({ createStarfield }) => {
      if (disposed) return;
      field = createStarfield(sky);
      measure();
    });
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
    </>
  );
}
