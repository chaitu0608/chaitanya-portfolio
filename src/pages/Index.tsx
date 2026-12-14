import { lazy, Suspense, useState } from "react";
import { ArrowUpRight, Music2, X } from "lucide-react";
import { Avatar } from "@/components/fabricui/avatar";
import { Badge } from "@/components/fabricui/badge";
import { Button, ButtonLink } from "@/components/fabricui/button";
import { CommandMenu } from "@/components/fabricui/command";
import { Gradient } from "@/components/fabricui/gradient";
import { PullCord } from "@/components/fabricui/pull-cord";
import { TooltipProvider } from "@/components/fabricui/tooltip";
import { FORTUNES } from "@/components/log/fortunes";
import { contactInfo } from "@/data/portfolio";
import { useTheme } from "@/hooks/use-theme";
import { getResumePath } from "@/lib/resume";

const IdCard = lazy(() => import("@/components/fabricui/id-card").then(m => ({ default: m.IdCard })));
const sections = ["about", "experience", "projects", "skills", "beyond", "contact"].map((id, i) => ({
  id, label: "0" + (i + 1) + ". " + id,
}));
const groups = [{ name: "Navigate", items: [{ id: "hero", label: "Home" }, ...sections] }];

function Navbar() {
  const { resolved, toggleTheme } = useTheme();
  return (
    <header className="site-header">
      <nav aria-label="Portfolio">
        <a href="#hero" className="flex items-center gap-3 font-semibold" aria-label="Chaitanya Dhamdhere, home">
          <Avatar size="sm" decorative status="online">
            <img src="/avatar.png" className="size-8 rounded-full object-cover" alt="" />
          </Avatar>
          <span className="hidden sm:inline">chaitanya dhamdhere</span>
        </a>
        <div className="nav-links">
          {sections.map(({id,label}) => <a key={id} href={"#" + id}>{label}</a>)}
        </div>
        <CommandMenu groups={groups} triggerLabel="Navigate" onRun={({id}) => { window.location.hash = id; }} />
        <ButtonLink href={getResumePath()} compact>[ resume ↗ ]</ButtonLink>
        <PullCord className="theme-cord" length={42} checked={resolved === "light"}
          onCheckedChange={toggleTheme} label="Light theme" sound={false} />
      </nav>
    </header>
  );
}

function Hero() {
  return (
    <section id="hero" className="relative isolate">
      <Gradient aria-hidden="true" className="hero-light" variant="silk" speed={0.25}
        colors={["#050505", "#12352d", "#3b9073"]} interactive={false} />
      <div className="hero-grid mx-auto max-w-6xl">
        <div className="hero-copy">
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
            <span className="muted">// portfolio · v2</span>
            <Badge variant="success" dot>open to internships &amp; collabs</Badge>
          </div>
          <h1>Chaitanya Dhamdhere</h1>
          <p className="intro muted">Computer Engineering student building practical AI, developer tools, and full-stack products that actually ship.</p>
          <dl className="spec">
            <dt>role</dt><dd>Software Engineer · Builder</dd>
            <dt>base</dt><dd>Mumbai, IN</dd>
            <dt>exp</dt><dd>RxGPT · Jio Platforms</dd>
            <dt>edu</dt><dd>KJSCE '27</dd>
          </dl>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={getResumePath()} primary>View Resume <ArrowUpRight size={16} /></ButtonLink>
            <ButtonLink href={contactInfo.githubUrl}>GitHub</ButtonLink>
            <ButtonLink href="#contact">Get in touch</ButtonLink>
          </div>
        </div>
        <div className="pass">
          <Suspense fallback={null}>
            <IdCard name="Chaitanya Dhamdhere" role="Software Engineer · Builder"
              org="KJSCE · Mumbai" year="2026" member="CD / 0608" access="Portfolio" zoom={false} />
          </Suspense>
        </div>
      </div>
    </section>
  );
}

function MusicPill() {
  const [open, setOpen] = useState(false);
  const { resolved } = useTheme();
  return (
    <aside className="music fixed z-40 flex flex-col items-end gap-2">
      {open && <iframe title="chaitu101 on Apple Music" allow="encrypted-media"
        src={"https://embed.music.apple.com/in/playlist/chaitu101/pl.u-AkAm81pUx87R2zE?theme=" + resolved} />}
      <Button variant="ghost" aria-label="chaitu101 on Apple Music" aria-expanded={open} onClick={() => setOpen(!open)}
        data-tip={open ? "Close playlist" : "Apple Music"}>
        {open ? <X size={16} /> : <Music2 size={16} />} <span className="hidden sm:inline">chaitu101</span>
      </Button>
    </aside>
  );
}

function Footer() {
  const [index, setIndex] = useState(0);
  const fortune = FORTUNES[index];
  return (
    <footer className="mx-auto max-w-6xl">
      <Button variant="ghost" onClick={() => setIndex(i => (i + 1) % FORTUNES.length)}>$ fortune</Button>
      <p aria-live="polite">{fortune.quote} — {fortune.author}</p>
      <p>made with ❤️ by chaitu // 2026</p>
    </footer>
  );
}

export default function Index() {
  return (
    <TooltipProvider className="fui font-sans">
      <Navbar />
      <main>
        <Hero />
        {sections.map(({id,label}) => (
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
