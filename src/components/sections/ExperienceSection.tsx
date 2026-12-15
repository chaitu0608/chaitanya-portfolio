import { SpecFrame } from "@/components/ui/SpecFrame";
import { useState } from "react";
import { Accordion, AccordionItem } from "@/components/fabricui/accordion";
import { Scrubber } from "@/components/fabricui/scrubber";
import { experiences, education } from "@/data/portfolio";

const scenes: Record<string, string> = {
  RxGPT: "rx",
  "Jio Platforms Limited": "towers",
  "KJSCE CodeCell": "codecell",
  "Fresh@Home": "market",
};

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
  const scene = scenes[current.id] ?? "campus";
  function select(index: number) {
    setExpanded(index >= 0);
    if (index >= 0) {
      setActive(index);
      if (matchMedia("(max-width:800px)").matches) {
        document.querySelector("#experience .rail")?.scrollIntoView({
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        });
      }
    }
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
          label={experiences[active]?.title ?? "Education"}
          marker={
            <small>
              0{active + 1}/0{timeline.length}
            </small>
          }
        >
          {/* Jio shows the Blender render (towers-v2) rather than the live wireframe plinth. */}
          <div className="diorama" key={scene} data-plinth={scene === "towers" ? undefined : scene}>
            <img src={`/studio/${scene === "towers" ? "towers-v2" : scene}.webp`} width="960" height="730" loading="lazy" decoding="async" alt={current.title + " miniature"} />
            {scene === "rx" && <svg viewBox="0 0 960 730" className="pulse" aria-hidden="true">
              <path d="M357 160l35 17 10 -9 9 15 21 10 12 -45 14 78 10 -19 15 8 16 -5 18 21 53 27"/>
            </svg>}
          </div>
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
