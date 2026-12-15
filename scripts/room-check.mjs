// Room harness: walks every stop of the night room in real Chrome, measures
// each one against the budgets in docs/world-harness.md, saves a screenshot per
// stop and exits non-zero when any budget is missed.
//
//   node scripts/room-check.mjs [out-dir] [base-url]
//
// Needs the dev server (the stage exposes window.__room only in dev).

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const OUT = process.argv[2] ?? "room-check";
const BASE = process.argv[3] ?? "http://127.0.0.1:4178";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

// Budgets. Keep in step with docs/world-harness.md.
const BUDGET = { calls: 120, p95: 20, triangles: 400_000, cover: 0.45 };
const STOPS = [
  ["hero", "desk"],
  ["experience", "pinboard"],
  ["projects", "bench"],
  ["skills", "shelf"],
  ["beyond", "window"],
  ["contact", "door"],
];

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu-rasterization", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
const missing = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e)));
page.on("response", (r) => {
  if (/\/studio\/room\//.test(r.url()) && r.status() >= 400) missing.push(`${r.status()} ${r.url()}`);
});

await page.goto(`${BASE}/?intro=0`, { waitUntil: "networkidle" });
await page.waitForFunction(() => window.__room, null, { timeout: 30_000 });
await page.evaluate(() => window.__room.ready);

const rows = [];
for (const [id, name] of STOPS) {
  await page.evaluate((sid) => {
    const el = document.getElementById(sid);
    if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY);
  }, id);
  await page.waitForTimeout(2500); // let the camera arrive
  await page.evaluate(() => window.__room.resetStats());
  await page.waitForTimeout(2000); // measure two seconds of frames at rest
  const s = await page.evaluate(() => window.__room.stats());
  await page.screenshot({ path: join(OUT, `${name}.png`) });
  // How much of the screen opaque page panels hide: sample a grid and ask
  // whether anything above the canvas paints a solid background there.
  s.cover = await page.evaluate(() => {
    const solid = (el) => {
      for (let e = el; e && e !== document.body; e = e.parentElement) {
        const cs = getComputedStyle(e);
        const m = cs.backgroundColor.match(/rgba?\(([^)]+)\)/);
        const a = m ? Number(m[1].split(",")[3] ?? 1) : 0;
        if (a > 0.6 || cs.backgroundImage !== "none" && !e.classList.contains("room-scrim")) return true;
        if (e.matches("section, main")) return false;
      }
      return false;
    };
    let hit = 0;
    let n = 0;
    for (let y = 0.12; y < 0.94; y += 0.04)
      for (let x = 0.02; x < 0.98; x += 0.04) {
        const el = document.elementFromPoint(innerWidth * x, innerHeight * y);
        n++;
        if (el && !el.closest(".room-canvas, .room-scrim") && solid(el)) hit++;
      }
    return hit / n;
  });
  const fails = [];
  if (s.calls > BUDGET.calls) fails.push(`calls ${s.calls} > ${BUDGET.calls}`);
  if (s.triangles > BUDGET.triangles) fails.push(`triangles ${s.triangles} > ${BUDGET.triangles}`);
  if (s.frames > 30 && s.p95 > BUDGET.p95) fails.push(`p95 ${s.p95.toFixed(1)}ms > ${BUDGET.p95}ms`);
  if (s.cover > BUDGET.cover) fails.push(`panels hide ${(s.cover * 100).toFixed(0)}% of the room > ${BUDGET.cover * 100}%`);
  const want = STOPS.findIndex(([sid]) => sid === id);
  if (Math.abs(s.rail - want) > 0.05) fails.push(`camera at rail ${s.rail.toFixed(2)}, not at its stop ${want}`);
  if (s.frames <= 30) fails.push(`only ${s.frames} frames measured (render loop idle or throttled)`);
  rows.push({ stop: name, ...s, fails });
}

const global = [];
if (errors.length) global.push(`console errors: ${errors.slice(0, 5).join(" | ")}`);
if (missing.length) global.push(`missing room assets: ${missing.join(", ")}`);
if (rows[0]?.baked !== "desk+room") global.push(`desk not baked (stage reports "${rows[0]?.baked}")`);

for (const r of rows) {
  const mark = r.fails.length ? "FAIL" : "ok  ";
  console.log(
    `${mark} ${r.stop.padEnd(9)} calls ${String(r.calls).padStart(4)}  tris ${String(r.triangles).padStart(7)}  ` +
      `p50 ${r.p50.toFixed(1).padStart(5)}ms  p95 ${r.p95.toFixed(1).padStart(5)}ms  rail ${r.rail.toFixed(2)}  cover ${(r.cover * 100).toFixed(0).padStart(3)}%` +
      (r.fails.length ? `  ← ${r.fails.join("; ")}` : ""),
  );
}
for (const g of global) console.log(`FAIL ${g}`);
writeFileSync(join(OUT, "report.json"), JSON.stringify({ budget: BUDGET, rows, global, errors }, null, 2));
await browser.close();
const failed = global.length + rows.filter((r) => r.fails.length).length;
console.log(failed ? `\n${failed} check(s) failed. Screenshots in ${OUT}/` : `\nAll checks passed. Screenshots in ${OUT}/`);
process.exit(failed ? 1 : 0);
