import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Briefcase,
  FolderGit2,
  Github,
  Home,
  Keyboard,
  Leaf,
  Mail,
  User,
  Wrench,
} from "lucide-react";
import { Dialog } from "@/components/fabricui/dialog";
import { Button } from "@/components/fabricui/button";
import { scrollToTarget } from "@/lib/scroll/scroll";
import { RESUME_PATH } from "@/data/links";

// A small dock pinned to the bottom of the page: jump between chapters,
// see where you are, and reach the shortcuts sheet. Every jump has a key.

const STOPS = [
  { id: "hero", label: "Home", key: "1", Icon: Home },
  { id: "about", label: "About", key: "2", Icon: User },
  { id: "experience", label: "Experience", key: "3", Icon: Briefcase },
  { id: "projects", label: "Projects", key: "4", Icon: FolderGit2 },
  { id: "skills", label: "Skills", key: "5", Icon: Wrench },
  { id: "beyond", label: "Beyond", key: "6", Icon: Leaf },
  { id: "contact", label: "Contact", key: "7", Icon: Mail },
] as const;

const SHORTCUTS: { keys: string[][]; text: string }[] = [
  { keys: [["1"], ["7"]], text: "Jump to a chapter (1 to 7)" },
  { keys: [["j"], ["k"]], text: "Next / previous chapter" },
  { keys: [["⌘", "K"]], text: "Command menu" },
  { keys: [["?"]], text: "This sheet" },
  { keys: [["Esc"]], text: "Close the ID card or the computer" },
  { keys: [["a"], ["z"]], text: "Type on the desk keyboard (hero)" },
];

const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

const go = (id: string) =>
  id === "hero" ? scrollToTarget(0) : scrollToTarget(`#${id}`);

/** Real time to interactive for this visit, from the Navigation Timing API. */
function useLoadTime() {
  const [ms, setMs] = useState<number | null>(null);
  useEffect(() => {
    const read = () => {
      const nav = performance.getEntriesByType("navigation")[0] as
        PerformanceNavigationTiming | undefined;
      if (nav && nav.domInteractive > 0) setMs(Math.round(nav.domInteractive));
    };
    if (document.readyState === "complete") read();
    else addEventListener("load", read, { once: true });
  }, []);
  return ms;
}

export function DevDock({ active }: { active: string | null }) {
  const [sheet, setSheet] = useState(false);
  const loaded = useLoadTime();
  const current = active ?? "hero";

  useEffect(() => {
    const order = STOPS.map((s) => s.id) as string[];
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      if (
        document.querySelector(
          ".workstation[data-mode='computer'], [role='dialog'][data-state='open']",
        )
      )
        return;
      const stop = STOPS.find((s) => s.key === e.key);
      if (stop) {
        e.preventDefault();
        go(stop.id);
      } else if (e.key === "j" || e.key === "k") {
        const i = Math.max(0, order.indexOf(current));
        const next =
          order[
            Math.min(
              order.length - 1,
              Math.max(0, i + (e.key === "j" ? 1 : -1)),
            )
          ];
        go(next);
      } else if (e.key === "?") {
        setSheet(true);
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [current]);

  return (
    <nav className="dock" aria-label="Chapters">
      <ol className="dock__stops">
        {STOPS.map(({ id, label, key, Icon }) => (
          <li key={id}>
            <button
              type="button"
              className="dock__stop"
              aria-label={label}
              aria-current={current === id ? "location" : undefined}
              data-tip={label}
              data-keys={key}
              onClick={() => go(id)}
            >
              <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
      <span className="dock__rule" aria-hidden="true" />
      <a
        className="dock__stop"
        href="https://github.com/chaitu0608"
        target="_blank"
        rel="noreferrer"
        aria-label="GitHub"
        data-tip="github.com/chaitu0608"
      >
        <Github size={15} strokeWidth={1.75} aria-hidden="true" />
      </a>
      <a
        className="dock__stop dock__stop--text"
        href={RESUME_PATH}
        aria-label="Résumé (PDF)"
        data-tip="Résumé · PDF"
      >
        cv
      </a>
      <button
        type="button"
        className="dock__stop"
        aria-label="Keyboard shortcuts"
        aria-haspopup="dialog"
        data-tip="Shortcuts"
        data-keys="?"
        onClick={() => setSheet(true)}
      >
        <Keyboard size={15} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {createPortal(
        // Fabric's dialog centres in its positioned parent; give it the viewport.
        <div className="fui sheet-host">
          <Dialog
            title="Keyboard shortcuts"
            open={sheet}
            onOpenChange={setSheet}
            trigger={<span hidden />}
          >
            <Button
              variant="ghost"
              data-close="cancel"
              aria-label="Close shortcuts"
            >
              ×
            </Button>
            <dl className="shortcuts">
              {SHORTCUTS.map(({ keys, text }) => (
                <div key={text}>
                  <dt>
                    {keys.map((combo, i) => (
                      <span key={i}>
                        {i > 0 && <span className="shortcuts__or">/</span>}
                        {combo.map((k) => (
                          <kbd key={k}>{k}</kbd>
                        ))}
                      </span>
                    ))}
                  </dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
          </Dialog>
        </div>,
        document.body,
      )}
      {loaded !== null && (
        <span
          className="dock__meta"
          data-tip="Time to interactive, measured on this visit"
          aria-label={`Loaded in ${loaded} milliseconds`}
        >
          {loaded}ms
        </span>
      )}
    </nav>
  );
}
