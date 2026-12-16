/** The intro animation was removed: the page is always settled. Kept so the
 *  older log components that ask still get an answer. */
export function useSwarmIntroStatus() {
  return { preparing: false, settled: true };
}
