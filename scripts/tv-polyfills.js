// Guarded polyfills for the built-ins the web app uses but the Chromium 69 TV webview lacks
// (add-old-tv-es5-build). Copied to web/y-es5/polyfills.js by scripts/tv-es5-build.mjs and
// loaded first on the TV page variants. On an engine that already has a built-in, nothing here
// runs: every shim is behind a presence check.
if (!Object.hasOwn) {
  Object.hasOwn = function (o, k) { return o != null && Object.prototype.hasOwnProperty.call(Object(o), k); };
}
if (!Object.fromEntries) {
  Object.fromEntries = function (iterable) {
    var obj = {};
    if (iterable != null) for (var entry of iterable) obj[entry[0]] = entry[1];
    return obj;
  };
}
if (!Promise.allSettled) {
  Promise.allSettled = function (iterable) {
    var promises = Array.from(iterable, function (item) { return Promise.resolve(item); });
    return Promise.all(promises.map(function (p) {
      return p.then(
        function (value) { return { status: "fulfilled", value: value }; },
        function (reason) { return { status: "rejected", reason: reason }; }
      );
    }));
  };
}
// Array.prototype.at (Chrome 72): the app calls .at(-1) in glance/pages/party/player
if (!Array.prototype.at) {
  Object.defineProperty(Array.prototype, "at", {
    value: function (n) {
      n = Math.trunc(n) || 0;
      if (n < 0) n += this.length;
      return (n < 0 || n >= this.length) ? void 0 : this[n];
    },
    writable: true,
    configurable: true,
  });
}
// globalThis (Chrome 71): referenced inside the copied shaka bundle
if (typeof globalThis === "undefined") {
  window.globalThis = window;
}
