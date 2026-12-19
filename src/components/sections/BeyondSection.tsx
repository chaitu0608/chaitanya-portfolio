import { headings } from "@/data/editorial";
import { Reveal, Sketch } from "@/components/sections/Sketch";
import { useState } from "react";
import { Play } from "lucide-react";
import { Dialog } from "@/components/fabricui/dialog";
import { Button } from "@/components/fabricui/button";
import { PHOTOS, type PortfolioPhoto } from "@/data/photos";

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
      ? photo.src.replace("w_600,", "w_1600,")
      : photo.src;
  return (
    <img
      src={src}
      loading={full ? "eager" : "lazy"}
      decoding="async"
      crossOrigin="anonymous"
      draggable={false}
      alt={photo.title}
      onError={() => setFailed(true)}
    />
  );
}

/** Developer x GTM only: the fruit-trade photos stay out. */
const SHOWN = PHOTOS.filter((p) => !/mango|strawberry/i.test(p.title));

/** A strip of photos; each opens full size. */
function Strip() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <ul className="bd-strip">
      {SHOWN.map((photo) => (
        <li key={photo.id}>
          <Dialog
            title={photo.description}
            onOpenChange={(o) => setOpen(o ? photo.id : null)}
            trigger={
              <button type="button" className="bd-shot" aria-label={photo.title}>
                <Photo photo={photo} />
                {photo.type === "video" && <Play size={16} className="bd-play" />}
              </button>
            }
          >
            <Button variant="ghost" data-close="cancel" aria-label="Close media">
              ×
            </Button>
            {open === photo.id && <Photo photo={photo} full />}
          </Dialog>
        </li>
      ))}
    </ul>
  );
}

export function BeyondSection() {
  return (
    <section id="beyond" className="chapter mx-auto max-w-6xl">
      <header>
        <h2><Reveal text={headings.beyond[0]} /> <Sketch>{headings.beyond[1]}</Sketch></h2>
      </header>
      <div className="bd-text">
        <div>
          <h3>Friends &amp; late-night builds</h3>
          <p>
            I got over my stage fright in 2024. Grateful for the friends behind
            the late-night builds and the hackathons, especially ETHGlobal New
            Delhi.
          </p>
        </div>
        <div>
          <h3>KJSCE CodeCell</h3>
          <p>
            On the core team I&rsquo;ve mentored 200+ students in competitive
            programming, development and Web3, and co-led DEVOPIA and HACK 8,
            two national hackathons with 500+ participants and 10K+ reach.
          </p>
        </div>
      </div>
      <Strip />
    </section>
  );
}
