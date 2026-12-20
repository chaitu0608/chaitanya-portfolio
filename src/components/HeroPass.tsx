import { Component, lazy, Suspense, useRef, useState, type ReactNode } from "react";
import { MediaImage } from "./MediaImage";
import { lightGraphics } from "@/lib/graphics";

const IdCard = lazy(() => import("./fabricui/id-card").then(m => ({ default: m.IdCard })));
const Imprint = lazy(() => import("./Imprint").then(m => ({ default: m.Imprint })));

const identity = {
  name: "Chaitanya Dhamdhere", role: "Software Engineer · Builder",
  org: "KJSCE · Mumbai", year: "2026", member: "CD / 0608",
  access: "Portfolio", photo: "/id-photo.jpg",
};

// Isolate optional graphics failures from the rest of the portfolio.
class CardBoundary extends Component<{ children: ReactNode; fallback: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function LightPass() {
  const [back, setBack] = useState(false);
  const moved = useRef(false);
  const drag = useRef<{ x: number; y: number } | null>(null);
  return (
    <div className="pass-light" data-swarm-exclude="">
      <svg className="pass-contours" viewBox="0 0 500 400" aria-hidden="true">
        <defs>
          <linearGradient id="terrain-ink">
            <stop stopColor="#58f1be" stopOpacity=".15" />
            <stop offset=".42" stopColor="#77ebae" stopOpacity=".55" />
            <stop offset=".7" stopColor="#ff985e" stopOpacity=".52" />
            <stop offset="1" stopColor="#6cf6be" stopOpacity=".13" />
          </linearGradient>
          <path id="ridge" d="M-40 228C43 136 59 237 127 139S310 26 340 162S436 325 552 205" />
        </defs>
        <g fill="none" stroke="url(#terrain-ink)">
          {Array.from({ length: 22 }, (_, i) => (
            <use key={i} href="#ridge" transform={`translate(0 ${(i - 10) * 12}) rotate(${i - 10} 250 200)`} />
          ))}
        </g>
      </svg>
      <button type="button" className="pass-tag"
        aria-pressed={back}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return;
          moved.current = false;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerMove={event => {
          const start = drag.current;
          if (!start || !event.isPrimary) return;
          const dx = event.clientX - start.x, dy = event.clientY - start.y;
          if (Math.abs(dx) + Math.abs(dy) < 5 && !moved.current) return;
          moved.current = true;
          event.currentTarget.dataset.dragging = "";
          event.currentTarget.style.transform = `rotate(${Math.max(-20, Math.min(20, -dx / 4))}deg) translateY(${Math.max(-16, Math.min(dy, 40))}px)`;
        }}
        onLostPointerCapture={event => {
          event.currentTarget.style.transform = "";
          delete event.currentTarget.dataset.dragging;
          drag.current = null;
        }}
        onClick={event => {
          if (!event.detail || !moved.current) setBack(value => !value);
        }}>
        <span className="sr-only">Flip ID card </span>
        <span className="pass-turn">
          <span className="pass-front">
            <span>{identity.org} <span>{identity.year}</span></span>
            <MediaImage pixels={lightGraphics ? 400 : 800} width="320" height="400" src={identity.photo} alt="" crossOrigin="anonymous" draggable={false} fetchPriority="high" />
            <strong>{identity.name}</strong>
            <span>{identity.role}</span>
            <span>{identity.member} <span>{identity.access}</span></span>
          </span>
          <span className="pass-back">
            <svg viewBox="-20 -23 40 46" aria-hidden="true">
              <path fill="currentColor" d="M1 -11Q3 -18 12 -16Q8 -11 1 -11" />
              {Array.from({length: 13}, (_, i) =>
                <path key={i} stroke="currentColor" strokeWidth=".3" fill="none"
                  transform={`rotate(${-10 + i * 2.5}) scale(${.91 ** i})`}
                  d="M3 -11C13 -10 14 5 5 10C-5 16 -16 6 -9 1C-3 -3 -6 -12 3 -11" />)}
            </svg>
          </span>
        </span>
      </button>
    </div>
  );
}

export function HeroPass() {
  const [full, setFull] = useState(!lightGraphics);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const compact = <LightPass />;
  return (
    <div className="pass">
      {(!ready || !full || failed) && compact}
      {full && !failed && (
        <CardBoundary fallback={ready ? compact : null}>
          <Suspense fallback={null}>
            <Imprint />
            <IdCard {...identity} scale={1.3} spin zoom={false} entrance={false}
              onReady={() => setReady(true)} onUnavailable={() => setFailed(true)} />
          </Suspense>
        </CardBoundary>
      )}
      {lightGraphics && !failed && typeof WebGL2RenderingContext !== "undefined" &&
        <button type="button" className="pass-mode" onClick={() => { setReady(false); setFull(!full); }}>
          {full ? ready ? "Lite" : "Cancel" : "3D"}<span className="sr-only"> card mode</span>
        </button>}
    </div>
  );
}
