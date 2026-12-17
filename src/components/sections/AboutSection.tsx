import { SpecFrame } from "@/components/ui/SpecFrame";
import { Badge } from "@/components/fabricui/badge";
import { ButtonLink } from "@/components/fabricui/button";
import { Tabs } from "@/components/fabricui/tabs";
import {
  aboutLines,
  aboutMeta,
  contactInfo,
} from "@/data/portfolio";
import { MEET_URL } from "@/data/links";
import { getResumePath } from "@/lib/resume";
import { siGithub, siX } from "simple-icons";
import { FileText, Video } from "lucide-react";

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

const linkIcons: Record<string, React.ReactNode> = {
  github: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d={siGithub.path} />
    </svg>
  ),
  linkedin: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"
      />
    </svg>
  ),
  x: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d={siX.path} />
    </svg>
  ),
  "resume.pdf": <FileText aria-hidden="true" />,
  "book a call": <Video aria-hidden="true" />,
};
const linkNames: Record<string, string> = {
  github: "github",
  linkedin: "linkedin",
  x: "x",
  "resume.pdf": "résumé",
  "book a call": "book a call",
};

/** The hero's links: each service's own small mark and a lowercase name, plain text. */
export function SocialLinks() {
  return (
    <div className="social social--plain">
      {social.map(
        ([label, url]) =>
          url && (
            <a key={label} href={url} className="social-link">
              {linkIcons[label]}
              <span>{linkNames[label] ?? label}</span>
            </a>
          ),
      )}
    </div>
  );
}

const story = aboutLines.join("\n").split(/^## /m).filter(Boolean);
const details = {
  Role: aboutMeta.role,
  "Based in": aboutMeta.location,
  Studying: aboutMeta.school,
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
        <dt>Availability</dt>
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
  { value: "spec", label: "Profile", content: <Profile /> },
  {
    value: "channels",
    label: "Links",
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
        <h2>About</h2>
        <small>Mumbai, India</small>
      </header>
      <div className="about-grid">
        <div className="space-y-4">
          {story.map((block, i) => {
            const [heading, ...lines] = block.trim().split("\n");
            return (
              <SpecFrame
                key={heading}
                label={(heading[0].toUpperCase() + heading.slice(1)).replace(/\bi\b/g, "I")}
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
