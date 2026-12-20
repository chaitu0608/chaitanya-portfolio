import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";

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

function LightPass({ hidden }: { hidden: boolean }) {
  const [back, setBack] = useState(false);
  const moved = useRef(false);
  const drag = useRef<{ x: number; y: number } | null>(null);
  return (
    <div className="pass-light" inert={hidden} data-swarm-exclude="">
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
          <img className="pass-front" src="/fabric-pass.webp" width="384" height="762"
            alt={identity.name + ", " + identity.role} draggable={false} fetchPriority="high" />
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
  const supported = typeof WebGL2RenderingContext !== "undefined";
  const [active, setActive] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  // Paint the page first. Screen width and touch support never veto the fabric card.
  useEffect(() => {
    if (!supported) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setActive(true));
    });
    return () => cancelAnimationFrame(frame);
  }, [supported]);

  return (
    <div className="pass">
      <LightPass hidden={ready && !failed} />
      {active && !failed && (
        <CardBoundary fallback={ready ? <LightPass hidden={false} /> : null}>
          <CardBoundary fallback={null}>
            <Suspense fallback={null}><Imprint /></Suspense>
          </CardBoundary>
          <Suspense fallback={null}>
            <IdCard {...identity} scale={1.3} spin zoom={false} entrance={false}
              onReady={() => setReady(true)} onUnavailable={() => setFailed(true)} />
          </Suspense>
        </CardBoundary>
      )}
      {failed && (
        <button type="button" className="pass-mode" onClick={() => { setReady(false); setFailed(false); }}>
          Retry 3D<span className="sr-only"> card</span>
        </button>
      )}
    </div>
  );
}
