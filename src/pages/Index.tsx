import { LinkMark } from "@/components/sections/LinkMark";
import { GitHubActivity } from "@/components/sections/GitHubActivity";
import { Sketch } from "@/components/sections/Sketch";
import { Friday } from "@/components/Friday";
import { Imprint } from "@/components/Imprint";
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
import { lazy, Suspense, useState } from "react";
import { CommandMenu } from "@/components/fabricui/command";
import { TooltipProvider } from "@/components/fabricui/tooltip";
import { getResumePath } from "@/lib/resume";

const IdCard = lazy(() =>
  import("@/components/fabricui/id-card").then((m) => ({ default: m.IdCard })),
);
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
];

const ids = groups[0].items.map((item) => item.id);
function Navbar({ active }: { active: string }) {
  return (
    <header className="site-header">
      <nav aria-label="Portfolio">
        <a href="#hero" className="nav-signature" aria-label="Chaitu0608, home">Chaitu0608</a>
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
            window.location.hash = id;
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
        <div className="pass">
          <Imprint />
          <Suspense fallback={null}>
            <IdCard
              name="Chaitanya Dhamdhere"
              role="Software Engineer · Builder"
              org="KJSCE · Mumbai"
              year="2026"
              member="CD / 0608"
              access="Portfolio"
              photo="/id-photo.jpg"
              scale={1.3}
              spin
              zoom={false}
              entrance={false}
            />
          </Suspense>
        </div>
      </div>
    </section>
  );
}

// The Apple Music playlist is switched off for now; set this to true to bring it back.
const SHOW_MUSIC = false;

function MusicPill() {
  const [open, setOpen] = useState(false);
  return (
    <aside className="music fixed z-40 flex flex-col items-end gap-2" data-open={open}>
      {open && (
        <iframe
          title="chaitu101 on Apple Music"
          allow="encrypted-media"
          src="https://embed.music.apple.com/in/playlist/chaitu101/pl.u-AkAm81pUx87R2zE?theme=dark"
        />
      )}
      <button
        type="button"
        className="music-toggle"
        aria-label={open ? "Close the chaitu101 playlist" : "Open the chaitu101 playlist on Apple Music"}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="music-bars" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span>{open ? "close" : "chaitu101"}</span>
      </button>
    </aside>
  );
}

function Footer() {
  return (
    <footer>
      <div className="foot mx-auto max-w-6xl">
        <span>Made with ❤️ by Chaitu</span>
        <a href="#hero">Back to top<LinkMark direction="up" /></a>
      </div>
    </footer>
  );
}

export default function Index() {
  useChapterMotion();
  const active = useSectionSpy(ids);
  return (
    <TooltipProvider className="fui portfolio font-mono">
      <SwarmIntro />
      <NightSky />
      <Navbar active={active} />
      <main data-chapter={active}>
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
      </main>
      <Footer />
      {SHOW_MUSIC && <MusicPill />}
      <Friday />
      <Toaster />
    </TooltipProvider>
  );
}
