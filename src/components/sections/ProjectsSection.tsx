import { MediaImage } from "@/components/MediaImage";
import { LinkMark } from "@/components/sections/LinkMark";
import { swarmAllowed } from "@/lib/graphics";
import { replaySwarm } from "@/lib/swarm";
import { headings } from "@/data/editorial";
import { ChapterHeading, Reveal } from "@/components/sections/Sketch";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Button } from "@/components/fabricui/button";
import { useInView } from "motion/react";
import { Dialog } from "@/components/fabricui/dialog";
import {
  categories,
  type Category,
  type PortfolioProject as Project,
  contactInfo,
  featuredProjects,
  archiveProjects,
  projectFolders,
  type ProjectFolder,
  githubOgPreview,
} from "@/data/portfolio";


// A featured screenshot is up to 640px wide on a computer and fills the screen on a phone.
const screenPixels = Math.min(1280, Math.ceil((innerWidth < 800 ? innerWidth : 640) * Math.min(2, Math.max(1, devicePixelRatio)) / 160) * 160);

function Preview({ project, nearby = true }: { project: Project; nearby?: boolean }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [owner, repo] = project.githubUrl?.split("/").slice(3) ?? [];
  const src =
    project.thumbnail || (owner && repo && githubOgPreview(owner, repo));
  return (
    <div className="preview" data-loaded={loaded}>
      {nearby && src && !failed && !loaded && (
        <span className="preview-shimmer" aria-hidden="true" />
      )}
      {!nearby && !loaded ? null : src && !failed ? (
        <MediaImage
          pixels={project.group === "featured" ? screenPixels : 480}
          src={src}
          width={project.id === "tutelage" ? 1024 : 960}
          height={project.id === "tutelage" ? 1536 : 600}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          alt={project.title + " preview"}
          onError={() => setFailed(true)}
        />
      ) : (
        project.title.slice(0, 2).toUpperCase()
      )}
    </div>
  );
}

function Links({ project }: { project: Project }) {
  return (
    <>
      {project.pullRequest && (
        <a className="bracket-link" href={project.pullRequest} target="_blank" rel="noreferrer">
          PR #{project.pullRequest.split("/").pop()}<LinkMark />
        </a>
      )}
      {project.liveUrl && (
        <a className="bracket-link" href={project.liveUrl} target="_blank" rel="noreferrer">
          Live<LinkMark />
        </a>
      )}
      {project.githubUrl && (
        <a className="bracket-link" href={project.githubUrl} target="_blank" rel="noreferrer">
          Code<LinkMark />
        </a>
      )}
    </>
  );
}

const geminiSources = [
  "googleapis/js-genai", "google-gemini/genai-processors",
  "gemini-cli-extensions/conductor", "gemini-cli-extensions/workspace",
];

const layers = {
  brains: ["googleapis/js-genai", "genkit-ai/genkit", "google-gemini/genai-processors"],
  memory: ["gemini-cli-extensions/conductor", "mem0ai/mem0", "google/langextract"],
  eyes: ["microsoft/markitdown", "unclecode/crawl4ai", "google/magika"],
  faces: ["google/A2UI", "google/adk-web", "a2aproject/a2a-inspector"],
  hands: ["github/github-mcp-server", "GoogleCloudPlatform/cloud-run-mcp", "googleapis/gcloud-mcp", "gemini-cli-extensions/workspace"],
  guards: ["promptfoo/promptfoo", "langfuse/langfuse", "google/gvisor", "gitleaks/gitleaks"],
};

