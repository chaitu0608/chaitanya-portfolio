import { PHOTOS } from "@/data/photos";
import { SectionHeader } from "./SectionHeader";

export function Photos() {
  return (
    <section id="photos" className="log-section px-4 py-16 sm:px-6 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <SectionHeader index="05_photos" path="./memories" title="photos" />
        <p className="mb-10 max-w-xl text-sm leading-relaxed text-zinc-400">A few moments from beyond the screen.</p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-8">
          {PHOTOS.map((photo, index) => (
            <figure key={photo.id} className={`rounded-sm bg-stone-200 p-2 pb-4 text-zinc-800 shadow-xl transition-transform hover:rotate-0 sm:p-3 sm:pb-5 ${index % 2 ? "rotate-2" : "-rotate-2"}`}>
              <div className="aspect-square overflow-hidden bg-zinc-300">
                {photo.type === "video" ? <video src={photo.src} controls preload="none" playsInline className="h-full w-full object-cover" aria-label={photo.title} /> : <img src={photo.src} alt={photo.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />}
              </div>
              <figcaption className="px-1 pt-3 font-mono text-[10px] leading-relaxed sm:text-xs">{photo.description}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
