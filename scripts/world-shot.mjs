// usage: node scripts/world-shot.mjs <url> <outdir> [scrollTargets...]
import { chromium } from "playwright-core";
import fs from "node:fs";
const [url, out, ...targets] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log("console", m.type(), m.text().slice(0, 300)); });
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.goto(url, { waitUntil: "networkidle" });
await page.waitForTimeout(6000);
await page.screenshot({ path: `${out}/0-top.png` });
let i = 1;
for (const t of targets) {
  await page.evaluate((sel) => { const el = document.querySelector(sel); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 80, behavior: "instant" }); }, t);
  await page.waitForTimeout(4500);
  await page.screenshot({ path: `${out}/${i++}-${t.replace(/[^a-z0-9]/gi, "")}.png` });
}
await browser.close();
