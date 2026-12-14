import { useState, useEffect } from "react";
import type { SwarmWindow } from "@/components/SwarmIntro";
export function useSwarmIntroStatus() {
  const [status, setStatus] = useState({ preparing: false, settled: false });

  useEffect(() => {
    const swarmWindow = window as SwarmWindow;
    if (
      !document.querySelector("[data-swarm-loader]") ||
      swarmWindow.__portfolioIntroSettled
    ) {
      setStatus({ preparing: false, settled: true });
      return;
    }

    const onPrepare = () => {
      setStatus((current) =>
        current.preparing ? current : { ...current, preparing: true },
      );
    };
    const onSettled = () => setStatus({ preparing: false, settled: true });
    window.addEventListener("portfolio-intro-prepare", onPrepare);
    window.addEventListener("portfolio-intro-settled", onSettled, {
      once: true,
    });
    if (swarmWindow.__portfolioIntroPreparing) onPrepare();
    if (swarmWindow.__portfolioIntroSettled) onSettled();
    return () => {
      window.removeEventListener("portfolio-intro-prepare", onPrepare);
      window.removeEventListener("portfolio-intro-settled", onSettled);
    };
  }, []);

  return status;
}
