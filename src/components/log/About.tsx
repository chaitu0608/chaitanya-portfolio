import { personalInfo } from "@/data/portfolio";
import { SectionLabel, Socials } from "../site/shared";
import { LanyardCard } from "./LanyardCard";
export function About() {
  return (
    <section id="about">
      <SectionLabel>06 / About</SectionLabel>
      <div className="pair">
        <div>
          <h2>{personalInfo.name}</h2>
          <p>{personalInfo.about}</p>
          <Socials mail />
        </div>
        <LanyardCard />
      </div>
    </section>
  );
}
