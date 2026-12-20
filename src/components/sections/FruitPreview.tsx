import { MediaImage } from "@/components/MediaImage";
import { LinkMark } from "@/components/sections/LinkMark";
import { useEffect, useState } from "react";
import { personal } from "@/data/editorial";

export function FruitPreview() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!visible) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") setVisible(false);
    };
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [visible]);
  return (
    <a className="bracket-link fruit-preview"
      href={personal.fruit.url}
      onPointerEnter={event => setVisible(event.pointerType === "mouse")}
      onPointerLeave={event => setVisible(event.currentTarget.matches(":focus-visible"))}
      onFocus={event => setVisible(event.currentTarget.matches(":focus-visible"))}
      onBlur={() => setVisible(false)}>
      Fresh@Home<LinkMark />
      {visible && (
        <span className="fruit-window" aria-hidden="true">
          <MediaImage pixels={720} width="1366" height="850" loading="lazy" decoding="async" src="/projects/fresh-at-home.jpg" alt="" />
          <span>Chaitanya Fruit Agency<LinkMark /></span>
        </span>
      )}
    </a>
  );
}
