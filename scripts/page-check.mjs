import { gzipSync } from "node:zlib";
// Page harness: loads the portfolio in real Chrome, scrolls through every
// chapter and checks it against the budgets in docs/page-harness.md. Saves a
// screenshot per chapter and exits non-zero on any miss.
//
//   node scripts/page-check.mjs [out-dir] [base-url]

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const OUT = process.argv[2] ?? "page-check";
const BASE = process.argv[3] ?? "http://127.0.0.1:4179"; // production preview: npm run build && npx vite preview --port 4179
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

// Budgets. Keep in step with docs/page-harness.md.
const BUDGET = {
  firstLoadKB: 900, // everything transferred before the first idle
  totalKB: 3500, // after scrolling the whole page
  webgl: 1, // live WebGL contexts at once
  scrollP95: 20, // ms between frames while scrolling
  longTasks: 3, // tasks over 50 ms while scrolling
};
const CHAPTERS = ["hero", "about", "experience", "projects", "skills", "beyond", "contact"];

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--use-angle=metal", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
let bytes = 0;
// /_vercel/ scripts only exist on Vercel itself
page.on("console", (m) => m.type() === "error" && !/_vercel|404 \(Not Found\)/.test(m.text()) && errors.push(m.text()));
page.on("response", (r) => r.status() >= 400 && !r.url().includes("/_vercel/") && errors.push(`${r.status()} ${r.url()}`));
page.on("pageerror", (e) => errors.push(String(e)));
// Count what a compressing host (Vercel) sends: text is gzipped, media as is.
page.on("response", async (r) => {
  const type = r.headers()["content-type"] ?? "";
  r.body().then(
    (b) => (bytes += /javascript|css|html|json|svg|text/.test(type) ? gzipSync(b).length : b.length),
    () => {},
  );
});

// Count live WebGL contexts and long tasks from inside the page.
await page.addInitScript(() => {
  window.__gl = 0;
  window.__glMax = 0;
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const ctx = get.call(this, type, ...rest);
    if (ctx && /webgl/.test(type) && !this.__counted) {
      this.__counted = true;
      window.__gl++;
      window.__glMax = Math.max(window.__glMax, window.__gl);
      ctx.getExtension("WEBGL_lose_context");
      this.addEventListener("webglcontextlost", () => window.__gl--);
    }
    return ctx;
  };
  window.__long = [];
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(e.duration))).observe({
    type: "longtask",
    buffered: true,
  });
});

const t0 = Date.now();
await page.goto(`${BASE}/?intro=0`, { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
const firstKB = bytes / 1024;
const loadMs = Date.now() - t0;
const lcp = await page.evaluate(
  () =>
    new Promise((res) => {
      new PerformanceObserver((l) => {
        const e = l.getEntries();
        res(e[e.length - 1]?.startTime ?? 0);
      }).observe({ type: "largest-contentful-paint", buffered: true });
      setTimeout(() => res(0), 1000);
    }),
);

const rows = [];
for (const id of CHAPTERS) {
  // Scroll there the way a reader does: wheel steps, measuring frame gaps.
  const gaps = await page.evaluate(async (sid) => {
    window.__long.length = 0;
    const el = document.getElementById(sid);
    if (!el) return null;
    const target = el.getBoundingClientRect().top + scrollY;
    const out = [];
    let last = performance.now();
    let done = false;
    const tick = (t) => {
      out.push(t - last);
      last = t;
      if (!done) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    const step = Math.sign(target - scrollY) * 90;
    while (Math.abs(target - scrollY) > 100) {
      window.scrollBy(0, step);
      await new Promise((r) => requestAnimationFrame(r));
    }
    window.scrollTo(0, target);
    await new Promise((r) => setTimeout(r, 600));
    done = true;
    return out.slice(2);
  }, id);
  if (!gaps) {
    rows.push({ id, fails: ["chapter not found"] });
    continue;
  }
  await page.waitForTimeout(1200);
  await page.screenshot({ path: join(OUT, `${id}.png`) });
  const sorted = [...gaps].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  const long = await page.evaluate(() => window.__long.filter((d) => d > 50).length);
  const gl = await page.evaluate(() => window.__gl);
  const fails = [];
  if (p95 > BUDGET.scrollP95) fails.push(`scroll p95 ${p95.toFixed(1)}ms > ${BUDGET.scrollP95}`);
  if (long > BUDGET.longTasks) fails.push(`${long} long tasks > ${BUDGET.longTasks}`);
  if (gl > BUDGET.webgl) fails.push(`${gl} WebGL views live > ${BUDGET.webgl}`);
  rows.push({ id, p95, frames: gaps.length, long, gl, fails });
}
const totalKB = bytes / 1024;
const glMax = await page.evaluate(() => window.__glMax);

const global = [];
if (firstKB > BUDGET.firstLoadKB) global.push(`first load ${firstKB.toFixed(0)} KB > ${BUDGET.firstLoadKB}`);
if (totalKB > BUDGET.totalKB) global.push(`whole page ${totalKB.toFixed(0)} KB > ${BUDGET.totalKB}`);
if (errors.length) global.push(`console errors: ${errors.slice(0, 4).join(" | ")}`);

console.log(`load ${loadMs} ms  LCP ${lcp.toFixed(0)} ms  first ${firstKB.toFixed(0)} KB  total ${totalKB.toFixed(0)} KB  max WebGL ${glMax}`);
for (const r of rows) {
  const mark = r.fails.length ? "FAIL" : "ok  ";
  console.log(
    `${mark} ${r.id.padEnd(11)}` +
      (r.p95 !== undefined ? ` scroll p95 ${r.p95.toFixed(1).padStart(5)}ms  long ${r.long}  webgl ${r.gl}` : "") +
      (r.fails.length ? `  ← ${r.fails.join("; ")}` : ""),
  );
}
for (const g of global) console.log(`FAIL ${g}`);
writeFileSync(join(OUT, "report.json"), JSON.stringify({ budget: BUDGET, loadMs, lcp, firstKB, totalKB, glMax, rows, global, errors }, null, 2));
await browser.close();
const failed = global.length + rows.filter((r) => r.fails.length).length;
console.log(failed ? `\n${failed} check(s) failed. Screenshots in ${OUT}/` : `\nAll checks passed. Screenshots in ${OUT}/`);
process.exit(failed ? 1 : 0);
