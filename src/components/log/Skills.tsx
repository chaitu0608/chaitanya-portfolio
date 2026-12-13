import { tools } from "@/data/skills";
import { SectionLabel } from "../site/shared";

export function Skills() {
  return (
    <section id="stack">
      <SectionLabel>05 / Stack</SectionLabel>
      <h2>Tools in use.</h2>
      {tools.map(({ tool, uses }) => (
        <div className="row evidence" key={tool}>
          <code>{tool}</code>
          <div className="actions">
            {uses.map((p) => (
              <a key={p.title} className="receipt" href={"#" + p.slug}>
                {p.title}
              </a>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
