// Self-test for the TV build without a TV (add-old-tv-es5-build): simulates the Chromium 69
// gaps (the built-ins the old webview lacks), loads scripts/tv-polyfills.js the way the TV page
// does (first script), then imports the sign-in chain exactly like auth-boot.js does. Catches
// "this API is missing on the old engine" and module-init crashes before a TV round-trip is
// needed. Usage: node scripts/tv-selftest.mjs
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { registerHooks } from "node:module";

// maps the build's "/y-es5/..." imports to files under web/y-es5/ (a browser resolves them
// against the page origin; Node needs the mapping)
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("/y-es5/")) {
      return nextResolve(pathToFileURL(path.join(root, "web", specifier.slice(1))).href, context);
    }
    return nextResolve(specifier, context);
  },
});

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let failed = false;
process.on("unhandledRejection", (e) => {
  console.error("UNHANDLED REJECTION:", (e && (e.stack || e.message)) || e);
  failed = true;
});

// ------------------------------------------------------------------ DOM + browser shims
function el(id) {
  const e = {
    id: id || "", style: {}, dataset: {},
    classList: {
      _s: new Set(),
      add(...c) { c.forEach((x) => this._s.add(x)); },
      remove(...c) { c.forEach((x) => this._s.delete(x)); },
      contains(c) { return this._s.has(c); },
      toggle(c) { this._s.has(c) ? this._s.delete(c) : this._s.add(c); },
    },
    value: "", textContent: "", innerHTML: "", hidden: false, disabled: false, checked: false, title: "",
    setAttribute() {}, getAttribute: () => null, removeAttribute() {}, hasAttribute: () => false,
    addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true,
    appendChild(x) { return x; }, append() {}, prepend() {}, before() {}, after() {}, replaceWith() {}, remove() {},
    insertBefore(x) { return x; }, removeChild(x) { return x; },
    focus() {}, blur() {}, click() {}, scrollIntoView() {}, select() {},
    querySelector: () => el(), querySelectorAll: () => [],
    closest: () => null, matches: () => false, contains: () => false,
    getBoundingClientRect: () => ({ width: 100, height: 40, top: 0, left: 0, right: 100, bottom: 40 }),
    parentNode: null, parentElement: null, firstChild: null, lastChild: null, children: [], childNodes: [],
    options: [], selectedIndex: 0, files: [],
    checkValidity: () => true, reportValidity: () => true, setCustomValidity() {},
  };
  return e;
}
const byId = new Map();
globalThis.document = {
  readyState: "complete", title: "", cookie: "", visibilityState: "visible", hidden: false,
  documentElement: el("html"), head: el("head"), body: el("body"),
  getElementById: (id) => (byId.has(id) ? byId.get(id) : (byId.set(id, el(id)), byId.get(id))),
  createElement: (tag) => el(tag), createElementNS: (ns, tag) => el(tag),
  createTextNode: (t) => ({ textContent: t }),
  createTreeWalker: () => ({ nextNode: () => null }),
  createDocumentFragment: () => el("fragment"),
  addEventListener() {}, removeEventListener() {},
  querySelector: () => el(), querySelectorAll: () => [],
};
globalThis.window = globalThis;
// window event methods (the browser's window has them; Node's global does not)
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
globalThis.dispatchEvent = () => true;
globalThis.NodeFilter = { SHOW_TEXT: 4, SHOW_ELEMENT: 1, SHOW_ATTRIBUTE: 2 };
globalThis.Element = class Element {};
globalThis.HTMLElement = class HTMLElement extends globalThis.Element {};
globalThis.Node = class Node {};
globalThis.Option = function Option(text) { this.textContent = text; };
globalThis.screen = { width: 1920, height: 1080, availWidth: 1920, availHeight: 1080, colorDepth: 24, pixelDepth: 24 };
globalThis.matchMedia = (q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false });
globalThis.CSS = { supports: () => false };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => "" });
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
globalThis.cancelAnimationFrame = (h) => clearTimeout(h);
class ObserverStub { observe() {} unobserve() {} disconnect() {} }
globalThis.MutationObserver = globalThis.IntersectionObserver = globalThis.ResizeObserver = ObserverStub;
globalThis.history = { pushState() {}, replaceState() {}, back() {}, go() {}, forward() {}, state: null, length: 1 };
Object.defineProperty(globalThis, "navigator", {
  configurable: true,
  value: {
    language: "ru-RU", languages: ["ru-RU", "ru", "en-US", "en"],
    userAgent: "Mozilla/5.0 (SMART-TV; LINUX; Tizen 5.5) AppleWebKit/537.36 (KHTML, like Gecko) 69.0.3497.106/5.5 TV Safari/537.36",
    maxTouchPoints: 0, platform: "Linux armv8l", hardwareConcurrency: 4, vendor: "",
    sendBeacon: () => true,
  },
});
globalThis.location = {
  href: "http://192.167.1.146:8080/login?r=%2F", origin: "http://192.167.1.146:8080",
  protocol: "http:", host: "192.167.1.146:8080", hostname: "192.167.1.146", port: "8080",
  pathname: "/login", search: "?r=%2F", hash: "",
  replace(u) { this.href = String(u); }, assign(u) { this.href = String(u); }, reload() {},
  toString() { return this.href; },
};
function memStore() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear(), get length() { return m.size; } };
}
globalThis.localStorage = memStore();
globalThis.sessionStorage = memStore();
globalThis.fetch = (u) => Promise.resolve({
  ok: false, status: 401, statusText: "Unauthorized", url: String(u),
  // code_sign_in true: the harness walks the same path the TV takes (code view + QR render)
  json: () => Promise.resolve({ code_sign_in: true, guests: false, invite_only: false, settings: null, user: null }),
  text: () => Promise.resolve(""), headers: { get: () => null },
});

