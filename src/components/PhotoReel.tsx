import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Expand, Play } from "lucide-react";
import { Dialog } from "@/components/fabricui/dialog";
import { Button } from "@/components/fabricui/button";
import { PHOTOS, type PortfolioPhoto } from "@/data/photos";

// A scroll-driven reel. The section pins while you scroll through it; the
// photos travel along a shallow arc in 3D, the current one comes forward,
// and the whole fan tilts a little toward the pointer. Click any photo (or
// press Enter on it) to see it full size.

const ORDER = [1, 4, 2, 6, 3, 5];
const CAPTIONS: Record<number, [string, string]> = {
  1: ["ETHGlobal New Delhi", "late nights, good people"],
  4: ["On stage", "the year I got over stage fright"],
  2: ["CodeCell family", "KJSCE · mentors and friends"],
  6: ["Strawberry season", "winter wholesale, Mahabaleshwar"],
  3: ["Late-night builds", "I code too, apparently"],
  5: ["Mango season", "the family trade, in motion"],
};

const still = (p: PortfolioPhoto, w = 900) => {
  const src = p.src.replace("w_600,", `w_${w},`).replace("w_720,", `w_${w},`);
  return p.type === "video" ? src.replace("f_auto,", "so_0,").replace(".mp4", ".jpg") : src;
};

export function PhotoReel() {
  const photos = ORDER.map((id) => PHOTOS.find((p) => p.id === id)).filter(Boolean) as PortfolioPhoto[];
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const bar = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState<PortfolioPhoto | null>(null);
  const [reduced] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    if (reduced) return;
    const el = host.current;
    if (!el) return;
    const n = photos.length;
    let frame = 0;
    let shown = -1;
    let px = 0;
    let py = 0;
    let tx = 0;
    let ty = 0;

    const layout = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const travel = Math.max(1, r.height - innerHeight);
      const prog = Math.min(1, Math.max(0, -r.top / travel));
      const p = prog * (n - 1);
      const narrow = innerWidth < 760;
      const step = narrow ? Math.min(innerWidth * 0.62, 260) : Math.min(innerWidth * 0.24, 330);
      cards.current.forEach((c, i) => {
        if (!c) return;
        const d = i - p;
        const a = Math.abs(d);
        const x = d * step;
        const z = -Math.pow(a, 1.15) * (narrow ? 160 : 230);
        const y = a * a * (narrow ? 6 : 14);
        const ry = Math.max(-38, Math.min(38, -d * 24));
        const rz = d * 2.2;
        const s = 1 + Math.max(0, 0.08 - a * 0.08);
        c.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${s.toFixed(3)})`;
        c.style.opacity = String(Math.max(0, Math.min(1, 1.35 - a * 0.32)));
        c.style.zIndex = String(100 - Math.round(a * 10));
        c.style.setProperty("--shade", Math.min(0.7, a * 0.22).toFixed(3));
      });
      if (bar.current) bar.current.style.transform = `scaleX(${prog.toFixed(4)})`;
      const now = Math.round(p);
      if (now !== shown) {
        shown = now;
        setActive(now);
      }
      // Pointer tilt, eased so the fan settles rather than snaps.
      tx += (px - tx) * 0.12;
      ty += (py - ty) * 0.12;
      if (stage.current) stage.current.style.transform = `rotateX(${(-ty * 5).toFixed(2)}deg) rotateY(${(tx * 7).toFixed(2)}deg)`;
      if (Math.abs(px - tx) > 0.001 || Math.abs(py - ty) > 0.001) request();
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(layout);
    };
    const onPointer = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      if (e.clientY < r.top || e.clientY > r.bottom) return;
      px = (e.clientX / innerWidth) * 2 - 1;
      py = (e.clientY / innerHeight) * 2 - 1;
      request();
    };
    layout();
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", request);
    addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", request);
      removeEventListener("resize", request);
      removeEventListener("pointermove", onPointer);
    };
  }, [photos.length, reduced]);

  const current = photos[active] ?? photos[0];
  const [title, note] = CAPTIONS[current.id] ?? [current.title, current.description];

  return (
    <div ref={host} className="reel" data-reduced={reduced || undefined} style={{ ["--count" as string]: photos.length }}>
      <div className="reel__pin">
        <div className="reel__head">
          <p className="reel__kicker">life beyond code · scroll</p>
          <p className="reel__count" aria-live="polite">
            <b>{String(active + 1).padStart(2, "0")}</b> / {String(photos.length).padStart(2, "0")}
          </p>
        </div>
        <div ref={stage} className="reel__stage">
          {photos.map((p, i) => (
            <button
              key={p.id}
              ref={(el) => {
                cards.current[i] = el;
              }}
              type="button"
              className="reel__card"
              aria-label={`Open: ${CAPTIONS[p.id]?.[0] ?? p.title}`}
              aria-current={i === active || undefined}
              onClick={() => setOpen(p)}
            >
              <img src={still(p)} alt="" loading="lazy" decoding="async" draggable={false} />
              {p.type === "video" && (
                <span className="reel__play" aria-hidden="true">
                  <Play size={14} />
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="reel__caption">
          <div key={current.id} className="reel__words">
            <strong>{title}</strong>
            <span>{note}</span>
          </div>
          <span className="reel__hint">
            <Expand size={12} aria-hidden="true" /> click to open
          </span>
          <span className="reel__track" aria-hidden="true">
            <span ref={bar} />
          </span>
        </div>
      </div>
      {createPortal(
        <div className="fui sheet-host">
          <Dialog
            title={open ? (CAPTIONS[open.id]?.[0] ?? open.title) : ""}
            open={!!open}
            onOpenChange={(o) => !o && setOpen(null)}
            className="reel__dialog"
            trigger={<span hidden />}
          >
            <Button variant="ghost" data-close="cancel" aria-label="Close photo">
              ×
            </Button>
            {open &&
              (open.type === "video" ? (
                <video controls playsInline autoPlay src={open.src} />
              ) : (
                <img src={open.src.replace("w_600,c_limit/", "w_1600,c_limit/")} alt={open.title} />
              ))}
          </Dialog>
        </div>,
        document.body,
      )}
    </div>
  );
}
