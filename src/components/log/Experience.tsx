import { experiences } from "@/data/portfolio";
import { SectionLabel } from "../site/shared";
export function Experience() {
  return (
    <section id="experience">
      <SectionLabel>04 / Experience</SectionLabel>
      <ol className="timeline">
        {experiences.map((e) => (
          <li key={e.company}>
            {e.company === "Fresh@Home" ? (
              <p>
                <strong>
                  {e.company} · {e.period}
                </strong>{" "}
                — {e.achievements[0]}
              </p>
            ) : (
              <>
                {e.logo ? (
                  <img
                    alt=""
                    src={e.logo}
                    loading="lazy"
                    width="44"
                    height="44"
                  />
                ) : (
                  <span>O</span>
                )}
                <div className="mono">{e.period}</div>
                <h3>
                  {e.website ? (
                    <a href={e.website}>{e.company} ↗</a>
                  ) : (
                    e.company
                  )}
                </h3>
                <strong>{e.title}</strong>
                <ul>
                  {e.achievements.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
