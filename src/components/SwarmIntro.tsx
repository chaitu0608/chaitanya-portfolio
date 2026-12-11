import { useEffect, useRef, useState } from "react";

const MAX_WAIT_MS = 5_500;

let startedInThisPage = false;

function shouldPlayIntro() {
  if (typeof window === "undefined" || startedInThisPage) return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;

  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return false;

  return true;
}

export function SwarmIntro() {
  const [visible, setVisible] = useState(shouldPlayIntro);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!visible) return;

    startedInThisPage = true;
    let mounted = true;
    let finished = false;
    let animationCleanup: (() => void) | undefined;
    let startFrame = 0;
    let failSafe = 0;
    let removeFrame = 0;

    const finish = (fade: boolean) => {
      if (finished) return;
      finished = true;
      window.clearTimeout(failSafe);
      const host = hostRef.current;
      if (!mounted || !fade || !host) {
        if (mounted) setVisible(false);
        return;
      }

      host.classList.add("swarm-loader--leaving");
      removeFrame = window.setTimeout(() => {
        if (mounted) setVisible(false);
      }, 650);
    };

    failSafe = window.setTimeout(() => finish(false), MAX_WAIT_MS);
    startFrame = window.requestAnimationFrame(() => {
      import("@/lib/swarm-loader")
        .then(({ startSwarmLoader }) => {
          if (!mounted) return;
          const host = hostRef.current;
          if (!host) {
            finish(false);
            return;
          }
          animationCleanup = startSwarmLoader(host, () => finish(true));
        })
        .catch(() => finish(false));
    });

    return () => {
      mounted = false;
      window.clearTimeout(failSafe);
      window.clearTimeout(removeFrame);
      window.cancelAnimationFrame(startFrame);
      animationCleanup?.();
    };
  }, [visible]);

  if (!visible) return null;

  return <div ref={hostRef} className="swarm-loader" aria-hidden="true" />;
}
