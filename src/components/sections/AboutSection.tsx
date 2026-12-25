import { Tilt } from "./Tilt";
import { MediaImage } from "@/components/MediaImage";
import { LinkMark } from "@/components/sections/LinkMark";
import { useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";
import { headings } from "@/data/editorial";
import { ChapterHeading } from "./Sketch";
import { contactInfo } from "@/data/portfolio";
import githubLogo from "simple-icons/icons/github.svg";
import xLogo from "simple-icons/icons/x.svg";

const profileIcons = [
  {
    icon: <span aria-hidden="true" style={{ maskImage: `url("${githubLogo}")` }} />,
  },
  {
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
    icon: <span aria-hidden="true" style={{ maskImage: `url("${xLogo}")` }} />,
  },
] as const;

const profiles = [
  { label: "GitHub", handle: "@chaitu0608", href: contactInfo.githubUrl },
  { label: "LinkedIn", handle: "in/chaitanya-dhamdhere", href: contactInfo.linkedinUrl },
  { label: "X", handle: "@chaitu0608", href: contactInfo.twitterUrl ?? "https://x.com/chaitu0608" },
];

function AboutSocialProfiles() {
  const [active, setActive] = useState(0);
  const profile = profiles[active];
  const ref = useRef<HTMLElement>(null);
  const nearby = useInView(ref, { once: true, margin: "200px" });
  const [stats, setStats] = useState("");
  useEffect(() => {
    if (!nearby) return;
    const controller = new AbortController();
    fetch("https://api.github.com/users/chaitu0608", { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (typeof data?.public_repos === "number" && typeof data.followers === "number")
          setStats(data.public_repos + " public repos · " + data.followers + " followers");
      })
      .catch(() => {}); // Identity and profile link work without the API.
    return () => controller.abort();
  }, [nearby]);
  return (
    <nav ref={ref} className="profile-strip" aria-label="Social profiles">
      <div role="group" aria-label="Preview a profile">
        {profiles.map(({ label }, index) => (
          <button type="button" key={label} aria-label={label} aria-pressed={active === index}
            onPointerEnter={e => { if (e.pointerType === "mouse") setActive(index); }}
            onClick={() => setActive(index)}>
            {profileIcons[index].icon}
          </button>
        ))}
      </div>
      <a href={profile.href} target="_blank" rel="noopener noreferrer">
        <MediaImage pixels={96} src={active === 0 ? "https://avatars.githubusercontent.com/u/133601468?s=96" : "/avatar.png"}
          onError={e => { if (e.currentTarget.getAttribute("src") !== "/avatar.png") e.currentTarget.src = "/avatar.png"; }}
          alt="" width="40" height="40" loading="lazy" />
        <span aria-live="polite">
          <span className="sr-only">{profile.label} profile </span>
          <strong>{profile.handle}</strong>
          <small>{active === 0 && stats ? stats : "Chaitanya Dhamdhere · " + profile.label}</small>
        </span>
        <LinkMark />
      </a>
    </nav>
  );
}

export function AboutSection() {
  return (
    <section id="about" aria-label="About me" className="chapter mx-auto max-w-6xl">
      <ChapterHeading title={headings.about} index={0} />
      <div className="xp-group about-profile">
        <div className="about-label">
          <Tilt className="about-avatar">
            <span className="avatar-disc" aria-hidden="true">
              <MediaImage pixels={160} src="/avatar.png" width="76" height="76" alt="" loading="lazy" draggable={false} />
              <svg viewBox="0 0 100 100" fill="none" stroke="currentColor">
                <circle cx="50" cy="50" r="46" opacity=".45" />
                <circle cx="50" cy="50" r="49" pathLength="60" strokeDasharray=".25 .75" opacity=".65" />
                <path d="M82 9q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9Z" fill="currentColor" stroke="none" />
              </svg>
            </span>
          </Tilt>
          <span>Chaitanya Dhamdhere</span>
          <small>Computer Engineering · KJSCE</small>
        </div>
        <div className="about-note">
          <p>I’m a Computer Engineering undergrad in Mumbai.</p>
          <p>I gravitate toward engineering and emerging tech, with AI being the thing that holds my attention the most. I like figuring out go-to-market, and I treat business as something I’m always trying to understand a little better.</p>
          <p>Curiosity drives most of what I build. I rarely see a problem through just one lens.</p>
          <AboutSocialProfiles />
        </div>
      </div>
    </section>
  );
}
