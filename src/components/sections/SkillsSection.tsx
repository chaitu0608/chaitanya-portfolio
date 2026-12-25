import { Turn } from "./Turn";
import { useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";
import { headings } from "@/data/editorial";
import { ChapterHeading } from "@/components/sections/Sketch";
import { skillCategories, skillsWithoutIcon } from "@/data/skills";


/** One line per group: the group on the left, its tools as a quiet inline list. */
export function SkillsSection() {
  const root = useRef<HTMLElement>(null);
  const nearby = useInView(root, { once: true, margin: "600px" });
  const [icons, setIcons] = useState<typeof import("@/lib/skill-icons")>();
  useEffect(() => {
    if (nearby) import("@/lib/skill-icons").then(setIcons).catch(() => {
      // Text labels remain available when the icon chunk cannot load.
    });
  }, [nearby]);
  const [query, setQuery] = useState("");
  const search = query.trim().toLowerCase();
  const groups = skillCategories.map(group => ({
    ...group,
    skills: group.skills.filter(tool => (group.label + " " + tool).toLowerCase().includes(search)),
  })).filter(group => group.skills.length);
  return (
    <section ref={root} id="skills" className="chapter mx-auto max-w-6xl">
      <ChapterHeading title={headings.skills} index={3} />
      <div className="tool-search">
        <Turn name="toolbox" className="section-model" />
        <input type="search" aria-label="Filter tools" placeholder="Search the toolbox…" value={query}
          onChange={event => setQuery(event.target.value)} />
        {query && <button type="button" onClick={() => setQuery("")}>clear ×</button>}
      </div>
      {!groups.length && <p role="status">No tools match “{query}”.</p>}
      <dl className="sk-list">
        {groups.map((group) => (
          <div className="sk-row" key={group.id}>
            <dt>{group.label} <small>{String(group.skills.length).padStart(2, "0")}</small></dt>
            <dd>
              {group.skills.map((skill) => (
                <span key={skill} className="sk-item">
                  {icons
                    ? <icons.SkillIcon skillName={skill} className="sk-icon" />
                    : !skillsWithoutIcon.has(skill) && <span className="sk-icon" aria-hidden="true" />}
                  {skill}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
