import { useEffect, useRef, useState } from "react";

const SCRIPT_ID = "portfolio-original-swarm";
const FAIL_SAFE_MS = 12_000;

type SwarmWindow = Window & {
  __swarmRebuild?: { stop: (reveal: boolean) => void };
};

let startedInThisPage = false;

function shouldPlayIntro() {
  if (typeof window === "undefined" || startedInThisPage) return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;

  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return !connection?.saveData;
}

export function SwarmIntro() {
  const [visible, setVisible] = useState(shouldPlayIntro);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!visible) return;

    startedInThisPage = true;
    let mounted = true;
    let coverLeaving = false;
    let script: HTMLScriptElement | undefined;
    let startFrame = 0;
    let failSafe = 0;
    let removeFrame = 0;

    const revealCover = () => {
      if (!mounted || coverLeaving) return;
      coverLeaving = true;
      hostRef.current?.classList.add("swarm-loader--leaving");
      removeFrame = window.setTimeout(() => {
        if (mounted) setVisible(false);
      }, 650);
    };

    const onFinished = () => {
      window.clearTimeout(failSafe);
      revealCover();
    };

    const onScriptError = () => {
      script?.remove();
      onFinished();
    };

    const stopIfStalled = () => {
      (window as SwarmWindow).__swarmRebuild?.stop(false);
      onFinished();
    };

    window.addEventListener("portfolio-swarm-ready", revealCover);
    window.addEventListener("portfolio-swarm-finished", onFinished);

    failSafe = window.setTimeout(stopIfStalled, FAIL_SAFE_MS);
    startFrame = window.requestAnimationFrame(() => {
      script = document.createElement("script");
      script.id = SCRIPT_ID;
      script.src = "/vendor/swarm-rebuild-site.js?v=1";
      script.async = true;
      script.onerror = onScriptError;
      document.body.appendChild(script);
    });

    return () => {
      mounted = false;
      window.clearTimeout(failSafe);
      window.clearTimeout(removeFrame);
      window.cancelAnimationFrame(startFrame);
      window.removeEventListener("portfolio-swarm-ready", revealCover);
      window.removeEventListener("portfolio-swarm-finished", onFinished);
      (window as SwarmWindow).__swarmRebuild?.stop(false);
      script?.remove();
    };
  }, [visible]);

  if (!visible) return null;

  return <div ref={hostRef} className="swarm-loader" data-swarm-loader="" aria-hidden="true" />;
}
