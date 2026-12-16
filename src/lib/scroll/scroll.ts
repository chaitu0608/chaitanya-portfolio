/** Native scrolling helpers. The browser scrolls on the compositor; we only
 *  ask it to glide to a section, honouring reduced motion. */

/** Fixed nav clearance. */
export const SCROLL_OFFSET = 80;
export const SCROLL_DURATION = 1.15;

export function scrollToTarget(
  target: string | HTMLElement | number,
  options?: { offset?: number; duration?: number },
): void {
  const behavior: ScrollBehavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  if (typeof target === "number") {
    window.scrollTo({ top: target, behavior });
    return;
  }
  const el = typeof target === "string" ? (document.querySelector(target) as HTMLElement | null) : target;
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY - (options?.offset ?? SCROLL_OFFSET);
  window.scrollTo({ top, behavior });
}
