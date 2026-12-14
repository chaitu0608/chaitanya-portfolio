import { SwarmIntro } from "@/components/SwarmIntro";
import { useChapterMotion } from "@/hooks/useChapterMotion";

import { useSectionSpy } from "@/components/log/useSectionSpy";
import { MumbaiClock, ProgressSpine } from "@/components/sections/Telemetry";
import { SkillsSection } from "@/components/sections/SkillsSection";
import { BeyondSection } from "@/components/sections/BeyondSection";
import { ContactSection } from "@/components/sections/ContactSection";
import { Toaster } from "@/components/fabricui/toast";
import {
  Music2,
  X,
  Fingerprint,
  ArrowDown,
  ArrowUpRight,
  FileText,
} from "lucide-react";
import { AboutSection, SocialLinks } from "@/components/sections/AboutSection";
import { ExperienceSection } from "@/components/sections/ExperienceSection";
import { ProjectsSection } from "@/components/sections/ProjectsSection";
import { lazy, Suspense, useState } from "react";
import { Avatar } from "@/components/fabricui/avatar";
import { Button, ButtonLink } from "@/components/fabricui/button";
import { CommandMenu } from "@/components/fabricui/command";
import { TooltipProvider } from "@/components/fabricui/tooltip";
import { FORTUNES } from "@/components/log/fortunes";
import { getResumePath } from "@/lib/resume";

const IdCard = lazy(() =>
  import("@/components/fabricui/id-card").then((m) => ({ default: m.IdCard })),
);
const sections = [
  "about",
  "experience",
  "projects",
  "skills",
  "beyond",
  "contact",
].map((id) => ({
  id,
  label: id[0].toUpperCase() + id.slice(1),
}));
const groups = [
  { name: "Navigate", items: [{ id: "hero", label: "Home" }, ...sections] },
];

const ids = groups[0].items.map((item) => item.id);
function Navbar({ active }: { active: string }) {
  return (
    <header className="site-header">
      <nav aria-label="Portfolio">
        <a
          href="#hero"
          className="flex items-center gap-3 font-medium"
          aria-label="Chaitanya Dhamdhere, home"
        >
          <Avatar size="sm" decorative status="online">
            <img
              src="/avatar.png"
              className="size-8 rounded-full object-cover"
              alt=""
            />
          </Avatar>
          <span className="hidden md:inline">chaitu0608</span>
        </a>
        <div className="nav-links">
          {sections.map(({ id, label }) => (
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
          triggerLabel="Navigate"
          onRun={({ id }) => {
            window.location.hash = id;
          }}
        />
        <ButtonLink href={getResumePath()} compact>
          <FileText /> Résumé
        </ButtonLink>
        <ButtonLink href="#contact" primary compact>
          Contact <span aria-hidden="true">↗</span>
        </ButtonLink>
      </nav>
    </header>
  );
}

function Hero() {
  return (
    <section id="hero" className="relative isolate">
      <div className="hero-grid mx-auto max-w-6xl">
        <div className="hero-copy">
          <div data-swarm-block="" className="telemetry">
            <MumbaiClock /> · Mumbai, IN · KJSCE '27 <span>Open to Work</span>
          </div>
          <h1 aria-label="Chaitanya Dhamdhere">
            Chaitanya
            <br />
            <em>Dhamdhere</em>
          </h1>
          <p className="intro">
            I study computer engineering at KJSCE and build developer tools and
            AI products. Outside code, I help my family trade fruit in Mumbai.
          </p>
          <div className="flex gap-3">
            <ButtonLink primary href="#projects">
              Explore projects <ArrowDown />
            </ButtonLink>
            <ButtonLink href="#contact">
              Get in touch <ArrowUpRight />
            </ButtonLink>
          </div>
          <SocialLinks />
        </div>
        <div className="pass">
          <div aria-hidden="true" className="imprint" data-swarm-exclude="">
            <svg viewBox="0 0 480 550" fill="none">
              {Array.from({ length: 32 }, (_, i) => (
                <path
                  key={i}
                  stroke="currentColor"
                  transform={`translate(240 275) rotate(${i * 0.85}) scale(${1 - i * 0.024}) translate(-240 -275)`}
                  d="M329 54C458 88 506 340 365 458C261 545 75 532 33 396C-13 248 131 277 165 162C186 91 230 29 329 54Z"
                />
              ))}
            </svg>
          </div>
          <Suspense fallback={null}>
            <IdCard
              name="Chaitanya Dhamdhere"
              role="Software Engineer · Builder"
              org="KJSCE · Mumbai"
              year="2026"
              member="CD / 0608"
              access="Portfolio"
              zoom={false}
              entrance={false}
            />
          </Suspense>
          <div className="pass-index" data-swarm-block="">
            <Fingerprint size={16} /> CD / 0608 <i aria-hidden="true" /> MUM
          </div>
        </div>
      </div>
    </section>
  );
}

function MusicPill() {
  const [open, setOpen] = useState(false);
  return (
    <aside className="music fixed z-40 flex flex-col items-end gap-2">
      {open && (
        <iframe
          title="chaitu101 on Apple Music"
          allow="encrypted-media"
          src="https://embed.music.apple.com/in/playlist/chaitu101/pl.u-AkAm81pUx87R2zE?theme=dark"
        />
      )}
      <Button
        variant="ghost"
        aria-label="chaitu101 on Apple Music"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        data-tip={open ? "Close playlist" : "Apple Music"}
      >
        {open ? <X size={16} /> : <Music2 size={16} />}{" "}
        <span className="hidden sm:inline">chaitu101</span>
      </Button>
    </aside>
  );
}

function Footer() {
  const [index, setIndex] = useState(0);
  const fortune = FORTUNES[index];
  return (
    <footer>
      <div className="mx-auto max-w-6xl">
        <div className="foot-tools">
          <MumbaiClock /> · <kbd>⌘K</kbd> commands
        </div>
        <Button
          variant="ghost"
          onClick={() => setIndex((i) => (i + 1) % FORTUNES.length)}
        >
          $ fortune
        </Button>
        <p aria-live="polite">
          {fortune.quote} — {fortune.author}
        </p>
        <p>made with ❤️ by chaitu // 2026</p>
        <p>built with React · Vite · Fabric Kit</p>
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
      <ProgressSpine ids={ids} active={active} />
      <Navbar active={active} />
      <main data-chapter={active}>
        <Hero />
        <AboutSection />
        <ExperienceSection />
        <ProjectsSection />
        <SkillsSection />
        <BeyondSection />
        <ContactSection />
      </main>
      <Footer />
      <MusicPill />
      <Toaster />
    </TooltipProvider>
  );
}
