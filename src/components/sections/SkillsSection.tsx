import { headings } from "@/data/editorial";
import { Reveal, Sketch } from "@/components/sections/Sketch";
import { skillCategories } from "@/data/skills";
import { getSkillIcon, SkillIcon } from "@/lib/skill-icons";

/** One line per group: the group on the left, its tools as a quiet inline list. */
export function SkillsSection() {
  return (
    <section id="skills" className="chapter mx-auto max-w-6xl">
      <header>
        <h2><Sketch>{headings.skills[0]}</Sketch> <Reveal text={headings.skills[1]} /></h2>
      </header>
      <dl className="sk-list">
        {skillCategories.map((group) => (
          <div className="sk-row" key={group.id}>
            <dt>{group.label}</dt>
            <dd>
              {group.skills.map((skill) => (
                <span key={skill} className="sk-item">
                  {getSkillIcon(skill) && (
                    <SkillIcon skillName={skill} className="sk-icon" />
                  )}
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
