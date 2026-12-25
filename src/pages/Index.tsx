import { LinkMark } from "@/components/sections/LinkMark";
import { GitHubActivity } from "@/components/sections/GitHubActivity";
import { Sketch } from "@/components/sections/Sketch";
import { Friday } from "@/components/Friday";
import { HeroPass } from "@/components/HeroPass";
import { SwarmIntro } from "@/components/SwarmIntro";
import { useChapterMotion } from "@/hooks/useChapterMotion";

import { useSectionSpy } from "@/components/log/useSectionSpy";
import { MumbaiClock, NightSky } from "@/components/sections/Telemetry";
import { SkillsSection } from "@/components/sections/SkillsSection";
import { BeyondSection } from "@/components/sections/BeyondSection";
import { ContactSection } from "@/components/sections/ContactSection";
import { Toaster } from "@/components/fabricui/toast";
import { MapPin } from "lucide-react";
import { AboutSection } from "@/components/sections/AboutSection";
import { ExperienceSection } from "@/components/sections/ExperienceSection";
import { ProjectsSection } from "@/components/sections/ProjectsSection";
import { memo, useEffect, useState } from "react";
import { CommandMenu } from "@/components/fabricui/command";
import { TooltipProvider } from "@/components/fabricui/tooltip";
import { getResumePath } from "@/lib/resume";
import { swarmAllowed } from "@/lib/graphics";
import { replaySwarm } from "@/lib/swarm";

const sections = [
  { id: "about", label: "About" },
  { id: "experience", label: "Work" },
  { id: "projects", label: "Projects" },
  { id: "skills", label: "Tools" },
  { id: "beyond", label: "Along the Way" },
  { id: "contact", label: "Say hi" },
];
const groups = [
  { name: "Navigate", items: [{ id: "hero", label: "Home" }, ...sections] },
  ...(swarmAllowed
    ? [{ name: "Play", items: [{ id: "swarm", label: "Replay the swarm intro", words: "cursors rebuild animation swarmui" }] }]
    : []),
];

const ids = groups[0].items.map((item) => item.id);
function Navbar({ active }: { active: string }) {
  return (
    <header className="site-header">
      <nav aria-label="Portfolio">
        <a href="#hero" className="nav-signature" aria-label="chaitu0608, home">chaitu0608</a>
        <div className="nav-links">
          {sections.slice(0, -1).map(({ id, label }) => (
            <a
              key={id}
              aria-current={active === id ? "location" : undefined}
              href={"#" + id}
            >
              {label}
            </a>
          ))}
        </div>
        <CommandMenu
          groups={groups}
          triggerLabel="menu"
          onRun={({ id }) => {
            if (id === "swarm") replaySwarm();
            else window.location.hash = id;
          }}
        />
        <a className="nav-action" href="#contact">Say hi</a>
      </nav>
    </header>
  );
}

function Hero() {
  return (
    <section id="hero" className="relative isolate">
      <div className="hero-grid mx-auto max-w-6xl">
        <div className="hero-copy">
          <div className="friday-home" data-friday-home="" aria-hidden="true" />
          <p data-swarm-block="" className="hero-name">
            Chaitanya Dhamdhere{" "}
            <span className="hero-name__place">
              <MapPin aria-hidden="true" />
              Mumbai
            </span>
          </p>
          <div data-swarm-block="" className="telemetry">
            <MumbaiClock /> <span>Open to work</span>
          </div>
          <h1>
            Engineering, AI,
            <br />
            <em>Building with emerging tech. Thinking in <Sketch>markets.</Sketch></em>
          </h1>
          <p className="intro">
            Somewhere between AI engineering and go-to-market.
          </p>
          <div className="hero-links">
            <a href={getResumePath()} target="_blank" rel="noreferrer">Resume<LinkMark /></a>
            <a href="#featured">Featured work<LinkMark direction="down" /></a>
          </div>
        </div>
        <HeroPass />
      </div>
    </section>
  );
}

function Footer() {
  const [visits, setVisits] = useState<number>();
  useEffect(() => {
    // The dev server has no /api. In production the endpoint decides which domains count.
    if (import.meta.env.DEV || ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) return;
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/visitors", { method: "POST" });
        if (response.ok) setVisits((await response.json()).count);
      } catch {
        // The footer stays usable offline.
      }
    }, 1500);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <footer>
      <div className="foot mx-auto max-w-6xl">
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>Made with ❤️ by Chaitanya</span>
          {visits !== undefined && (
            <span className="tabular-nums" title="Total since launch. Coming back after 30 minutes counts as a new visit.">
              {visits.toLocaleString("en-IN")} total {visits === 1 ? "visit" : "visits"}
            </span>
          )}
        </span>
        <a href="#hero">Back to top<LinkMark direction="up" /></a>
      </div>
    </footer>
  );
}

// Navigation state changes on scroll. Keep the chapter trees mounted and stable.
const Chapters = memo(function Chapters() {
  return (
    <>
        <Hero />
        <AboutSection />
        <p className="ink-note mx-auto max-w-6xl">
          Drawn to the confluence of <span>engineering, economics, and enterprise.</span>
        </p>
        <ExperienceSection />
        <p className="ink-note mx-auto max-w-6xl">
          Intrigued by the interplay between <span>technological innovation and market dynamics.</span>
        </p>
        <ProjectsSection />
        <GitHubActivity />
        <SkillsSection />
        <BeyondSection />
        <ContactSection />
    </>
  );
});

export default function Index() {
  useChapterMotion();
  const active = useSectionSpy(ids);
  return (
    <TooltipProvider className="fui portfolio font-mono">
      <SwarmIntro />
      <NightSky />
      <Navbar active={active} />
      <main data-chapter={active}>
        <Chapters />
      </main>
      <Footer />
      <Friday />
      <Toaster />
    </TooltipProvider>
  );
}
