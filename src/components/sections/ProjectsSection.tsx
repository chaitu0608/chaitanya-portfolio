import { headings } from "@/data/editorial";
import { Reveal, Sketch } from "@/components/sections/Sketch";
import { Skeleton } from "@/components/fabricui/skeleton";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/fabricui/button";
import { Folder } from "@/components/fabricui/folder";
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


function Preview({ project }: { project: Project }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [owner, repo] = project.githubUrl?.split("/").slice(3) ?? [];
  const src =
    project.thumbnail || (owner && repo && githubOgPreview(owner, repo));
  return (
    <div className="preview" data-loaded={loaded}>
      {src && !failed && !loaded && (
        <Skeleton shape="block" height="100%" aria-hidden="true" />
      )}
      {src && !failed ? (
        <img
          src={src}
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
          PR #23 ↗
        </a>
      )}
      {project.liveUrl && (
        <a className="bracket-link" href={project.liveUrl} target="_blank" rel="noreferrer">
          live ↗
        </a>
      )}
      {project.githubUrl && (
        <a className="bracket-link" href={project.githubUrl} target="_blank" rel="noreferrer">
          code ↗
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
            <a href={`https://github.com/chaitu0608/${name}/blob/main/CHANGES-FROM-UPSTREAM.md`} target="_blank" rel="noreferrer">my changes ↗</a>
            <a href={`https://github.com/${source}`} target="_blank" rel="noreferrer">upstream ↗</a>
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
        <a href="https://github.com/chaitu0608/agent-stack-tools" target="_blank" rel="noreferrer">scripts ↗</a>
        <a href="https://github.com/chaitu0608/agent-stack-workbench" target="_blank" rel="noreferrer">workbench ↗</a>
      </div>
      <h3>upstream projects</h3>
      {Object.entries(layers).map(([layer, repos]) => (
        <div key={layer}>
          <strong>{layer}</strong>
          {repos.map(repo => (
            <a key={repo} href={`https://github.com/${repo}`} target="_blank" rel="noreferrer">{repo.split("/")[1]} ↗</a>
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
          {project.id === "gemini-tooling" ? "changes" : "sources"}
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
    let inset = 76;
    function measure() {
      const room = window.innerHeight - stage.offsetHeight;
      inset = Math.max(76, Math.round((room + 76) / 2));
      root.style.setProperty("--stage-top", inset + "px");
      setPinned(!reduced.matches && items.length > 1 && room >= 76);
      queue();
    }
    function update() {
      frame = 0;
      const distance = root.offsetHeight - stage.offsetHeight;
      if (distance <= 0) return;
      const progress = (inset - root.getBoundingClientRect().top) / distance;
      setActive(Math.round(Math.max(0, Math.min(1, progress)) * (items.length - 1)));
    }
    function queue() {
      if (visible && !frame) frame = requestAnimationFrame(update);
    }
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      queue();
    }, { rootMargin: "240px" });
    intersection.observe(root);
    const resize = new ResizeObserver(measure);
    reduced.addEventListener("change", measure);
    resize.observe(stage);
    resize.observe(root);
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      reduced.removeEventListener("change", measure);
      intersection.disconnect();
      resize.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", measure);
    };
  }, [items.length]);

  return (
    <div ref={track} className="pj-track" data-pinned={pinned}>
    <ol className="pj-journey" aria-label="Featured work">
      {items.map((project, index) => {
        const href = project.liveUrl ?? project.githubUrl;
        return (
          <li key={project.id} inert={index !== active} data-active={index === active}>
            <div className="pj-stage">
              <div className="pj-story">
                <div className="pj-caption">
                  <span>{project.event ?? project.field}</span>
                </div>
                <h4>{project.title}</h4>
                <p>{project.story}</p>
                <div className="pj-stack">{project.tech.slice(0, 4).join(" · ")}</div>
                <div className="pj-links"><Links project={project} /></div>
              </div>
              {href ? (
                <a className="pj-screen" href={href} target="_blank" rel="noreferrer" aria-label={`Open ${project.title} ${project.liveUrl ? "demo" : "repository"}`}>
                  <Preview project={project} />
                </a>
              ) : <div className="pj-screen"><Preview project={project} /></div>}
            </div>
          </li>
        );
      })}
      <li className="pj-selector">
        {items.map((project, index) => (
          <button key={project.id} type="button" aria-pressed={index === active}
            onClick={() => {
              const root = track.current!;
              if (pinned) {
                const distance = root.offsetHeight - root.querySelector("ol")!.offsetHeight;
                window.scrollBy({ top: root.getBoundingClientRect().top - parseFloat(root.style.getPropertyValue("--stage-top")) + distance * index / (items.length - 1), behavior: "instant" });
              }
              setActive(index);
            }}>
            <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            {project.title}
          </button>
        ))}
      </li>
    </ol>
    {pinned && <div aria-hidden="true" style={{ height: `${(items.length - 1) * 23}svh` }} />}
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
          </div>
          <div className="pj-links">
            <Links project={project} />
            {(project.id === "gemini-tooling" || project.id === "agent-stack") && (
              <SourceLinks project={project} />
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

function ProjectFiles() {
  const [active, setActive] = useState<ProjectFolder | null>(null);
  return (
    <>
      <div className="pj-folders">
        {projectFolders.map(name => {
          const count = archiveProjects.filter(p => p.group === name).length;
          const open = active === name;
          return (
            <div key={name} className="pj-file">
              <Folder
                label={name + ", " + count + " projects"}
                files={Math.min(4, count)}
                aria-controls="project-files"
                open={open}
                onOpenChange={value => setActive(value ? name : null)}
              />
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
      <header>
        <h2><Reveal text={headings.projects[0]} /> <Sketch>{headings.projects[1]}</Sketch></h2>
      </header>
      <div className="pj-filters" role="group" aria-label="Filter projects">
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
        <div className="pj-group">
          <div className="featured-heading">
            <h3><Reveal text="featured work" /></h3>
            {others.length > 0 && <a href="#archive">skip to archive ↓</a>}
          </div>
          <FeaturedWork key={filter} items={featured} />
        </div>
      )}
      {others.length > 0 && (
        <div className="pj-group" id="archive" tabIndex={-1}>
          <h3><Reveal text="more things i made" /></h3>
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
          all on github ↗
        </a>
      </nav>
    </section>
  );
}
