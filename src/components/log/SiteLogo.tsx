export function SiteLogo() {
  return (
    <svg
      width="36"
      height="30"
      viewBox="0 0 47 30"
      aria-hidden="true"
      fill="currentColor"
    >
      {["011101110", "100001001", "100001001", "100001001", "011101110"].map(
        (line, y) => (
          <g key={y}>
            {[...line].map(
              (bit, x) =>
                bit === "1" && (
                  <circle key={x} cx={3 + x * 5} cy={5 + y * 5} r="2" />
                ),
            )}
          </g>
        ),
      )}
    </svg>
  );
}
