import { useEffect } from "react";

const SESSION_KEY = "portfolio-swarm-rebuild-seen";
const SCRIPT_ID = "swarm-rebuild-script";

type SwarmWindow = Window & {
  __swarmRebuild?: { stop: (reveal: boolean) => void };
};

/** Start the original Swarm Rebuild after the portfolio has rendered. */
export function SwarmIntro() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      if (sessionStorage.getItem(SESSION_KEY) === "1") return;
    } catch { /* The animation can still run when storage is unavailable. */ }

    let script: HTMLScriptElement | undefined;
    const timer = window.setTimeout(() => {
      if (document.getElementById(SCRIPT_ID)) return;
      script = document.createElement("script");
      script.id = SCRIPT_ID;
      script.src = "/vendor/swarm-rebuild.js";
      script.async = true;
      script.onload = () => {
        try { sessionStorage.setItem(SESSION_KEY, "1"); } catch { /* Optional. */ }
      };
      script.onerror = () => script?.remove();
      document.body.appendChild(script);
    }, 300);

    return () => {
      window.clearTimeout(timer);
      if (script) {
        (window as SwarmWindow).__swarmRebuild?.stop(false);
        delete (window as SwarmWindow).__swarmRebuild;
        script.remove();
      }
    };
  }, []);

  return null;
}
