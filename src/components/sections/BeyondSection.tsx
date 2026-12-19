import { useState } from "react";
import { headings, moments, personal } from "@/data/editorial";
import { Reveal, Sketch } from "./Sketch";
import { Gallery } from "./Gallery";

import { FruitCrate, Laptop, EventPass } from "./Miniatures";

function CodeCellTheatre({ next }: { next: () => void }) {
  const [missing, setMissing] = useState(false);
  if (missing) return null;
  return (
    <button type="button" className="codecell-theatre" onClick={next}
      aria-label="Next journal photo" title="Next journal photo">
      <img src="/studio/codecell.webp" alt="KJSCE CodeCell auditorium" width="960" height="730"
        loading="lazy" decoding="async" onError={() => setMissing(true)} />
      <span className="theatre-screen" aria-hidden="true" />
    </button>
  );
}

export function BeyondSection() {
  const [slide, setSlide] = useState(0);
  const { fruit, experiment, journal } = personal;
  return (
    <section id="beyond" className="chapter mx-auto max-w-6xl">
      <header>
        <h2><Reveal text={headings.beyond[0]} /> <Sketch>{headings.beyond[1]}</Sketch></h2>
      </header>
      <article className="life-row">
        <div>
          <FruitCrate />
          <h3>{fruit.title}</h3>
          <p>{fruit.note}</p>
          <a className="bracket-link" href={fruit.url}>Fresh@Home ↗</a>
        </div>
        <Gallery photos={fruit.photos} label={fruit.title} />
      </article>
      <aside className="life-aside">
        <Laptop />
        <a href={experiment.url}>{experiment.title} ↗</a> {experiment.note}
      </aside>
      <article className="life-row journal">
        <div>
          <h3>{journal.title}</h3>
          <p>{journal.note}</p>
          <div className="journal-stage">
            <CodeCellTheatre next={() => setSlide(value => value + 1)} />
            <p>{journal.community}</p>
          </div>
        </div>
        <div className="journal-reel">
          <EventPass />
          <Gallery photos={[...moments, ...journal.photos]} label="Personal photo journal"
            carousel={{ slide, setSlide }} />
        </div>
      </article>
    </section>
  );
}
