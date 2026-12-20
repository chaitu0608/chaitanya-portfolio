import { MediaImage } from "@/components/MediaImage";
import { LinkMark } from "@/components/sections/LinkMark";
import { useEffect, useRef, useState } from "react";
import type { Photo } from "@/data/editorial";

function source(photo: Photo, full: boolean) {
  const url = photo.src!;
  if (!url.includes("res.cloudinary.com")) return url;
  if (photo.type === "video") return full ? url : url.replace("f_auto,", "so_0,").replace(".mp4", ".jpg");
  return url.replace("w_600,", full ? "w_1600," : "w_600,");
}

export function Gallery({ photos, label, limit = 4, insights = false, prints = false }: {
  prints?: boolean;
  photos: Photo[]; label: string; limit?: number; insights?: boolean;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const [selected, setSelected] = useState<Photo | null>(null);
  const [showModel, setShowModel] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const items = photos.filter(photo => photo.src && !failed.includes(photo.src));
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const row = rail.current;
    if (!row || !prints) return;
    const observer = new ResizeObserver(() => setOverflow(row.scrollWidth > row.clientWidth + 2));
    observer.observe(row);
    for (const print of row.children) observer.observe(print);
    return () => observer.disconnect();
  }, [prints, items.length]);
  if (!items.length) return null;
  const advance = (direction: number) => {
    const row = rail.current;
    if (!row) return;
    const limit = row.scrollWidth - row.clientWidth;
    const first = (row.firstElementChild as HTMLElement).offsetLeft;
    const stops = Array.from(row.children, child => (child as HTMLElement).offsetLeft - first);
    const forward = direction > 0;
    const offset = row.scrollLeft;
    const left = forward
      ? (offset >= limit - 2 ? 0 : stops.find(x => x > offset + 2) ?? limit)
      : (offset <= 2 ? limit : stops.reverse().find(x => x < offset - 2) ?? 0);
    row.scrollTo({ left });
  };
  const open = (photo: Photo, model = false) => {
    setShowModel(model);
    setSelected(photo);
    dialog.current?.showModal();
  };
  const move = (step: number) => {
    const index = items.findIndex(photo => photo.src === selected?.src);
    const next = (index + step + items.length) % items.length;
    setShowModel(false);
    setSelected(items[next]);
    rail.current?.children[next]?.scrollIntoView({ inline: "nearest", block: "nearest" });
  };
  return (
    <>
      {prints ? (
        <div className="album" role="group" aria-label={label}>
          <div className="album-nav">
            <span>{items.length} prints</span>
            {overflow && (
              <>
                <button type="button" aria-label="Previous print" onClick={() => advance(-1)}><LinkMark direction="left" /></button>
                <button type="button" aria-label="Next print" onClick={() => advance(1)}><LinkMark direction="right" /></button>
              </>
            )}
          </div>
          <div className="print-rail" ref={rail}>
            {items.map(photo => (
              <JournalPrint key={photo.src} photo={photo} open={open}
                onError={() => setFailed(old => [...old, photo.src!])} />
            ))}
          </div>
        </div>
      ) : insights ? (
        <button className="bracket-link" onClick={() => open(items[0])}>view insights</button>
      ) : (
        <div className="story-gallery" role="group" aria-label={label}>
          {items.slice(0, expanded ? items.length : limit).map(photo => (
            <button key={photo.src} onClick={() => open(photo)}>
              <MediaImage pixels={600} width="320" height="240" src={source(photo, false)} alt={photo.caption} style={{ objectPosition: photo.position }} loading="lazy" decoding="async"
                onError={() => setFailed(old => [...old, photo.src!])} />
              <span>{photo.type === "video" && "▶ "}{photo.caption}</span>
            </button>
          ))}
        </div>
      )}
      {!prints && !insights && items.length > limit && (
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
        {selected && <FullPhoto key={selected.src} photo={showModel ? { ...selected, src: selected.miniature, landscape: false, caption: selected.caption + " miniature" } : selected} />}
        <div>
          {items.length > 1 && <button aria-label="Previous photo" onClick={() => move(-1)}><LinkMark direction="left" /></button>}
          <span aria-live="polite">{selected?.caption}</span>
          {items.length > 1 && <button aria-label="Next photo" onClick={() => move(1)}><LinkMark direction="right" /></button>}
        </div>
      </dialog>
    </>
  );
}

function JournalPrint({ photo, open, onError }: {
  photo: Photo; open: (photo: Photo, model: boolean) => void; onError: () => void;
}) {
  const [flipped, setFlipped] = useState(false);
  const [ratio, setRatio] = useState(photo.ratio ?? 4 / 3);
  const [missing, setMissing] = useState(false);
  const miniature = missing ? undefined : photo.miniature;
  const front = flipped ? miniature : source(photo, false);
  const back = flipped ? source(photo, false) : miniature;
  const [caption, date] = photo.caption.split(" · ");
  return (
    <div className="dark-print" data-flipped={flipped} style={{ flexShrink: ratio, width: `calc(var(--print-height) * ${ratio} + 22px)` }}>
      <button type="button" className="print-face"
        onKeyDown={event => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          const print = event.currentTarget.parentElement;
          const neighbor = event.key === "ArrowRight" ? print?.nextElementSibling : print?.previousElementSibling;
          neighbor?.querySelector<HTMLButtonElement>(".print-face")?.focus();
        }} aria-label={`Enlarge ${photo.caption}`}
        onClick={() => open(photo, flipped)}>
        <MediaImage pixels={flipped ? 640 : 720} width={Math.round(300 * ratio)} height="300" key={front} src={front} alt="" loading="lazy" decoding="async"
          className={photo.landscape && !flipped ? "turned-print" : undefined}
          style={{ aspectRatio: ratio }}
          onLoad={({ currentTarget: image }) => {
            if (!flipped) setRatio(photo.landscape ? image.naturalHeight / image.naturalWidth : image.naturalWidth / image.naturalHeight);
          }}
          onError={() => {
            if (!flipped) return onError();
            setFlipped(false);
            setMissing(true);
          }} />
      </button>
      <div className="print-caption">
        <span>{photo.type === "video" && "▶ "}{caption}{date && <small>{date}</small>}</span>
        {back && <button type="button" className="print-swap" onClick={() => setFlipped(value => !value)}
          aria-label={`${flipped ? "Show photo" : "Show miniature"} — ${photo.caption}`} title={flipped ? "Show photo" : "Show miniature"}>
          <MediaImage pixels={192} src={back} onError={() => { if (!flipped) setMissing(true); }} alt="" width="92" height="69" loading="lazy" decoding="async" />
          <svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 8a7 7 0 0 1 13-2l1 2m-4-1 4 1 1-4M17 12a7 7 0 0 1-13 2l-1-2m4 1-4-1-1 4" />
          </svg>
        </button>}
      </div>
    </div>
  );
}

function FullPhoto({ photo }: { photo: Photo }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <p>Media unavailable</p>;
  return photo.type === "video"
    ? <video controls playsInline src={photo.src} onError={() => setFailed(true)} />
    : <MediaImage pixels={1600} width={Math.round(900 * (photo.ratio ?? 4 / 3))} height="900" className={photo.landscape ? "turned-full" : undefined} src={source(photo, true)} alt={photo.caption} onError={() => setFailed(true)} />;
}
