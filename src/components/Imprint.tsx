import { useMemo } from "react";

/**
 * The fine-line art behind the ID card. Each visit picks one universe at
 * random (a spiral galaxy, a ring vortex or an orbital system) and draws it
 * from a random seed, so no two visits look quite the same. Colour comes from
 * `.imprint` (the galaxy's heat colour); motion is CSS and rests under reduced motion.
 */

type Kind = "galaxy" | "vortex" | "orbits";

/** Small seeded generator, so one visit's drawing stays stable across re-renders. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function Galaxy({ rand }: { rand: () => number }) {
  const arms = 2 + Math.floor(rand() * 3); // 2-4 arms
  const wind = 2.6 + rand() * 1.4; // how tightly the arms wind
  const tilt = 0.62 + rand() * 0.22; // seen slightly edge-on
  const dots: { x: number; y: number; r: number; o: number }[] = [];
  for (let a = 0; a < arms; a++) {
    for (let k = 0; k < 340; k++) {
      const t = Math.pow(rand(), 0.8);
      const spread = (rand() - 0.5) * (0.5 + t * 0.9);
      const theta = t * wind * Math.PI + (a * 2 * Math.PI) / arms + spread;
      const r = 14 + t * 236 + (rand() - 0.5) * 16;
      dots.push({
        x: Math.cos(theta) * r,
        y: Math.sin(theta) * r * tilt,
        r: 0.35 + rand() * (t < 0.2 ? 1.2 : 0.85),
        o: 0.25 + (1 - t) * 0.6 * rand() + 0.1,
      });
    }
  }
  // a loose halo of field stars
  for (let k = 0; k < 160; k++) {
    const theta = rand() * Math.PI * 2;
    const r = 30 + Math.sqrt(rand()) * 250;
    dots.push({
      x: Math.cos(theta) * r,
      y: Math.sin(theta) * r * tilt,
      r: 0.3 + rand() * 0.5,
      o: 0.15 + rand() * 0.3,
    });
  }
  return (
    <g className="imprint-spin" style={{ animationDuration: "160s" }}>
      <ellipse rx="34" ry={34 * tilt} fill="url(#imprint-core)" />
      {dots.map((d, i) => (
        <circle
          key={i}
          cx={d.x.toFixed(1)}
          cy={d.y.toFixed(1)}
          r={d.r.toFixed(2)}
          fill="currentColor"
          fillOpacity={d.o.toFixed(2)}
        />
      ))}
    </g>
  );
}

function Vortex({ rand }: { rand: () => number }) {
  const rings = 36 + Math.floor(rand() * 12);
  const offset = 8 + rand() * 14;
  const squash = 0.7 + rand() * 0.15;
  return (
    <>
      {Array.from({ length: rings }, (_, i) => (
        <g key={i} transform={`scale(${1 - i * (0.92 / rings)})`}>
          <ellipse
            className="imprint-ring"
            cx={offset}
            cy="0"
            rx="226"
            ry={226 * squash}
            stroke="currentColor"
            strokeOpacity={i % 6 === 0 ? 0.95 : 0.32 + (i % 3) * 0.12}
            style={{
              animationDuration: `${30 + i * 1.3}s`,
              animationDelay: `${-i * 1.9}s`,
            }}
          />
        </g>
      ))}
    </>
  );
}

function Orbits({ rand }: { rand: () => number }) {
  const tilt = 0.32 + rand() * 0.2;
  const count = 6 + Math.floor(rand() * 3);
  const orbits = Array.from({ length: count }, (_, i) => {
    const r = 46 + i * (200 / count) + rand() * 10;
    return {
      r,
      speed: 18 + i * 9 + rand() * 6,
      start: rand() * 360,
      size: 1.4 + rand() * 2.4,
    };
  });
  return (
    <g transform={`rotate(${-18 + rand() * 36})`}>
      <circle r="7" fill="url(#imprint-core)" />
      <circle r="2.4" fill="currentColor" />
      {orbits.map((o, i) => (
        <g key={i} transform={`scale(1 ${tilt})`}>
          <circle
            r={o.r}
            stroke="currentColor"
            strokeOpacity={0.3 + (i % 2) * 0.15}
            strokeDasharray={i % 3 === 1 ? "1 5" : undefined}
          />
          <g
            className="imprint-moon"
            style={{
              animationDuration: `${o.speed}s`,
              rotate: `${o.start}deg`,
            }}
          >
            <circle cx={o.r} cy="0" r={o.size} fill="currentColor" />
          </g>
        </g>
      ))}
    </g>
  );
}

export function Imprint() {
  const { kind, seed } = useMemo(() => {
    const kinds: Kind[] = ["galaxy", "vortex", "orbits"];
    // ?imprint=galaxy|vortex|orbits previews one; otherwise each visit picks at random
    const asked = new URLSearchParams(location.search).get("imprint") as Kind;
    return {
      kind: kinds.includes(asked)
        ? asked
        : kinds[Math.floor(Math.random() * kinds.length)],
      seed: Math.floor(Math.random() * 2 ** 31),
    };
  }, []);
  const rand = rng(seed);
  return (
    <div
      aria-hidden="true"
      className="imprint"
      data-kind={kind}
      data-swarm-exclude=""
    >
      <svg viewBox="0 0 480 550" fill="none">
        <defs>
          <radialGradient id="imprint-core">
            <stop offset="0" stopColor="currentColor" stopOpacity="0.55" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g transform="translate(240 275)">
          {kind === "galaxy" && <Galaxy rand={rand} />}
          {kind === "vortex" && <Vortex rand={rand} />}
          {kind === "orbits" && <Orbits rand={rand} />}
          {/* Shared frame: a fine dial turning the other way and a dotted orbit with three small bodies */}
          <g className="imprint-dial">
            <circle r="262" stroke="currentColor" strokeOpacity="0.35" />
            {Array.from({ length: 120 }, (_, i) => (
              <line
                key={i}
                x1="0"
                x2="0"
                y1={-262}
                y2={i % 10 === 0 ? -274 : -267}
                stroke="currentColor"
                strokeOpacity={i % 10 === 0 ? 0.8 : 0.35}
                transform={`rotate(${i * 3})`}
              />
            ))}
          </g>
          <circle
            className="imprint-orbit"
            r="244"
            stroke="currentColor"
            strokeOpacity="0.55"
            strokeDasharray="1 7"
          />
          {kind !== "orbits" &&
            [
              [244, rand() * 360, 46],
              [200, rand() * 360, 64],
              [150, rand() * 360, 38],
            ].map(([r, start, dur]) => (
              <g
                key={r}
                className="imprint-moon"
                style={{ animationDuration: `${dur}s`, rotate: `${start}deg` }}
              >
                <circle cx={r} cy="0" r="2.2" fill="currentColor" />
              </g>
            ))}
        </g>
      </svg>
    </div>
  );
}
