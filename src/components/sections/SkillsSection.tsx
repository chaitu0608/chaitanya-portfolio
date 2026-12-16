import { Tabs } from "@/components/fabricui/tabs";
import { SpecFrame } from "@/components/ui/SpecFrame";
import { skillCategories } from "@/data/skills";
import { getSkillIcon, SkillIcon } from "@/lib/skill-icons";

const groups = [
  { label: "All", ids: [] },
  { label: "Frontend", ids: ["frontend"] },
  { label: "Backend", ids: ["backend"] },
  { label: "Mobile & Web3", ids: ["mobile-web3"] },
  { label: "AI & Cloud", ids: ["ai", "cloud"] },
  { label: "Tools & Languages", ids: ["tools", "languages"] },
];
const tools = new Set(skillCategories.flatMap((group) => group.skills));
const filters = groups.map(({ label, ids }) => ({
  label,
  value: label,
  content: (
    <div className="modules">
      {skillCategories
        .filter((group) => !ids.length || ids.includes(group.id))
        .map((group) => (
          <SpecFrame
            key={group.id}
            label={group.mod + " // " + group.label}
            marker={<small>{group.skills.length}</small>}
          >
            <svg className="lane" viewBox="0 0 80 20" aria-hidden="true">
              <path d="M0 10H25L35 3H66L75 10" fill="none" stroke="currentColor"/>
              <circle cx="75" cy="10" r="3" fill="currentColor"/>
            </svg>
            <div className="skill-list">
              {group.skills.map((skill) => (
                <span key={skill} className="skill">
                  <span className="tile" aria-hidden="true">
                    {getSkillIcon(skill) ? (
                      <SkillIcon skillName={skill} className="size-4" />
                    ) : (
                      skill.slice(0, 2)
                    )}
                  </span>
                  {skill}
                </span>
              ))}
            </div>
          </SpecFrame>
        ))}
    </div>
  ),
}));

export function SkillsSection() {
  return (
    <section id="skills" className="chapter mx-auto max-w-6xl" data-place="home">
      <header>
        <h2>04 // skills</h2>
        <small>
          {skillCategories.length} modules · {tools.size} tools
        </small>
      </header>
      <Tabs items={filters} label="Filter skills" className="skill-tabs" />
    </section>
  );
}
