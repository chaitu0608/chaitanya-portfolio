import { useEffect, useState } from "react";

export function useSectionSpy(
  sectionIds: readonly string[],
  rootMargin?: string,
): string {
  const [activeId, setActiveId] = useState(sectionIds[0] ?? "");

  useEffect(() => {
    // Percentage root margins use viewport width. A narrow pixel band stays
    // in the same place on wide monitors and portrait phones.
    let observer: IntersectionObserver;
    function observe() {
      observer?.disconnect();
      const top = Math.round(innerHeight * 0.32);
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) setActiveId(entry.target.id);
          }
        },
        {
          rootMargin:
            rootMargin ?? `-${top}px 0px -${Math.max(0, innerHeight - top - 2)}px 0px`,
        },
      );
      for (const id of sectionIds) {
        const section = document.getElementById(id);
        if (section) observer.observe(section);
      }
    }
    observe();
    window.addEventListener("resize", observe);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", observe);
    };
  }, [sectionIds, rootMargin]);

  return activeId;
}