function Sources({ id }: { id: string }) {
  if (id === "gemini-tooling") return (
    <div className="pj-sources">
      {geminiSources.map(source => {
        const name = source.split("/")[1];
        return (
          <div key={source}>
            <strong>{name}</strong>
            <a href={`https://github.com/chaitu0608/${name}/blob/main/CHANGES-FROM-UPSTREAM.md`} target="_blank" rel="noreferrer">my changes<LinkMark /></a>
            <a href={`https://github.com/${source}`} target="_blank" rel="noreferrer">upstream<LinkMark /></a>
          </div>
        );
      })}
    </div>
  );
  if (id !== "agent-stack") return null;
  return (
    <div className="pj-sources">
      <div>
        <strong>my work</strong>
        <a href="https://github.com/chaitu0608/agent-stack-tools" target="_blank" rel="noreferrer">Scripts<LinkMark /></a>
        <a href="https://github.com/chaitu0608/agent-stack-workbench" target="_blank" rel="noreferrer">workbench<LinkMark /></a>
      </div>
      <h3>upstream projects</h3>
      {Object.entries(layers).map(([layer, repos]) => (
        <div key={layer}>
          <strong>{layer}</strong>
          {repos.map(repo => (
            <a key={repo} href={`https://github.com/${repo}`} target="_blank" rel="noreferrer">{repo.split("/")[1]}<LinkMark /></a>
          ))}
        </div>
      ))}
    </div>
  );
}

function SourceLinks({ project }: { project: Project }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog
      title={project.title}
      onOpenChange={setOpen}
      trigger={
        <button type="button" className="bracket-link">
          {project.id === "gemini-tooling" ? "Changes" : "Sources"}
        </button>
      }
    >
      <Button variant="ghost" data-close="cancel" aria-label="Close source links">
        ×
      </Button>
      {open && (
        <div className="case-body" tabIndex={0}>
          <Sources id={project.id} />
        </div>
      )}
    </Dialog>
  );
}

function TechnicalNotes({ project }: { project: Project }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const notes = project.walkthrough;
  if (!notes) return null;
  const heading = project.id + "-architecture";
  return (
    <>
      <button type="button" className="notes-trigger" aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}>
        How it works<LinkMark direction="right" />
      </button>
      <dialog ref={dialog} className="technical-notes" aria-labelledby={heading}
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <article>
          <header>
            <span>Engineering notes</span>
            <button type="button" aria-label="Close engineering notes" onClick={() => dialog.current?.close()}>Close ×</button>
          </header>
          <h3 id={heading}>{project.title}</h3>
          <ol className="system-flow" aria-label="How data moves through the project">
            {notes.flow.map((step, index) => (
              <li key={step}><span aria-hidden="true">0{index + 1}</span>{step}</li>
            ))}
          </ol>
          <h4>Design decision</h4>
          <p>{notes.decision}</p>
          <h4>In practice</h4>
          <p>{notes.example}</p>
          <div className="notes-stack">{project.tech.join(" · ")}</div>
        </article>
      </dialog>
    </>
  );
}

