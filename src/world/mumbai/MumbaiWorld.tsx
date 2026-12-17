import { useEffect, useRef, useState } from "react";
import { MumbaiEngine } from "./engine";
import { PLACES, type PlaceId } from "./places";

/** Where on the page each place is told. */
const PLACE_TARGET: Record<PlaceId, string> = {
  sealink: "#hero",
  city: "#about",
  jio: "#experience",
  kjsce: "[data-place='kjsce']",
  apmc: "[data-place='apmc']",
  home: "#projects",
};

const LABELLED = (Object.keys(PLACES) as PlaceId[]).filter((id) => id !== "city");

/** The place for the current scroll: the last [data-place] whose top has
 *  passed 55% of the screen. Sections and parts of sections carry it. */
function placeFromScroll(): { place: PlaceId; open: boolean } {
  const line = innerHeight * 0.55;
  let current: PlaceId = "sealink";
  let host: HTMLElement | null = null;
  document.querySelectorAll<HTMLElement>("[data-place]").forEach((el) => {
    if (el.getBoundingClientRect().top < line) {
      current = el.dataset.place as PlaceId;
      host = el;
    }
  });
  // the world is "open" while a chapter's title card is up, before its
  // glass sheet slides over the place
  const h = host as HTMLElement | null;
  // a chapter's sheet is its first non-header child; a standalone place card's is the block after it
  const sheet = h?.matches(".place-card") ? h.nextElementSibling : h?.querySelector(":scope > :not(header)");
  const open = !sheet || sheet.getBoundingClientRect().top > innerHeight * 0.45;
  return { place: current, open };
}

export function MumbaiWorld() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<MumbaiEngine | null>(null);
  const labels = useRef<Record<string, HTMLSpanElement | null>>({});
  const open = useRef(true);
  const [driving, setDriving] = useState(false);
  const [near, setNear] = useState<PlaceId | null>(null);

  useEffect(() => {
    if (!canvas.current) return;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mobile = matchMedia("(max-width: 800px), (pointer: coarse)").matches;
    let e: MumbaiEngine;
    try {
      e = new MumbaiEngine({
        canvas: canvas.current,
        reducedMotion,
        mobile,
        onLabels: (items) => {
          for (const it of items) {
            const el = labels.current[it.id];
            if (!el) continue;
            el.style.opacity = it.visible && open.current ? "1" : "0";
            // keep the pill on screen: clamp its centre by half its width
            const half = el.offsetWidth / 2 + 12;
            const x = Math.min(Math.max(it.x, half), innerWidth - half);
            el.style.transform = `translate(${x}px, ${it.y}px) translate(-50%, -100%)`;
          }
        },
        onNear: (id) => setNear((cur) => (cur === id ? cur : id)),
      });
    } catch {
      document.documentElement.dataset.world = "off";
      return;
    }
    engine.current = e;
    if (import.meta.env.DEV) (window as unknown as { __world: MumbaiEngine }).__world = e;
    e.start();
    document.documentElement.dataset.world = "on";

    let raf = 0;
    const check = () => {
      raf = 0;
      const s = placeFromScroll();
      open.current = s.open || e.driving;
      if (!e.driving) e.setPlace(s.place);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    addEventListener("scroll", schedule, { passive: true });
    addEventListener("world:refresh", schedule);
    return () => {
      removeEventListener("scroll", schedule);
      removeEventListener("world:refresh", schedule);
      cancelAnimationFrame(raf);
      e.dispose();
      engine.current = null;
    };
  }, []);

  // drive mode: lock the page, Escape leaves
  useEffect(() => {
    const e = engine.current;
    if (!e) return;
    e.setDrive(driving);
    if (driving) open.current = true;
    document.documentElement.dataset.driving = driving ? "on" : "off";
    if (!driving) {
      setNear(null);
      dispatchEvent(new Event("world:refresh"));
      return;
    }
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setDriving(false);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [driving]);

  function visit(id: PlaceId) {
    setDriving(false);
    requestAnimationFrame(() => {
      document.querySelector(PLACE_TARGET[id])?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  const hold = (key: string) => ({
    onPointerDown: (ev: React.PointerEvent) => {
      (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
      engine.current?.press(key, true);
    },
    onPointerUp: () => engine.current?.press(key, false),
    onPointerCancel: () => engine.current?.press(key, false),
  });

  return (
    <>
      <canvas ref={canvas} className="world-canvas" aria-hidden="true" />
      <div className="world-labels" aria-hidden="true">
        {LABELLED.map((id) => (
          <span key={id} ref={(el) => { labels.current[id] = el; }} className="world-label">
            {PLACES[id].name}
          </span>
        ))}
      </div>
      {!driving ? (
        <button type="button" className="world-drive" onClick={() => setDriving(true)}>
          Drive around Mumbai
        </button>
      ) : (
        <div className="world-hud" role="dialog" aria-label="Driving around Mumbai">
          <p className="world-hud__hint">
            Arrow keys or WASD to drive, space to brake. Escape to stop.
          </p>
          {near && (
            <button type="button" className="world-hud__near" onClick={() => visit(near)}>
              Read about {PLACES[near].name}
            </button>
          )}
          <div className="world-hud__pad" aria-hidden="true">
            <button type="button" tabIndex={-1} {...hold("arrowleft")}>◀</button>
            <button type="button" tabIndex={-1} {...hold("arrowup")}>▲</button>
            <button type="button" tabIndex={-1} {...hold("arrowdown")}>▼</button>
            <button type="button" tabIndex={-1} {...hold("arrowright")}>▶</button>
          </div>
          <button type="button" className="world-hud__exit" onClick={() => setDriving(false)}>
            Stop driving
          </button>
        </div>
      )}
    </>
  );
}
