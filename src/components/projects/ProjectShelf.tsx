import { useCallback, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { usePinnedProgress } from "@/lib/scroll/pinned";
import { scrollToTarget } from "@/lib/scroll/lenis";
import type { Project } from "@/types";
import { kindOf } from "./kinds";

// The flagship projects as game cartridges on a shelf. The shelf pins while
// you scroll; cartridges slide past and the current one stands up and
// faces you, while the spec sheet beside it swaps to that project.

type Props = {
  projects: Project[];
  metric: (p: Project) => string | undefined;
  actions: (p: Project) => ReactNode;
};

export function Cartridge({ project, index }: { project: Project; index: number }) {
  const kind = kindOf(project.type);
  const [failed, setFailed] = useState(false);
  const style = { "--shell": kind.shell, "--deep": kind.deep } as CSSProperties;
  return (
    <div className="cart" style={style}>
      <div className="cart__ridges" aria-hidden="true" />
      <span className="cart__screw" aria-hidden="true" />
      <div className="cart__label">
        <div className="cart__art">
          {project.thumbnail && !failed ? (
            <img src={project.thumbnail} alt="" decoding="async" fetchPriority="low" onError={() => setFailed(true)} />
          ) : (
            <kind.Art />
          )}
        </div>
        <div className="cart__strip">
          <b>{project.title}</b>
          <span>
            {kind.code}-{String(index + 1).padStart(2, "0")}
          </span>
        </div>
      </div>
      <div className="cart__foot" aria-hidden="true">
        <span>▲ insert this end</span>
        <i />
      </div>
    </div>
  );
}

export function ProjectShelf({ projects, metric, actions }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const carts = useRef<(HTMLButtonElement | null)[]>([]);
  const meter = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const [active, setActive] = useState(0);
  const n = projects.length;

  const onFrame = useCallback(
    (prog: number) => {
      const p = prog * (n - 1);
      const narrow = innerWidth < 860;
      const step = narrow ? 150 : 210;
      carts.current.forEach((c, i) => {
        if (!c) return;
        const d = i - p;
        const a = Math.min(Math.abs(d), 4);
        // Upcoming carts queue to the right; played ones file away to the
        // left, packed spine-on and fading, so they never cover the spec sheet.
        const x =
          d >= 0
            ? d * step
            : -Math.min(a, 1) * step * 0.8 - Math.max(0, a - 1) * (narrow ? 10 : 22);
        const ry = d >= 0 ? Math.max(-56, -d * 44) : Math.min(70, a * 70);
        const z = -a * 90;
        const lift = Math.max(0, 1 - a) * -18;
        c.style.transform = `translate3d(${x.toFixed(1)}px, ${lift.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg)`;
        c.style.opacity = d >= 0 ? "1" : Math.max(0, 1 - Math.max(0, a - 0.6) * 0.9).toFixed(3);
        c.style.zIndex = String(50 - Math.round(a * 10));
        c.style.setProperty("--dim", Math.min(0.6, a * 0.22).toFixed(3));
      });
      if (meter.current) meter.current.style.transform = `scaleX(${prog.toFixed(4)})`;
      const now = Math.round(p);
      if (now !== shown.current) {
        shown.current = now;
        setActive(now);
      }
    },
    [n],
  );
  usePinnedProgress(host, onFrame);

  // Clicking a cartridge scrolls the page to the point where it is current.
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
    <div className="shelf" ref={host} style={{ "--count": n } as CSSProperties}>
      <div className="shelf__pin">
        <article className="shelf__spec" style={{ "--shell": kind.shell } as CSSProperties} aria-live="polite">
          <div className="spec__head">
            <span className="spec__chip">{kind.code}</span>
            <span>{kind.name}</span>
            <span className="spec__count">
              {String(active + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
            </span>
          </div>
          <h3>{p.title}</h3>
          <small>{p.subtitle}</small>
          <p>{p.summary}</p>
          <dl className="spec__stats">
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
          <div className="spec__tech">
            {p.tech.slice(0, 6).map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
          <div className="actions">{actions(p)}</div>
        </article>
        <div className="shelf__stage">
          <div className="shelf__rail" aria-hidden="true" />
          <div className="shelf__meter" aria-hidden="true">
            <span ref={meter} />
          </div>
          {projects.map((project, i) => (
            <button
              key={project.title}
              type="button"
              className="shelf__cart"
              ref={(el) => {
                carts.current[i] = el;
              }}
              aria-label={`${project.title}, ${kindOf(project.type).name}`}
              aria-current={i === active}
              onClick={() => goTo(i)}
            >
              <Cartridge project={project} index={i} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
