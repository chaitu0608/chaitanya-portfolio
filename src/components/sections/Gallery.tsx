import { useRef, useState } from "react";
import type { Photo } from "@/data/editorial";

function source(photo: Photo, full: boolean) {
  const url = photo.src!;
  if (!url.includes("res.cloudinary.com")) return url;
  if (photo.type === "video") return full ? url : url.replace("f_auto,", "so_0,").replace(".mp4", ".jpg");
  return url.replace("w_600,", full ? "w_1600," : "w_600,");
}

export function Gallery({ photos, label, limit = 4, insights = false, carousel }: {
  carousel?: { slide: number; setSlide: (value: number) => void };
  photos: Photo[]; label: string; limit?: number; insights?: boolean;
}) {
  const startX = useRef<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const [selected, setSelected] = useState<Photo | null>(null);
  const [expanded, setExpanded] = useState(false);
  const items = photos.filter(photo => photo.src && !failed.includes(photo.src));
  if (!items.length) return null;
  const current = (carousel?.slide ?? 0) % items.length;
  const step = (delta: number) => carousel?.setSlide((current + delta + items.length) % items.length);
  const open = (photo: Photo) => {
    setSelected(photo);
    dialog.current?.showModal();
  };
  const move = (step: number) => {
    const index = items.findIndex(photo => photo.src === selected?.src);
    setSelected(items[(index + step + items.length) % items.length]);
  };
  return (
    <>
      {carousel ? (
        <div className="dark-reel" role="group" aria-roledescription="carousel" aria-label={label}
          onKeyDown={event => {
            if (event.key === "ArrowRight") step(1);
            if (event.key === "ArrowLeft") step(-1);
          }}>
          <button type="button" className="dark-print" onClick={() => open(items[current])}
            onTouchStart={event => { startX.current = event.touches[0].clientX; }}
            onTouchEnd={event => {
              if (startX.current === null) return;
              const dx = event.changedTouches[0].clientX - startX.current;
              if (Math.abs(dx) > 45) step(dx < 0 ? 1 : -1);
              startX.current = null;
            }}>
            <img key={items[current].src} src={source(items[current], false)}
              alt="" loading="lazy" decoding="async" style={{ objectPosition: items[current].position }}
              onError={() => setFailed(old => [...old, items[current].src!])} />
            <span aria-live="polite">{items[current].caption}</span>
          </button>
          {items.length > 1 && (
            <div className="reel-controls">
              <button aria-label="Previous print" onClick={() => step(-1)}>←</button>
              <span>{current + 1} / {items.length}</span>
              <button aria-label="Next print" onClick={() => step(1)}>→</button>
            </div>
          )}
        </div>
      ) : insights ? (
        <button className="bracket-link" onClick={() => open(items[0])}>view insights</button>
      ) : (
        <div className="story-gallery" role="group" aria-label={label}>
          {items.slice(0, expanded ? items.length : limit).map(photo => (
            <button key={photo.src} onClick={() => open(photo)}>
              <img src={source(photo, false)} alt={photo.caption} style={{ objectPosition: photo.position }} loading="lazy" decoding="async"
                onError={() => setFailed(old => [...old, photo.src!])} />
              <span>{photo.type === "video" && "▶ "}{photo.caption}</span>
            </button>
          ))}
        </div>
      )}
      {!carousel && !insights && items.length > limit && (
        <button className="bracket-link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? "show less" : "more photos"}
        </button>
      )}
      <dialog ref={dialog} className="photo-viewer" aria-label={label} onClose={() => setSelected(null)}
        onKeyDown={event => {
          if (event.target instanceof HTMLVideoElement) return;
          if (event.key === "ArrowRight") move(1);
          if (event.key === "ArrowLeft") move(-1);
        }}>
        <button onClick={() => dialog.current?.close()}>close ×</button>
        {selected && <FullPhoto key={selected.src} photo={selected} />}
        <div>
          {items.length > 1 && <button aria-label="Previous photo" onClick={() => move(-1)}>←</button>}
          <span aria-live="polite">{selected?.caption}</span>
          {items.length > 1 && <button aria-label="Next photo" onClick={() => move(1)}>→</button>}
        </div>
      </dialog>
    </>
  );
}

function FullPhoto({ photo }: { photo: Photo }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <p>Media unavailable</p>;
  return photo.type === "video"
    ? <video controls playsInline src={photo.src} onError={() => setFailed(true)} />
    : <img src={source(photo, true)} alt={photo.caption} onError={() => setFailed(true)} />;
}
