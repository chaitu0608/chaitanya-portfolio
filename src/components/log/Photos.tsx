import { PHOTOS } from "@/data/photos";
import { SectionLabel } from "../site/shared";
export function Photos() {
  return (
    <section id="photos">
      <SectionLabel>07 / Photos</SectionLabel>
      <div className="photos">
        {PHOTOS.map((photo) => (
          <figure key={photo.id}>
            <img loading="lazy" alt={photo.title} src={photo.src} />
            <figcaption>{photo.description}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
