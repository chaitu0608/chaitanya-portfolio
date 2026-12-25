import type { CSSProperties } from "react";

// The last 25 days, oldest at the back. Heights mirror the calendar levels.
export function ActivityModel({ days }: { days: { level: number }[] }) {
  // Each level: lit top, front face, shaded side.
  const palette = [["#3d5f59", "#26433e", "#142724"], ["#58a08b", "#2f6f5e", "#173b32"], ["#5fd6b0", "#2b9a78", "#114f3d"],
    ["#93ffd9", "#37cf9c", "#13694f"], ["#eafff7", "#7dffd0", "#1f9c74"]];
  return (
    <svg className="section-model activity-model" viewBox="0 0 120 100" aria-hidden="true">
      <defs>
        {palette.map(([top, front, side], i) => (
          <linearGradient key={i} id={`act-${i}`} x2="0" y2="1"><stop stopColor={top} /><stop offset=".35" stopColor={front} /><stop offset="1" stopColor={side} /></linearGradient>
        ))}
        <linearGradient id="act-base" x2="1" y2="1"><stop stopColor="#2b4d47" /><stop offset=".5" stopColor="#10211f" /><stop offset="1" stopColor="#07100f" /></linearGradient>
        <radialGradient id="act-glow"><stop stopColor="#77ffcf" stopOpacity=".7" /><stop offset="1" stopColor="#77ffcf" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="60" cy="90" rx="58" ry="9" opacity=".55" />
      <path fill="#0a1615" d="M4 60 60 88l56-28v8L60 96 4 68Z" />
      <path fill="#1c3833" d="M4 60l56 28v8L4 68Z" />
      <path fill="url(#act-base)" stroke="#8fe9cd" strokeOpacity=".5" strokeWidth=".7" d="M4 60 60 32l56 28-56 28Z" />
      {days.slice(-25).map(({ level }, i) => {
        const x = i % 5, z = Math.floor(i / 5);
        const h = 3 + level * 7;
        return (
          <g key={i} transform={`translate(${60 + (x - z) * 11} ${40 + (x + z) * 5.5})`}>
            {level > 2 && <ellipse cy="1" rx="17" ry="8" fill="url(#act-glow)" />}
            <g className="model-part" style={{ transitionDelay: (x + z) * 12 + "ms" }}>
              <g className="grow" style={{ "--i": x + z } as CSSProperties}>
                <path fill={`url(#act-${level})`} d={`M-9 0v-${h}l9 4.5v${h}Z`} />
                <path fill={palette[level][2]} d={`M9 0v-${h}l-9 4.5v${h}Z`} />
                <path fill={palette[level][0]} d={`M-9-${h}l9-4.5 9 4.5-9 4.5Z`} />
                <path stroke="#fff" strokeWidth=".6" opacity=".6" fill="none" d={`M-9-${h}l9 4.5 9-4.5`} />
                {level > 0 && <path fill="#fff" opacity=".22" d={`M-7.5 ${1 - h}l2 1v${h - 2}l-2-1Z`} />}
              </g>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
