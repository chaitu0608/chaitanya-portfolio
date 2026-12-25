export const REPLAY_SWARM = "portfolio-swarm-replay";

/** Go back to the top and let the swarm rebuild it. */
export function replaySwarm() {
  (document.activeElement as HTMLElement | null)?.blur();
  history.replaceState(null, "", location.pathname + location.search);
  window.scrollTo({ top: 0, behavior: "instant" });
  window.dispatchEvent(new Event(REPLAY_SWARM));
}
