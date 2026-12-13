import {
  featuredProjects,
  archiveProjects,
  contactInfo,
} from "@/data/portfolio";
import { SectionLabel } from "../site/shared";
import type { Project } from "@/types";
function Receipts({ project }: { project: Project }) {
  return (
    <div className="actions">
      {project.receipts?.map((r) => (
        <a className="receipt" href={r.url} key={r.label}>
          {r.label} ↗
        </a>
      ))}
    </div>
  );
}
export function Work() {
  return (
    <section id="work">
      <SectionLabel>01 / Work</SectionLabel>
      <h2>Four things I built.</h2>
      {featuredProjects.map((p) => (
        <article key={p.slug} id={p.slug} className="card feature">
          <img
            loading="lazy"
            src={p.thumbnail}
            alt={p.title + " preview"}
            onError={(e) => (e.currentTarget.hidden = true)}
          />
          <div>
            <div className="actions">
              <h3>{p.title}</h3>
              {p.result && <span className="badge">{p.result}</span>}
            </div>
            <p>{p.oneLiner}</p>
            <div className="tags">
              {p.tech.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </div>
            <Receipts project={p} />
          </div>
        </article>
      ))}
      <h3>More</h3>
      {archiveProjects.map((p) => (
        <article className="row" key={p.slug} id={p.slug}>
          <div>
            <strong>{p.title}</strong>
            <p>{p.subtitle}</p>
          </div>
          <Receipts project={p} />
        </article>
      ))}
      <a className="more" href={contactInfo.githubUrl}>
        More on GitHub →
      </a>
    </section>
  );
}
