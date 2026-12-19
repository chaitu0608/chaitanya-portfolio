import { headings } from "@/data/editorial";
import { useState } from "react";
import { Reveal, Sketch } from "./Sketch";
import { ArrowUpRight, Users, Waves, Goal } from "lucide-react";
import { getResumePath } from "@/lib/resume";
import { contactInfo } from "@/data/portfolio";
import { siGithub, siX } from "simple-icons";

const heroProfiles = [
  {
    label: "github",
    href: contactInfo.githubUrl,
    icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={siGithub.path} /></svg>,
  },
  {
    label: "linkedin",
    href: contactInfo.linkedinUrl,
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="currentColor"
          d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"
        />
      </svg>
    ),
  },
  {
    label: "twitter",
    href: contactInfo.twitterUrl,
    icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={siX.path} /></svg>,
  },
  { label: "resume.pdf", href: getResumePath() },
] as const;

/** Small, familiar links in the hero; the larger profile treatment lives in About. */
export function SocialLinks() {
  return (
    <nav className="social social--plain" aria-label="Social profiles and résumé">
      {heroProfiles.map(({ label, href }) => (
        <a key={label} href={href} className="social-link">
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}

const profiles = [
  {
    label: "GitHub",
    handle: "@chaitu0608",
    href: contactInfo.githubUrl,
    description: "I build software and explore AI, distribution, and product economics.",
    icon: () => heroProfiles[0].icon,
  },
  {
    label: "LinkedIn",
    handle: "in/chaitanya-dhamdhere",
    href: contactInfo.linkedinUrl,
    description: "Computer Engineering undergrad in Mumbai exploring AI and go-to-market.",
    icon: () => heroProfiles[1].icon,
  },
  {
    label: "X",
    handle: "@chaitu0608",
    href: contactInfo.twitterUrl ?? "https://x.com/chaitu0608",
    description: "Equally fascinated by how things work and what makes them commercially viable.",
    icon: () => heroProfiles[2].icon,
  },
] as const;

function AboutSocialProfiles() {
  return (
    <nav className="about-socials" aria-label="Social profiles">
      {profiles.map(({ label, handle, href, description, icon: Icon }) => (
        <a
          key={label}
          className="about-social-card"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${label}, ${handle}. ${description}`}
        >
          <span className="about-social-card__preview" aria-hidden="true">
            <span className="about-social-card__preview-top">
              <img width="44" height="44" loading="lazy" alt=""
                src={label === "GitHub" ? "https://avatars.githubusercontent.com/u/133601468?s=96" : "/avatar.png"}
                onError={event => {
                  if (event.currentTarget.getAttribute("src") !== "/avatar.png") event.currentTarget.src = "/avatar.png";
                }}
              />
              Chaitanya Dhamdhere
              <Icon />
            </span>
            <span className="about-social-card__handle">{handle}</span>
            <span className="about-social-card__description">{description}</span>
            <span className="about-social-card__visit">
              Visit profile <ArrowUpRight aria-hidden="true" />
            </span>
          </span>
          <span className="about-social-card__main">
            <span className="about-social-card__icon">
              <Icon />
            </span>
            <span className="about-social-card__name">{label}</span>
            <ArrowUpRight className="about-social-card__arrow" aria-hidden="true" />
          </span>
        </a>
      ))}
    </nav>
  );
}

const snapshots: { caption: string; src: string; icon: typeof Goal }[] = [
  { caption: "Turf", src: "", icon: Goal },
  { caption: "Swimming", src: "", icon: Waves },
  { caption: "Friends", src: "", icon: Users },
];

function PersonalPhotos() {
  return (
    <div className="about-snaps">
      {snapshots.map(({ caption, src, icon: Icon }) => (
        <figure key={caption}>
          {src ? <img src={src} alt={caption} loading="lazy" decoding="async" /> : <Icon aria-hidden="true" />}
          <figcaption>{caption}</figcaption>
        </figure>
      ))}
    </div>
  );
}

export function AboutSection() {
  const [fun, setFun] = useState(false);
  return (
    <section id="about" aria-label="About me" className="chapter mx-auto max-w-6xl">
      <header>
        <h2><Reveal text={headings.about[0]} /> <Sketch>{headings.about[1]}</Sketch></h2>
        <img src="/avatar.png" width="44" height="44" alt="" loading="lazy" className="rounded-full" />
      </header>
      <div className="xp-group about-profile">
        <div className="about-label">
          <h3 className="xp-group-label" aria-live="polite">
            <Reveal text={fun ? "Fun" : "Professional"} />
          </h3>
          <button type="button" className="bracket-link" aria-controls="about-content"
            aria-label={fun ? "Professional" : "Outside work"}
            onClick={() => setFun(current => !current)}>
            {fun ? "← professional" : "outside work ↗"}
          </button>
        </div>
        <div className="about-note">
          <div id="about-content">
            <div inert={!fun}>
                <p>I love playing football, swimming, hiking, and spending time with friends and family.</p>
                <PersonalPhotos />
                <a className="bracket-link" href="#beyond">more photos ↓</a>
            </div>
            <div inert={fun}>
                <p>I'm a Computer Engineering undergrad based in Mumbai. <strong>Equally fascinated by how things work and what makes them commercially viable.</strong></p>
                <p>Fascinated by AI, go-to-market (GTM), distribution, and the economics behind good products, I care as much about what happens after deployment as what goes into building it.</p>
                <p>Curiosity drives most of what I build, and I rarely see a problem through just one lens.</p>
            </div>
          </div>
          <AboutSocialProfiles />
        </div>
      </div>
    </section>
  );
}
