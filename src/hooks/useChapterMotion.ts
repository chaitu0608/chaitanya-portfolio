import { useEffect } from "react";

export function useChapterMotion() {
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const nodes = Array.from(document.querySelectorAll(
      ".chapter > header, .chapter .frame, .about-grid .tabs, .album, .timeline .acc__item",
    ));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.removeAttribute("data-waiting");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px 60px" },
    );
    function sync() {
      observer.disconnect();
      const belowFold = nodes.map(node => !motion.matches && node.getBoundingClientRect().top > innerHeight);
      nodes.forEach((node, index) => {
        const pending = belowFold[index];
        node.toggleAttribute("data-waiting", pending);
        if (pending) observer.observe(node);
      });
    }
    sync();
    motion.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", sync);
    };
  }, []);
}
