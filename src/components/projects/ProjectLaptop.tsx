import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { onIdle } from "@/lib/idle";
import { scrollToTarget } from "@/lib/scroll/lenis";
import type { Project } from "@/types";
import { kindOf } from "./kinds";
import { ScreenCompositor } from "./laptop-screen";
import type { LaptopStage } from "./laptop-stage";

// The flagship projects on a 3D laptop. The chapter pins; scrolling opens the
// lid, then steps through the projects: the screen wipes to each one, the
// keyboard glow takes its type's colour, and the list beside the laptop
// expands the current entry with its details and links.

type Props = {
  projects: Project[];
  metric: (p: Project) => string | undefined;
  actions: (p: Project) => ReactNode;
};

const pad = (n: number) => String(n).padStart(2, "0");

export function ProjectLaptop({ projects, metric, actions }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fallback = useRef<HTMLDivElement>(null);
  const meter = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(0);
  const [mode, setMode] = useState<"gl" | "flat">("gl");
  const n = projects.length;
  const stageRef = useRef<LaptopStage | null>(null);
  const screenRef = useRef<ScreenCompositor | null>(null);

  // Scroll → progress, active project, lid and turn. One rAF-throttled read.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let frame = 0;
    let near = false;
    let shown = -1;
    let px = 0;
    let py = 0;
    const run = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const vh = innerHeight;
      const travel = Math.max(1, r.height - vh);
      const progress = Math.min(1, Math.max(0, -r.top / travel));
      const enter = Math.min(1, Math.max(0, 1 - r.top / vh));
      const i = Math.min(n - 1, Math.round(progress * (n - 1)));
      if (i !== shown) {
        shown = i;
        setActive(i);
      }
      if (meter.current) meter.current.style.transform = `scaleX(${progress.toFixed(4)})`;
      stageRef.current?.set({ enter, progress, px, py });
    };
    const request = () => {
      if (near && !frame) frame = requestAnimationFrame(run);
    };
    const onPointer = (e: PointerEvent) => {
      px = (e.clientX / innerWidth) * 2 - 1;
      py = (e.clientY / innerHeight) * 2 - 1;
      request();
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        stageRef.current?.setVisible(near);
        request();
      },
      { rootMargin: "25% 0px" },
    );
    io.observe(el);
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", request);
    addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      removeEventListener("scroll", request);
      removeEventListener("resize", request);
      removeEventListener("pointermove", onPointer);
    };
  }, [n]);

  // Create the WebGL stage in idle time once the chapter is within a couple
  // of screens, so its setup never lands inside a scroll frame.
  useEffect(() => {
    const el = host.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    let cancelled = false;
    let cancelIdle = () => {};
    const screen = new ScreenCompositor(() => stageRef.current?.screenChanged());
    screenRef.current = screen;
    const start = () => {
      if (cancelled || stageRef.current) return;
      // In the night room the bench shows the laptops: no second canvas.
      if (document.documentElement.dataset.lights === "off") return;
      import("./laptop-stage")
        .then(({ LaptopStage }) => {
          if (cancelled) return;
          try {
            const stage = new LaptopStage(cv, screen);
            stageRef.current = stage;
            if (import.meta.env.DEV) (window as Window & { __laptop?: LaptopStage }).__laptop = stage;
            stage.ready.catch(() => setMode("flat"));
            dispatchEvent(new Event("scroll"));
          } catch {
            setMode("flat");
          }
        })
        .catch(() => setMode("flat"));
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        cancelIdle = onIdle(start, 1200);
      },
      { rootMargin: "200% 0px" },
    );
    io.observe(el);
    // Turning the room lights on brings this laptop back as the picture.
    const lights = new MutationObserver(() => {
      if (document.documentElement.dataset.lights === "on") cancelIdle = onIdle(start, 600);
    });
    lights.observe(document.documentElement, { attributes: true, attributeFilter: ["data-lights"] });
    const onResize = () => stageRef.current?.resize();
    addEventListener("resize", onResize);
    return () => {
      cancelled = true;
      io.disconnect();
      lights.disconnect();
      cancelIdle();
      removeEventListener("resize", onResize);
      stageRef.current?.dispose();
      stageRef.current = null;
    };
  }, []);

  // Without WebGL the compositor canvas itself is the picture.
  useEffect(() => {
    if (mode === "flat" && fallback.current && screenRef.current) {
      fallback.current.replaceChildren(screenRef.current.canvas);
    }
  }, [mode]);

  // Swap the screen and tint whenever the current project changes.
  const first = useRef(true);
  useEffect(() => {
    const p = projects[active];
    if (!p) return;
    // Tell the room's bench (world mode) which project is being read.
    dispatchEvent(new CustomEvent("room:bench", { detail: { projects, active } }));
    screenRef.current?.show(p, first.current);
    first.current = false;
    stageRef.current?.set({ tint: kindOf(p.type).shell });
  }, [active, projects]);

  const goTo = (i: number) => {
    const el = host.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + scrollY;
    const travel = el.offsetHeight - innerHeight;
    scrollToTarget(top + (travel * i) / Math.max(1, n - 1), { offset: 0 });
  };

  const p = projects[active] ?? projects[0];
  const kind = kindOf(p.type);
  const proof = metric(p);
  return (
    <div className="lap" ref={host} style={{ "--count": n, "--tint": kind.shell } as CSSProperties}>
      <div className="lap__pin">
        <div className="lap__stage">
          <canvas ref={canvas} className="lap__gl" aria-hidden="true" hidden={mode === "flat"} />
          {mode === "flat" && <div ref={fallback} className="lap__flat" aria-hidden="true" />}
          <div className="lap__hud" aria-hidden="true">
            <span className="lap__code">{kind.code}</span>
            <span>{kind.name}</span>
            <span className="lap__count">
              {pad(active + 1)} / {pad(n)}
            </span>
          </div>
          <div className="lap__meter" aria-hidden="true">
            <span ref={meter} />
          </div>
        </div>

        <ol className="lap__list" aria-label="Flagship projects">
          {projects.map((project, i) => {
            const k = kindOf(project.type);
            const on = i === active;
            return (
              <li key={project.title} data-on={on || undefined} style={{ "--shell": k.shell } as CSSProperties}>
                <button type="button" className="lap__row" aria-current={on || undefined} onClick={() => goTo(i)}>
                  <span className="lap__num">{pad(i + 1)}</span>
                  <span className="lap__title">{project.title}</span>
                  <span className="lap__chip">{k.code}</span>
                </button>
                {on && (
                  <div className="lap__detail" aria-live="polite">
                    <small>{p.subtitle}</small>
                    <p>{p.summary}</p>
                    <dl className="lap__stats">
                      <div>
                        <dt>status</dt>
                        <dd data-on={!!p.liveUrl}>{p.liveUrl ? "● live" : p.githubUrl ? "source" : "private"}</dd>
                      </div>
                      <div>
                        <dt>stack</dt>
                        <dd>{p.tech.length} tools</dd>
                      </div>
                      {proof && (
                        <div>
                          <dt>proof</dt>
                          <dd>{proof}</dd>
                        </div>
                      )}
                    </dl>
                    <div className="lap__tech">
                      {p.tech.slice(0, 6).map((t) => (
                        <span key={t}>{t}</span>
                      ))}
                    </div>
                    <div className="actions">{actions(p)}</div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
