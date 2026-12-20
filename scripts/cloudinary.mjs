// Run locally with Node 22+. No credentials are bundled with the client.
import { createHash } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { basename, extname } from "node:path";
import { parseEnv } from "node:util";

const cloud = "dlejfav7z";
const base = "https://res.cloudinary.com/" + cloud + "/image/upload/";
const manifest = "src/data/cloudinary.json";
const current = JSON.parse(await readFile(manifest, "utf8"));
const apply = process.argv.includes("--upload");

// Only assets used by the portfolio, never source files or private drafts.
const names = (directory, extension, files) =>
  files.split(" ").map(name => "/" + directory + "/" + name + "." + extension);
const paths = [
  "/id-photo.jpg", "/avatar.png", "/verifyr-preview.png",
  "/logos/oviguide.jpeg", "/logos/fresh-at-home.svg", "/logos/kjsce.svg",
  ...names("projects", "jpg", "countersign ensure fresh-at-home marg nigrani spend stack vocal vouch"),
  ...names("projects", "svg", "argus aurafit clinqy forescale friday gemini-tooling go-agent-harness jobpilot journalmate proofgraph reprove signet swarmui tensorwitness"),
  ...names("journal", "jpg", "classmates codecell delhi devfest-mumbai dinner ethglobal lunch market mountain new-delhi stage strawberries workbench"),
  ...names("studio", "webp", "codecell mini-badge mini-bench mini-cafe mini-camera mini-campus mini-class mini-delhi mini-delivery mini-devfest mini-dinner mini-disks mini-eth mini-headset mini-hirex mini-jio mini-mail mini-mango mini-mountain mini-ovi mini-stage mini-whynot"),
];
const sha = data => createHash("sha256").update(data).digest("hex");
const files = await Promise.all(paths.map(async path => {
  const bytes = await readFile("public" + path);
  return { path, bytes, hash: sha(bytes) };
}));
const pending = files.filter(({ path, hash }) => current[path]?.hash !== hash);
console.log(paths.length + " images, " + pending.length + " pending, " +
  (pending.reduce((n, f) => n + f.bytes.length, 0) / 1048576).toFixed(2) + " MiB");
if (!apply || !pending.length) process.exit(0);

const local = await readFile(".env.local", "utf8").catch(error => {
  if (error.code !== "ENOENT") throw error;
  return "";
});
const env = { ...parseEnv(local), ...process.env };
const preset = env.CLOUDINARY_UPLOAD_PRESET;
const auth = URL.parse(env.CLOUDINARY_URL || "");
if (env.CLOUDINARY_URL && !auth) throw new Error("Malformed CLOUDINARY_URL in the environment.");
if (auth ? (auth.protocol !== "cloudinary:" || auth.hostname !== cloud || !auth.username || !auth.password) : !preset) {
  throw new Error("Configure CLOUDINARY_URL for " + cloud + " or CLOUDINARY_UPLOAD_PRESET in .env.local");
}

async function upload({ path, bytes, hash }) {
  const form = new FormData();
  const id = "portfolio" + path.slice(0, -extname(path).length) + "-" + hash.slice(0, 16);
  form.set("file", new Blob([bytes]), basename(path));
  form.set("public_id", id);
  if (auth) {
    const timestamp = String(Math.floor(Date.now() / 1000));
    form.set("timestamp", timestamp);
    form.set("overwrite", "false");
    form.set("api_key", decodeURIComponent(auth.username));
    form.set("signature", sha("overwrite=false&public_id=" + id + "&timestamp=" + timestamp + decodeURIComponent(auth.password)));
  } else {
    form.set("upload_preset", preset);
  }
  const response = await fetch("https://api.cloudinary.com/v1_1/" + cloud + "/image/upload", {
    method: "POST", body: form, signal: AbortSignal.timeout(60000), redirect: "error"
  });
  if (!response.ok) throw new Error(path + " upload failed (HTTP " + response.status + "). Check credentials, preset and format permissions.");
  const result = await response.json();
  const url = result.secure_url;
  if (result.public_id !== id || !url?.startsWith(base + "v" + result.version + "/"))
    throw new Error("Unexpected public ID or URL for " + path + ". Check preset settings.");
  const width = path === "/id-photo.jpg" ? 800 : path.startsWith("/studio/") ? 400
    : path.startsWith("/journal/") ? 720 : path.startsWith("/logos/") ? 88 : 960;
  const delivery = path.startsWith("/projects/") && path.endsWith(".svg")
    ? url : url.replace(base, base + "f_auto,q_auto:good,c_limit,w_" + width + "/");
  const check = await fetch(delivery, {
    headers: { Accept: "image/avif,image/webp,image/*" }, signal: AbortSignal.timeout(30000)
  });
  if (!check.ok || !check.headers.get("content-type")?.startsWith("image/") || !(await check.arrayBuffer()).byteLength)
    throw new Error("Delivery verification failed for " + path);
  return { hash, url };
}

// Checkpoint only verified URLs. Reruns skip unchanged files.
for (const file of pending) {
  current[file.path] = await upload(file);
  const tmp = manifest + "." + process.pid + ".tmp";
  await writeFile(tmp, JSON.stringify(current, null, 2) + "\n");
  await rename(tmp, manifest);
  console.log("Verified " + file.path);
}
