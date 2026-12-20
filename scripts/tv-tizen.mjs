// Build the TubeHaus TV app for Samsung (Tizen) from this repo, package it signed and install it on your TV:
//   node scripts/tv-tizen.mjs http://192.168.1.10:8080 -s author -t 192.168.1.50
// The same files the release workflow puts in TubeHaus-Tizen-project-<version>.zip
// (.github/workflows/tv-apps.yml), with your server's address built in so the app on the TV opens
// the server by itself. Signing needs a certificate profile made for your TV in Tizen Studio
// (tv-apps/README.md); installing needs the TV in developer mode and sdb.
// Without -t it only builds and packages. Run it again to update the app on the TV: the package
// id is fixed, so the TV keeps the app's storage (the saved address) across updates.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const USAGE = `Builds the TubeHaus TV app for Samsung (Tizen), packages it signed, installs it on your TV.

Usage: node scripts/tv-tizen.mjs [options] [server address]

  <server address>       your TubeHaus server, e.g. http://192.168.1.10:8080
                         (or TUBEHAUS_URL from .env)
  -s, --profile <name>   certificate profile name for signing (Tizen Studio Certificate Manager)
  -t, --tv <ip>          install on the TV at this IP (developer mode; sdb connects to it)
  -o, --out <dir>        output directory (default: build/tizen)
  -h, --help             this help

Example: node scripts/tv-tizen.mjs http://192.168.1.10:8080 -s author -t 192.168.1.50`;

function fail(msg, hint) {
  console.error("error: " + msg);
  if (hint) console.error(hint);
  process.exit(1);
}

// ------------------------------------------------------------------ arguments
let url = null, profile = null, tvIp = null, outDir = path.join(root, "build", "tizen");
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const need = (flag) => {
    const v = argv[i + 1];
    if (!v || v.startsWith("-")) fail(`${flag} needs a value`, USAGE);
    i++;
    return v;
  };
  if (a === "-h" || a === "--help") { console.log(USAGE); process.exit(0); }
  else if (a === "-s" || a === "--profile") profile = need(a);
  else if (a === "-t" || a === "--tv") tvIp = need(a);
  else if (a === "-o" || a === "--out") outDir = path.resolve(need(a));
  else if (a.startsWith("-")) fail(`unknown option ${a}`, USAGE);
  else if (url === null) url = a;
  else fail(`unexpected argument ${a}`, USAGE);
}

// ------------------------------------------------------------------ server address: argument, or TUBEHAUS_URL from .env
if (!url) {
  try {
    for (const line of fs.readFileSync(path.join(root, ".env"), "utf8").split("\n")) {
      const m = line.match(/^\s*(?:export\s+)?TUBEHAUS_URL\s*=\s*(.*)$/);
      if (!m) continue;
      let v = m[1].trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      v = v.trim();
      if (v && !v.startsWith("#")) { url = v; break; }
    }
  } catch (e) { }
}
if (!url) fail("no server address",
  "give it as the first argument (http://192.168.1.10:8080) or set TUBEHAUS_URL in .env");
