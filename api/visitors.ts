import { createHash } from "node:crypto";
import { fromOurSite, rateLimiter, type ApiRequest, type ApiResponse } from "./_shared.js";

const limited = rateLimiter(30, 10 * 60 * 1000);

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  // Preview deployments share the counter's key, so they must not add to it.
  if (req.method !== "POST" || !fromOurSite(req) || process.env.VERCEL_ENV === "preview") {
    return res.status(403).end();
  }
  if (limited(req)) return res.status(429).end();

  // Keep the counter namespace server-side. No visitor data goes to CountAPI.
  const key = createHash("sha256").update("portfolio-visits-" + (process.env.VERCEL_PROJECT_ID || "cdhamdhere.xyz")).digest("hex").slice(0, 32);
  // A visit ends after 30 quiet minutes, so a refresh does not add to the total.
  const sameVisit = req.cookies.portfolio_visit === "1";
  try {
    const result = await fetch(`https://countapi.mileshilliard.com/api/v1/${sameVisit ? "get" : "hit"}/${key}`, {
      signal: AbortSignal.timeout(4500),
    });
    if (!result.ok) return res.status(503).end();
    const { value } = (await result.json()) as { value: number };
    if (!Number.isSafeInteger(value) || value < 0) return res.status(503).end();
    res.setHeader("Set-Cookie", "portfolio_visit=1; Path=/api/visitors; Max-Age=1800; HttpOnly; Secure; SameSite=Lax");
    return res.json({ count: value });
  } catch {
    return res.status(503).end();
  }
}
