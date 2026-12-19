import { useEffect, useRef, useState } from "react";
import { TopographyBackground } from "@/components/animate-ui/backgrounds/topography";

export function Imprint() {
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(() => Boolean((window as Window & { __portfolioIntroPreparing?: boolean }).__portfolioIntroPreparing));
  useEffect(() => {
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
    const forward = (event: PointerEvent) => {
      if (!event.isTrusted) return;
      if (card()?.hasAttribute("data-grab") || card()?.hasAttribute("data-grabbing")) {
        background.dispatchEvent(new PointerEvent("pointerout", { bubbles: true, clientX: event.clientX, clientY: event.clientY }));
        return;
      }
      background.dispatchEvent(new PointerEvent(event.type === "pointerleave" ? "pointerout" : event.type, {
        bubbles: true, clientX: event.clientX, clientY: event.clientY, pointerType: event.pointerType,
      }));
    };
    host.addEventListener("pointermove", forward, { passive: true });
    host.addEventListener("pointerdown", forward, { passive: true });
    host.addEventListener("pointerleave", forward);
    return () => {
      observer.disconnect();
      window.clearTimeout(settleTimer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("portfolio-intro-prepare", sync);
      window.removeEventListener("portfolio-intro-settled", sync);
      host.removeEventListener("pointermove", forward);
      host.removeEventListener("pointerdown", forward);
      host.removeEventListener("pointerleave", forward);
    };
  }, []);
  return <div ref={ref} aria-hidden="true" className="imprint imprint-topography" data-swarm-exclude="">
    <TopographyBackground className="topography-field" levels={16} speed={0.6} scale={1} peak={1} paused={busy} interactive />
  </div>;
}
