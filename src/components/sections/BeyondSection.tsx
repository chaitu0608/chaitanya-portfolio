import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { useInView } from "motion/react";
import { headings, personal } from "@/data/editorial";
import { ChapterHeading } from "./Sketch";
import { Gallery } from "./Gallery";
import { FruitPickup, Laptop } from "./Miniatures";
import { Playlist } from "./Playlist";
import { SiteWindow } from "./SiteWindow";
import "./beyond.css";

function Venture({ title, note, site, url, preview, children }: typeof personal.experiment & { children: ReactNode }) {
  return (
    <article className="venture">
      <SiteWindow url={url} name={site} image={preview} />
      <div className="venture-about">
        {children}
        <div>
          <h3>{title}</h3>
          <p>{note}</p>
        </div>
      </div>
    </article>
  );
}

export function BeyondSection() {
  const { fruit, experiment, journal } = personal;
  const section = useRef<HTMLElement>(null);
  const nearby = useInView(section, { once: true, margin: "900px" });
  useEffect(() => {
    if (nearby) import("./captions.css").catch(() => {}); // The captions stay readable without it.
  }, [nearby]);
  return (
    <section ref={section} id="beyond" className="chapter mx-auto max-w-6xl">
      <ChapterHeading title={headings.beyond} index={4} />
      <article className="journal">
        <h3>{journal.title}</h3>
        <p>{personal.intro}</p>
        <Gallery photos={journal.photos} rows={journal.rows} label={journal.title} prints />
      </article>
      <Playlist />
      <div className="ventures">
        <Venture {...experiment}><Laptop /></Venture>
        <Venture {...fruit}><FruitPickup /></Venture>
      </div>
      <Gallery photos={fruit.photos} label={fruit.title} prints />
    </section>
  );
}
