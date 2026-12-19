import { useEffect, useState } from "react";
import { destroyLenis, initLenis } from "@/lib/scroll/lenis";

/**
 * Boots Lenis after the loading gate — buttery wheel + anchor navigation.
 */
export function useLenisScroll(enabled: boolean) {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduce(motion.matches);
    sync();
    motion.addEventListener("change", sync);
    return () => motion.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    if (!enabled || reduce) return;

    const lenis = initLenis();
    if (!lenis) return;

    // Recalculate once lazy sections paint in
    const resizeTimers = [
      window.setTimeout(() => lenis.resize(), 400),
      window.setTimeout(() => lenis.resize(), 1200),
    ];

    const onLoad = () => lenis.resize();
    window.addEventListener("load", onLoad);

    return () => {
      resizeTimers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener("load", onLoad);
      destroyLenis();
    };
  }, [enabled, reduce]);
}
