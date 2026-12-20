import { createHash } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";

const sites = new Set(["https://www.cdhamdhere.xyz", "https://cdhamdhere.xyz"]);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "POST" || !sites.has(req.headers.origin ?? "") ||
      req.headers["sec-fetch-site"] === "cross-site" || process.env.VERCEL_ENV === "preview") {
    return res.status(403).end();
  }

  // Keep the counter namespace server-side. No visitor data goes to CountAPI.
  const key = createHash("sha256").update("portfolio-visits-" + (process.env.VERCEL_PROJECT_ID || "cdhamdhere.xyz")).digest("hex").slice(0, 32);
  const returning = req.cookies.portfolio_seen === "1";
  try {
    const result = await fetch(`https://countapi.mileshilliard.com/api/v1/${returning ? "get" : "hit"}/${key}`, {
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    });
    if (!result.ok) return res.status(503).end();
    const { value } = await result.json();
    if (!Number.isSafeInteger(value) || value < 0) return res.status(503).end();
    if (!returning) {
      res.setHeader("Set-Cookie", "portfolio_seen=1; Path=/api/visitors; Max-Age=34560000; HttpOnly; Secure; SameSite=Lax");
    }
    return res.json({ count: value });
  } catch {
    return res.status(503).end();
  }
}
