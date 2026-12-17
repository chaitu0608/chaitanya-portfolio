import { Skeleton } from "@/components/fabricui/skeleton";
import { useRef, useState } from "react";
import { Badge } from "@/components/fabricui/badge";
import { Button } from "@/components/fabricui/button";
import { Dialog } from "@/components/fabricui/dialog";
import {
  archiveProjects,
  contactInfo,
  featuredProjects,
  githubOgPreview,
} from "@/data/portfolio";
import type { Project } from "@/types";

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
      {project.liveUrl && (
        <a className="bracket-link" href={project.liveUrl} target="_blank" rel="noreferrer">
          live ↗
        </a>
      )}
      {project.githubUrl && (
        <a className="bracket-link" href={project.githubUrl} target="_blank" rel="noreferrer">
          repo ↗
        </a>
      )}
    </>
  );
}

function Tags({ tech }: { tech: string[] }) {
  return (
    <div className="tags">
      {tech.map((t) => (
        <Badge key={t} size="sm">
          {t}
        </Badge>
      ))}
    </div>
  );
}

function CaseStudy({ project }: { project: Project }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog
      title={project.title}
      onOpenChange={setOpen}
      trigger={
        <button type="button" className="bracket-link">
          case study
        </button>
      }
    >
      <Button variant="ghost" data-close="cancel" aria-label="Close case study">
        ×
      </Button>
      {open && (
        <div className="case-body" tabIndex={0}>
          <Preview project={project} />
          <p>{project.description}</p>
          {project.problem && (
            <>
              <h3>problem</h3>
              <p>{project.problem}</p>
            </>
          )}
          {project.solution && (
            <>
              <h3>solution</h3>
              <p>{project.solution}</p>
            </>
          )}
          {(["impact", "highlights"] as const).map((key) =>
            project[key]?.length ? (
              <div key={key}>
                <h3>{key}</h3>
                <ul>
                  {project[key].map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            ) : null,
          )}
          <Tags tech={project.tech} />
          <div className="actions">
            <Links project={project} />
          </div>
        </div>
      )}
    </Dialog>
  );
}

/** A project as one row; hovering it floats its screenshot beside the cursor. */
function Row({
  project,
  onPeek,
}: {
  project: Project;
  onPeek: (project: Project | null) => void;
}) {
  return (
    <li
      className="pj-row"
      onPointerEnter={(e) => e.pointerType === "mouse" && onPeek(project)}
      onPointerLeave={() => onPeek(null)}
    >
      <div className="pj-thumb">
        <Preview project={project} />
      </div>
      <div className="pj-main">
        <h3>{project.title}</h3>
        <p>{project.summary ?? project.subtitle}</p>
      </div>
      <div className="pj-links">
        <Links project={project} />
        {project.featured && <CaseStudy project={project} />}
      </div>
    </li>
  );
}

export function ProjectsSection() {
  const [peek, setPeek] = useState<Project | null>(null);
  const [more, setMore] = useState(false);
  const float = useRef<HTMLDivElement>(null);
  // The preview sits just right of the list and follows the cursor's height only.
  const move = (e: React.PointerEvent<HTMLOListElement>) => {
    const el = float.current;
    if (!el) return;
    const right = e.currentTarget.getBoundingClientRect().right;
    const h = el.offsetHeight;
    const y = Math.min(Math.max(e.clientY - h / 2, 72), innerHeight - h - 16);
    el.style.translate = `${right + 32}px ${y}px`;
  };
  const rows = more ? [...featuredProjects, ...archiveProjects] : featuredProjects;
  return (
    <section id="projects" className="chapter mx-auto max-w-6xl">
      <header>
        <h2>Projects</h2>
      </header>
      <ol className="pj-list" onPointerMove={move}>
        {rows.map((project) => (
          <Row key={project.title} project={project} onPeek={setPeek} />
        ))}
      </ol>
      <nav className="pj-more channels">
        <button
          type="button"
          className="bracket-link"
          aria-expanded={more}
          onClick={() => setMore(!more)}
        >
          {more ? "fewer" : `+ ${archiveProjects.length} more`}
        </button>
        <a
          className="bracket-link"
          href={contactInfo.githubUrl + "?tab=repositories"}
          target="_blank"
          rel="noreferrer"
        >
          all on github ↗
        </a>
      </nav>
      <div ref={float} className="pj-peek" data-on={peek ? "" : undefined} aria-hidden="true">
        {peek && <Preview project={peek} />}
      </div>
    </section>
  );
}
