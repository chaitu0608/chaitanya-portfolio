import { useState } from "react";
import { Badge } from "@/components/fabricui/badge";
import { Button, ButtonLink } from "@/components/fabricui/button";
import { Dialog } from "@/components/fabricui/dialog";
import { Folder } from "@/components/fabricui/folder";
import {
  archiveProjects,
  contactInfo,
  featuredProjects,
  githubOgPreview,
} from "@/data/portfolio";
import type { Project } from "@/types";

function Preview({ project }: { project: Project }) {
  const [failed, setFailed] = useState(false);
  const [owner, repo] = project.githubUrl?.split("/").slice(3) ?? [];
  const src =
    project.thumbnail || (owner && repo && githubOgPreview(owner, repo));
  return (
    <div className="preview">
      {src && !failed ? (
        <img
          src={src}
          loading="lazy"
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
        <ButtonLink compact href={project.liveUrl}>
          live ↗
        </ButtonLink>
      )}
      {project.githubUrl && (
        <ButtonLink compact href={project.githubUrl}>
          repo ↗
        </ButtonLink>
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
      trigger={<Button variant="soft">case study</Button>}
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

function Archive() {
  const [open, setOpen] = useState(false);
  const label = "Archive · " + archiveProjects.length + " builds";
  return (
    <div className="archive">
      <Folder
        label={label}
        files={archiveProjects.length}
        open={open}
        onOpenChange={setOpen}
      />
      <div>
        <Button
          variant="ghost"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {label} {open ? "−" : "+"}
        </Button>
        {open &&
          archiveProjects.map((project) => (
            <div className="archive-row" key={project.title}>
              <Preview project={project} />
              <h3>{project.title}</h3>
              <div className="actions">
                <Links project={project} />
              </div>
            </div>
          ))}
        <a className="more" href={contactInfo.githubUrl + "?tab=repositories"}>
          show more projects on github ↗
        </a>
      </div>
    </div>
  );
}

export function ProjectsSection() {
  return (
    <section id="projects" className="chapter mx-auto max-w-6xl">
      <header>
        <h2>03 // projects</h2>
        <small>
          {featuredProjects.length} flagship · {archiveProjects.length} archived
        </small>
      </header>
      <div className="builds">
        {featuredProjects.map((project, i) => {
          const proof = project.impact?.[0] || project.highlights?.[0];
          return (
            <article
              className="panel build"
              key={project.title}
              data-size={project.size}
            >
              <div className="flex items-center justify-between">
                <small>{String(i + 1).padStart(2, "0")}</small>
                {project.liveUrl ? (
                  <Badge variant="success" dot>
                    live
                  </Badge>
                ) : (
                  <Badge>{project.githubUrl ? "repo" : "wip"}</Badge>
                )}
              </div>
              <Preview project={project} />
              <h3>{project.title}</h3>
              <small>{project.subtitle}</small>
              <p>{project.summary}</p>
              {proof && <div className="proof">{proof}</div>}
              <Tags tech={project.tech.slice(0, 5)} />
              <div className="actions">
                <Links project={project} />
                <CaseStudy project={project} />
              </div>
            </article>
          );
        })}
      </div>
      <Archive />
    </section>
  );
}
