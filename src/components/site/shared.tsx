import { Github, Linkedin, Mail } from "lucide-react";
import { IconBrandX } from "@tabler/icons-react";
import { contactInfo as contact } from "@/data/portfolio";
import { getResumePath } from "@/lib/resume";
export function SectionLabel({ children }: { children: string }) {
  return <div className="label">{children}</div>;
}
export function Resume({ primary = false }) {
  return (
    <a className={primary ? "btn primary" : "btn"} href={getResumePath()}>
      Resume ↗
    </a>
  );
}
export function Socials({ mail = false }) {
  return (
    <div className="socials">
      <a aria-label="GitHub" href={contact.githubUrl}>
        <Github />
      </a>
      <a aria-label="LinkedIn" href={contact.linkedinUrl}>
        <Linkedin />
      </a>
      <a aria-label="X" href={contact.twitterUrl}>
        <IconBrandX />
      </a>
      {mail && (
        <a aria-label="Email" href={"mailto:" + contact.email}>
          <Mail />
        </a>
      )}
    </div>
  );
}
