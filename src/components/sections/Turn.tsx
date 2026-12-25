import { useEffect, useRef } from "react";
import { cursorSpin } from "./spin";

/** Frame size of each model in public/studio. Rebuild with scripts/studio/pack.mjs. */
const sizes = {
  camera: [224, 210], disks: [224, 210], mail: [224, 210], toolbox: [224, 193], delhi: [224, 210], jio: [320, 320],
  ovi: [320, 256], hirex: [320, 256], codecell: [320, 243], mango: [320, 256], campus: [320, 288],
  pickup: [480, 328], whynot: [360, 288],
} as const;

/** Every file holds three nine-second turns, then rests facing forward so an idle page costs nothing. */
const LENGTH = 27_000;

/**
 * A path-traced object on a turntable, stored as an animated image the browser plays by itself.
 * It turns again when it comes back into view, and turns by hand when pressed and dragged. A still takes its place for reduced motion.
 */
export function Turn({ name, className = "", alt = "", onError }: {
  name: string; className?: string; alt?: string; onError?: () => void;
}) {
  const [width, height] = sizes[name as keyof typeof sizes] ?? [216, 162];
  const image = useRef<HTMLImageElement>(null);
  const url = `/studio/turn-${name}.avif`;

  useEffect(() => {
    const img = image.current!, stage = img.parentElement!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let started = 0, copy = "", gone = false;
    const turn = async () => {
      if (!started) { started = performance.now(); return; } // The first turns play as the file loads.
      if (performance.now() - started < LENGTH || !img.currentSrc || calm.matches) return;
      started = performance.now();
      try {
        // An image that has finished only plays again under a new address. The bytes come from the browser's cache.
        const next = URL.createObjectURL(await (await fetch(url)).blob());
        if (gone) return URL.revokeObjectURL(next);
        const old = copy;
        img.src = copy = next;
        await img.decode();
        URL.revokeObjectURL(old);
      } catch { /* It stays at rest. */ }
    };
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) turn(); });
    observer.observe(stage);
    // Once a hand has it, the picture underneath rests facing forward.
    const release = cursorSpin(stage, name, () => { img.src = `/studio/still-${name}.webp`; started = performance.now() - LENGTH; });
    return () => { gone = true; observer.disconnect(); release(); URL.revokeObjectURL(copy); };
  }, [url, name]);

  return (
    <picture className={`turn ${className}`} data-scene={name === "delhi" ? "" : undefined} style={{ aspectRatio: `${width} / ${height}` }}>
      <source media="(prefers-reduced-motion: reduce)" srcSet={`/studio/still-${name}.webp`} />
      <img ref={image} src={url} width={width} height={height} alt={alt}
        loading="lazy" decoding="async" onError={onError} />
    </picture>
  );
}
