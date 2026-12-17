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
      if (motion.matches) return;
      field?.draw(Math.max(0, Math.min(range, scrollY)) / range);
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
