import type { ReactElement } from "react";

// Every project type gets its own cartridge colour, a short code and a label
// drawing. The drawing doubles as the placeholder when a project has no
// screenshot, so a missing image still looks deliberate.

export type Kind = {
  code: string;
  name: string;
  /** shell colour, and a darker tone for ridges and shadow */
  shell: string;
  deep: string;
  Art: () => ReactElement;
};

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.4, vectorEffect: "non-scaling-stroke" } as const;

function WebArt() {
  return (
    <svg viewBox="0 0 160 110" aria-hidden="true">
      <rect x="10" y="12" width="140" height="88" rx="5" {...stroke} />
      <path d="M10 26h140" {...stroke} />
      {[18, 25, 32].map((x) => (
        <circle key={x} cx={x} cy="19" r="2" fill="currentColor" />
      ))}
      <rect x="44" y="16" width="84" height="6" rx="3" {...stroke} opacity=".6" />
      <rect x="20" y="36" width="58" height="10" rx="1" fill="currentColor" opacity=".9" />
      <path d="M20 54h70M20 60h56M20 66h62" {...stroke} opacity=".55" />
      <rect x="96" y="36" width="44" height="40" rx="2" {...stroke} />
      <path d="M96 76l14-16 9 9 7-6 14 13" {...stroke} />
      <circle cx="128" cy="47" r="4" {...stroke} />
      <rect x="20" y="78" width="30" height="10" rx="5" fill="currentColor" opacity=".9" />
      <rect x="56" y="78" width="30" height="10" rx="5" {...stroke} />
    </svg>
  );
}

function StackArt() {
  // client / api / database, wired together
  return (
    <svg viewBox="0 0 160 110" aria-hidden="true">
      <rect x="14" y="14" width="56" height="38" rx="3" {...stroke} />
      <path d="M14 22h56" {...stroke} />
      <path d="M22 30h28M22 36h36M22 42h20" {...stroke} opacity=".55" />
      <rect x="90" y="40" width="56" height="26" rx="3" {...stroke} />
      <text x="118" y="57" textAnchor="middle" fontSize="10" fontFamily="var(--px)" fill="currentColor">
        API
      </text>
      <ellipse cx="52" cy="76" rx="22" ry="6" {...stroke} />
      <path d="M30 76v16c0 3.3 9.8 6 22 6s22-2.7 22-6V76" {...stroke} />
      <path d="M30 84c0 3.3 9.8 6 22 6s22-2.7 22-6" {...stroke} opacity=".55" />
      <path d="M70 33h10a6 6 0 0 1 6 6v8h4M118 66v12a6 6 0 0 1-6 6H76" {...stroke} strokeDasharray="3 3" />
      <circle cx="90" cy="47" r="2.4" fill="currentColor" />
      <circle cx="76" cy="84" r="2.4" fill="currentColor" />
    </svg>
  );
}

function DesktopArt() {
  return (
    <svg viewBox="0 0 160 110" aria-hidden="true">
      <rect x="22" y="10" width="116" height="74" rx="4" {...stroke} />
      <rect x="28" y="16" width="104" height="62" rx="1" fill="currentColor" opacity=".08" />
      <rect x="36" y="24" width="60" height="40" rx="1" {...stroke} />
      <path d="M36 31h60" {...stroke} />
      <path d="M42 40h34M42 46h44M42 52h24" {...stroke} opacity=".55" />
      <rect x="84" y="36" width="40" height="34" rx="1" fill="currentColor" opacity=".9" />
      <path d="M70 84l-6 14h32l-6-14" {...stroke} />
      <path d="M54 98h52" {...stroke} />
    </svg>
  );
}

function MobileArt() {
  return (
    <svg viewBox="0 0 160 110" aria-hidden="true">
      <rect x="56" y="6" width="48" height="98" rx="8" {...stroke} />
      <rect x="72" y="10" width="16" height="4" rx="2" fill="currentColor" />
      <rect x="62" y="22" width="36" height="22" rx="3" fill="currentColor" opacity=".9" />
      <path d="M62 52h36M62 58h26M62 64h30" {...stroke} opacity=".55" />
      <circle cx="68" cy="80" r="5" {...stroke} />
      <path d="M78 78h20M78 84h14" {...stroke} opacity=".55" />
      <path d="M70 98h20" {...stroke} />
      <path d="M28 40c-6 6-6 22 0 28M38 46c-3 3-3 13 0 16M132 40c6 6 6 22 0 28M122 46c3 3 3 13 0 16" {...stroke} opacity=".6" />
    </svg>
  );
}

function ChainArt() {
  return (
    <svg viewBox="0 0 160 110" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${18 + i * 46} ${30 + (i % 2) * 14})`}>
          <path d="M18 0l18 10v20L18 40 0 30V10z" {...stroke} />
          <path d="M0 10l18 10 18-10M18 20v20" {...stroke} opacity=".55" />
        </g>
      ))}
      <path d="M54 50h10M100 58h10" {...stroke} strokeDasharray="2 3" />
    </svg>
  );
}

export const KINDS: Record<string, Kind> = {
  "Full Stack Application": { code: "FS", name: "full stack", shell: "#ff5b3a", deep: "#b8341b", Art: StackArt },
  "Web Application": { code: "WEB", name: "web app", shell: "#5b72ff", deep: "#3245b8", Art: WebArt },
  "Desktop Application": { code: "DSK", name: "desktop", shell: "#ffc94d", deep: "#c4901d", Art: DesktopArt },
  "Mobile Application": { code: "MOB", name: "mobile", shell: "#b48cff", deep: "#7a52c9", Art: MobileArt },
  "Web3 Application": { code: "W3", name: "web3", shell: "#ff6fae", deep: "#c2407c", Art: ChainArt },
};

export const kindOf = (type: string): Kind => KINDS[type] ?? KINDS["Web Application"];
