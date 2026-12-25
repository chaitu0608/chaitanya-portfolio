import { MediaImage } from "@/components/MediaImage";
import { imageUrl } from "@/lib/imageUrl";
import { Turn } from "./Turn";
import { LinkMark } from "@/components/sections/LinkMark";
import { Fragment, useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import type { Photo } from "@/data/editorial";
import "./gallery.css";

function source(photo: Photo, full: boolean) {
  const url = photo.src!;
  if (!url.includes("res.cloudinary.com")) return url;
  if (photo.type === "video") return full ? url : url.replace("f_auto,", "so_0,").replace(".mp4", ".jpg");
  return url.replace("w_600,", full ? "w_1600," : "w_600,");
}

/** Shape on the page. A turned photo is stored on its side. */
const shape = (photo: Photo) => photo.ratio ?? 4 / 3;
/** Ask for prints at the size this screen shows them, up to double density. */
const printHeight = (innerWidth < 960 ? 280 : 460) * Math.min(2, Math.max(1, devicePixelRatio));
const printPixels = (photo: Photo) => Math.ceil(printHeight * (photo.landscape ? 1 : shape(photo)) / 80) * 80;

function Trail() {
  const curve = "M0 25 C130 68 242 -8 387 27 S616 53 576 18 C542 -10 498 49 625 33 S850 5 1000 38";
  return (
    <svg className="journal-trail" aria-hidden="true" viewBox="0 0 1000 60" fill="none" preserveAspectRatio="none">
      <path d={curve} stroke="currentColor" strokeOpacity=".32" strokeDasharray="3 7" />
      <path className="trail-lead" d={curve} stroke="currentColor" pathLength="1" strokeLinecap="round" />
      <path className="trail-spark" d={curve} stroke="#ffe9c2" pathLength="1" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

/** Splits the photos into rows of the given lengths. */
function inRows(photos: Photo[], lengths: number[]) {
  let from = 0;
  return lengths.map(length => photos.slice(from, from += length)).filter(row => row.length);
}

export function Gallery({ photos, label, limit = 4, insights = false, prints = false, rows = [photos.length] }: {
  prints?: boolean;
  /** How many prints share each row on wide screens. Phones get one long rail. */
  rows?: number[];
  photos: Photo[]; label: string; limit?: number; insights?: boolean;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number }>(undefined);
  const [failed, setFailed] = useState<string[]>([]);
  const [selected, setSelected] = useState<Photo | null>(null);
  const [showModel, setShowModel] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [overflow, setOverflow] = useState(false);
  const works = (photo: Photo) => photo.src && !failed.includes(photo.src);
  const items = photos.filter(works);
  const index = items.findIndex(photo => photo.src === selected?.src);

  useEffect(() => {
    const row = rail.current;
    if (!row || !prints) return;
    const observer = new ResizeObserver(() => setOverflow(row.scrollWidth > row.clientWidth + 2));
    observer.observe(row);
    return () => observer.disconnect();
  }, [prints, items.length]);

  useEffect(() => {
    if (index < 0) return;
    // Wait for the close button to mount so native dialog focus lands on it.
    if (!dialog.current?.open) dialog.current?.showModal();
    strip.current?.children[index]?.scrollIntoView({ inline: "center", block: "nearest" });
    // Have the next photo ready before it's asked for.
    const next = items[(index + 1) % items.length];
    if (next.type !== "video") new Image().src = imageUrl(source(next, true), 1600);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  if (!items.length) return null;

  const advance = (direction: number) => {
    const row = rail.current;
    if (!row) return;
    const limit = row.scrollWidth - row.clientWidth;
    const all = Array.from(row.querySelectorAll<HTMLElement>(".print"));
    const stops = all.map(print => print.offsetLeft - all[0].offsetLeft);
    const offset = row.scrollLeft;
    const left = direction > 0
      ? (offset >= limit - 2 ? 0 : stops.find(x => x > offset + 2) ?? limit)
      : (offset <= 2 ? limit : stops.reverse().find(x => x < offset - 2) ?? 0);
    row.scrollTo({ left });
  };
  const open = (photo: Photo, model = false) => {
    setShowModel(model);
    setSelected(photo);
  };
  const show = (next: number) => {
    setShowModel(false);
    setSelected(items[(next + items.length) % items.length]);
  };
  const lift = (event: PointerEvent) => {
    const from = touch.current;
    touch.current = undefined;
    if (!from || items.length < 2) return;
    const dx = event.clientX - from.x;
    if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(event.clientY - from.y)) show(index + (dx < 0 ? 1 : -1));
  };
  const [title, date] = (selected?.caption ?? "").split(" · ");

  return (
    <>
      {prints ? (
        <div className="prints" role="group" aria-label={label}>
          {overflow && (
            <div className="prints-nav">
              <span>{items.length} photos</span>
              <button type="button" aria-label="Previous print" onClick={() => advance(-1)}><LinkMark direction="left" /></button>
              <button type="button" aria-label="Next print" onClick={() => advance(1)}><LinkMark direction="right" /></button>
            </div>
          )}
          <div className="print-rail" ref={rail}>
            {inRows(photos, rows).map((row, i) => (
              <Fragment key={row[0].src}>
                {i > 0 && <Trail />}
                <div className="print-row">
                  {row.filter(works).map(photo => (
                    <Print key={photo.src} photo={photo} open={open}
                      onError={() => setFailed(old => [...old, photo.src!])} />
                  ))}
                </div>
              </Fragment>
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
      <dialog ref={dialog} className="viewer" aria-label={label} onClose={() => setSelected(null)}
        onKeyDown={event => {
          if (event.target instanceof HTMLVideoElement || items.length < 2) return;
          if (event.key === "ArrowRight") show(index + 1);
          if (event.key === "ArrowLeft") show(index - 1);
        }}>
        {selected && (
          <>
            <header>
              <div className="viewer-title" aria-live="polite">{title}{showModel && " miniature"}{date && <small>{date}</small>}</div>
              {items.length > 1 && <span>{index + 1} / {items.length}</span>}
              <button type="button" className="viewer-close" aria-label="Close" onClick={() => dialog.current?.close()}>
                <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16" /></svg>
              </button>
            </header>
            <div className="viewer-stage"
              onPointerDown={event => { if (event.pointerType === "touch" && event.isPrimary) touch.current = { x: event.clientX, y: event.clientY }; }}
              onPointerUp={lift} onPointerCancel={() => { touch.current = undefined; }}>
              <FullPhoto key={`${selected.src}${showModel}`}
                photo={showModel ? { ...selected, src: selected.miniature, landscape: false, caption: `${selected.caption} miniature` } : selected} />
              {items.length > 1 && (
                <>
                  <button type="button" className="viewer-turn" aria-label="Previous photo" onClick={() => show(index - 1)}><LinkMark direction="left" /></button>
                  <button type="button" className="viewer-turn" aria-label="Next photo" onClick={() => show(index + 1)}><LinkMark direction="right" /></button>
                </>
              )}
            </div>
            {prints && items.length > 2 && (
              <div className="viewer-strip" ref={strip}>
                {items.map((photo, i) => (
                  <button key={photo.src} type="button" aria-label={`Show ${photo.caption}`} aria-current={i === index} onClick={() => show(i)}>
                    <MediaImage pixels={printPixels(photo)} src={source(photo, false)} alt="" decoding="async" className={photo.landscape ? "turned" : undefined} />
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </dialog>
    </>
  );
}

function Print({ photo, open, onError }: {
  photo: Photo; open: (photo: Photo, model: boolean) => void; onError: () => void;
}) {
  const print = useRef<HTMLDivElement>(null);
  const [nearby, setNearby] = useState(() => innerWidth >= 960);
  useEffect(() => {
    if (nearby) return;
    // Native lazy loading can fetch the entire horizontal rail. Keep one swipe ready.
    const node = print.current!;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setNearby(true);
    }, { root: node.closest(".print-rail"), rootMargin: "0px 45%" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [nearby]);
  const [flipped, setFlipped] = useState(false);
  const [missing, setMissing] = useState(false);
  const miniature = missing ? undefined : photo.miniature;
  const front = flipped ? miniature : source(photo, false);
  const back = flipped ? source(photo, false) : miniature;
  const [caption, date] = photo.caption.split(" · ");
  return (
    <div ref={print} className="print" data-flipped={flipped} style={{ "--ratio": shape(photo) } as CSSProperties}>
      <button type="button" className="print-face" aria-label={`Enlarge ${photo.caption}`} onClick={() => open(photo, flipped)}
        onKeyDown={event => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          const faces = Array.from(event.currentTarget.closest(".print-rail")!.querySelectorAll<HTMLElement>(".print-face"));
          faces[faces.indexOf(event.currentTarget) + (event.key === "ArrowRight" ? 1 : -1)]?.focus();
        }}>
        <span>
          {nearby && <MediaImage key={front} pixels={flipped ? 640 : printPixels(photo)} src={front} alt="" loading="lazy" decoding="async"
            className={photo.landscape && !flipped ? "turned" : undefined}
            style={{ objectPosition: photo.position }}
            onError={() => {
              if (!flipped) return onError();
              setFlipped(false);
              setMissing(true);
            }} />}
        </span>
      </button>
      <div className="print-caption">
        <p>{photo.type === "video" && "▶ "}{caption}{date && <small>{date}</small>}</p>
        {back && <button type="button" className="print-swap" onClick={() => setFlipped(value => !value)}
          aria-label={`${flipped ? "Show photo" : "Show miniature"} — ${photo.caption}`} title={flipped ? "Show photo" : "Show miniature"}>
          {flipped
            ? <MediaImage pixels={printPixels(photo)} src={back} alt="" width="92" height="69" loading="lazy" decoding="async" />
            : nearby && <Turn name={back.replace(/^.*still-|\.webp$/g, "")} onError={() => setMissing(true)} />}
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
    : <MediaImage pixels={1600} draggable={false} className={photo.landscape ? "turned" : undefined} src={source(photo, true)} alt={photo.caption} onError={() => setFailed(true)} />;
}
