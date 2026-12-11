import { useEffect, useState } from "react";
import "./SwarmIntro.css";

const SESSION_KEY = "portfolio-swarm-intro-seen";
const DURATION = 1900;

function shouldShowIntro() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  try { return sessionStorage.getItem(SESSION_KEY) !== "1"; } catch { return true; }
}

export function SwarmIntro() {
  const [visible, setVisible] = useState(shouldShowIntro);

  useEffect(() => {
    if (!visible) return;
    const dismiss = () => {
      try { sessionStorage.setItem(SESSION_KEY, "1"); } catch { /* Storage is optional. */ }
      setVisible(false);
    };
    const timer = window.setTimeout(dismiss, DURATION);
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") dismiss(); };
    window.addEventListener("keydown", onKeyDown);
    return () => { window.clearTimeout(timer); window.removeEventListener("keydown", onKeyDown); };
  }, [visible]);

  if (!visible) return null;
  return (
    <div className="swarm-intro" aria-label="Introducing the portfolio">
      <div className="swarm-scene" aria-hidden="true">
        <div className="swarm-line swarm-line-top" />
        <div className="swarm-wordmark">CHAITU<span>.</span></div>
        <div className="swarm-line swarm-line-bottom" />
        {[0, 1, 2, 3].map((cursor) => (
          <svg key={cursor} className={`swarm-cursor swarm-cursor-${cursor}`} viewBox="0 0 24 24" fill="none">
            <path d="M4 2L20 13L12.5 14.5L9 21L4 2Z" fill="currentColor" stroke="#0a0a0a" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
        ))}
      </div>
      <button className="swarm-skip" onClick={() => setVisible(false)}>Skip intro</button>
    </div>
  );
}
