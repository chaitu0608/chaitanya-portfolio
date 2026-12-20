// The last 25 days, oldest at the back. Heights mirror the calendar levels.
export function ActivityModel({ days }: { days: { level: number }[] }) {
  const palette = ["#36615a", "#428673", "#39b48d", "#53eab2", "#afffdb"];
  return (
    <svg className="section-model" viewBox="0 0 120 100" aria-hidden="true">
      <path fill="#102826" stroke="#51897b" d="M4 60 60 32l56 28v8L60 96 4 68Z" />
      <path fill="#1e4841" d="M4 60l56 28v8L4 68Z" />
      <path fill="#18332f" stroke="#65bd9f" d="M4 60 60 32l56 28-56 28Z" />
      {days.slice(-25).map(({ level }, i) => {
        const x = i % 5, z = Math.floor(i / 5);
        const h = 3 + level * 7;
        return (
          <g key={i} transform={`translate(${60 + (x - z) * 11} ${40 + (x + z) * 5.5})`}>
            <g className="model-part" style={{ transitionDelay: (x + z) * 12 + "ms" }}>
              <path fill={palette[level]} d={`M-10 0v-${h}l10 -5 10 5v${h}L0 5Z`} />
              <path fill="#001b1b" opacity=".32" d={`M-10 0v-${h}l10 5v${h}Z`} />
              <path fill="#001616" opacity=".64" d={`M10 0v-${h}L0 ${5-h}v${h}Z`} />
              <path stroke="white" opacity=".48" fill="none" d={`M-10 -${h}l10 5 10 -5`} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

export function ToolboxModel() {
  return (
    <svg className="section-model" viewBox="0 0 128 110" aria-hidden="true">
      <defs>
        <linearGradient id="tool-enamel" x2="0" y2="1">
          <stop stopColor="#ff8172"/><stop offset=".24" stopColor="#ea4747"/><stop offset="1" stopColor="#991e35"/>
        </linearGradient>
        <linearGradient id="tool-steel">
          <stop stopColor="#8493a3"/><stop offset=".38" stopColor="#f6f8eb"/><stop offset="1" stopColor="#657586"/>
        </linearGradient>
      </defs>
      <path fill="#000" opacity=".55" d="M2 73 75 54l51 25-73 27Z"/>
      <path fill="#74192c" d="M8 43 51 65v36L8 78Z"/>
      <path fill="url(#tool-enamel)" d="M51 65 120 42v35l-69 24Z"/>
      <path fill="#ff8773" d="M8 43 78 21l42 21-69 23Z"/>
      <path fill="#311d29" d="M15 43 78 24l35 18-62 20Z"/>
      <g className="model-part">
        <path fill="#9b273b" stroke="#ff967e" strokeWidth="2" d="M15 43 8 21 77 3l1 21Z"/>
        <path fill="#591f2a" d="M19 39 14 23 73 8l1 14Z"/>
        <g transform="rotate(-22 46 46)">
          <path fill="url(#tool-steel)" d="M42 55V30a10 10 0 0 1 0-19v10l5 2 4-3v-9a10 10 0 0 1 0 19v25Z"/>
          <path stroke="#596573" strokeWidth="3" d="M46 33v18"/>
        </g>
        <g transform="rotate(17 78 44)">
          <path stroke="#ccd3d9" strokeWidth="5" d="M78 50V24"/>
          <rect fill="#efa037" x="71" y="8" width="14" height="24" rx="5"/>
          <path stroke="#ffdf88" strokeWidth="3" strokeLinecap="round" d="M75 13v12"/>
          <path stroke="#4b3540" strokeWidth="4" d="M71 29h14"/>
        </g>
        <path stroke="#bac4ca" strokeWidth="5" d="m66 52-2-34"/>
        <path stroke="#4caeaa" strokeWidth="9" strokeLinecap="round" d="m66 46-1-15"/>
      </g>
      <path fill="#df3a41" d="m15 43 36 17 62-18 7 1-69 24L8 43Z"/>
      <path stroke="#440f20" strokeWidth="2" d="m52 77 68-23M52 90l68-24M9 55l42 22"/>
      <path stroke="#ffb29a" d="m52 78 68-23M52 91l68-24M51 66l69-23"/>
      <path stroke="#351d26" strokeWidth="6" strokeLinecap="round" d="m76 75 22-8M21 60l15 8"/>
      <path stroke="#c9d0d1" strokeWidth="2" d="m75 73 22-8M20 58l15 8"/>
      {[59, 105].map(x => <g key={x} transform={`translate(${x} ${x === 59 ? 65 : 49}) skewY(-18)`}>
        <rect width="9" height="13" rx="1" fill="url(#tool-steel)"/>
        <rect x="2" y="3" width="5" height="4" fill="#313443"/>
      </g>)}
    </svg>
  );
}
