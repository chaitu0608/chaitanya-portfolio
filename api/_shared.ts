import type { IncomingMessage, ServerResponse } from "node:http";

/** The helpers Vercel adds to Node's request and response. */
export type ApiRequest = IncomingMessage & { body?: unknown; cookies: Partial<Record<string, string>> };
export type ApiResponse = ServerResponse & {
  status(code: number): ApiResponse;
  json(body: unknown): ApiResponse;
};

const SITES = new Set([
  "https://www.cdhamdhere.xyz",
  "https://cdhamdhere.xyz",
  "https://www.chaitanyadhamdhere.tech",
  "https://chaitanyadhamdhere.tech",
]);
const LOCAL = /^http:\/\/localhost:\d+$/;

/** Browsers always send Origin with a POST, so a request without one is a script. */
export function fromOurSite(req: ApiRequest): boolean {
  const origin = req.headers.origin ?? "";
  if (req.headers["sec-fetch-site"] === "cross-site") return false;
  return SITES.has(origin) || (process.env.VERCEL_ENV !== "production" && LOCAL.test(origin));
}

/**
 * Allow `max` requests per address in each window. Memory is per server instance, so this slows
 * abuse down rather than stopping it; a hard limit belongs in the Vercel Firewall.
 */
export function rateLimiter(max: number, windowMs: number) {
  const seen = new Map<string, { count: number; resetAt: number }>();
  return function limited(req: ApiRequest): boolean {
    // Vercel sets x-real-ip itself; a client cannot choose it.
    const ip = String(req.headers["x-real-ip"] ?? req.socket?.remoteAddress ?? "unknown");
    const now = Date.now();
    if (seen.size > 5000) for (const [key, entry] of seen) if (now > entry.resetAt) seen.delete(key);
    if (seen.size > 5000) seen.clear();
    const entry = seen.get(ip);
    if (!entry || now > entry.resetAt) {
      seen.set(ip, { count: 1, resetAt: now + windowMs });
      return false;
    }
    entry.count += 1;
    return entry.count > max;
  };
}
