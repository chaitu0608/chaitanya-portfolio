// External destinations rise diagonally. In-page actions point along their path.
export function LinkMark({ direction = "out" }: {
  direction?: "out" | "up" | "down" | "left" | "right";
}) {
  return (
    <svg className="link-mark" data-direction={direction} viewBox="0 0 20 20"
      width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10h14m-6-6 6 6-6 6" />
    </svg>
  );
}
