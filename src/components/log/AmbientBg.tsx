import { useEffect, useRef } from "react";
// Cursor silhouette from the original Swarm Rebuild.
const cursor =
  "M4.6 3.9 C4.2 3.1 4.9 2.4 5.7 2.8 L20.6 9.4 C21.5 9.8 21.4 11.1 20.4 11.3 L13.9 12.9 C13.4 13 13 13.4 12.9 13.9 L11.3 20.4 C11.1 21.4 9.8 21.5 9.4 20.6 Z";
const agents = [
  [72, 22, 25],
  [87, 31, 37],
  [68, 47, 17],
  [80, 58, 30],
  [94, 69, 19],
  [60, 65, 14],
  [97, 14, 14],
];
export function AmbientBg() {
  const field = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = field.current!;
    const hero = node.parentElement!;
    const media = matchMedia(
      "(min-width:768px) and (prefers-reduced-motion:no-preference)",
    );
    function move(e: PointerEvent) {
      if (!media.matches) return;
      const rect = node.getBoundingClientRect();
      node.style.transform =
        "translate(" +
        ((e.clientX - rect.left) / rect.width - 0.5) * 55 +
        "px," +
        ((e.clientY - rect.top) / rect.height - 0.5) * 48 +
        "px)";
    }
    hero.addEventListener("pointermove", move);
    return () => hero.removeEventListener("pointermove", move);
  }, []);
  return (
    <div className="field" aria-hidden="true" ref={field}>
      {agents.map(([x, y, size], i) => (
        <svg
          key={x}
          viewBox="0 0 24 24"
          width={size}
          style={{
            left: x + "%",
            top: y + "%",
            animationDelay: -i * 2.3 + "s",
            opacity: size / 42,
          }}
        >
          <path
            d={cursor}
            fill={i % 2 ? "currentColor" : "none"}
            stroke="currentColor"
          />
        </svg>
      ))}
    </div>
  );
}