if (!/^https?:\/\/[^\s"'<>]+$/i.test(url)) fail(`not a web address: ${url}`, "expected http://host[:port]");
if (!profile) fail("no certificate profile",
  "give -s <profile>: the name of the Samsung certificate profile made for your TV\n" +
  "(Tizen Studio Certificate Manager, see tv-apps/README.md)");

// ------------------------------------------------------------------ tools: tizen always, sdb only when installing
function findTool(name, homePaths) {
  for (const dir of (process.env.PATH || "").split(":")) {
    const p = path.join(dir, name);
    try { fs.accessSync(p, fs.constants.X_OK); return p; } catch (e) { }
  }
  for (const p of homePaths) { try { fs.accessSync(p, fs.constants.X_OK); return p; } catch (e) { } }
  return null;
}
const TIZEN_HINT = "install the Tizen Studio command line tools (the web-cli installer from developer.tizen.org)\n" +
  "and put tizen and sdb on your PATH";
const tizen = findTool("tizen", [path.join(os.homedir(), "tizen-studio-cli", "tools", "ide", "bin", "tizen")]);
if (!tizen) fail("tizen CLI not found", TIZEN_HINT);
let sdb = null;
if (tvIp) {
  sdb = findTool("sdb", [path.join(os.homedir(), "tizen-studio-cli", "tools", "sdb")]);
  if (!sdb) fail("sdb not found (needed to install on the TV)", TIZEN_HINT);
}

// ------------------------------------------------------------------ build the project, like the release workflow does
const projDir = path.join(outDir, "project");
fs.rmSync(projDir, { recursive: true, force: true });
fs.mkdirSync(projDir, { recursive: true });

// index.html from tv-apps/start.html with the address built in after the localStorage read:
// the address saved on the TV still wins, but a first install opens the server by itself
const anchor = 'try { saved = localStorage.getItem(KEY); } catch (e) { }';
let html = fs.readFileSync(path.join(root, "tv-apps", "start.html"), "utf8");
if (!html.includes(anchor)) fail("tv-apps/start.html no longer has the localStorage line the address is built in after");
html = html.replace(anchor, () => anchor + '\n  if (!saved) saved = ' + JSON.stringify(url) + ";");
// Samsung TVs block inline <script> in sideloaded apps (the page renders, but no JS runs:
// the address is not loaded and the remote does nothing): move the script into an external
// app.js, which the TV executes; the rest of the page is untouched
const script = html.match(/<script>([\s\S]*?)<\/script>/);
if (!script) fail("tv-apps/start.html no longer has an inline <script> to move into app.js");
fs.writeFileSync(path.join(projDir, "app.js"), script[1]);
html = html.replace(script[0], () => '<script src="app.js"></script>');
fs.writeFileSync(path.join(projDir, "index.html"), html);

// config.xml from tv-apps/tizen/config.xml with the release version, like the workflow's sed
const cm = fs.readFileSync(path.join(root, "CHANGELOG.md"), "utf8").match(/^## v(\d+(?:\.\d+)*)/m);
if (!cm) fail("no version like '## v2.10.0' at the top of CHANGELOG.md");
const version = cm[1];
let xml = fs.readFileSync(path.join(root, "tv-apps", "tizen", "config.xml"), "utf8");
xml = xml.replace(/ version="[^"]*" viewmodes/, () => ` version="${version}" viewmodes`);
fs.writeFileSync(path.join(projDir, "config.xml"), xml);

// icon.png, 117x117 like the workflow; sips is built into macOS
const iconSrc = path.join(root, "web", "y", "icon-512.png");
if (!fs.existsSync(iconSrc)) fail("no " + path.relative(root, iconSrc));
const r = spawnSync("sips", ["-z", "117", "117", iconSrc, "--out", path.join(projDir, "icon.png")], { encoding: "utf8" });
if (r.status !== 0 || !fs.existsSync(path.join(projDir, "icon.png"))) fail("sips could not make icon.png", (r.stderr || "").trim());
console.log(`built the project (TubeHaus ${version}) in ${path.relative(root, projDir) || projDir}`);

// ------------------------------------------------------------------ package signed: tizen package, profile from Certificate Manager
const widgetName = (xml.match(/<name>([^<]+)<\/name>/) || [])[1] || "TubeHaus";
// a profile tizen does not know makes an unsigned .wgt (the TV would refuse it): look it up first
function profilesFiles() {
  const files = [path.join(os.homedir(), "tizen-studio-cli-data", "profile", "profiles.xml")];
  try {
    const cfg = fs.readFileSync(path.join(path.dirname(path.dirname(path.dirname(tizen))), ".tizen-cli-config"), "utf8");
    const m = cfg.match(/^default\.profiles\.path=(.*)$/m);
    if (m && m[1].trim()) files.unshift(m[1].trim());
  } catch (e) { }
  return files;
}
let profilesXml = "";
for (const p of profilesFiles()) { try { profilesXml += fs.readFileSync(p, "utf8"); } catch (e) { } }
if (!profilesXml.includes(`"${profile}"`)) {
  const known = [...new Set((profilesXml.match(/name="([^"]+)"/g) || []).map((s) => s.slice(6, -1)))];
  fail(`certificate profile "${profile}" not found`,
    "create it in Tizen Studio Certificate Manager (a Samsung certificate for your TV, see tv-apps/README.md)" +
    (known.length ? `\nprofiles on this machine: ${known.join(", ")}` : "\nno certificate profiles on this machine yet"));
}
const pkg = spawnSync(tizen, ["package", "-t", "wgt", "-s", profile, "-o", outDir, "--", projDir],
  { encoding: "utf8", timeout: 300000 });
const pkgOut = ((pkg.stdout || "") + (pkg.stderr || "")).trim();
if (/Not found tizen (author )?signature/.test(pkgOut)) {
  try { fs.rmSync(path.join(outDir, widgetName + ".wgt"), { force: true }); } catch (e) { }
  fail(`certificate profile "${profile}" did not sign the package`,
    "recreate it in Tizen Studio Certificate Manager (a Samsung certificate for your TV, see tv-apps/README.md)");
}
if (pkg.status !== 0) fail("tizen package failed:\n" + pkgOut);
let wgt = path.join(outDir, widgetName + ".wgt");
if (!fs.existsSync(wgt)) {
  // some tizen versions put the .wgt somewhere under -o; take the newest one there
  const found = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".wgt")) found.push(p);
    }
  })(outDir);
  if (!found.length) fail("tizen package reported success but no .wgt appeared");
  wgt = found.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
}
console.log(`packaged ${path.relative(root, wgt) || wgt}`);

