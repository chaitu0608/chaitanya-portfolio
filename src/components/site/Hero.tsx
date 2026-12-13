import {
  personalInfo,
  aboutMeta,
  featuredProjects,
  experiences,
} from "@/data/portfolio";
import { AmbientBg } from "../log/AmbientBg";
import { Resume, Socials } from "./shared";
const proof = [
  ["Live", "OviGuide · Founding Engineer", experiences[0].website],
  ["ETHGlobal Mumbai", "ENSure", featuredProjects[0].githubUrl],
  ["68 tests", "SpendSense, live", featuredProjects[2].liveUrl],
  [
    "500+ participants",
    "National hackathons co-led at KJSCE CodeCell",
    experiences[3].website,
  ],
];
export function Hero({ email }: { email: () => void }) {
  return (
    <section className="hero">
      <AmbientBg />
      <div className="intro">
        <p className="mono">
          {personalInfo.name} · {personalInfo.tagline}
        </p>
        <h1>
          AI builder with
          <br />a <em>GTM brain.</em>
        </h1>
        <p>{personalInfo.description}</p>
        <div className="availability">{aboutMeta.status}</div>
        <div className="actions">
          <Resume primary />
          <button className="btn" onClick={email}>
            Email me
          </button>
          <Socials />
        </div>
      </div>
      <div className="proof">
        {proof.map(([value, caption, url]) => (
          <a key={value} href={url}>
            <strong>{value} ↗</strong>
            {caption}
          </a>
        ))}
      </div>
    </section>
  );
}
