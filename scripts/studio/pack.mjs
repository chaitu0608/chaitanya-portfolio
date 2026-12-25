// Packs rendered frames into the looping turns and stills the site uses. Needs blender, ffmpeg, aomenc and cwebp.
//   blender -b --factory-startup -P scripts/studio/objects.py -- <frames dir> 144 1 [name ...]
//   blender -b --factory-startup -P scripts/studio/objects.py -- <stills dir> 1 3 bench cafe ...
//   node scripts/studio/pack.mjs <frames dir> [stills dir] [name ...]
import { execFile } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { promisify } from "node:util";

const seconds = 9; // one full turn
const turns = 3; // then it rests, facing forward. Turn.tsx starts it again.
const poses = 48, across = 8; // the sheet the cursor turns through
const sheets = process.argv.includes("--sheets"); // only the cursor sheets
const [, , frames, stills, ...only] = process.argv.filter(a => a !== "--sheets");
const exec = promisify(execFile), run = (cmd, ...args) => exec(cmd, args, { maxBuffer: 1 << 26 });
const temp = mkdtempSync(`${tmpdir()}/turn-`), files = readdirSync(frames);
const names = files.filter(f => f.endsWith("-000.png")).map(f => f.slice(0, -8)).filter(n => !only.length || only.includes(n));
const webp = (from, to, quality) => run("cwebp", "-quiet", "-q", quality, "-alpha_q", "80", "-m", "6", "-sharp_yuv", from, "-o", to);

async function turn(name) {
  const count = files.filter(f => f.startsWith(`${name}-`) && /-\d{3}\.png$/.test(f)).length;
  const input = ["-y", "-loglevel", "error", "-framerate", `${count}/${seconds}`, "-i", `${frames}/${name}-%03d.png`];
  const at = `${temp}/${name}`, out = `public/studio/turn-${name}.avif`;
  const aom = (track, level, ...more) => run("aomenc", `${at}.${track}.y4m`, "--ivf", "-o", `${at}.${track}.ivf`, "--end-usage=q", `--cq-level=${level}`,
    "--cpu-used=3", "--threads=2", "--row-mt=1", "--kf-max-dist=9999", "--lag-in-frames=35", "--passes=2", "-q", ...more);
  if (!sheets) {
    // Colour and transparency are separate AV1 tracks: AVIF wants the second one to be greyscale.
    await run("ffmpeg", ...input, "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", `${at}.c.y4m`);
    await run("ffmpeg", ...input, "-vf", "alphaextract,scale=out_range=pc,format=yuv420p", "-strict", "-1", `${at}.a.y4m`);
    await Promise.all([aom("c", 52), aom("a", 54, "--monochrome")]);
    await run("ffmpeg", "-y", "-loglevel", "error", "-i", `${at}.c.ivf`, "-i", `${at}.a.ivf`, "-map", "0", "-map", "1", "-c", "copy",
      "-bsf:v:0", "av1_metadata=color_primaries=1:transfer_characteristics=13:matrix_coefficients=1:color_range=tv", "-bsf:v:1", "av1_metadata=color_range=pc", "-loop", String(turns), out);
    const still = `${stills}/${name}-000.png`, large = stills && readdirSync(stills).includes(`${name}-000.png`);
    await webp(large ? still : `${frames}/${name}-000.png`, `public/studio/still-${name}.webp`, "80");
  }
  // One picture of the whole turn, for the cursor. It only loads when somebody reaches for the object.
  const sheet = `select='not(mod(n,${count / poses}))',tile=${across}x${poses / across}`, spin = `public/studio/spin-${name}.avif`;
  await run("ffmpeg", ...input, "-frames:v", "1", "-vf", `${sheet},scale=out_color_matrix=bt709:out_range=tv,format=yuv420p`, `${at}.c.y4m`);
  await run("ffmpeg", ...input, "-frames:v", "1", "-vf", `alphaextract,${sheet},scale=out_range=pc,format=yuv420p`, "-strict", "-1", `${at}.a.y4m`);
  await Promise.all([aom("c", 40, "--limit=1"), aom("a", 44, "--monochrome", "--limit=1")]);
  await run("ffmpeg", "-y", "-loglevel", "error", "-i", `${at}.c.ivf`, "-i", `${at}.a.ivf`, "-map", "0", "-map", "1", "-c", "copy",
    "-bsf:v:0", "av1_metadata=color_primaries=1:transfer_characteristics=13:matrix_coefficients=1:color_range=tv", "-bsf:v:1", "av1_metadata=color_range=pc", spin);
  console.log(name, count, Math.round(statSync(out).size / 1024) + " KB, sheet", Math.round(statSync(spin).size / 1024) + " KB");
  for (const end of ["c.y4m", "a.y4m", "c.ivf", "a.ivf"]) rmSync(`${at}.${end}`);
  return statSync(out).size;
}

let total = 0;
const next = async () => { for (let name; (name = names.shift());) { const size = await turn(name); total += size; } };
await Promise.all([next(), next(), next()]);
rmSync(temp, { recursive: true });
console.log("turns total", Math.round(total / 1024) + " KB");