function FeaturedWork({ items }: { items: Project[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    const root = track.current!;
    const stage = root.querySelector("ol")!;
    let frame = 0;
    let visible = false;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const indicator = root.querySelector<HTMLElement>(".pj-progress i")!;
    let inset = 76;
    let distance = 0;
    let previous = -1;
    let showProgress = false;
    let reading = false;
    function measure() {
      const height = stage.offsetHeight;
      const room = window.innerHeight - height;
      const canPin = !reduced.matches && items.length > 1 && room >= 76;
      distance = canPin ? root.offsetHeight - height : 0;
      showProgress = indicator.offsetWidth > 0;
      previous = -1;
      inset = Math.max(76, Math.round((room + 76) / 2));
      root.style.setProperty("--stage-top", inset + "px");
      setPinned(canPin);
      queue();
    }
    function update() {
      frame = 0;
      if (distance <= 0 || reading || reduced.matches) return;
      const progress = Math.max(0, Math.min(1, (inset - root.getBoundingClientRect().top) / distance));
      const next = Math.min(items.length - 1, Math.floor(progress * items.length));
      if (showProgress) indicator.style.transform = `scaleX(${progress})`;
      if (previous !== next) {
        previous = next;
        setActive(next);
      }
    }
    function queue() {
      if (visible && distance > 0 && !reading && !frame) frame = requestAnimationFrame(update);
    }
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      queue();
    }, { rootMargin: "240px" });
    intersection.observe(root);
    function onDialogToggle() {
      reading = !!root.querySelector(".technical-notes[open]");
      if (!reading) queue();
    }
    root.addEventListener("toggle", onDialogToggle, true);
    root.addEventListener("close", onDialogToggle, true);
    const resize = new ResizeObserver(measure);
    reduced.addEventListener("change", measure);
    resize.observe(stage);
    resize.observe(root);
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      reduced.removeEventListener("change", measure);
      root.removeEventListener("toggle", onDialogToggle, true);
      root.removeEventListener("close", onDialogToggle, true);
      intersection.disconnect();
      resize.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", measure);
    };
  }, [items.length]);

  // On narrow screens move only the horizontal index, never the page.
  useEffect(() => {
    const selector = track.current?.querySelector<HTMLElement>(".pj-selector");
    const selected = selector?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!selector || !selected || selector.scrollWidth <= selector.clientWidth) return;
    selector.scrollLeft = selected.offsetLeft - (selector.clientWidth - selected.offsetWidth) / 2;
  }, [active]);

  return (
    <div ref={track} className="pj-track" data-pinned={pinned}>
    <ol className="pj-journey" aria-label="Featured work">
      <li className="pj-selector">
        <span aria-hidden="true" className="pj-progress"><i /></span>
        {items.map((project, index) => (
          <button key={project.id} type="button" aria-pressed={index === active}
            onClick={() => {
              const root = track.current!;
              if (pinned) {
                const distance = root.offsetHeight - root.querySelector("ol")!.offsetHeight;
                window.scrollBy({ top: root.getBoundingClientRect().top - parseFloat(root.style.getPropertyValue("--stage-top")) + distance * (index + 0.5) / items.length, behavior: "instant" });
              }
              setActive(index);
            }}>
            <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            {project.title}
          </button>
        ))}
      </li>
      {items.map((project, index) => {
        const href = project.liveUrl ?? project.pullRequest ?? project.githubUrl;
        // The slides overlap, so browser lazy loading alone would fetch them all.
        const preview = <Preview project={project} nearby={Math.abs(active - index) <= 1} />;
        return (
          <li key={project.id} inert={index !== active} data-active={index === active}>
            <div className="pj-stage">
              <div className="pj-story">
                <div className="pj-caption">
                  <small>{String(index + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}</small>
                  <span>{project.event ?? project.field}</span>
                </div>
                <h4>{project.title}</h4>
                <p>{project.story}</p>
                <ul className="pj-stack" aria-label="Built with">
                  {project.tech.slice(0, 4).map(tool => <li key={tool}>{tool}</li>)}
                </ul>
                <div className="pj-links">
                  <TechnicalNotes project={project} />
                  <Links project={project} />
                </div>
              </div>
              {href ? (
                <a className="pj-screen" data-frame={project.id === "tutelage" ? "phone" : undefined} href={href} target="_blank" rel="noreferrer" aria-label={`Open ${project.title} ${project.liveUrl ? "demo" : project.pullRequest ? "pull request" : "repository"}`}>
                  {preview}
                </a>
              ) : <div className="pj-screen" data-frame={project.id === "tutelage" ? "phone" : undefined}>{preview}</div>}
            </div>
          </li>
        );
      })}
    </ol>
    {pinned && <div aria-hidden="true" style={{ height: `${items.length * 29}svh` }} />}
    </div>
  );
}

