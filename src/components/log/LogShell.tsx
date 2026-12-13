import { Hero } from "../site/Hero";
import { Work } from "./Work";
import { NowBuilding, AiLab } from "../site/Building";
import { Experience } from "./Experience";
import { Skills } from "./Skills";
import { About } from "./About";
import { Photos } from "./Photos";
import { Contact } from "./Contact";
import { LogFooter } from "./LogFooter";
export function LogShell({ email }: { email: () => void }) {
  return (
    <div className="wrap">
      <main id="main">
        <Hero email={email} />
        <Work />
        <NowBuilding />
        <AiLab />
        <Experience />
        <Skills />
        <About />
        <Photos />
        <Contact email={email} />
      </main>
      <LogFooter />
    </div>
  );
}