// ------------------------------------------------------------------ install on the TV: sdb connect, then sdb install (tizen install as fallback)
if (tvIp) {
  const hint = "check that the TV is on, in developer mode (Apps, type 12345, your computer's IP, restart the TV),\n" +
    "that the IP is right, and confirm the pairing dialog on the TV (its passphrase)";
  const c = spawnSync(sdb, ["connect", tvIp], { encoding: "utf8", timeout: 90000 });
  const cOut = ((c.stdout || "") + (c.stderr || "")).trim();
  if (c.error || c.status !== 0 || /error|failed/i.test(cOut)) {
    fail(`could not connect to the TV at ${tvIp}` + (cOut ? `:\n${cOut}` : ""), hint);
  }
  console.log(`connected to the TV at ${tvIp}`);
  // sdb install really installs on some devices, but on Samsung TVs it only pushes the file:
  // require a real install confirmation in its output, otherwise fall back to tizen install
  const i = spawnSync(sdb, ["install", wgt], { encoding: "utf8", timeout: 180000 });
  const iOut = ((i.stdout || "") + (i.stderr || "")).trim();
  const sdbInstalled = !i.error && i.status === 0 && !/error|fail/i.test(iOut) && /installed|install completed/i.test(iOut);
  if (!sdbInstalled) {
    // fallback: tizen install on the serial sdb sees
    const d = spawnSync(sdb, ["devices"], { encoding: "utf8", timeout: 15000 });
    const serial = ((d.stdout || "").split("\n").slice(1).map((l) => l.trim().split(/\s+/)[0]).find((s) => s)) || "";
    const t = serial ? spawnSync(tizen, ["install", "-n", wgt, "-s", serial], { encoding: "utf8", timeout: 180000 }) : null;
    const tOut = t ? ((t.stdout || "") + (t.stderr || "")).trim() : "";
    if (!t || t.error || t.status !== 0 || !/successfully installed/i.test(tOut)) {
      fail(`installing on the TV failed (sdb install: ${iOut || i.error || "exit " + i.status})` +
        (t ? `, tizen install: ${tOut}` : ", and sdb shows no device for tizen install"), hint);
    }
    console.log("installed with tizen install (sdb install only pushes on this TV)");
  } else {
    console.log("installed on the TV");
  }
  console.log(`open TubeHaus in the TV's apps list; it opens ${url} by itself`);
} else {
  console.log(`package ready; install it with sdb, or run again with -t <tv ip> to install it`);
}
