import { headings } from "@/data/editorial";
import { Reveal, Sketch } from "@/components/sections/Sketch";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/fabricui/button";
import { Field, FieldLabel, Input } from "@/components/fabricui/input";
import { Textarea } from "@/components/fabricui/textarea";
import { toast } from "@/lib/fabricui/toast";
import { contactInfo } from "@/data/portfolio";
import { MEET_URL } from "@/data/links";
import { getResumePath } from "@/lib/resume";

const channels = [
  ["github", contactInfo.githubUrl],
  ["linkedin", contactInfo.linkedinUrl],
  ["x", contactInfo.twitterUrl],
  ["book a call", MEET_URL],
  ["résumé", getResumePath()],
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
    <form className="ct-form" onSubmit={send}>
      <Field>
        <FieldLabel>Name</FieldLabel>
        <Input name="name" autoComplete="name" maxLength={120} required />
      </Field>
      <Field>
        <FieldLabel>Email</FieldLabel>
        <Input
          type="email"
          name="email"
          autoComplete="email"
          maxLength={254}
          required
        />
      </Field>
      <Field>
        <FieldLabel>Message</FieldLabel>
        <Textarea rows={4} resizable name="message" maxLength={5000} required />
      </Field>
      <input name="website" hidden tabIndex={-1} autoComplete="off" />
      <div className="actions">
        <Button type="submit" disabled={busy}>
          {busy ? "sending…" : "send message"}
        </Button>
        <a className="bracket-link" href={mailto}>
          open in mail app
        </a>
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
      <header>
        <h2><Reveal text={headings.contact[0]} /> <Sketch>{headings.contact[1]}</Sketch></h2>
      </header>
      <div className="ct-single">
        <p className="ct-lead">
          Building something, hiring, or just want to talk shop? I reply within
          a day.
        </p>
        <div className="ct-mail">
          <a href={"mailto:" + contactInfo.email}>{contactInfo.email}</a>
          <button
            type="button"
            className="bracket-link"
            onClick={copyEmail}
            aria-label="Copy email"
          >
            copy
          </button>
        </div>
        <nav className="channels ct-links">
          {channels.map(
            ([label, url]) =>
              url && (
                <a
                  key={label}
                  className="bracket-link"
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {label}
                </a>
              ),
          )}
          <a
            className="bracket-link"
            href={"https://wa.me/" + contactInfo.phone.replace(/\D/g, "")}
            target="_blank"
            rel="noreferrer"
          >
            whatsapp
          </a>
        </nav>
        <ContactForm />
      </div>
    </section>
  );
}
