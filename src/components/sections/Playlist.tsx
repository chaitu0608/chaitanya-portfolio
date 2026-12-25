import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";
import cover from "./cover.svg";
import "./playlist.css";

const IdCard = lazy(() => import("@/components/fabricui/id-card").then(m => ({ default: m.IdCard })));
const page = "https://music.apple.com/in/playlist/chaitu101/pl.u-AkAm81pUx87R2zE";

/** The playlist as a woven pass on its strap, like the ID card in the hero, and Apple's own player beside it. */
export function Playlist() {
  const root = useRef<HTMLElement>(null), player = useRef<HTMLDivElement>(null);
  const nearby = useInView(root, { once: true, margin: "500px" });
  const visible = useInView(player, { amount: .4 });
  const [load, setLoad] = useState(false), [shown, setShown] = useState(false);
  const [flat, setFlat] = useState(typeof WebGL2RenderingContext === "undefined");

  // Apple's page is heavy. It waits until somebody stops here, so scrolling past costs nothing.
  useEffect(() => {
    if (!visible || load) return;
    const timer = window.setTimeout(() => setLoad(true), 350);
    return () => window.clearTimeout(timer);
  }, [visible, load]);

  return (
    <section ref={root} className="playlist" aria-label="The music I love">
      <div className="playlist-pass">
        {flat ? <img src="/music-pass.webp" width="372" height="760" alt="the music i love, chaitu101" loading="lazy" decoding="async" />
          : nearby && (
            <Suspense fallback={null}>
              <IdCard look="music" org="chaitu101" name={"the music\ni love"} photo={cover} scale={1.34} spin zoom={false}
                aria-label="the music i love, chaitu101" onUnavailable={() => setFlat(true)} />
            </Suspense>
          )}
      </div>
      <div ref={player} className="playlist-player" data-shown={shown || undefined}>
        <a href={page} target="_blank" rel="noopener noreferrer">chaitu101 on Apple Music</a>
        {load && <iframe title="chaitu101 on Apple Music" src={page.replace("music.", "embed.music.") + "?theme=dark"}
          onLoad={() => window.setTimeout(() => setShown(true), 2600)} // Apple shows a grey sheet first
          allow="autoplay *; encrypted-media *; clipboard-write"
          sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation" />}
      </div>
    </section>
  );
}
