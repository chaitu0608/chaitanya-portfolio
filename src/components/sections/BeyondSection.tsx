import { lazy, Suspense, useState } from "react";
import { Play, Expand } from "lucide-react";
import { CardStack } from "@/components/fabricui/card-stack";
import { Dialog } from "@/components/fabricui/dialog";
import { Button } from "@/components/fabricui/button";

import { PHOTOS, type PortfolioPhoto } from "@/data/photos";

const Handwriting = lazy(() => import("penflow/react").then(({ Penflow }) => ({default: Penflow})));
const captions = ["New Delhi", "CodeCell family", "Late-night builds", "On stage", "Mango season", "Strawberry season"];

function Photo({
  photo,
  full = false,
}: {
  photo: PortfolioPhoto;
  full?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const video = photo.type === "video";
  if (failed)
    return full ? (
      <a href={photo.src}>{photo.title} ↗</a>
    ) : (
      <span role="img" aria-label={photo.title} />
    );
  if (full && video)
    return (
      <video
        controls
        playsInline
        src={photo.src}
        onError={() => setFailed(true)}
      />
    );
  const src = video
    ? photo.src.replace("f_auto,", "so_0,").replace(".mp4", ".jpg")
    : full
      ? photo.src.replace("w_600,c_limit/", "")
      : photo.src;
  return (
    <img
      src={src}
      loading={full ? "eager" : "lazy"}
      draggable={false}
      alt={photo.title}
      onError={() => setFailed(true)}
    />
  );
}

function Album({index, setIndex, jump, select}: {
  index: number; setIndex: (i: number) => void; jump: number; select: (i: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = PHOTOS[index];
  return (
    <div className="album">
      <CardStack
        key={jump}
        defaultIndex={index}
        label="Life beyond code"
        onIndexChange={setIndex}
      >
        {PHOTOS.map((photo, i) => (
          <figure key={photo.id}>
            <Photo photo={photo} />
            <figcaption>
              {i === index && !matchMedia("(prefers-reduced-motion: reduce)").matches ? (
                <Suspense fallback={captions[i]}>
                  <Handwriting text={captions[i]} fontUrl="/fonts/GreatVibes-Regular.ttf" quality="balanced" seed="album" />
                </Suspense>
              ) : captions[i]}
            </figcaption>
          </figure>
        ))}
      </CardStack>
      <div className="album-controls">
        <div className="jump">
          {PHOTOS.map((photo, i) => (
            <button
              key={photo.id}
              aria-label={photo.title}
              aria-pressed={index === i}
              onClick={() => select(i)}
            >
              <Photo photo={photo} />
              <span>{String(photo.id).padStart(2, "0")}</span>
            </button>
          ))}
        </div>
        <Dialog
          title={current.description}
          onOpenChange={setOpen}
          trigger={
            <Button variant="ghost">
              {current.type === "video" ? (
                <>
                  <Play size={14} /> play
                </>
              ) : (
                <>
                  <Expand size={14} /> inspect
                </>
              )}
            </Button>
          }
        >
          <Button variant="ghost" data-close="cancel" aria-label="Close media">
            ×
          </Button>
          {open && <Photo key={current.id} photo={current} full />}
        </Dialog>
      </div>
    </div>
  );
}

const stories = [
  { title: "Friends & late nights", photo: 1, image: "friends", copy: "Some of my favourite memories from KJSCE and ETHGlobal New Delhi are the hours spent building things with friends." },
  { title: "KJSCE CodeCell", photo: 3, image: "codecell", copy: "I got over my stage fright in 2024. At CodeCell, I mentored 200+ students and co-led DEVOPIA and HACK 8." },
  { title: "Fruit wholesale & export", photo: 4, image: "market", copy: "At Fresh@Home, I help my family source mangoes and strawberries, track waste and plan what to buy for the next market day." },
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
      {ok ? <img src={`/studio/fruit/${slug}.jpg`} alt={caption} loading="lazy" onError={() => setOk(false)} /> : <span className="px-slot__mark" aria-hidden="true" />}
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
  const [index, setIndex] = useState(3);
  const [jump, setJump] = useState(0);
  const select = (i: number) => { setIndex(i); setJump(n => n + 1); };
  const story = stories[index >= 4 ? 2 : index === 3 ? 1 : 0];
  return (
    <section id="beyond" className="chapter mx-auto max-w-6xl">
      <header>
        <h2>05 // beyond code</h2>
        <small>friends · community · family business</small>
      </header>
      <div className="beyond-grid">
        <div>
          <div className="scene-selector">
            {stories.map(item => <Button key={item.image} variant="ghost" aria-pressed={item === story}
              onClick={() => select(item.photo)}>{item.title}</Button>)}
          </div>
          <button type="button" className="diorama" key={story.image} data-plinth={story.image}
            aria-label={"Next photo in " + story.title}
            onClick={() => select(index === 3 ? 1 : index >= 4 ? (index === 4 ? 5 : 4) : (index + 1) % 3)}>
            <img loading="lazy" src={`/studio/${story.image}.webp`} width="960" height="730" alt={story.title} />
          </button>
          <p aria-live="polite">{story.copy}</p>
        </div>
        <Album index={index} setIndex={setIndex} jump={jump} select={select} />
      </div>
      <FruitLedger />
    </section>
  );
}
