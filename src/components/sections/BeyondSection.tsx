import { LinkMark } from "@/components/sections/LinkMark";
import { useEffect, useRef } from "react";
import { useInView } from "motion/react";
import { FruitPreview } from "./FruitPreview";
import { headings, moments, personal } from "@/data/editorial";
import { ChapterHeading } from "./Sketch";
import { Gallery } from "./Gallery";
import { FruitTruck, Laptop } from "./Miniatures";

function JournalTrail() {
  const curve = "M0 25 C130 68 242 -8 387 27 S616 53 576 18 C542 -10 498 49 625 33 S850 5 1000 38";
  return (
    <svg className="journal-trail" aria-hidden="true" viewBox="0 0 1000 60" fill="none" preserveAspectRatio="none">
      <path d={curve} stroke="currentColor" strokeOpacity=".32" strokeDasharray="3 7" />
      <path className="trail-lead" d={curve} stroke="currentColor" pathLength="1" strokeLinecap="round" />
      <path className="trail-spark" d={curve} stroke="#ffe9c2" pathLength="1" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export function BeyondSection() {
  const { fruit, experiment, journal } = personal;
  const section = useRef<HTMLElement>(null);
  const nearby = useInView(section, { once: true, margin: "900px" });
  useEffect(() => {
    if (!nearby) return;
    const captions = document.createElement("link");
    captions.rel = "stylesheet";
    captions.href = "https://fonts.googleapis.com/css2?family=Caveat:wght@500&display=swap";
    document.head.append(captions);
    return () => captions.remove();
  }, [nearby]);
  return (
    <section ref={section} id="beyond" className="chapter mx-auto max-w-6xl">
      <ChapterHeading title={headings.beyond} index={4} />
      <article className="journal">
        <h3>{journal.title}</h3>
        <p>{personal.intro}</p>
        <Gallery photos={[...moments, ...journal.photos.slice(0, 1)]} label="Friends and travel" prints />
        <JournalTrail />
        <Gallery photos={journal.photos.slice(1, 4)} label="Events and hackathons" prints />
        <JournalTrail />
        <Gallery photos={journal.photos.slice(4)} label="Campus and the workbench" prints />
      </article>
      <article className="life-row">
        <div>
          <FruitTruck />
          <h3>{fruit.title}</h3>
          <p>{fruit.note}</p>
          <FruitPreview />
        </div>
        <Gallery photos={fruit.photos} label={fruit.title} prints />
      </article>
      <aside className="life-aside">
        <Laptop />
        <div>
          <a href={experiment.url}>{experiment.title}<LinkMark /></a>
          <p>{experiment.note}</p>
        </div>
      </aside>
    </section>
  );
}
