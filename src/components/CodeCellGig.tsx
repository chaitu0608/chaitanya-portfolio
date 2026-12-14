import { useCallback, useRef, useState, type CSSProperties } from "react";
import { usePinnedProgress } from "@/lib/scroll/pinned";
import { CODECELL_STUBS, SETLIST, type Stub } from "@/data/codecell";

// CodeCell as a gig: a tour poster for Room 112 and a run of ticket stubs,
// one per memory. The block pins and the stubs slide past as you scroll.

function StubPhoto({ stub }: { stub: Stub }) {
  const [failed, setFailed] = useState(false);
  const src = stub.src ?? `/studio/codecell/${stub.slug}.jpg`;
  if (failed)
    return (
      <div className="stub__empty">
        <span>photo slot</span>
        <code>codecell/{stub.slug}.jpg</code>
      </div>
    );
  return <img src={src} alt={stub.caption} loading="lazy" decoding="async" onError={() => setFailed(true)} />;
}

export function CodeCellGig() {
  const host = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const stubs = CODECELL_STUBS;

  const onFrame = useCallback((prog: number) => {
    const t = track.current;
    if (!t) return;
    const max = Math.max(0, t.scrollWidth - t.parentElement!.clientWidth);
    t.style.transform = `translate3d(${(-prog * max).toFixed(1)}px,0,0)`;
    t.style.setProperty("--skew", ((prog - 0.5) * 2).toFixed(3));
  }, []);
  usePinnedProgress(host, onFrame);

  return (
    <div className="gig" ref={host} style={{ "--count": stubs.length } as CSSProperties}>
      <div className="gig__pin">
        <div className="gig__poster">
          <p className="gig__presents">codecell presents</p>
          <h3>
            Room
            <br />
            <span>112</span>
          </h3>
          <p className="gig__venue">KJ Somaiya College of Engineering · Mumbai</p>
          <ol className="gig__setlist">
            {SETLIST.map((s, i) => (
              <li key={s}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                {s}
              </li>
            ))}
          </ol>
          <p className="gig__foot">
            <span>all ages</span>
            <span>doors: whenever</span>
            <span>no cover</span>
          </p>
        </div>
        <div className="gig__window">
          <div className="gig__track" ref={track}>
            {stubs.map((s, i) => (
              <figure className="stub" key={s.slug} style={{ "--i": i } as CSSProperties}>
                <div className="stub__photo">
                  <StubPhoto stub={s} />
                </div>
                <figcaption>
                  <div className="stub__main">
                    <small>{s.set}</small>
                    <strong>{s.caption}</strong>
                    <span>{s.note}</span>
                  </div>
                  <div className="stub__tear" aria-hidden="true">
                    <b>admit one</b>
                    <span>R-112 · {String(i + 1).padStart(3, "0")}</span>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
