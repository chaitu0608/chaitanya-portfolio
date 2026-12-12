import { useEffect, useRef, useState } from "react";

const SCRIPT_ID = "portfolio-original-swarm";
const LOAD_FAIL_SAFE_MS = 12_000;
const STALL_TIMEOUT_MS = 9_000;
const COVER_FADE_MS = 650;
const REVEAL_FAIL_SAFE_MS = 1_600;

type SwarmWindow = Window & {
  __swarmRebuild?: { stop: (reveal: boolean) => void };
  __swarmIntroCancelled?: boolean;
  __portfolioIntroPreparing?: boolean;
  __portfolioIntroSettled?: boolean;
};

let startedInThisPage = false;

export function useSwarmIntroStatus() {
  const [status, setStatus] = useState({ preparing: false, settled: false });

  useEffect(() => {
    const swarmWindow = window as SwarmWindow;
    if (!document.querySelector("[data-swarm-loader]") || swarmWindow.__portfolioIntroSettled) {
      setStatus({ preparing: false, settled: true });
      return;
    }

    const onPrepare = () => {
      setStatus((current) => current.preparing ? current : { ...current, preparing: true });
    };
    const onSettled = () => setStatus({ preparing: false, settled: true });
    window.addEventListener("portfolio-intro-prepare", onPrepare);
    window.addEventListener("portfolio-intro-settled", onSettled, { once: true });
    if (swarmWindow.__portfolioIntroPreparing) onPrepare();
    if (swarmWindow.__portfolioIntroSettled) onSettled();
    return () => {
      window.removeEventListener("portfolio-intro-prepare", onPrepare);
      window.removeEventListener("portfolio-intro-settled", onSettled);
    };
  }, []);

  return status;
}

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
    const swarmWindow = window as SwarmWindow;
    swarmWindow.__swarmIntroCancelled = false;
    swarmWindow.__portfolioIntroPreparing = true;
    swarmWindow.__portfolioIntroSettled = false;
    window.dispatchEvent(new Event("portfolio-intro-prepare"));
    let mounted = true;
    let coverLeaving = false;
    let animationFinished = false;
    let introSettled = false;
    let script: HTMLScriptElement | undefined;
    let startFrame = 0;
    let failSafe = 0;
    let removeFrame = 0;
    let hideCoverTimer = 0;
    let revealFailSafe = 0;

    const settleIntro = () => {
      if (!mounted || introSettled) return;
      introSettled = true;
      swarmWindow.__portfolioIntroPreparing = false;
      swarmWindow.__portfolioIntroSettled = true;
      window.clearTimeout(failSafe);
      window.clearTimeout(revealFailSafe);
      revealCover();
      window.dispatchEvent(new Event("portfolio-intro-settled"));
      removeFrame = window.setTimeout(() => {
        if (mounted) setVisible(false);
      }, COVER_FADE_MS);
    };

    const revealCover = () => {
      if (!mounted || coverLeaving) return;
      coverLeaving = true;
      const host = hostRef.current;
      host?.classList.add("swarm-loader--leaving");
      hideCoverTimer = window.setTimeout(() => {
        if (mounted && host) host.style.visibility = "hidden";
      }, COVER_FADE_MS);
    };

    const onReady = () => {
      if (!mounted || animationFinished) return;
      window.clearTimeout(failSafe);
      failSafe = window.setTimeout(stopIfStalled, STALL_TIMEOUT_MS);
      revealCover();
    };

    const onProgress = () => {
      if (!mounted || !coverLeaving || animationFinished) return;
      window.clearTimeout(failSafe);
      failSafe = window.setTimeout(stopIfStalled, STALL_TIMEOUT_MS);
    };

    const onFinished = () => {
      if (!mounted || animationFinished) return;
      animationFinished = true;
      window.clearTimeout(failSafe);
      revealCover();
      window.clearTimeout(revealFailSafe);
      revealFailSafe = window.setTimeout(settleIntro, REVEAL_FAIL_SAFE_MS);
    };

    const onRevealed = () => {
      settleIntro();
    };

    const onScriptError = () => {
      swarmWindow.__swarmIntroCancelled = true;
      script?.remove();
      onFinished();
      settleIntro();
    };

    const stopIfStalled = () => {
      swarmWindow.__swarmIntroCancelled = true;
      script?.remove();
      swarmWindow.__swarmRebuild?.stop(false);
      onFinished();
    };

    window.addEventListener("portfolio-swarm-ready", onReady);
    window.addEventListener("portfolio-swarm-progress", onProgress);
    window.addEventListener("portfolio-swarm-finished", onFinished);
    window.addEventListener("portfolio-swarm-revealed", onRevealed);

    failSafe = window.setTimeout(stopIfStalled, LOAD_FAIL_SAFE_MS);
    startFrame = window.requestAnimationFrame(() => {
      script = document.createElement("script");
      script.id = SCRIPT_ID;
      script.src = "/vendor/swarm-rebuild-site.js?v=8";
      script.async = true;
      script.onerror = onScriptError;
      document.body.appendChild(script);
    });

    return () => {
      mounted = false;
      swarmWindow.__swarmIntroCancelled = true;
      window.clearTimeout(failSafe);
      window.clearTimeout(removeFrame);
      window.clearTimeout(hideCoverTimer);
      window.cancelAnimationFrame(startFrame);
      window.removeEventListener("portfolio-swarm-ready", onReady);
      window.removeEventListener("portfolio-swarm-progress", onProgress);
      window.removeEventListener("portfolio-swarm-finished", onFinished);
      window.removeEventListener("portfolio-swarm-revealed", onRevealed);
      (window as SwarmWindow).__swarmRebuild?.stop(false);
      script?.remove();
      window.clearTimeout(revealFailSafe);
    };
  }, [visible]);

  if (!visible) return null;

  return <div ref={hostRef} className="swarm-loader" data-swarm-loader="" aria-hidden="true" />;
}
