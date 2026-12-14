import { useEffect, type RefObject } from "react";

/**
 * Calls `onFrame(progress)` at most once per animation frame while the page
 * scrolls, where progress runs 0 → 1 as a tall host element passes through
 * a sticky viewport (top of host at top of screen → bottom of host at bottom).
 * Work is skipped entirely while the host is far off screen.
 */
export function usePinnedProgress(
  host: RefObject<HTMLElement | null>,
  onFrame: (progress: number) => void,
  enabled = true,
) {
  useEffect(() => {
    const el = host.current;
    if (!el || !enabled) return;
    let frame = 0;
    let near = true;
    const run = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const travel = Math.max(1, r.height - innerHeight);
      onFrame(Math.min(1, Math.max(0, -r.top / travel)));
    };
    const request = () => {
      if (near && !frame) frame = requestAnimationFrame(run);
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        request();
      },
      { rootMargin: "50% 0px" },
    );
    io.observe(el);
    run();
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      removeEventListener("scroll", request);
      removeEventListener("resize", request);
    };
  }, [host, onFrame, enabled]);
}
