import { SpecFrame } from "@/components/ui/SpecFrame";
import { Badge } from "@/components/fabricui/badge";
import { ButtonLink } from "@/components/fabricui/button";
import { Tabs } from "@/components/fabricui/tabs";
import {
  aboutLines,
  aboutMeta,
  contactInfo,
  personalInfo,
} from "@/data/portfolio";
import { MEET_URL } from "@/data/links";
import { getResumePath } from "@/lib/resume";

const social = [
  ["github", contactInfo.githubUrl],
  ["linkedin", contactInfo.linkedinUrl],
  ["x", contactInfo.twitterUrl],
  ["resume.pdf", getResumePath()],
  ["book a call", MEET_URL],
] as const;

const channels = [
  ...social,
  [contactInfo.email, "mailto:" + contactInfo.email],
  ["whatsapp", "https://wa.me/" + contactInfo.phone.replace(/\D/g, "")],
];

export function SocialLinks() {
  return (
    <div className="social">
      {social.map(
        ([label, url]) =>
          url && (
            <a key={label} href={url}>
              {label}
            </a>
          ),
      )}
    </div>
  );
}

const story = aboutLines.join("\n").split(/^## /m).filter(Boolean);
const details = {
  ROLE: aboutMeta.role,
  LOC: aboutMeta.location,
  EDU: aboutMeta.school,
  STATUS: aboutMeta.status,
  TAGLINE: personalInfo.tagline,
};

function Profile() {
  return (
    <dl className="profile">
      {Object.entries(details).map(([key, value]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{value}</dd>
        </div>
      ))}
      <div>
        <dt>AVAILABILITY</dt>
        <dd>
          <Badge variant="success" dot>
            open to internships &amp; collabs
          </Badge>
        </dd>
      </div>
    </dl>
  );
}

const items = [
  { value: "spec", label: "spec.env", content: <Profile /> },
  {
    value: "channels",
    label: "channels",
    content: (
      <div className="channels">
        {channels.map(
          ([label, url]) =>
            url && (
              <ButtonLink key={label} href={url}>
                {label} ↗
              </ButtonLink>
            ),
        )}
      </div>
    ),
  },
];

export function AboutSection() {
  return (
    <section id="about" className="chapter mx-auto max-w-6xl">
      <header>
        <h2>01 // about</h2>
        <small>mumbai · kjsce '27</small>
      </header>
      <div className="about-grid">
        <div className="space-y-4">
          {story.map((block, i) => {
            const [heading, ...lines] = block.trim().split("\n");
            return (
              <SpecFrame
                key={heading}
                label={"01." + "ABC"[i] + " // " + heading}
              >
                {lines
                  .join("\n")
                  .replace(/^(> .+)$/gm, "\n$1\n")
                  .split(/\n{2,}/)
                  .map((line) =>
                    line.startsWith("> ") ? (
                      <blockquote key={line}>{line}</blockquote>
                    ) : line.startsWith("//") ? (
                      <aside key={line}>{line}</aside>
                    ) : (
                      <p key={line}>
                        {line
                          .split("*")
                          .map((text, i) =>
                            i % 2 ? <strong key={i}>{text}</strong> : text,
                          )}
                      </p>
                    ),
                  )}
              </SpecFrame>
            );
          })}
        </div>
        <Tabs items={items} label="Profile" />
      </div>
    </section>
  );
}
