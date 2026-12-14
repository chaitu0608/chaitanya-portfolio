"use client";

import * as React from "react";
import { mount } from "@/lib/fabricui/mount";
import { Toaster as ToasterEngine } from "@/lib/fabricui/toast-engine";
import { toasters } from "@/lib/fabricui/toast";
import "./button.css";
import "./toast.css";

const useIsoLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

export type ToasterProps = {
  /** At most this many show at once; the oldest makes room. */
  max?: number;
  /** ms before a toast goes by itself (paused while the pointer is over the stack). */
  duration?: number;
  className?: string;
};

/**
 * Toaster: where toasts appear — a 360px stack placed absolutely, 76px from
 * the top of its nearest positioned ancestor, centred. Each card drops in as
 * cloth from the top of the stack, newest on top, pushing the others down as
 * it falls; dismissed toasts collapse plainly and the stack closes up.
 */
export function Toaster({ max = 3, duration = 4000, className }: ToasterProps) {
  const list = React.useRef<HTMLOListElement>(null);
  useIsoLayoutEffect(() => {
    const m = mount(() => new ToasterEngine(list.current!, { max, duration }));
    toasters.push(m.instance);
    return () => {
      const i = toasters.indexOf(m.instance);
      if (i >= 0) toasters.splice(i, 1);
      m.dispose();
      list.current?.replaceChildren();
    };
  }, [max, duration]);
  return (
    <ol ref={list} className={["fui fui-toast toasts", className].filter(Boolean).join(" ")} aria-live="polite" aria-label="Notifications" />
  );
}
