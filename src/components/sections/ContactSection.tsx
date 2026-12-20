import { LinkMark } from "@/components/sections/LinkMark";
import { headings } from "@/data/editorial";
import { ChapterHeading } from "@/components/sections/Sketch";
import { useState, type FormEvent } from "react";
import { toast } from "@/lib/fabricui/toast";
import { contactInfo } from "@/data/portfolio";
import { MEET_URL } from "@/data/links";

function ContactForm() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [mailto, setMailto] = useState("");

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMailto("");
    const form = event.currentTarget;
    const fields = new FormData(form);
    const read = (key: string) => String(fields.get(key) ?? "").trim();
    const name = read("name"),
      email = read("email"),
      message = read("message");
    if (!name || !email || !message)
      return setNotice("Please complete all fields.");
    const subject = encodeURIComponent("Portfolio message from " + name);
    const body = encodeURIComponent(
      "Hi Chaitanya,\n\n" + message + "\n\n—\n" + name + "\n" + email,
    );
    const draft =
      "mailto:" + contactInfo.email + "?subject=" + subject + "&body=" + body;
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          message,
          website: read("website"),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 503 && data.fallback === "mailto") {
        setMailto(draft);
        setNotice("Send the draft in your email app.");
        window.location.href = draft;
      } else if (response.ok && data.ok) {
        toast({ kind: "success", title: "message sent" });
        form.reset();
      } else {
        setMailto(draft);
        setNotice(
          data.error || "Couldn’t send. Open your email app to send the draft.",
        );
      }
    } catch {
      setMailto(draft);
      setNotice("Connection failed. Try again or send the draft by email.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="ct-form" onSubmit={send} onInput={() => { setMailto(""); setNotice(""); }}>
      <label>
        <span>From</span>
        <input name="name" placeholder="Your name" autoComplete="name" maxLength={120} required />
      </label>
      <label>
        <span>Reply to</span>
        <input type="email" name="email" placeholder="you@example.com" autoComplete="email" maxLength={254} required />
      </label>
      <label className="ct-letter">
        <span>Note</span>
        <textarea name="message" placeholder="Hi Chaitanya, …" rows={4} maxLength={5000} required />
      </label>
      <input name="website" hidden tabIndex={-1} autoComplete="off" />
      <div className="actions">
        <button type="submit" disabled={busy}>
          {busy ? "Sending…" : "Send message"}
        </button>
        {mailto && <a href={mailto}>Open draft in email<LinkMark /></a>}
      </div>
      <small role="status">{notice}</small>
    </form>
  );
}

async function copyEmail() {
  try {
    await navigator.clipboard.writeText(contactInfo.email);
    toast({ kind: "success", title: "email copied" });
  } catch {
    toast({ kind: "error", title: "Select the email address to copy it." });
  }
}

export function ContactSection() {
  return (
    <section id="contact" className="chapter mx-auto max-w-6xl">
      <ChapterHeading title={headings.contact} index={5} />
      <div className="ct-single">
        <div className="ct-address">
          <p className="ct-lead">
            What are you working on? Send me a few lines. I usually reply within a day.
          </p>
          <div className="ct-mail">
            <a href={"mailto:" + contactInfo.email}>{contactInfo.email}</a>
            <button
              type="button"
              className="bracket-link"
              onClick={copyEmail}
              aria-label="Copy email"
            >
              Copy
            </button>
          </div>
          <nav className="channels ct-links">
            <a className="bracket-link" href={MEET_URL} target="_blank" rel="noreferrer">Google Meet<LinkMark /></a>
            <a
              className="bracket-link"
              href={"https://wa.me/" + contactInfo.phone.replace(/\D/g, "")}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp<LinkMark />
            </a>
          </nav>
        </div>
        <ContactForm />
      </div>
    </section>
  );
}
