import { MediaImage } from "@/components/MediaImage";
import { LinkMark } from "@/components/sections/LinkMark";
import { useState } from "react";
import { WorkScene } from "./Miniatures";
import { stories, headings } from "@/data/editorial";
import { Gallery } from "./Gallery";
import { ChapterHeading, Reveal } from "@/components/sections/Sketch";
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

function RoleStory({ item }: { item: Entry }) {
  const [open, setOpen] = useState(false);
  const story = stories[item.id];
  const achievements = experiences.find(role => role.company === item.id)?.achievements ?? [];
  const toggle = () => setOpen(value => !value);
  const id = "role-" + item.id.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <>
      <WorkScene name={item.id} expanded={open} controls={id} onToggle={toggle} />
      {item.line && <p>{item.line}</p>}
      <small className="xp-place">{item.place}</small>
      {story && (
        <div className="xp-story">
          <button type="button" aria-expanded={open} aria-controls={id} onClick={toggle}>
            {story.title}
          </button>
          <div id={id} hidden={!open}>
            {[...story.notes, ...achievements].map(note => <p key={note}>{note}</p>)}
            {open && story.photos && <Gallery label={item.id} photos={story.photos} />}
            {story.metrics?.map(metric => (
              <a key={metric.label} href={metric.source}><strong>{metric.value}</strong> {metric.label}<LinkMark /></a>
            ))}
            {open && story.insights && <Gallery label="Analytics" photos={story.insights} insights />}
          </div>
        </div>
      )}
    </>
  );
}

export function ExperienceSection() {
  return (
    <section id="experience" className="chapter mx-auto max-w-6xl">
      <ChapterHeading title={headings.experience} index={1} />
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
                      <MediaImage pixels={88} width="44" height="44" src={item.logo} alt="" loading="lazy" decoding="async" />
                    ) : (
                      item.logo
                    )}
                  </span>
                  <h4>
                    {item.website && item.id !== "Fresh@Home" ? (
                      <a href={item.website} className="xp-link">
                        {item.title}
                        <LinkMark />
                      </a>
                    ) : (
                      item.title
                    )}
                  </h4>
                  <span className="xp-role">{item.role}</span>
                  <span className="xp-date">{item.period}</span>
                </div>
                <RoleStory item={item} />
              </li>
            ))}
          </ol>
        </div>
      ))}
    </section>
  );
}
