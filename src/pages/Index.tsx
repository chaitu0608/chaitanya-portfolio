import { DevDock } from "@/components/DevDock";
import { scrollToTarget } from "@/lib/scroll/scroll";
import { useChapterMotion } from "@/hooks/useChapterMotion";

import { useSectionSpy } from "@/components/log/useSectionSpy";
import { MumbaiClock } from "@/components/sections/Telemetry";
import { SkillsSection } from "@/components/sections/SkillsSection";
import { BeyondSection } from "@/components/sections/BeyondSection";
import { ContactSection } from "@/components/sections/ContactSection";
import { Toaster } from "@/components/fabricui/toast";
import {
  Music2,
  X,
  Fingerprint,
  FileText,
} from "lucide-react";
import { AboutSection, SocialLinks } from "@/components/sections/AboutSection";
import { ExperienceSection } from "@/components/sections/ExperienceSection";
import { ProjectsSection } from "@/components/sections/ProjectsSection";
import { lazy, Suspense, useState } from "react";
import { Avatar } from "@/components/fabricui/avatar";
import { Button, ButtonLink } from "@/components/fabricui/button";
import { Badge } from "@/components/fabricui/badge";
import { CommandMenu } from "@/components/fabricui/command";
import { TooltipProvider } from "@/components/fabricui/tooltip";
import { FORTUNES } from "@/components/log/fortunes";
import { getResumePath } from "@/lib/resume";

const MumbaiWorld = lazy(() =>
  import("@/world/mumbai/MumbaiWorld").then((m) => ({ default: m.MumbaiWorld })),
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
    <header className="site-header" data-entry={active === "hero"}>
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
          <span className="brand-name">chaitu0608</span>
        </a>
        {active !== "hero" && (
          <Button variant="ghost" onClick={() => scrollToTarget(0)}>↑ Sea link</Button>
        )}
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
        <ButtonLink href="#contact" className="nav-contact" primary compact>
          Contact <span aria-hidden="true">↗</span>
        </ButtonLink>
      </nav>
    </header>
  );
}

function Hero() {
  return (
    <section id="hero" className="relative isolate" data-place="sealink">
      <div className="hero-grid mx-auto max-w-6xl">
        <div className="hero-copy">
          {/* Who, kept small: the line is the headline, not the name. */}
          <div className="hero-id" data-swarm-block="">
            <Avatar size="sm" decorative status="online">
              <img src="/avatar.png" className="size-8 rounded-full object-cover" alt="" />
            </Avatar>
            <span className="hero-id__name">Chaitanya Dhamdhere</span>
            <Badge size="sm" className="hero-id__chip">
              <Fingerprint size={12} /> CD/0608
            </Badge>
            <span className="hero-id__meta">
              In Mumbai, where it&apos;s <MumbaiClock />. Engineering at KJSCE, class of 2027.
            </span>
          </div>
          <h1>
            <span className="px-reveal">AI for the problem first,</span>
            <br />
            <em className="px-reveal">the code second.</em>
          </h1>
          <p className="intro">
            I build <mark>developer tools and AI products</mark> in Mumbai. Away from the keyboard, I help my family trade mangoes and strawberries.
          </p>
          {/* Type, not boxes: a lead line with a drawn underline, and a quiet second. */}
          <div className="hero-cta">
            <a className="ink-link ink-link--lead" href="#about">
              <span>Start with me</span>
              <svg className="ink-link__line" viewBox="0 0 220 12" preserveAspectRatio="none" aria-hidden="true">
                <path d="M2 8 C 40 3, 90 11, 130 6 S 196 4, 218 7" />
              </svg>
            </a>
            <a className="ink-link" href="#contact">
              <span>Get in touch</span>
              <svg className="ink-link__line" viewBox="0 0 220 12" preserveAspectRatio="none" aria-hidden="true">
                <path d="M2 7 C 50 9, 110 3, 160 7 S 205 8, 218 6" />
              </svg>
            </a>
          </div>
          <SocialLinks />
        </div>
      </div>
      {/* Where I am now, in one line under the headline. */}
      <div className="hero-foot mx-auto max-w-6xl" aria-label="At a glance">
        <dl className="hero-foot__facts">
          <div>
            <dt>now</dt>
            <dd>Full-stack intern · RxGPT</dd>
          </div>
          <div>
            <dt>before</dt>
            <dd>Software intern · Jio Platforms</dd>
          </div>
          <div>
            <dt>off-hours</dt>
            <dd>Mango &amp; strawberry trade · CodeCell</dd>
          </div>
        </dl>
        <span className="hero-foot__scroll" aria-hidden="true">scroll ↓</span>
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
      <Suspense fallback={null}>
        <MumbaiWorld />
      </Suspense>
      <DevDock active={active} />
      <MusicPill />
      <Toaster />
    </TooltipProvider>
  );
}