function ProjectList({ items }: { items: Project[] }) {
  return (
    <ol className="pj-others">
      {items.map(project => (
        <li key={project.id} className="pj-card">
          <div className="pj-thumb"><Preview project={project} /></div>
          <div className="pj-main">
            <h4>{project.title}</h4>
            {project.event && <span className="pj-event">{project.event}</span>}
            <p>{project.summary ?? project.subtitle}</p>
            {project.id === "swarmui" && (
              <small>Swarm cursor engine by <a className="underline" href="https://github.com/DhvanilPatel/swarm-cursors" target="_blank" rel="noreferrer">Dhvanil Patel</a></small>
            )}
          </div>
          <div className="pj-links">
            <Links project={project} />
            {(project.id === "gemini-tooling" || project.id === "agent-stack") && (
              <SourceLinks project={project} />
            )}
            {project.id === "swarmui" && swarmAllowed && (
              <button type="button" className="bracket-link" onClick={replaySwarm}>
                Watch it rebuild this page<LinkMark direction="up" />
              </button>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

const Folder = lazy(() => import("@/components/fabricui/folder").then(m => ({ default: m.Folder })));

function ProjectFiles() {
  const folders = useRef<HTMLDivElement>(null);
  const nearby = useInView(folders, { once: true, margin: "700px" });
  const [active, setActive] = useState<ProjectFolder | null>(null);
  return (
    <>
      <div ref={folders} className="pj-folders">
        {projectFolders.map(name => {
          const count = archiveProjects.filter(p => p.group === name).length;
          const open = active === name;
          return (
            <div key={name} className="pj-file">
              <div className="folder-slot">
                <Suspense fallback={null}>
                  {nearby && (
                    <Folder
                      label={name + ", " + count + " projects"}
                      files={Math.min(4, count)}
                      aria-controls="project-files"
                      open={open}
                      onOpenChange={value => setActive(value ? name : null)}
                    />
                  )}
                </Suspense>
              </div>
              <button
                type="button"
                aria-controls="project-files"
                aria-expanded={open}
                onClick={() => setActive(open ? null : name)}
              >
                {name} <span>{count}</span>
              </button>
            </div>
          );
        })}
      </div>
      <div id="project-files" aria-live="polite">
        {active && <ProjectList items={archiveProjects.filter(p => p.group === active)} />}
      </div>
    </>
  );
}

export function ProjectsSection() {
  const [filter, setFilter] = useState<Category>("all");
  const matches = (p: Project) => filter === "all" || p.categories.includes(filter);
  const featured = featuredProjects.filter(matches);
  const others = archiveProjects.filter(matches);
  return (
    <section id="projects" className="chapter mx-auto max-w-6xl">
      <ChapterHeading title={headings.projects} index={2} />
      <div id={featured.length ? undefined : "featured"} className="pj-filters" role="group" aria-label="Filter projects">
        {categories.map(category => (
          <button
            key={category}
            type="button"
            aria-pressed={category === filter}
            onClick={event => {
              setFilter(category);
              event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
            }}
          >
            {category}
          </button>
        ))}
      </div>
      <span className="sr-only" role="status">{featured.length + others.length} matching projects</span>
      {featured.length > 0 && (
        <div className="pj-group" id="featured">
          <div className="featured-heading">
            <h3><Reveal text="featured work" /></h3>
            {others.length > 0 && <a href="#archive">Skip to archive<LinkMark direction="down" /></a>}
          </div>
          <FeaturedWork key={filter} items={featured} />
        </div>
      )}
      {others.length > 0 && (
        <div className="pj-group" id="archive" tabIndex={-1}>
          <h3><Reveal text="project archive" /> <span>{others.length}</span></h3>
          {filter === "all" ? <ProjectFiles /> : <ProjectList items={others} />}
        </div>
      )}
      <nav className="pj-more channels" aria-label="Project links">
        <a
          className="bracket-link"
          href={contactInfo.githubUrl + "?tab=repositories"}
          target="_blank"
          rel="noreferrer"
        >
          All on GitHub<LinkMark />
        </a>
      </nav>
    </section>
  );
}
