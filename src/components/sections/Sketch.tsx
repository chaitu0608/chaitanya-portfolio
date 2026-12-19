import { HeatMap } from "../HeatMap";
import { Fragment } from "react";
import { motion, useReducedMotion } from "motion/react";

// Compact adaptation of Aceternity UI’s Text Generate Effect.
export function Reveal({ text }: { text: string }) {
  const reduced = useReducedMotion();
  if (reduced) return <>{text}</>;
  return (
    <motion.span initial="hidden" whileInView="visible" viewport={{ once: true }}
      variants={{ visible: { transition: { staggerChildren: 0.035 } } }}>
      {text.split(" ").map((word, index) => (
        <Fragment key={index}>
          {index > 0 && " "}
          <motion.span style={{ display: "inline-block" }} transition={{ duration: 0.25 }}
            variants={{ hidden: { opacity: 0.48, y: 4 }, visible: { opacity: 1, y: 0 } }}>
            {word}
          </motion.span>
        </Fragment>
      ))}
    </motion.span>
  );
}

export function Sketch({ children }: { children: string }) {
  return (
    <span className="heading-sketch">
      {children}
      <HeatMap word={children} />
    </span>
  );
}
