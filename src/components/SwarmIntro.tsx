import { useEffect } from "react";

const SESSION_KEY = "portfolio-swarm-rebuild-seen";
const SCRIPT_ID = "swarm-rebuild-script";
const FALLBACK_MS = 60000;

type SwarmWindow = Window & {
  __swarmRebuild?: { stop: (reveal: boolean) => void };
};

export function SwarmIntro() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      if (sessionStorage.getItem(SESSION_KEY) === "1") return;
    } catch { /* Continue without session storage. */ }

    let script: HTMLScriptElement | undefined;
    let fallback: number | undefined;
    let finished = false;
    const onFinish = () => {
      if (finished) return;
      finished = true;
      if (fallback !== undefined) window.clearTimeout(fallback);
      try { sessionStorage.setItem(SESSION_KEY, "1"); } catch { /* Optional. */ }
    };
    window.addEventListener("portfolio-swarm-finished", onFinish);
    const timer = window.setTimeout(() => {
      if (document.getElementById(SCRIPT_ID)) return;
      script = document.createElement("script");
      script.id = SCRIPT_ID;
      script.src = "/vendor/swarm-rebuild.js";
      script.async = true;
      script.onerror = () => { script?.remove(); onFinish(); };
      document.body.appendChild(script);
      // Never leave the real portfolio behind an overlay if loading or rendering fails.
      fallback = window.setTimeout(() => {
        (window as SwarmWindow).__swarmRebuild?.stop(false);
        onFinish();
      }, FALLBACK_MS);
    }, 300);

    return () => {
      window.clearTimeout(timer);
      if (fallback !== undefined) window.clearTimeout(fallback);
      window.removeEventListener("portfolio-swarm-finished", onFinish);
      if (script) {
        (window as SwarmWindow).__swarmRebuild?.stop(false);
        delete (window as SwarmWindow).__swarmRebuild;
        script.remove();
      }
    };
  }, []);

  return null;
}
