import { useState } from "react";
import { Badge } from "@/components/fabricui/badge";
import { Button } from "@/components/fabricui/button";
import { PhotoReel } from "@/components/PhotoReel";
import { CodeCellGig } from "@/components/CodeCellGig";

const stories = [
  { title: "Friends & late nights", tags: ["ETHGlobal", "KJSCE", "hackathons"], image: "friends", copy: "Some of my favourite memories from KJSCE and ETHGlobal New Delhi are the hours spent building things with friends." },
  { title: "KJSCE CodeCell", tags: ["200+ mentored", "DEVOPIA", "HACK 8"], image: "codecell", copy: "I got over my stage fright in 2024. At CodeCell, I mentored 200+ students and co-led DEVOPIA and HACK 8." },
  { title: "Fruit wholesale & export", tags: ["since 1970", "APMC Turbhe", "export"], image: "market", copy: "At Fresh@Home, I help my family source mangoes and strawberries, track waste and plan what to buy for the next market day." },
];

// The family trade, told with real photos. Each slot loads
// /studio/fruit/<slug>.jpg when it exists and shows a marked placeholder until then.
const FRUIT_SHOTS = [
  { slug: "apmc-4am", caption: "4 a.m. · APMC Turbhe" },
  { slug: "mango-crates", caption: "Mango crates · SJD & Sons" },
  { slug: "strawberries", caption: "Mahabaleshwar strawberries · Vimal Farm" },
  { slug: "grading", caption: "Weighing & grading" },
  { slug: "export-pack", caption: "Packed for export" },
  { slug: "family", caption: "The family stall" },
];
const FRUIT_FACTS = [
  ["since", "1970"],
  ["market", "APMC Turbhe, Navi Mumbai"],
  ["winter", "strawberries · Vimal Farm"],
  ["summer", "mangoes · SJD & Sons"],
  ["exports", "Indian mangoes → USA"],
];

function FruitShot({ slug, caption }: { slug: string; caption: string }) {
  const [ok, setOk] = useState(true);
  return (
    <figure className="px-slot fruit-shot" data-filled={ok || undefined}>
      {ok ? <img src={`/studio/fruit/${slug}.jpg`} alt={caption} loading="lazy" decoding="async" onError={() => setOk(false)} /> : <span className="px-slot__mark" aria-hidden="true" />}
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function FruitLedger() {
  return (
    <div className="fruit-ledger" aria-labelledby="fruit-title">
      <div className="fruit-ledger__head">
        <p className="fruit-ledger__kicker">family business · chaitanya fruit agency</p>
        <h3 id="fruit-title">Winter berries, <em>summer mangoes.</em></h3>
        <p>
          Before a line of code, there was the 4 a.m. market. I help source, grade and price fruit, track what spoils, and plan
          the next day&apos;s buying. It taught me to make decisions with real costs attached.
        </p>
        <dl className="fruit-ledger__facts">
          {FRUIT_FACTS.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <a className="fruit-ledger__link" href="https://chaitanya-fruit-next.vercel.app/" target="_blank" rel="noreferrer">
          the agency&apos;s site ↗
        </a>
      </div>
      <div className="fruit-ledger__grid">
        {FRUIT_SHOTS.map((s) => (
          <FruitShot key={s.slug} {...s} />
        ))}
      </div>
    </div>
  );
}

export function BeyondSection() {
  const [index, setIndex] = useState(0);
  const story = stories[index];
  return (
    <section id="beyond" className="chapter mx-auto max-w-6xl" data-place="kjsce">
      <header>
        <h2>05 // beyond code</h2>
        <small>friends · community · family business</small>
      </header>
      <PhotoReel />
      <CodeCellGig />
      <div className="beyond-grid">
        <button type="button" className="diorama" key={story.image} data-plinth={story.image}
          aria-label={"Next story after " + story.title}
          onClick={() => setIndex((index + 1) % stories.length)}>
          <img loading="lazy" decoding="async" src={`/studio/${story.image}.webp`} width="960" height="730" alt={story.title} />
        </button>
        <div className="beyond-story">
          <div className="scene-selector" role="group" aria-label="Stories">
            {stories.map((item, i) => (
              <Button key={item.image} variant="ghost" aria-pressed={i === index} onClick={() => setIndex(i)}>
                {item.title}
              </Button>
            ))}
          </div>
          <h3>{story.title}</h3>
          <p aria-live="polite">{story.copy}</p>
          <div className="beyond-story__tags">
            {story.tags.map((t) => (
              <Badge key={t}>{t}</Badge>
            ))}
          </div>
        </div>
      </div>
      {/* a title card for the market: the APMC view shows here before the ledger slides over it */}
      <header className="place-card" data-place="apmc">
        <p>APMC market, Vashi, 5:30 am</p>
      </header>
      <FruitLedger />
    </section>
  );
}
