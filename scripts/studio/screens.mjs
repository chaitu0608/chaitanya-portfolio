// Draws the artwork that goes on the 3D models' screens and labels.
// node scripts/studio/screens.mjs  (needs puppeteer-core and Chrome)
import p from "puppeteer-core";
const here = new URL("./", import.meta.url).pathname;
const b = await p.launch({ headless: true, executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", args: ["--allow-file-access-from-files"] });
const page = await b.newPage();
await page.setViewport({ width: 1300, height: 900 });
await page.goto("file://" + here + "screens.html");
await page.evaluate(() => { document.body.style.background = "transparent"; return document.fonts.ready; });
for (const el of await page.$$("section")) {
  const id = await el.evaluate(e => e.id);
  await el.screenshot({ path: here + "tex/" + id + ".png", omitBackground: true });
}
b.process().kill("SIGKILL"); process.exit(0);