// ------------------------------------------------------------------ simulate Chromium 69 gaps
const GAPS = [
  ["Intl", "RelativeTimeFormat"], ["Intl", "DisplayNames"], ["Intl", "PluralRules"], ["Intl", "getCanonicalLocales"],
];
for (const [o, p] of GAPS) if (globalThis[o] && p in globalThis[o]) delete globalThis[o][p];
for (const [o, p] of [["Array", "prototype", "at"], ["Object", "hasOwn"], ["Object", "fromEntries"], ["Promise", "allSettled"]]) {
  const target = p === undefined ? globalThis[o] : (o === "Array" ? Array.prototype : globalThis[o]);
  if (target && p in target) delete target[p];
}
if (globalThis.queueMicrotask) delete globalThis.queueMicrotask;
if (globalThis.structuredClone) delete globalThis.structuredClone;

// ------------------------------------------------------------------ load the polyfills like the TV page does
const poly = fs.readFileSync(path.join(root, "web", "y-es5", "polyfills.js"), "utf8");
new Function(poly)();
console.log("polyfills loaded; gaps simulated: Intl.RelativeTimeFormat back?", typeof Intl.RelativeTimeFormat,
  "| Array.at back?", typeof Array.prototype.at, "| Object.hasOwn back?", typeof Object.hasOwn);

// ------------------------------------------------------------------ page structure: polyfills first
for (const [page, first] of [["auth-tv.html", "auth-boot.js"], ["index-tv.html", "entry-tv.js"]]) {
  const html = fs.readFileSync(path.join(root, "web", "y-es5", page), "utf8");
  const iP = html.indexOf("polyfills.js"), iF = html.indexOf(first);
  if (iP < 0 || iF < 0 || iP > iF) {
    console.error(`PAGE STRUCTURE FAILED: ${page} - polyfills.js missing or not before ${first}`);
    failed = true;
  } else {
    console.log(`${page}: polyfills.js loads before ${first} ok`);
  }
}

// ------------------------------------------------------------------ import the sign-in chain (auth-boot's job)
try {
  await import(pathToFileURL(path.join(root, "web", "y-es5", "auth-page.js")).href);
  console.log("sign-in chain: imported ok");
} catch (e) {
  console.error("SIGN-IN CHAIN FAILED:", (e && (e.stack || e.message)) || e);
  failed = true;
}
await new Promise((r) => setTimeout(r, 600));   // let ready.then callbacks and fetches settle

// ------------------------------------------------------------------ smoke: relative-time formatting
try {
  const i18n = await import(pathToFileURL(path.join(root, "web", "y-es5", "i18n.js")).href);
  for (const [secs, why] of [[90, "1 минуту назад"], [7200, "2 часа назад"], [86400 * 3, "3 дня назад"], [86400 * 400, "месяцы/годы"]]) {
    console.log(`fmtAgo(${secs}) [${why}]:`, i18n.fmtAgo(secs));
  }
} catch (e) {
  console.error("I18N SMOKE FAILED:", (e && (e.stack || e.message)) || e);
  failed = true;
}

if (failed) { console.error("SELFTEST: FAILURES above"); process.exit(1); }
console.log("SELFTEST: ok");
// force-exit: the code view polls the server in a loop (as on a real TV waiting for approval),
// which would keep the process alive forever
process.exit(0);
