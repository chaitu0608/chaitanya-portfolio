import { chromium } from "playwright-core";
const [url, out] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log("console", m.type(), m.text().slice(0, 400)); });
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.goto(url, { waitUntil: "networkidle" });
await page.waitForTimeout(3000);
await page.addStyleTag({ content: "main,footer,.site-header,.dev-dock,.music,.world-labels,.world-drive{visibility:hidden!important}" });
const steps = JSON.parse(process.argv[4] || "[]");
let i = 0;
for (const js of steps) {
  const r = await page.evaluate(js);
  if (r !== undefined) console.log("eval", i, JSON.stringify(r));
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${out}/d${i++}.png` });
}
await browser.close();
