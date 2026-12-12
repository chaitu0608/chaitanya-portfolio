import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import "./LanyardCard.css";

export interface LanyardCardProps {
  name?: string;
  tagline?: string;
  college?: string;
  identifier?: string;
  photo?: string;
  strapText?: string;
  accent?: string;
  size?: number;
  motionEnabled?: boolean;
}

export function LanyardCard({
  name = "chaitanya dhamdhere",
  tagline = "engineer · builder · freelancer · student · business · explorer",
  college = "KJ Somaiya College Of Engineering",
  identifier = "chaitu0608",
  photo = "https://framerusercontent.com/images/1WhkIOdd6PARRWzFxITwa8jM4fY.jpg?width=1242&height=2208&kb=474",
  strapText = "KJ Somaiya College Of Engineering",
  accent = "#6ee7b7",
  size = 220,
  motionEnabled = true,
}: LanyardCardProps) {
  const reducedMotion = useReducedMotion();
  const [failed, setFailed] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const interactive = motionEnabled && !reducedMotion;

  return (
    <div className="lanyard-stage" style={{ "--lanyard-width": `${size}px`, "--lanyard-accent": accent } as React.CSSProperties}>
      <motion.div className="lanyard-assembly" drag={interactive} dragConstraints={{ left: -90, right: 90, top: -25, bottom: 60 }} dragElastic={0.3} dragSnapToOrigin whileDrag={{ rotate: 7 }} transition={{ type: "spring", stiffness: 110, damping: 14 }}>
        <div className="lanyard-strap"><span>{strapText} · {strapText} · {strapText}</span></div>
        <div className="lanyard-clip" aria-hidden="true" />
        <button type="button" className={`lanyard-card ${flipped ? "is-flipped" : ""}`} onClick={() => setFlipped(!flipped)} aria-label={flipped ? "Show front of ID card" : "Flip ID card"}>
          <span className="lanyard-face lanyard-front">
            {!failed && <img src={photo} alt="" onError={() => setFailed(true)} />}
            <span className="lanyard-shade" />
            <span className="lanyard-top">{college}</span>
            <span className="lanyard-copy"><strong>{name}</strong><small>{tagline}</small><span className="lanyard-barcode" aria-hidden="true" /><span className="lanyard-id">{identifier}</span></span>
          </span>
          <span className="lanyard-face lanyard-back"><span className="lanyard-top">{college}</span><span className="lanyard-back-copy"><span>PORTFOLIO / ID</span><strong>{name}</strong><small>{tagline}</small><span className="lanyard-barcode" aria-hidden="true" /><span>{identifier}</span></span></span>
        </button>
      </motion.div>
      <p className="lanyard-hint">{interactive ? "drag to move · tap to flip" : "tap to flip"}</p>
    </div>
  );
}
