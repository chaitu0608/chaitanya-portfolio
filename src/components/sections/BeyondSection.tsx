import { headings, moments, personal } from "@/data/editorial";
import { Reveal, Sketch } from "./Sketch";
import { Gallery } from "./Gallery";

export function BeyondSection() {
  const { fruit, experiment, journal } = personal;
  return (
    <section id="beyond" className="chapter mx-auto max-w-6xl">
      <header>
        <h2><Reveal text={headings.beyond[0]} /> <Sketch>{headings.beyond[1]}</Sketch></h2>
      </header>
      <article className="life-row">
        <div>
          <h3>{fruit.title}</h3>
          <p>{fruit.note}</p>
          <a className="bracket-link" href={fruit.url}>Fresh@Home ↗</a>
        </div>
        <Gallery photos={fruit.photos} label={fruit.title} />
      </article>
      <aside className="life-aside">
        <a href={experiment.url}>{experiment.title} ↗</a> {experiment.note}
      </aside>
      <article className="life-row journal">
        <div>
          <h3>{journal.title}</h3>
          <p>{journal.note}</p>
          <p>{journal.community}</p>
        </div>
        <div>
          <Gallery photos={[...moments, ...journal.photos]} label="Personal photo journal" />
        </div>
      </article>
    </section>
  );
}
