import { useRef, type PointerEvent, type ReactNode } from "react";

/** A flat picture that leans in depth while it is pressed and dragged, then settles back. */
export function Tilt({ className = "", children }: { className?: string; children: ReactNode }) {
  const from = useRef<{ x: number; y: number } | null>(null), moved = useRef(false);
  const lean = (el: HTMLElement, x: number, y: number) => {
    el.style.setProperty("--ry", Math.max(-38, Math.min(38, x * .5)).toFixed(1));
    el.style.setProperty("--rx", Math.max(-22, Math.min(22, y * -.35)).toFixed(1));
  };
  const rest = (event: PointerEvent<HTMLElement>) => { from.current = null; lean(event.currentTarget, 0, 0); };
  return (
    <span className={`tilt ${className}`}
      onPointerDown={event => { moved.current = false; if (event.isPrimary && !event.button) from.current = { x: event.clientX, y: event.clientY }; }}
      onPointerMove={event => {
        const start = from.current;
        if (!start || !event.isPrimary) return;
        const x = event.clientX - start.x, y = event.clientY - start.y;
        if (!moved.current) {
          if (Math.hypot(x, y) < 4) return;
          moved.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
        }
        lean(event.currentTarget, x, y);
      }}
      onPointerUp={rest} onPointerCancel={rest} onLostPointerCapture={event => { if (event.target === event.currentTarget) rest(event); }} onPointerLeave={event => { if (!moved.current) rest(event); }}
      onDragStart={event => event.preventDefault()}
      onClickCapture={event => { if (moved.current) { event.preventDefault(); event.stopPropagation(); moved.current = false; } }}>
      {children}
    </span>
  );
}
