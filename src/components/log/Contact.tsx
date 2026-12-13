import { useState } from "react";
import { contactInfo } from "@/data/portfolio";
import { Resume, Socials, SectionLabel } from "../site/shared";
export function Contact({ email }: { email: () => void }) {
  const [status, setStatus] = useState("Copy");
  async function copy() {
    try {
      await navigator.clipboard.writeText(contactInfo.email);
      setStatus("Copied");
    } catch {
      setStatus("Select the address to copy");
    }
  }
  return (
    <section id="contact">
      <SectionLabel>08 / Contact</SectionLabel>
      <h2>Let’s talk.</h2>
      <div className="actions">
        <button className="btn primary" onClick={email}>
          Email me
        </button>
        <Resume />
        <a href="/meet" className="btn">
          Book a call ↗
        </a>
        <Socials />
      </div>
      <button className="more" onClick={copy}>
        {contactInfo.email} · <span aria-live="polite">{status}</span>
      </button>
    </section>
  );
}
