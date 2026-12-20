import { MediaImage } from "@/components/MediaImage";
import { HeatMap } from "../HeatMap";
import { Fragment, useRef } from "react";
import { useInView, useReducedMotion } from "motion/react";

// Compact adaptation of Aceternity UI’s Text Generate Effect.
export function Reveal({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const visible = useInView(ref, { once: true });
  const reduced = useReducedMotion();
  return (
    <span ref={ref} className="word-reveal" data-visible={visible}>
      {reduced ? text : text.split(" ").map((word, index) => (
        <Fragment key={index}>
          {index > 0 && " "}
          <span style={{ transitionDelay: index * 35 + "ms" }}>{word}</span>
        </Fragment>
      ))}
    </span>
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

// A six-stop route. Its shape changes as each chapter comes into view.
const paths = [
  [23, 12, 18, 7, 17, 10],
  [22, 17, 20, 11, 13, 5],
  [16, 6, 20, 24, 9, 14],
  [18, 23, 9, 16, 6, 14],
  [24, 16, 21, 7, 20, 13],
  [13, 7, 21, 13, 23, 12],
];

export function ChapterHeading({ title, index }: {
  title: readonly [string, string]; index: number;
}) {
  const points = paths[index];
  const model = ["headset", null, "disks", null, "camera", "mail"][index];
  return (
    <header>
      <h2><Reveal text={title[0]} /> <Sketch>{title[1]}</Sketch></h2>
      {model ? (
        <MediaImage pixels={208} className="chapter-model" src={`/studio/mini-${model}.webp`}
          width="320" height="300" loading="lazy" decoding="async" alt="" />
      ) : <span className="chapter-route" aria-hidden="true">
        <svg viewBox="0 0 112 32" fill="none">
          <polyline points={points.map((y, i) => `${6 + i * 20},${y}`).join(" ")}
            stroke="currentColor" strokeWidth=".8" pathLength="1" opacity=".55" />
          {points.map((y, i) => i === index
            ? <path key={i} transform={`translate(${6 + i * 20} ${y})`} fill="currentColor"
                d="M0-6Q.9-.8 6 0Q.9.8 0 6Q-.9.8-6 0Q-.9-.8 0-6" />
            : <circle key={i} cx={6 + i * 20} cy={y} r="1.45" fill="currentColor" opacity=".64" />
          )}
        </svg>
        0{index + 1}
      </span>}
    </header>
  );
}
