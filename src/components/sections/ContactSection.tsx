import { useState, type FormEvent } from "react";
import {
  Copy,
  Github,
  Linkedin,
  AtSign,
  Calendar,
  FileText,
} from "lucide-react";
import { Badge } from "@/components/fabricui/badge";
import { Button, ButtonLink } from "@/components/fabricui/button";
import { Field, FieldLabel, Input } from "@/components/fabricui/input";
import { Textarea } from "@/components/fabricui/textarea";

import { Signature } from "@/components/fabricui/signature";
import { toast } from "@/lib/fabricui/toast";
import { SpecFrame } from "@/components/ui/SpecFrame";
import { contactInfo } from "@/data/portfolio";
import { MEET_URL } from "@/data/links";
import { getResumePath } from "@/lib/resume";

const channels = [
  ["GitHub", contactInfo.githubUrl, Github],
  ["LinkedIn", contactInfo.linkedinUrl, Linkedin],
  ["X / Twitter", contactInfo.twitterUrl, AtSign],
  ["Book 15m Google Meet ↗", MEET_URL, Calendar],
  ["Resume PDF ↗", getResumePath(), FileText],
] as const;

function ContactForm() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [mailto, setMailto] = useState("mailto:" + contactInfo.email);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    setMailto(draft);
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
        setNotice("Send the draft in your email app.");
        window.location.href = draft;
      } else if (response.ok && data.ok) {
        toast({ kind: "success", title: "message sent" });
        form.reset();
        setMailto("mailto:" + contactInfo.email);
      } else {
        setNotice(
          data.error || "Couldn’t send. Open your email app to send the draft.",
        );
      }
    } catch {
      setNotice("Connection failed. Try again or send the draft by email.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={send}>
      <Field>
        <FieldLabel>--name</FieldLabel>
        <Input name="name" autoComplete="name" maxLength={120} required />
      </Field>
      <Field>
        <FieldLabel>--email</FieldLabel>
        <Input
          type="email"
          name="email"
          autoComplete="email"
          maxLength={254}
          required
        />
      </Field>
      <Field>
        <FieldLabel>--message</FieldLabel>
        <Textarea rows={6} resizable name="message" maxLength={5000} required />
      </Field>
      <input name="website" hidden tabIndex={-1} autoComplete="off" />
      <div className="actions">
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? "sending…" : "send message →"}
        </Button>
        <a href={mailto}>open mail.app ↗</a>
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

function saveDrawing(png: string) {
  const link = document.createElement("a");
  link.href = png;
  link.download = "doodle.png";
  link.click();
}

export function ContactSection() {
  const [revealed, setRevealed] = useState(false);
  return (
    <section id="contact" className="chapter mx-auto max-w-6xl" data-place="city">
      <header>
        <h2>06 // contact</h2>
        <Badge variant="success" dot>
          replies within 24h
        </Badge>
      </header>
      <div className="contact-grid">
        <SpecFrame label="06.A // message">
          <ContactForm />
        </SpecFrame>
        <SpecFrame label="06.B // direct channels">
          <div className="direct">
            <a href={"mailto:" + contactInfo.email}>{contactInfo.email}</a>
            <Button variant="ghost" onClick={copyEmail} aria-label="Copy email">
              <Copy size={15} />
            </Button>
          </div>
          <div className="direct">
            <Button variant="ghost" aria-label={revealed ? "Hide phone number" : "Reveal phone number"}
              aria-pressed={revealed} onClick={() => setRevealed(!revealed)}>
              {revealed ? contactInfo.phone : "+91 ••••• ••" + contactInfo.phone.slice(-3)}
            </Button>
            <a href={"https://wa.me/" + contactInfo.phone.replace(/\D/g, "")}>
              WhatsApp ↗
            </a>
          </div>
          <div className="channel-grid">
            {channels.map(
              ([label, url, Icon]) =>
                url && (
                  <ButtonLink key={label} href={url}>
                    <span className="tile">
                      <Icon size={15} />
                    </span>
                    {label}
                  </ButtonLink>
                ),
            )}
          </div>
          <Signature
            label="drop a doodle or signature"
            defaultEffect="dither"
            submitLabel="Save PNG"
            onSubmit={saveDrawing}
          />
        </SpecFrame>
      </div>
    </section>
  );
}
