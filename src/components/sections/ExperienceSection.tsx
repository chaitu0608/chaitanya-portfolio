import { Globe } from "lucide-react";
import { experiences, education } from "@/data/portfolio";

const entries = [
  ...experiences.map((r) => ({
    id: r.company,
    title: r.company,
    role: r.title,
    period: r.period,
    place: r.location,
    line: r.description,
    website: r.website,
    current: /present/i.test(r.period),
    logo: r.logo,
    logoBg: r.logoBg,
    logoFit: r.logoFit,
  })),
  ...education.map((e) => ({
    id: e.institution,
    title: e.institution,
    role: "B.Tech, Computer Engineering",
    period: e.period,
    place: e.location,
    line: undefined,
    website: undefined,
    current: false,
    logo: "KJ",
    logoBg: undefined,
    logoFit: undefined,
  })),
];

/** One column timeline: a thin line, a dot per role, everything visible at once. */
export function ExperienceSection() {
  return (
    <section id="experience" className="chapter mx-auto max-w-6xl">
      <header>
        <h2>Experience</h2>
        <small>
          {experiences.length} roles · {education.length} degree
        </small>
      </header>
      <ol className="xp">
        {entries.map((item) => (
          <li
            key={item.id}
            className="xp-item"
            data-current={item.current || undefined}
          >
            <span className="xp-dot" aria-hidden="true" />
            <div className="xp-head">
              <span
                className="xp-logo"
                data-bg={item.logoBg}
                data-fit={item.logoFit}
                aria-hidden="true"
              >
                {/^(https:|\/)/.test(item.logo) ? (
                  <img src={item.logo} alt="" loading="lazy" />
                ) : (
                  item.logo
                )}
              </span>
              <h3>
                {item.website ? (
                  <a href={item.website} className="xp-link">
                    {item.title}
                    <span aria-hidden="true"> ↗</span>
                  </a>
                ) : (
                  item.title
                )}
              </h3>
              <span className="xp-role">{item.role}</span>
              <span className="xp-date">{item.period}</span>
            </div>
            {item.line && <p>{item.line}</p>}
            <small className="xp-place">
              {item.place}
              {item.website && (
                <a
                  href={item.website}
                  className="xp-site"
                  aria-label={item.title + " website"}
                >
                  <Globe aria-hidden="true" />
                  website
                </a>
              )}
            </small>
          </li>
        ))}
      </ol>
    </section>
  );
}
