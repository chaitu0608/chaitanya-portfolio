import { SpecFrame } from "@/components/ui/SpecFrame";
import { useState } from "react";
import { Accordion, AccordionItem } from "@/components/fabricui/accordion";
import { Scrubber } from "@/components/fabricui/scrubber";
import { experiences, education } from "@/data/portfolio";

const timeline = [
  ...experiences.map((r) => ({
    id: r.company,
    location: r.location,
    website: r.website,
    title: r.company,
    detail: r.period,
  })),
  ...education.map((e) => ({
    id: e.institution,
    location: e.location,
    website: undefined,
    title: e.institution,
    detail: e.period,
  })),
];

export function ExperienceSection() {
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState(true);
  const current = timeline[active];
  function select(index: number) {
    setExpanded(index >= 0);
    if (index >= 0) setActive(index);
  }
  return (
    <section id="experience" className="chapter mx-auto max-w-6xl">
      <header>
        <h2>02 // experience</h2>
        <small>
          {experiences.length} roles · {education.length} degree
        </small>
      </header>
      <div className="timeline">
        <SpecFrame
          className="rail"
          label="02 // selected"
          marker={
            <small>
              0{active + 1}/0{timeline.length}
            </small>
          }
        >
          <Scrubber
            items={timeline}
            orientation="horizontal"
            label="Explore experience"
            value={active}
            onSelect={select}
          />
          <div aria-live="polite">
            <h3>{current.title}</h3>
            <small>
              {current.detail}
              <br />
              {current.location}
            </small>
          </div>
          {current.website && <a href={current.website}>visit ↗</a>}
        </SpecFrame>
        <Accordion value={expanded ? active : -1} onValueChange={select}>
          {timeline.map(({ id }, i) => {
            const role = experiences[i];
            const degree = education[i - experiences.length];
            const logo = role?.logo ?? degree.icon;
            return (
              <AccordionItem
                key={id}
                title={
                  <span className="role">
                    {logo.startsWith("https:") ? (
                      <img
                        data-bg={role?.logoBg}
                        src={logo}
                        alt=""
                        loading="lazy"
                      />
                    ) : (
                      <span>{logo}</span>
                    )}
                    <span>
                      {id}
                      <small>{role?.title ?? degree.degree}</small>
                    </span>
                    <small>{timeline[i].detail}</small>
                  </span>
                }
              >
                {role ? (
                  <>
                    <small>
                      {role.location}{" "}
                      {role.website && <a href={role.website}>website ↗</a>}
                    </small>
                    <p>{role.description}</p>
                    <ul>
                      {role.achievements.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p>
                    {degree.location} · {degree.gpa}
                  </p>
                )}
              </AccordionItem>
            );
          })}
        </Accordion>
      </div>
    </section>
  );
}
