import { MediaImage } from "@/components/MediaImage";
import { LinkMark } from "./LinkMark";

/** A live site in a browser window. The page inside scrolls as the window crosses the screen. */
export function SiteWindow({ url, name, image }: { url: string; name: string; image: string }) {
  return (
    <a className="site-window" href={url} target="_blank" rel="noreferrer" aria-label={`Visit ${name}`}>
      <span className="site-bar" aria-hidden="true">
        <span>{new URL(url).host}</span>
        <LinkMark />
      </span>
      <span className="site-page">
        <MediaImage pixels={1080} width="1080" height="2025" loading="lazy" decoding="async" src={image} alt="" />
      </span>
    </a>
  );
}
