import { lab } from "@/data/lab";
import { contactInfo, experiences } from "@/data/portfolio";
import { SectionLabel } from "./shared";
// TODO: Add a product capture when available.
export function NowBuilding() {
  return (
    <section id="now">
      <SectionLabel>02 / Now</SectionLabel>
      <div className="band">
        <div>
          <h2>OviGuide</h2>
          <strong>Founding Engineer</strong>
          <p>
            A counselling dashboard for Indian engineering admissions. Students
            enter their rank and see which colleges match, based on five years
            of real closing ranks across JoSAA, CSAB, MHT-CET, KCET and more.
          </p>
          <a className="more" href={experiences[0].website}>
            Visit oviguide.in ↗
          </a>
        </div>
        <dl>
          {[
            ["12+", "counsellings tracked"],
            ["500+", "colleges"],
            ["5 years", "of cutoff data"],
          ].map(([n, label]) => (
            <div key={n}>
              <dt>{label}</dt>
              <dd>{n}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
export function AiLab() {
  return (
    <section id="lab">
      <SectionLabel>03 / AI lab</SectionLabel>
      <h2>Experiments that run.</h2>
      <div className="lab">
        {lab.slice(0, 4).map((p) => (
          <article className="card" key={p.title}>
            <h3>{p.title}</h3>
            <p>{p.description}</p>
            {p.note && <small>{p.note}</small>}
            {p.repo && (
              <a className="more" href={contactInfo.githubUrl + "/" + p.repo}>
                Repo ↗
              </a>
            )}
          </article>
        ))}
      </div>
      <div className="actions">
        {lab.slice(4).map((p) => (
          <a
            className="receipt"
            title={p.description}
            key={p.repo}
            href={contactInfo.githubUrl + "/" + p.repo}
          >
            {p.title} ↗
          </a>
        ))}
      </div>
      <a className="more" href={contactInfo.githubUrl + "?tab=repositories"}>
        See all on GitHub →
      </a>
    </section>
  );
}
