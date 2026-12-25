import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";
import { LinkMark } from "./LinkMark";
import cover from "./cover.svg";
import "./playlist.css";

const Imprint = lazy(() => import("@/components/Imprint").then(m => ({ default: m.Imprint })));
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
        {nearby && <Suspense fallback={null}><Imprint /></Suspense>}
        {flat ? <img src="/music-pass.webp" width="372" height="760" alt="the music i love, chaitu101" loading="lazy" decoding="async" />
          : nearby && (
            <Suspense fallback={null}>
              <IdCard look="music" org="chaitu101" name={"the music\ni love"} photo={cover} scale={1.34} spin zoom={false}
                aria-label="the music i love, chaitu101" onUnavailable={() => setFlat(true)} />
            </Suspense>
          )}
      </div>
      <div ref={player} className="playlist-player">
        <div className="playlist-bar">
          <span>
            <svg aria-hidden="true" viewBox="0 0 34 20" width="34" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M1 9v2m4-6v10m4-8v6m4-12v18m4-15v12m4-8v4m4-9v14m4-11v8m4-5v2" />
            </svg>
            chaitu101
          </span>
          <a href={page} target="_blank" rel="noopener noreferrer" aria-label="Open chaitu101 in Apple Music">Apple Music<LinkMark /></a>
        </div>
        <div className="playlist-embed">
          {!shown && <img src={cover} width="144" height="144" loading="lazy" alt="" />}
          {load && <iframe title="chaitu101 on Apple Music" src={page.replace("music.", "embed.music.") + "?theme=dark"}
            onLoad={() => window.setTimeout(() => setShown(true), 4200)} data-shown={shown || undefined}
            allow="autoplay *; encrypted-media *; clipboard-write"
            sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation" />}
        </div>
      </div>
    </section>
  );
}
