import { Music2, X } from "lucide-react";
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
].map((id, i) => ({
  id,
  label: "0" + (i + 1) + ". " + id,
}));
const groups = [
  { name: "Navigate", items: [{ id: "hero", label: "Home" }, ...sections] },
];

function Navbar() {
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
          <span className="hidden md:inline">chaitanya dhamdhere</span>
        </a>
        <div className="nav-links">
          {sections.map(({ id, label }) => (
            <a key={id} href={"#" + id}>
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
          [ resume ↗ ]
        </ButtonLink>
        <ButtonLink href="#contact" compact>
          say hi →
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
          <h1>
            chaitanya
            <br />
            dhamdhere
          </h1>
          <p className="intro">
            <span>&gt;</span> computer engineering @ kjsce · building practical
            ai, developer tools &amp; products that ship.
          </p>
          <div className="flex gap-3">
            <ButtonLink className="see-work" href="#projects">
              see projects ↓
            </ButtonLink>
            <ButtonLink href="#contact">say hi →</ButtonLink>
          </div>
          <SocialLinks />
        </div>
        <div className="pass">
          <Suspense fallback={null}>
            <IdCard
              name="Chaitanya Dhamdhere"
              role="Software Engineer · Builder"
              org="KJSCE · Mumbai"
              year="2026"
              member="CD / 0608"
              access="Portfolio"
              zoom={false}
            />
          </Suspense>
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
    <footer className="mx-auto max-w-6xl">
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
    </footer>
  );
}

export default function Index() {
  return (
    <TooltipProvider className="fui portfolio font-mono">
      <Navbar />
      <main>
        <Hero />
        <AboutSection />
        <ExperienceSection />
        <ProjectsSection />
        {sections.slice(3).map(({ id, label }) => (
          <section key={id} id={id} className="chapter mx-auto max-w-6xl">
            <h2>{label.replace(". ", "_")}</h2>
          </section>
        ))}
      </main>
      <Footer />
      <MusicPill />
    </TooltipProvider>
  );
}
