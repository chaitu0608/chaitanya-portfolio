import { useEffect, useRef, useState } from "react";
import { onIdle } from "@/lib/idle";
import type { Project } from "@/types";
import type { RoomStage } from "./RoomStage";

// The site as a world: a fixed night room behind every chapter. Scrolling
// walks the camera from stop to stop, the cursor is a torch, and the wall
// switch (here and in the room) turns the lights on: a flat, readable page.

/** Where each chapter sits on the camera rail (see STOPS in RoomStage). */
const ANCHORS: { id: string; t: number }[] = [
  { id: "hero", t: 0 },
  { id: "about", t: 0.45 },
  { id: "experience", t: 1 },
  { id: "projects", t: 2 },
  { id: "skills", t: 3 },
  { id: "beyond", t: 4 },
  { id: "contact", t: 5 },
];

type Lights = "on" | "off";
const KEY = "room-lights";

function initialLights(): Lights {
  const saved = localStorage.getItem(KEY);
  if (saved === "on" || saved === "off") return saved;
  const flat =
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    matchMedia("(pointer: coarse)").matches ||
    innerWidth < 860;
  return flat ? "on" : "off";
}

// Dev only: ?rail=2.5 pins the camera, for framing shots.
const PINNED = import.meta.env.DEV ? new URLSearchParams(location.search).get("rail") : null;

/**
 * Where on the rail the camera stands for the current scroll position.
 *
 * Each chapter owns its stop: the camera arrives as the chapter's top reaches
 * the top of the screen and holds still while you read it. It walks to the
 * next stop only during the last screen-height of the chapter, as the next one
 * rises into view. So a chapter is always read from its own spot, never from
 * halfway between two.
 */
function railFromScroll(): number {
  if (PINNED) return Number(PINNED);
  const y = scrollY;
  const vh = innerHeight;
  const tops: { top: number; t: number }[] = [];
  for (const a of ANCHORS) {
    const el = document.getElementById(a.id);
    if (el) tops.push({ top: el.getBoundingClientRect().top + y, t: a.t });
  }
  if (!tops.length || y <= tops[0].top) return tops[0]?.t ?? 0;
  for (let i = 0; i < tops.length - 1; i++) {
    const a = tops[i];
    const b = tops[i + 1];
    if (y >= b.top) continue;
    const walk = Math.max(a.top, b.top - vh); // the walk starts here
    if (y <= walk) return a.t;
    const u = (y - walk) / Math.max(1, b.top - walk);
    return a.t + (b.t - a.t) * u;
  }
  return tops[tops.length - 1].t;
}

/** The latest flagship list from the Projects chapter, kept for a late stage. */
type BenchDetail = { projects: Project[]; active: number };
let lastBench: BenchDetail | null = null;
addEventListener("room:bench", (e) => {
  lastBench = (e as CustomEvent<BenchDetail>).detail;
});

export function WorldRoom() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<RoomStage | null>(null);
  const [lights, setLights] = useState<Lights>(initialLights);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.lights = lights;
    localStorage.setItem(KEY, lights);
    stageRef.current?.setVisible(lights === "off");
  }, [lights]);

  // Build the room once the page is idle, only while the lights are off.
  useEffect(() => {
    if (lights === "on" || stageRef.current) return;
    let cancelled = false;
    const cancel = onIdle(async () => {
      const { RoomStage } = await import("./RoomStage");
      if (cancelled || !canvasRef.current) return;
      const stage = new RoomStage(canvasRef.current);
      stage.onSwitch = () => setLights("on");
      stageRef.current = stage;
      if (import.meta.env.DEV) (window as unknown as { __room: RoomStage }).__room = stage;
      stage.setRail(railFromScroll(), true);
      if (lastBench) stage.setBench(lastBench.projects, lastBench.active);
      await stage.ready;
      if (!cancelled) setReady(true);
    }, 1500);
    return () => {
      cancelled = true;
      cancel();
    };
  }, [lights]);

  useEffect(() => () => stageRef.current?.dispose(), []);

  // Scroll walks the rail; the pointer aims the torch and the cursor.
  useEffect(() => {
    let frame = 0;
    let px = innerWidth / 2;
    let py = innerHeight / 2;
    let hoverTick = 0;
    const cursor = cursorRef.current;

    const onScroll = () => stageRef.current?.setRail(railFromScroll());
    const onResize = () => {
      stageRef.current?.resize();
      onScroll();
    };
    // The dot sits exactly on the pointer; the ring trails a beat behind it.
    let rx = px;
    let ry = py;
    const dot = cursor?.querySelector<HTMLElement>(".cursor__dot");
    const ring = cursor?.querySelector<HTMLElement>(".cursor__ring");
    const label = cursor?.querySelector<HTMLElement>(".cursor__label");
    const paint = () => {
      frame = 0;
      rx += (px - rx) * 0.22;
      ry += (py - ry) * 0.22;
      if (dot) dot.style.transform = `translate3d(${px}px, ${py}px, 0)`;
      if (ring) ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      if (Math.abs(px - rx) + Math.abs(py - ry) > 0.3) frame = requestAnimationFrame(paint);
      const stage = stageRef.current;
      if (!stage) return;
      stage.setPointer((px / innerWidth) * 2 - 1, (py / innerHeight) * 2 - 1);
      // Raycasting for hover is cheap but not free: every few frames is enough.
      if (cursor && ++hoverTick % 4 === 0) {
        const t = document.elementFromPoint(px, py);
        const ui = t?.closest("a, button, input, textarea, select, [role=button], label");
        const verb = ui ? null : stage.hovering();
        cursor.dataset.state = ui ? "ui" : verb ? "object" : "";
        if (label) label.textContent = verb ?? "";
      }
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      px = e.clientX;
      py = e.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const onDown = (e: PointerEvent) => {
      cursor?.setAttribute("data-down", "");
      const t = e.target as Element | null;
      if (t?.closest("a, button, input, textarea, select, [role=button], label, dialog, .dlg")) return;
      if (document.documentElement.dataset.lights !== "off") return;
      if (stageRef.current?.click() && cursor) {
        cursor.dataset.flash = String(Date.now());
      }
    };
    const onUp = () => cursor?.removeAttribute("data-down");

    const onBench = (e: Event) => {
      const d = (e as CustomEvent<BenchDetail>).detail;
      stageRef.current?.setBench(d.projects, d.active);
    };
    addEventListener("room:bench", onBench);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onResize);
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("pointerdown", onDown);
    addEventListener("pointerup", onUp);
    onScroll();
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("room:bench", onBench);
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onResize);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerdown", onDown);
      removeEventListener("pointerup", onUp);
    };
  }, [ready]);

  const on = lights === "on";
  return (
    <>
      <canvas ref={canvasRef} className="room-canvas" data-ready={ready || undefined} aria-hidden="true" />
      <div className="room-scrim" aria-hidden="true" />
      <div ref={cursorRef} className="cursor" aria-hidden="true">
        <span className="cursor__ring">
          <span className="cursor__label" />
        </span>
        <span className="cursor__dot" />
      </div>
      <button
        type="button"
        className="wall-switch"
        aria-pressed={on}
        aria-label={on ? "Turn the lights off: walk the room" : "Turn the lights on: plain page"}
        onClick={() => setLights(on ? "off" : "on")}
      >
        <span className="wall-switch__plate">
          <span className="wall-switch__rocker" />
        </span>
        <span className="wall-switch__label">{on ? "lights on" : "lights off"}</span>
      </button>
    </>
  );
}
