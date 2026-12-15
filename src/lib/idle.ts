/** Runs `fn` in the browser's next idle period (or after `timeout` ms at the
 *  latest). Returns a cancel function. Falls back to a short timer where
 *  requestIdleCallback is missing (Safari before 18). */
export function onIdle(fn: () => void, timeout = 2000): () => void {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(fn, { timeout });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(fn, Math.min(timeout, 200));
  return () => clearTimeout(id);
}
