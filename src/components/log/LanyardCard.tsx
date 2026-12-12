import { lazy, Suspense, useEffect, useRef, useState } from "react";
import "./LanyardCard.css";

const KernLanyardPass = lazy(() => import("./vendor/KernLanyardPass"));

export function LanyardCard() {
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "200px" });
    if (host.current) observer.observe(host.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="lanyard-pane" ref={host}>
      <div className="lanyard-pane-header"><span>IDENTITY / 01</span><span>PERSONAL PASS</span></div>
      <div className="lanyard-pane-scene" aria-label="Interactive ID card for Chaitanya Dhamdhere">
        {visible && <Suspense fallback={<p className="lanyard-pane-loading">Loading ID card…</p>}>
          <KernLanyardPass
            content={{ attendeeName: "chaitanya dhamdhere", ticketType: "engineer · builder · freelancer · student · business · explorer", ticketNumber: "chaitu0608", eventName: "KJ Somaiya College Of Engineering", eventDate: "", barcodeValue: "chaitu0608", backText: "", strapText: "KJ Somaiya College Of Engineering" }}
            look={{ photo: { src: "/lanyard-portrait.jpg", alt: "Chaitanya Dhamdhere" }, photoFit: "cover", paper: "#111716", ink: "#f1f4f1", accent: "#6ee7b7", strapColor: "#303a37", strapStyle: "flat", foil: false, finish: "matte", sleeve: false }}
            layout={{ size: 270, padding: 40, thickness: 2 }}
            light={{ intensity: 1, rim: true }}
            motion
            style={{ width: "100%", height: "100%" }}
          />
        </Suspense>}
      </div>
      <p className="lanyard-pane-hint">drag · swing · flip</p>
    </div>
  );
}
