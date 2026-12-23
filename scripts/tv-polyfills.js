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
// Intl.RelativeTimeFormat (Chrome 71): i18n.js formats "N <unit> ago" timestamps with it
// (numeric:"always", the app's only style). A small fallback for the old TV engines: Russian
// and English forms, every other locale gets the English ones.
if (!Intl.RelativeTimeFormat) {
  var RU_PL = {
    year: ["год", "года", "лет"],
    month: ["месяц", "месяца", "месяцев"],
    week: ["неделю", "недели", "недель"],
    day: ["день", "дня", "дней"],
    hour: ["час", "часа", "часов"],
    minute: ["минуту", "минуты", "минут"],
    second: ["секунду", "секунды", "секунд"],
  };
  var EN_PL = {
    year: ["year", "years"], month: ["month", "months"], week: ["week", "weeks"],
    day: ["day", "days"], hour: ["hour", "hours"], minute: ["minute", "minutes"],
    second: ["second", "seconds"],
  };
  function ruPlural(n, forms) {
    var m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return forms[0];
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return forms[1];
    return forms[2];
  }
  function Relformat(locales, options) {
    var loc = "";
    try { loc = String(Array.isArray(locales) ? locales[0] : locales) || ""; } catch (e) { }
    this._ru = /^ru/i.test(loc);
  }
  Relformat.prototype.format = function (value, unit) {
    var n = Math.abs(Math.trunc(value) || 0);
    var past = value < 0;
    if (this._ru && RU_PL[unit]) {
      var w = ruPlural(n, RU_PL[unit]);
      return past ? n + " " + w + " назад" : "через " + n + " " + w;
    }
    if (EN_PL[unit]) {
      var e = n === 1 ? EN_PL[unit][0] : EN_PL[unit][1];
      return past ? n + " " + e + " ago" : "in " + n + " " + e;
    }
    return past ? n + " " + unit + " ago" : "in " + n + " " + unit;
  };
  Intl.RelativeTimeFormat = Relformat;
}
