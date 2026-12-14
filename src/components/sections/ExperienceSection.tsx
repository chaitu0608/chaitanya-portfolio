import { useState } from "react";
import { Accordion, AccordionItem } from "@/components/fabricui/accordion";
import { Scrubber } from "@/components/fabricui/scrubber";
import { experiences, education } from "@/data/portfolio";

const timeline = [
  ...experiences.map((r) => ({
    id: r.company,
    title: r.company,
    detail: r.period,
  })),
  ...education.map((e) => ({
    id: e.institution,
    title: e.institution,
    detail: e.period,
  })),
];

export function ExperienceSection() {
  const [active, setActive] = useState(0);
  return (
    <section id="experience" className="chapter mx-auto max-w-6xl">
      <header>
        <h2>02 // experience</h2>
        <small>
          {experiences.length} roles · {education.length} degree
        </small>
      </header>
      <div className="timeline">
        <div className="rail">
          <Scrubber
            items={timeline}
            orientation="horizontal"
            label="Explore experience"
            value={Math.max(0, active)}
            onSelect={setActive}
          />
          <small>{timeline[active]?.title}</small>
        </div>
        <Accordion value={active} onValueChange={setActive}>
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
                      <img src={logo} alt="" loading="lazy" />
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
