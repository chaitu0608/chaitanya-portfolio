import { Skeleton } from "@/components/fabricui/skeleton";
import { Segmented } from "@/components/fabricui/tabs";
import { LayoutGrid, Laptop, ArrowUpRight, BookOpen } from "lucide-react";
import { ProjectLaptop } from "@/components/projects/ProjectLaptop";
import { kindOf } from "@/components/projects/kinds";
import { SpecFrame } from "@/components/ui/SpecFrame";
import { useState, type CSSProperties } from "react";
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

function TypeArt({ type }: { type: string }) {
  const { Art, shell } = kindOf(type);
  return (
    <span className="type-art" style={{ color: shell }}>
      <Art />
    </span>
  );
}

function Preview({ project }: { project: Project }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [owner, repo] = project.githubUrl?.split("/").slice(3) ?? [];
  const src =
    project.thumbnail || (owner && repo && githubOgPreview(owner, repo));
  return (
    <div className="preview" data-loaded={loaded}>
      <div className="window-strip" aria-hidden="true"><i/><i/><i/><span>{project.title}</span></div>
      <svg className="registration" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">
        <path d="M2 6V2H6M94 2H98V6M98 54V58H94M6 58H2V54" fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke"/>
      </svg>
      {src && !failed && !loaded && (
        <Skeleton shape="block" height="100%" aria-hidden="true" />
      )}
      {src && !failed ? (
        <img
          src={src}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          alt={project.title + " preview"}
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <TypeArt type={project.type} />
      )}
    </div>
  );
}

function Links({ project }: { project: Project }) {
  return (
    <>
      {project.liveUrl && (
        <ButtonLink compact href={project.liveUrl}>
          live <ArrowUpRight />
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
      trigger={
        <Button variant="soft">
          <BookOpen /> case study
        </Button>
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

const signals: Record<string, { metric: string; flow?: string[] }> = {
  Verifyr: {
    metric: "3 surfaces · Pass@N eval",
    flow: ["Screen + A11y", "VLM action", "Appium parity"],
  },
  ShieldEye: {
    metric: "12+ attack classes",
    flow: ["URL", "Threat analysis", "Live dashboard"],
  },
  SpendSense: { metric: "8 vendors · <3 min" },
  ZkMultiCloud: { metric: "AWS · Azure · GCP" },
  TrustWipe: { metric: "NIST SP 800-88" },
};

function Archive() {
  const [open, setOpen] = useState(false);
  const label = "Archive · " + archiveProjects.length + " builds";
  return (
    <SpecFrame
      className="archive"
      label="03.B // archive"
      marker={<small>{archiveProjects.length} builds</small>}
    >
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
    </SpecFrame>
  );
}

const views = [
  {
    value: "laptop",
    label: (
      <>
        <Laptop size={15} /> Laptop
      </>
    ),
  },
  {
    value: "grid",
    label: (
      <>
        <LayoutGrid size={14} /> Grid
      </>
    ),
  },
];
export function ProjectsSection() {
  const [view, setView] = useState("laptop");
  return (
    <section id="projects" className="chapter mx-auto max-w-6xl">
      <header>
        <h2>03 // projects</h2>
        <Segmented
          options={views}
          value={view}
          onValueChange={setView}
          aria-label="Project layout"
        />
        <small>
          {featuredProjects.length} flagship · {archiveProjects.length} archived
        </small>
      </header>
      {view === "laptop" ? (
        <ProjectLaptop
          projects={featuredProjects}
          metric={(p) => signals[p.title]?.metric}
          actions={(p) => (
            <>
              <Links project={p} />
              <CaseStudy project={p} />
            </>
          )}
        />
      ) : (
      <div className="builds">
        {featuredProjects.map((project, i) => {
          const signal = signals[project.title];
          return (
            <SpecFrame
              className="build"
              key={project.title}
              data-size={project.size}
              style={{ "--shell": kindOf(project.type).shell } as CSSProperties}
              label={
                String(i + 1).padStart(2, "0") +
                " // " +
                project.type.toLowerCase()
              }
              marker={
                project.liveUrl ? (
                  <Badge variant="success" dot>
                    live
                  </Badge>
                ) : (
                  <Badge>{project.githubUrl ? "repo" : "wip"}</Badge>
                )
              }
            >
              <Preview project={project} />
              <h3>{project.title}</h3>
              <small>{project.subtitle}</small>
              <p>{project.summary}</p>
              {signal?.flow && (
                <div className="flow">
                  {signal.flow.map((step) => (
                    <span key={step}>{step}</span>
                  ))}
                </div>
              )}
              {signal && <div className="proof">{signal.metric}</div>}
              <Tags tech={project.tech.slice(0, 5)} />
              <div className="actions">
                <Links project={project} />
                <CaseStudy project={project} />
              </div>
            </SpecFrame>
          );
        })}
      </div>
      )}
      <Archive />
    </section>
  );
}
