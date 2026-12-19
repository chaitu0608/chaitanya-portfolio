import { stories } from "@/data/editorial";
import { Gallery } from "./Gallery";
import { headings } from "@/data/editorial";
import { Reveal, Sketch } from "@/components/sections/Sketch";
import { Globe } from "lucide-react";
import { experiences, education } from "@/data/portfolio";

type Entry = {
  id: string;
  title: string;
  role: string;
  period: string;
  place: string;
  line?: string;
  website?: string;
  current: boolean;
  logo: string;
  logoBg?: string;
  logoFit?: string;
};

const roles: Entry[] = experiences.map((r) => ({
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
}));

const GTM = /codecell|fresh@home/i;

const groups: { label: string; items: Entry[] }[] = [
  { label: "Engineering", items: roles.filter((r) => !GTM.test(r.id)) },
  { label: "Go-to-market", items: roles.filter((r) => GTM.test(r.id)) },
  {
    label: "Education",
    items: education.map((e) => ({
      id: e.institution,
      title: e.institution,
      role: "B.Tech, Computer Engineering",
      period: e.period,
      place: e.location,
      website: "https://kjsce.somaiya.edu/",
      current: false,
      logo: "/logos/kjsce.svg",
      logoBg: "light",
      logoFit: "contain",
    })),
  },
];

function StoryDetails({ company }: { company: string }) {
  const story = stories[company];
  if (!story) return null;
  const achievements = experiences.find(role => role.company === company)?.achievements ?? [];
  return (
    <>
      {story.photos && <Gallery label={company} photos={story.photos} />}
      <details className="xp-story">
        <summary>{story.title}</summary>
        <div>
          {[...story.notes, ...achievements].map(note => <p key={note}>{note}</p>)}
          {story.metrics?.map(metric => (
            <a key={metric.label} href={metric.source}><strong>{metric.value}</strong> {metric.label} ↗</a>
          ))}
          {story.insights && <Gallery label="Analytics" photos={story.insights} insights />}
        </div>
      </details>
    </>
  );
}

export function ExperienceSection() {
  return (
    <section id="experience" className="chapter mx-auto max-w-6xl">
      <header>
        <h2><Reveal text={headings.experience[0]} /> <Sketch>{headings.experience[1]}</Sketch></h2>
      </header>
      {groups.map((group) => (
        <div className="xp-group" key={group.label}>
          <h3 className="xp-group-label"><Reveal text={group.label} /></h3>
          <ol className="xp">
            {group.items.map((item) => (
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
                      <img src={item.logo.replace("/image/upload/", "/image/upload/f_auto,q_auto,w_88,c_limit/")} alt="" loading="lazy" decoding="async" />
                    ) : (
                      item.logo
                    )}
                  </span>
                  <h4>
                    {item.website ? (
                      <a href={item.website} className="xp-link">
                        {item.title}
                        <span aria-hidden="true"> ↗</span>
                      </a>
                    ) : (
                      item.title
                    )}
                  </h4>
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
                <StoryDetails company={item.id} />
              </li>
            ))}
          </ol>
        </div>
      ))}
    </section>
  );
}
