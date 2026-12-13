import { motion, useScroll, useMotionValueEvent } from "framer-motion";
import { useState } from "react";
import { sections, anchors } from "@/data/navigation";
import { useSectionSpy } from "./useSectionSpy";
import { SiteLogo } from "./SiteLogo";
import { Resume } from "../site/shared";
export function LogNav({ email }: { email: () => void }) {
  const active = useSectionSpy(anchors, "-15% 0px -25% 0px");
  const { scrollY, scrollYProgress } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 24));
  return (
    <header className={scrolled ? "scrolled" : ""}>
      <motion.div className="progress" style={{ scaleX: scrollYProgress }} />
      <nav className="wrap">
        <a className="brand" href="#main">
          <SiteLogo />
          Chaitanya<span> Dhamdhere</span>
        </a>
        <div className="links">
          {sections.map((label) => (
            <a
              key={label}
              aria-current={
                active === label.toLowerCase() ? "location" : undefined
              }
              href={"#" + label.toLowerCase()}
            >
              {label}
            </a>
          ))}
        </div>
        <button
          className="shortcut"
          aria-label="Open navigation and commands"
          onClick={() =>
            window.dispatchEvent(new Event("open-command-palette"))
          }
        >
          ⌘K
        </button>
        <Resume />
        <button className="btn primary" onClick={email}>
          Email me
        </button>
      </nav>
    </header>
  );
}
