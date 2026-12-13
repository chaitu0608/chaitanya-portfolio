import { lazy, Suspense, useState } from "react";
import { LogShell } from "@/components/log/LogShell";
import { LogNav } from "@/components/log/LogNav";
import { CommandPalette } from "@/components/CommandPalette";
const ContactModal = lazy(() => import("@/components/ContactModal"));
export default function Index() {
  const [compose, setCompose] = useState(false);
  const email = () => setCompose(true);
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <LogNav email={email} />
      <LogShell email={email} />
      <CommandPalette onContactClick={email} />
      {compose && (
        <Suspense fallback={null}>
          <ContactModal isOpen onClose={() => setCompose(false)} />
        </Suspense>
      )}
    </>
  );
}
