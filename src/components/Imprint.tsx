import { useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";
import { TopographyBackground } from "@/components/animate-ui/backgrounds/topography";

export function Imprint() {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref);
  const [busy, setBusy] = useState(() => Boolean((window as Window & { __portfolioIntroPreparing?: boolean }).__portfolioIntroPreparing));
  useEffect(() => {
    if (!visible) return;
    const background = ref.current?.querySelector<HTMLElement>('[data-slot="topography-background"]');
    const host = ref.current?.parentElement;
    if (!background || !host) return;
    let scrolling = false;
    let settleTimer = 0;
    const card = () => host.querySelector<HTMLElement>(".idcard");
    const sync = () => setBusy(scrolling || Boolean(card()?.hasAttribute("data-grabbing")) || Boolean((window as Window & { __portfolioIntroPreparing?: boolean }).__portfolioIntroPreparing));
    const observer = new MutationObserver(sync);
    observer.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-grabbing"] });
    window.addEventListener("portfolio-intro-prepare", sync);
    window.addEventListener("portfolio-intro-settled", sync);
    sync();
    const onScroll = () => {
      if (!scrolling) { scrolling = true; sync(); }
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => { scrolling = false; sync(); }, 180);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    let hovering = false;
    const forward = (event: PointerEvent) => {
      if (!event.isTrusted) return;
      const overCard = card()?.matches("[data-grab], [data-grabbing]");
      const leaving = overCard || scrolling || event.type === "pointerleave" ||
        event.type === "pointercancel" || (event.type === "pointerup" && event.pointerType !== "mouse");
      if (leaving && !hovering) return;
      if (!leaving && event.type === "pointerup") return;
      hovering = !leaving;
      background.dispatchEvent(new PointerEvent(leaving ? "pointerout" : event.type, {
        bubbles: true, clientX: event.clientX, clientY: event.clientY, pointerType: event.pointerType,
      }));
    };
    host.addEventListener("pointerup", forward, { passive: true });
    host.addEventListener("pointercancel", forward, { passive: true });
    host.addEventListener("pointermove", forward, { passive: true });
    host.addEventListener("pointerdown", forward, { passive: true });
    host.addEventListener("pointerleave", forward);
    return () => {
      observer.disconnect();
      window.clearTimeout(settleTimer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("portfolio-intro-prepare", sync);
      window.removeEventListener("portfolio-intro-settled", sync);
      host.removeEventListener("pointerup", forward);
      host.removeEventListener("pointercancel", forward);
      host.removeEventListener("pointermove", forward);
      host.removeEventListener("pointerdown", forward);
      host.removeEventListener("pointerleave", forward);
    };
  }, [visible]);
  return <div ref={ref} aria-hidden="true" className="imprint imprint-topography" data-swarm-exclude="">
    <TopographyBackground className="topography-field" levels={16} speed={0.6} scale={1} peak={1} transition={{ stiffness: 175, damping: 27 }} paused={busy} interactive />
  </div>;
}
