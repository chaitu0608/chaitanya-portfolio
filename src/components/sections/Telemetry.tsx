import { useEffect, useRef, useState } from "react";

const mumbai = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
});

export function MumbaiClock() {
  const [time, setTime] = useState(() => mumbai.format());
  useEffect(() => {
    const timer = window.setInterval(() => setTime(mumbai.format()), 30000);
    return () => clearInterval(timer);
  }, []);
  return <time dateTime={time}>{time} IST</time>;
}

export function ProgressSpine({
  ids,
  active,
}: {
  ids: string[];
  active: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const nib = useRef<SVGSVGElement>(null);
  const line = useRef<SVGPathElement>(null);
  const track = useRef<SVGPathElement>(null);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const path = line.current!;
    const pen = nib.current!;
    const sky = canvas.current!;
    const points = ids.map((id) => document.getElementById(id)!);
    let frame = 0;
    let range = 1;
    let width = 0;
    let height = 0;
    let stops: number[] = [];
    let viewportWidth = 0,
      viewportHeight = 0;
    let field:
      | ReturnType<typeof import("./starfield").createStarfield>
      | undefined;
    let disposed = false;

    function measure() {
      width = document.documentElement.clientWidth;
      height = innerHeight;
      range = Math.max(1, document.documentElement.scrollHeight - height);
      stops = points.map(
        (el) => el.getBoundingClientRect().top + window.scrollY,
      );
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
      const y = Math.max(0, Math.min(range, scrollY));
      const progress = y / range;
      const reduced = motion.matches;
      if (reduced) return;
      field?.draw(progress);
      // The route lives in page coordinates. It bends at each chapter and
      // unwinds along the same path on the way back up.
      const gutter =
        width < 800 ? 9 : Math.max(22, Math.min(68, (width - 1152) / 4));
      const radius = Math.min(12, gutter * 0.32);
      const x = (v: number) => {
        let value = width - gutter + radius * Math.sin(v / 240);
        for (const stop of stops) {
          const delta = Math.abs(stop - v);
          if (delta < 74)
            value -= radius * (1 + Math.cos((Math.PI * delta) / 74));
        }
        return value;
      };
      const tip = height * (0.12 + 0.77 * progress);
      let d = "M" + x(y) + " 0";
      // Resolve the line at a fixed interval; the nib has its own exact
      // endpoint, without measuring the SVG or forcing browser layout.
      for (let row = 8; row < tip; row += 8) d += "L" + x(y + row) + " " + row;
      d += "L" + x(y + tip) + " " + tip;
      path.setAttribute("d", d);
      for (let row = tip + 8; row < height + 8; row += 8)
        d += "L" + x(y + row) + " " + row;
      track.current!.setAttribute("d", d);
      pen.style.transform = `translate3d(${x(y + tip) - 7}px,${tip - 7}px,0)`;
    }
    function queue() {
      if (!frame) frame = requestAnimationFrame(paint);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    points.forEach((el) => observer.observe(el));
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
  }, [ids]);
  return (
    <>
      <canvas
        className="night-sky"
        ref={canvas}
        aria-hidden="true"
        data-swarm-exclude=""
      />
      <div className="pen-track" aria-hidden="true" data-chapter={active}>
        <svg width="100%" height="100%" fill="none" stroke="currentColor">
          <path ref={track} opacity=".23" />
          <path ref={line} strokeWidth="1.5" />
        </svg>
        <svg
          ref={nib}
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="currentColor"
        >
          <path d="M7 13 2 4 7 1l5 3z" />
          <circle cx="7" cy="5" r="1.5" fill="black" />
        </svg>
        <small>{String(ids.indexOf(active)).padStart(2, "0")}</small>
      </div>
    </>
  );
}
