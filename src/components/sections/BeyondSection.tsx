import { useState } from "react";
import { Camera, Users, Sprout, Play, Expand } from "lucide-react";
import { CardStack } from "@/components/fabricui/card-stack";
import { Dialog } from "@/components/fabricui/dialog";
import { Button } from "@/components/fabricui/button";
import { SpecFrame } from "@/components/ui/SpecFrame";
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
      ? photo.src.replace("w_600,c_limit/", "")
      : photo.src;
  return (
    <img
      src={src}
      crossOrigin="anonymous"
      draggable={false}
      alt={photo.title}
      onError={() => setFailed(true)}
    />
  );
}

function Album() {
  const [index, setIndex] = useState(0);
  const [jump, setJump] = useState(0);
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
        {PHOTOS.map((photo) => (
          <figure key={photo.id}>
            <Photo photo={photo} />
            <figcaption>{photo.description}</figcaption>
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
              onClick={() => {
                setIndex(i);
                setJump((n) => n + 1);
              }}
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

export function BeyondSection() {
  return (
    <section id="beyond" className="chapter mx-auto max-w-6xl">
      <header>
        <h2>05 // beyond_code</h2>
        <small>friends · kjsce codecell · apmc fruit &amp; export</small>
      </header>
      <div className="beyond-grid">
        <div className="space-y-4">
          <SpecFrame
            label="01 // friends & late-night builds"
            marker={<Camera size={16} />}
          >
            <p>
              I got over my stage fright in 2024. I’m grateful for the friends
              who’ve been there for the late-night builds and the hackathons,
              especially ETHGlobal New Delhi.
            </p>
          </SpecFrame>
          <SpecFrame label="02 // kjsce codecell" marker={<Users size={16} />}>
            <p>
              On the core team, I mentored 200+ students in competitive
              programming, development and Web3. I co-led DEVOPIA and HACK 8,
              two national hackathons with 500+ participants and a reach of
              10K+.
            </p>
          </SpecFrame>
          <SpecFrame
            label="03 // apmc fruit & export (fresh@home)"
            marker={<Sprout size={16} />}
          >
            <p>
              At Mumbai’s APMC market, my family trades mangoes and strawberries
              across wholesale, retail and export. I help with procurement and
              track waste and margins. When fruit has a short shelf life,
              trusting the person on the other end of the deal matters.
            </p>
          </SpecFrame>
        </div>
        <Album />
      </div>
    </section>
  );
}
