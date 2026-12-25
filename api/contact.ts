import { fromOurSite, rateLimiter, type ApiRequest, type ApiResponse } from "./_shared.js";

// One plain address: no lists, display names or quotes that could change who a reply goes to.
const EMAIL_REGEX = /^[^\s@,;:<>()[\]"\\]+@[^\s@,;:<>()[\]"\\]+\.[^\s@,;:<>()[\]"\\]+$/;
const MAX_BODY_BYTES = 24_000;

const limited = rateLimiter(5, 15 * 60 * 1000);

/** Drop control characters. Line breaks survive only where they are allowed. */
function clean(value: unknown, maxLen: number, multiline = false): string {
  if (typeof value !== "string") return "";
  // eslint-disable-next-line no-control-regex
  const text = value.slice(0, maxLen * 2).replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f\u2028\u2029]/g, "");
  return (multiline ? text.replace(/\n{4,}/g, "\n\n\n") : text.replace(/\s+/g, " ")).trim().slice(0, maxLen);
}

function readBody(req: ApiRequest): Record<string, unknown> | undefined {
  try {
    // Vercel parses the body on first read, and throws on broken JSON.
    const body = req.body;
    return body && typeof body === "object" ? (body as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!fromOurSite(req)) {
    return res.status(403).json({ error: "Forbidden" });
  }

  // A form on another page can post text/plain without a preflight; only accept JSON.
  if (req.headers["content-type"]?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    return res.status(415).json({ error: "Unsupported content type" });
  }

  if (Number(req.headers["content-length"]) > MAX_BODY_BYTES) {
    return res.status(413).json({ error: "Payload too large" });
  }

  if (limited(req)) {
    return res.status(429).json({ error: "Too many requests. Try again later." });
  }

  const body = readBody(req);
  if (!body) return res.status(400).json({ error: "Invalid input" });

  // Honeypot: people never see this field.
  if (body.website) return res.status(200).json({ ok: true });

  const name = clean(body.name, 120);
  const email = clean(body.email, 254);
  const message = clean(body.message, 5000, true);

  if (!name || !email || !message) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  if (!EMAIL_REGEX.test(email)) {
    return res.status(400).json({ error: "Invalid input" });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: "Contact API not configured", fallback: "mailto" });
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM_EMAIL ?? "Portfolio <onboarding@resend.dev>",
        to: [process.env.CONTACT_TO_EMAIL ?? "c.dhamdhere@somaiya.edu"],
        reply_to: email,
        subject: `Portfolio message from ${name}`,
        text: [
          `New message from your portfolio`,
          ``,
          `Name: ${name}`,
          `Email: ${email}`,
          ``,
          message,
          ``,
          `—`,
          `Sent via the contact form on ${new URL(req.headers.origin!).hostname}`,
        ].join("\n"),
      }),
    });

    if (!response.ok) {
      console.error("[contact] Resend error:", response.status);
      return res.status(502).json({ error: "Failed to send email" });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("[contact]", err instanceof Error ? err.message : "unknown");
    return res.status(500).json({ error: "Server error" });
  }
}
