var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/extractors/nupload.js
var nupload_exports = {};
__export(nupload_exports, {
  HOSTS: () => HOSTS,
  extract: () => extract
});

// src/extractors/shared.js
var HLS_MIME = "application/vnd.apple.mpegurl";
function miss(kino2, server, reason) {
  if (kino2 && typeof kino2.log === "function") kino2.log("[embed69]", server, reason);
  return null;
}

// src/extractors/nupload.js
var HOSTS = ["nupload.me", "nupload.my"];
async function extract(embedUrl, req, kino2) {
  const origin = new URL(embedUrl).origin;
  const r = await req(embedUrl, { headers: { Referer: origin + "/" } });
  if (!r.ok) return miss(kino2, "nupload", "status " + r.status);
  const html = r.text();
  const arr = /([A-Za-z]+)\.forEach\s*\(function\s+\w+\s*\(value\)\s*\{[^}]+atob/.exec(html);
  if (!arr) return miss(kino2, "nupload", "no encoded address");
  const name = arr[1];
  const off = new RegExp(name + "\\.forEach[^-]+-\\s*(\\d+)").exec(html);
  const list = new RegExp("var\\s+" + name + "\\s*=\\s*(\\[[^\\]]+\\])").exec(html);
  const sesz = /var sesz\s*=\s*"([^"]+)"/.exec(html);
  if (!off || !list || !sesz) return miss(kino2, "nupload", "encoded address incomplete");
  let path = "";
  for (const v of JSON.parse(list[1])) {
    path += String.fromCharCode(parseInt(atob(v).replace(/\D/g, ""), 10) - parseInt(off[1], 10));
  }
  let url;
  try {
    url = new URL(path + "?s=" + sesz[1], origin).href;
  } catch (_) {
    return miss(kino2, "nupload", "bad address");
  }
  return /^https:\/\//i.test(url) ? { url, mime: HLS_MIME, headers: { Referer: origin + "/", Origin: origin } } : miss(kino2, "nupload", "not https");
}

// src/extractors/voe.js
var voe_exports = {};
__export(voe_exports, {
  HOSTS: () => HOSTS2,
  canCapture: () => canCapture,
  decodeVoe: () => decodeVoe,
  extract: () => extract2
});
var HOSTS2 = ["voe.sx"];
var JUNK = ["@$", "^^", "~@", "%?", "*~", "!!", "#&"];
var rot13 = (s) => s.replace(/[a-z]/gi, (c) => {
  const b = c <= "Z" ? 65 : 97;
  return String.fromCharCode((c.charCodeAt(0) - b + 13) % 26 + b);
});
function decodeVoe(enc) {
  let s = rot13(enc);
  for (const j of JUNK) s = s.split(j).join("");
  s = atob(s);
  s = [...s].map((c) => String.fromCharCode(c.charCodeAt(0) - 3)).join("");
  s = [...s].reverse().join("");
  return JSON.parse(decodeURIComponent(escape(atob(s))));
}
var redirectOf = (html) => (/window\.location\.href\s*=\s*'([^']+)'/.exec(html) || [])[1] || null;
var fetchesAnyHost = (kino2) => !!(kino2 && kino2.fetchAnyHost === true);
var canCapture = (kino2) => !!(kino2 && kino2.browser && kino2.browser.captureAll === true && typeof kino2.browser.capture === "function");
var CAPTURE_MS = 12e3;
var MIN_CAPTURE_MS = 3e3;
async function capture(embedUrl, req, kino2) {
  const ms = Math.min(CAPTURE_MS, (req.left ? req.left() : CAPTURE_MS) - 300);
  if (ms < MIN_CAPTURE_MS) {
    kino2.log("[seriesflix]", "voe", "no time to capture");
    return null;
  }
  let cap;
  try {
    cap = await kino2.browser.capture(embedUrl, { match: "\\.m3u8|\\.mp4", timeoutMs: ms });
  } catch (e) {
    kino2.log("[seriesflix]", "voe capture", e && e.code || "error");
    return null;
  }
  const m = cap && Array.isArray(cap.media) ? cap.media.find((x) => x && typeof x.url === "string" && /^https?:\/\//i.test(x.url)) : null;
  if (!m) {
    kino2.log("[seriesflix]", "voe capture", "no media");
    return null;
  }
  const mime = m.mime || (/\.mp4(?:[?#]|$)/i.test(m.url) ? "video/mp4" : HLS_MIME);
  return { url: m.url, mime, headers: { Referer: embedUrl, ...m.headers || {} } };
}
async function extract2(embedUrl, req, kino2) {
  const log = (...a) => {
    if (kino2) kino2.log("[seriesflix]", "voe", ...a);
  };
  const first = await req(embedUrl, { headers: { Referer: embedUrl } });
  if (!first.ok) {
    log("embed", first.status);
    return null;
  }
  let html = first.text();
  const next = redirectOf(html);
  if (next) {
    if (!fetchesAnyHost(kino2)) {
      if (canCapture(kino2)) return capture(embedUrl, req, kino2);
      log("rotating host, no way to reach it");
      return null;
    }
    try {
      const r = await req(next, { headers: { Referer: embedUrl } });
      if (!r.ok) {
        log("player", r.status);
        return null;
      }
      html = r.text();
    } catch (e) {
      if (!(e && e.code === "host_not_allowed")) throw e;
      if (canCapture(kino2)) return capture(embedUrl, req, kino2);
      log("host_not_allowed");
      return null;
    }
  }
  const j = /<script type="application\/json">\s*\["([^"]+)"\]/.exec(html);
  if (j) {
    try {
      const d = decodeVoe(j[1]);
      const url = d.source || d.direct_access_url;
      if (url) return { url, mime: /\.mp4/.test(url) ? "video/mp4" : HLS_MIME, headers: { Referer: embedUrl } };
    } catch (_) {
    }
  }
  const h = /'hls'\s*:\s*'([^']+)'/.exec(html) || /(https?:\/\/[^"'\s]+\.mp4[^"'\s]*)/.exec(html);
  if (!h) {
    log("no stream in page");
    return null;
  }
  return { url: h[1], headers: { Referer: embedUrl } };
}

// src/extractors/index.js
var TABLE = { nupload: nupload_exports, voe: voe_exports };
function extractorFor(embedUrl) {
  let host2;
  try {
    host2 = new URL(embedUrl).hostname.replace(/^www\./, "");
  } catch (_) {
    return null;
  }
  for (const [name, mod] of Object.entries(TABLE)) {
    if (mod.HOSTS.some((h) => host2 === h || host2.endsWith("." + h))) return { name, extract: mod.extract };
  }
  return null;
}
var HOSTS3 = Object.values(TABLE).flatMap((m) => m.HOSTS);

// src/util/lang.js
function normLang(text) {
  const s = String(text || "").toLowerCase();
  if (/\b(sub|subs|vose|subtitulado|subtitulada)\b/.test(s)) return "sub";
  if (/\b(lat|latino|latam|mx|mex|col|es-mx)\b/.test(s)) return "lat";
  if (/\b(cast|castellano|esp|español|espanol|es-es|spain)\b/.test(s)) return "esp";
  if (/(?:^|[^a-z0-9ñ])(españa|espana)(?:$|[^a-z0-9ñ])/.test(s)) return "esp";
  return null;
}

// src/util/slug.js
function slugify(title) {
  return String(title || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

// src/seriesflix.js
var SITE = "https://seriesflixhd.boats";
var MAX_PROBES = 4;
var decode = (b64) => {
  try {
    return atob(b64);
  } catch (_) {
    return "";
  }
};
function unwrap(url) {
  const m = /^https?:\/\/[^/]+\/iframe\/?\?url=([^&]+)/i.exec(url);
  if (!m) return url;
  try {
    const inner = decodeURIComponent(m[1]);
    return /^https?:\/\//i.test(inner) ? inner : url;
  } catch (_) {
    return url;
  }
}
function rows(html) {
  const out = [];
  for (const block of html.split('<div class="drpdn">').slice(1)) {
    const lang = (/<span>([A-ZÁÉÍÓÚÑ ]+)<span>Idioma<\/span>/.exec(block) || [])[1];
    if (!lang) continue;
    for (const m of block.matchAll(/data-url="([^"]+)"[^>]*>([\s\S]*?)<\/div>/g)) {
      const url = unwrap(decode(m[1]));
      if (!/^https?:\/\//i.test(url)) continue;
      const info = ((/<span>[^<]*<span>([^<]*)<\/span><\/span>/.exec(m[2]) || [])[1] || "").split("\u2022");
      out.push({ url, lang, quality: (info[0] || "").trim(), server: (info[1] || "").trim() });
    }
  }
  return out;
}
function titleSlugs(titles) {
  const out = [];
  for (const t2 of [titles && titles.esMX, titles && titles.esES, titles && titles.original, titles && titles.en]) {
    const s = slugify(t2);
    if (s && !out.includes(s)) out.push(s);
  }
  return out;
}
function episodeYearOk(found, show) {
  if (!show || !show.year || found == null) return true;
  const first = Number(show.year);
  const last = Number(show.lastYear) || (/* @__PURE__ */ new Date()).getFullYear();
  const y = Number(found);
  return y >= first - 1 && y <= Math.max(first, last) + 1;
}
async function episodePage(show, slug, req) {
  const r = await req(`${SITE}/episodio/${slug}-${show.season}x${show.episode}`);
  if (!r.ok) return null;
  const page = r.text();
  const y = /<span class="Date">(\d{4})<\/span>/.exec(page);
  if (!y && show.year) return null;
  return !show.year || episodeYearOk(Number(y[1]), show) ? page : null;
}
async function listCopies(show, { req }) {
  if (!show || show.season == null || show.episode == null) return [];
  let html = null;
  try {
    for (const slug of titleSlugs(show.titles).slice(0, MAX_PROBES)) {
      html = await episodePage(show, slug, req);
      if (html) break;
    }
  } catch (e) {
    if (e && e.code === "timeout") return [];
    throw e;
  }
  if (!html) return [];
  const out = [];
  for (const row of rows(html)) {
    const lang = normLang(row.lang);
    const known = lang ? extractorFor(row.url) : null;
    if (known && !out.some((c) => c.embedUrl === row.url)) out.push({ lang, server: known.name, embedUrl: row.url });
  }
  return out;
}

// src/util/http.js
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
var REQUEST_MS = 8e3;
var MIN_MS = 1500;
function makeReq(kino2, { deadline }) {
  const req = async (url, opts = {}) => {
    const left = deadline - Date.now();
    if (left < MIN_MS) throw kino2.error("timeout", "no time left for " + new URL(url).hostname);
    return kino2.fetch(url, { headers: { "User-Agent": UA, ...opts.headers || {} }, method: opts.method, body: opts.body, timeoutMs: Math.min(REQUEST_MS, left) });
  };
  req.left = () => Math.max(0, deadline - Date.now());
  return req;
}

// src/std/model.js
var MAX_SLIDES = 5;
var MAX_RAILS = 8;
var MAX_RAIL_ITEMS = 20;
var MAX_SLIDE_TEXT = 160;
var HTTPS = /^https:\/\//;
function cardOf(item) {
  const out = { id: item.id, ref: item.ref, title: item.title, kind: item.kind };
  if (item.poster && HTTPS.test(item.poster)) out.poster = item.poster;
  if (item.backdrop && HTTPS.test(item.backdrop)) out.backdrop = item.backdrop;
  if (item.badges) out.badges = item.badges;
  if (item.rating !== void 0) out.rating = item.rating;
  if (item.year !== void 0) out.year = item.year;
  if (item.ids && item.ids.tmdb) out.ids = { tmdb: item.ids.tmdb };
  if (item.lang) out.lang = item.lang;
  if (item.adult === true) out.adult = true;
  return out;
}
var slidesOf = (rows2) => pickSlides(rows2, (item) => item.backdrop);
var posterSlidesOf = (rows2) => pickSlides(rows2, (item) => item.poster);
function slideText(overview, item = {}) {
  const text = typeof overview === "string" ? overview.trim() : "";
  if (text === "") return [item.year, item.rating ? "\u2605 " + item.rating : null].filter(Boolean).join(" \xB7 ");
  return text.length <= MAX_SLIDE_TEXT ? text : `${text.slice(0, MAX_SLIDE_TEXT - 1).trimEnd()}\u2026`;
}
function pickSlides(rows2, pictureOf) {
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  for (const row of rows2) {
    for (const item of row.items || []) {
      if (out.length >= MAX_SLIDES) return out;
      const image = pictureOf(item);
      if (item.adult === true || seen.has(item.id) || !image || !HTTPS.test(image)) continue;
      seen.add(item.id);
      out.push({ id: item.id, ref: item.ref, kind: item.kind, title: item.title, image, text: slideText(item.overview, item) });
    }
  }
  return out;
}
var uniform = (items) => items.every((i) => i.backdrop) ? items : items.map(({ backdrop, ...rest }) => rest);
function railsOf(rows2) {
  return rows2.filter((r) => !r.hidden && r.items && r.items.length > 0).slice(0, MAX_RAILS).map((r) => ({
    id: r.id,
    title: r.title,
    ...r.titleEn ? { titleEn: r.titleEn } : {},
    ...r.ref ? { ref: r.ref } : {},
    items: uniform(r.items.slice(0, MAX_RAIL_ITEMS).map(cardOf))
  }));
}
function tabOf(page) {
  const rows2 = page && Array.isArray(page.rows) ? page.rows : [];
  const rails = railsOf(rows2);
  if (rails.length === 0) return null;
  return { slides: slidesOf(rows2), posterSlides: posterSlidesOf(rows2), rails };
}
function playedKey(ref) {
  const m = /^(?:m|s|e):(\d{1,10})(?::|$)/.exec(String(ref || ""));
  return m ? `t:${m[1]}` : String(ref || "");
}
function recentOf(keys, tabs) {
  if (keys.length === 0) return [];
  const byKey = /* @__PURE__ */ new Map();
  for (const data of tabs) {
    for (const rail2 of data.rails) {
      for (const card of rail2.items) {
        const ks = [card.ref];
        if (card.ids && card.ids.tmdb) ks.push(`t:${card.ids.tmdb}`);
        for (const k of ks) if (!byKey.has(k)) byKey.set(k, card);
      }
    }
  }
  const out = [];
  const used = /* @__PURE__ */ new Set();
  for (const key of keys) {
    const card = byKey.get(key);
    if (card && !used.has(card.id)) {
      used.add(card.id);
      out.push(card);
    }
  }
  return out;
}

// src/std/strings.js
var WORDS = {
  watch: ["Ver", "Watch"],
  info: ["M\xE1s informaci\xF3n", "More info"],
  recent: ["Continuar viendo", "Continue watching"],
  search: ["Buscar", "Search"],
  searchHint: ["Buscar en {name}", "Search {name}"],
  failed: ["No se pudo cargar esta secci\xF3n. Revisa tu conexi\xF3n e int\xE9ntalo de nuevo.", "This section could not be loaded. Check your connection and try again."],
  retry: ["Reintentar", "Retry"],
  empty: ["A\xFAn no hay nada aqu\xED.", "Nothing here yet."],
  back: ["Atr\xE1s", "Back"],
  close: ["Cerrar", "Close"],
  settings: ["Ajustes", "Settings"],
  resultsTitle: ["Resultados: {q}", "Results: {q}"],
  resultsIn: ["En {name}", "In {name}"],
  resultsSearching: ["Buscando en {name}\u2026", "Searching {name}\u2026"],
  resultsFailed: ["{name} no respondi\xF3 esta vez.", "{name} did not answer this time."],
  noResults: ["No encontramos nada con esas palabras en tus plugins.", "Nothing in your plugins matched those words."],
  supportTv: ["Si te gusta mi trabajo, escan\xE9alo y ap\xF3yame", "If you like my work, scan it and support me"],
  support: ["Si te gusta mi trabajo, ap\xF3yame", "If you like my work, support me"],
  gateTitle: ["Necesitas el motor de reproducci\xF3n", "You need the playback engine"],
  gateText: [
    "{name} reproduce a trav\xE9s de Kino Resolver (gratis). Inst\xE1lalo una vez y sirve para este y para otros plugins de sitios.",
    "{name} plays through Kino Resolver (free). Install it once and it works here and in other site plugins."
  ],
  gateInstall: ["Instalar Kino Resolver", "Install Kino Resolver"]
};
var fill = (s, vars) => s.replace(/\{(\w+)\}/g, (m, k) => vars && vars[k] != null ? String(vars[k]) : m);
function twin(key, field = "text", vars) {
  const [es, en] = WORDS[key];
  const pick = (i) => vars && Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, Array.isArray(v) ? v[i] : v]));
  return { [field]: fill(es, pick(0)), [field + "En"]: fill(en, pick(1)) };
}
var STRING_KEYS = Object.keys(WORDS);

// src/std/view.js
var SUPPORT_URL = "https://ko-fi.com/xuperplugins";
var RESOLVER_REPO = "xuper-plugin/kino-plugin-kino-resolver";
var POLL_MS = 1500;
function brand(cfg) {
  return {
    type: "Row",
    key: "brand",
    gap: 12,
    crossAxisAlignment: "center",
    children: [
      ...cfg.logo ? [{ type: "Image", key: "logo", url: cfg.logo, aspect: cfg.logoAspect || "1:1", fit: "contain", h: 32, alt: cfg.name, altEn: cfg.nameEn || cfg.name }] : [],
      // std 1.11.1: one line, never wrapped under the bar's buttons; `nameStyle` (Kino's text styles, per size class) for a
      // long name or a bar with more buttons.
      { type: "Text", key: "name", style: cfg.nameStyle || "h4", maxLines: 1, text: cfg.name, textEn: cfg.nameEn || cfg.name }
    ]
  };
}
var tabBar = (tabs, active) => ({
  type: "TabBar",
  key: "tabs",
  divider: false,
  value: active,
  onChanged: "tab",
  tabs: tabs.map((t2) => ({ value: t2.id, label: t2.label, labelEn: t2.labelEn || t2.label }))
});
var iconButton = (key, icon, word, onPressed) => ({ type: "IconButton", key, icon, ...twin(word, "labelText"), ...twin(word, "tooltip"), onPressed });
var searchOpenOps = (tabsInBar) => [
  { hide: "close" },
  { hide: "brand" },
  { hide: "searchButton" },
  { hide: "settingsButton" },
  ...tabsInBar ? [{ hide: "tabs" }] : [],
  { show: "closeSearch" },
  { show: "q" },
  { focus: "q" }
];
var searchClosedOps = (tabsInBar) => [
  { hide: "closeSearch" },
  { hide: "q" },
  { clear: "q" },
  { show: "close" },
  { show: "brand" },
  { show: "searchButton" },
  { show: "settingsButton" },
  ...tabsInBar ? [{ show: "tabs" }] : []
];
var leaveButton = (cfg) => cfg.backArrow ? iconButton("close", "arrow_back", "back", { go: { close: true } }) : iconButton("close", "close", "close", { go: { close: true } });
function supportNode(device) {
  if (device === "tv") return { type: "QrImage", key: "donate", value: SUPPORT_URL, size: "large", ...twin("supportTv", "labelText") };
  return { type: "ElevatedButton", key: "donate", icon: "heart", ...twin("support", "labelText"), onPressed: { go: { url: { href: SUPPORT_URL } } } };
}
var bar = ({ leading, title, actions = [] }) => ({ type: "AppBar", mergeWithKinoBar: true, dense: true, divider: false, leading, title, actions });
var railSkeleton = (n) => ({
  type: "Column",
  key: "skel" + n,
  gap: 8,
  children: [
    { type: "Skeleton", shape: "line", width: 120 },
    { type: "Row", gap: 12, sizes: ["compact"], children: [1, 2, 3].map((i) => ({ type: "Skeleton", shape: "card", key: `sk${n}c${i}`, flex: 1 })) },
    { type: "Row", gap: 12, sizes: ["medium", "expanded"], children: [1, 2, 3, 4, 5, 6].map((i) => ({ type: "Skeleton", shape: "card", key: `sk${n}w${i}`, flex: 1 })) }
  ]
});
var heroSkeleton = () => ({ type: "Skeleton", key: "heroSkeleton", shape: "block", height: { compact: 200, expanded: 320 } });
var titleOf = (s) => ({ ref: s.ref, kind: s.kind, id: s.id, title: s.title });
var withHeaders = (headers) => headers ? { headers } : {};
var slideNode = (s, headers) => ({
  type: "heroCard",
  key: "slide-" + s.id,
  h: { compact: 200, expanded: 240 },
  ...s.logo ? { logo: s.logo } : {},
  title: s.title,
  text: s.text,
  image: s.image,
  ...withHeaders(headers),
  buttons: [
    { type: "ElevatedButton", key: "watch-" + s.id, ...twin("watch", "labelText"), icon: "play", onPressed: { go: { play: titleOf(s) } } },
    { type: "TextButton", key: "info-" + s.id, ...twin("info", "labelText"), onPressed: { go: { title: titleOf(s) } } }
  ]
});
var hero = (slides, headers) => slides.length === 1 ? slideNode(slides[0], headers) : {
  type: "PageView",
  key: "hero" + slides.length,
  autoPlayMs: 6e3,
  children: slides.map((s) => slideNode(s, headers))
};
var rail = (r, key, words, headers) => ({
  type: "titleRail",
  key,
  ...words || { title: r.title, titleEn: r.titleEn || r.title },
  ...r.ref ? { ref: r.ref } : {},
  items: r.items,
  ...withHeaders(headers)
});
function browseView(cfg, { tab, data, recent, pending, failed, searching = false, device = "phone", own = null, ownActions = [], ownNodes = [], ownTop = [] }) {
  const tv = device === "tv";
  const tabs = own ? [cfg.tabs[0]] : cfg.tabs;
  const active = tabs.some((t2) => t2.id === tab) ? tab : tabs[0].id;
  const withTabs = tabs.length > 1;
  const body = [];
  const ownBlocks = own && !Array.isArray(own) && Array.isArray(own.blocks) ? own.blocks : null;
  if (ownBlocks) {
  } else if (own) {
    body.push(...own);
  } else if (data) {
    const h = cfg.imageHeaders;
    if (data.slides.length > 0) body.push(hero(data.slides, h));
    if (recent.length > 0) body.push(rail({ items: recent }, "recent", twin("recent", "title"), h));
    for (const r of data.rails) body.push(rail(r, "rail-" + String(r.id).replace(/[^A-Za-z0-9_-]/g, "_"), null, h));
    if (data.rails.length === 0) body.push({ type: "Text", key: "empty", ...twin("empty"), color: "muted" });
  } else if (failed) {
    body.push({ type: "MaterialBanner", key: "loadFailed", role: "error", ...twin("failed"), action: { ...twin("retry", "label"), onTap: "retry" } });
  } else {
    body.push(heroSkeleton(), railSkeleton(1), railSkeleton(2), railSkeleton(3));
  }
  const isBanner = (n) => !!n && (n.type === "heroCard" || n.key === "heroSkeleton" || n.type === "PageView" && String(n.key).startsWith("hero"));
  const banner = body.length > 0 && isBanner(body[0]) ? body.shift() : null;
  const tabsInBar = tv && withTabs;
  const appBar = bar({
    leading: leaveButton(cfg),
    title: { type: "Row", key: "titleRow", gap: tabsInBar ? 24 : 8, crossAxisAlignment: "center", children: [
      { ...iconButton("closeSearch", "arrow_back", "back", { ui: searchClosedOps(tabsInBar), event: "searchClosed" }), hidden: true },
      brand(cfg),
      ...tabsInBar ? [tabBar(tabs, active)] : [],
      {
        type: "TextField",
        key: "q",
        hidden: true,
        flex: 1,
        kind: "search",
        maxLength: 200,
        ...twin("searchHint", "hintText", { name: [cfg.name, cfg.nameEn || cfg.name] }),
        onSubmitted: "search",
        trailingIcon: "search",
        ...twin("search", "trailingLabel"),
        onTrailingTap: "search"
      }
    ] },
    actions: [
      // barSearch: false (std 1.7.0): the plugin draws its own search field in its page instead of the bar's icon.
      ...cfg.barSearch ? [iconButton("searchButton", "search", "search", { ui: searchOpenOps(tabsInBar), event: "searchOpened" })] : [],
      // std 1.9.0: the page's own bar buttons (page.actions), before the settings gear.
      ...Array.isArray(ownActions) ? ownActions : [],
      iconButton("settingsButton", "settings", "settings", "openSettings")
    ]
  });
  return {
    type: "Scaffold",
    ...searching ? { onBack: { ui: searchClosedOps(tabsInBar), event: "searchClosed" } } : {},
    appBar,
    body: { type: "Column", key: "page", children: [
      ...withTabs && !tv ? [{ type: "Column", key: "tabsRow", padding: { compact: 0, expanded: 24 }, children: [tabBar(tabs, active)] }] : [],
      { type: "SingleChildScrollView", key: "browse-" + active, flex: 1, children: ownBlocks ? ownBlocks.filter((b) => b && Array.isArray(b.nodes) && b.nodes.length).flatMap((b, i) => b.edge ? b.nodes : [{ type: "Column", key: "block-" + i, padding: { compact: 12, expanded: 24 }, gap: 16, crossAxisAlignment: "stretch", children: b.nodes }]) : [...banner ? [banner] : [], { type: "Column", padding: { compact: 12, expanded: 24 }, gap: 16, children: [...Array.isArray(ownTop) ? ownTop : [], ...body] }] },
      // std 1.11.0: the plugin's own nodes (extras.nodes): pop-ups declared in the tree, drawn only once opened.
      ...Array.isArray(ownNodes) ? ownNodes : []
    ] },
    ...pending ? { every: { ms: POLL_MS, event: "tick" } } : {}
  };
}
function resultsView(cfg, { q, order, names, pending, found, device = "phone" }) {
  const body = [];
  let shown = 0;
  order.forEach((repo, i) => {
    const name = [names[repo] || repo, names[repo] || repo];
    if (pending.includes(repo)) {
      body.push({ type: "Column", key: "wait-" + i, gap: 8, children: [{ type: "Text", key: "waitText-" + i, color: "muted", ...twin("resultsSearching", "text", { name }) }, railSkeleton(i)] });
      return;
    }
    const r = found.get(repo);
    if (!r || !r.ok) {
      body.push({ type: "Text", key: "failed-" + i, color: "muted", ...twin("resultsFailed", "text", { name }) });
      return;
    }
    if (!r.items.length) return;
    shown++;
    body.push(rail({ items: r.items }, "found-" + i, twin("resultsIn", "title", { name }), cfg.imageHeaders));
  });
  if (!pending.length && shown === 0 && order.some((r) => {
    const x = found.get(r);
    return x && x.ok;
  })) body.unshift({ type: "Text", key: "noResults", ...twin("noResults") });
  return {
    type: "Scaffold",
    appBar: bar({ leading: iconButton("back", "arrow_back", "back", "back"), title: { type: "Text", key: "resultsTitle", style: "h4", ...twin("resultsTitle", "text", { q }) } }),
    body: { type: "SingleChildScrollView", key: "results-page", children: [{ type: "Column", padding: { compact: 12, expanded: 24 }, gap: 16, children: body }] },
    ...pending.length ? { every: { ms: 1500, event: "tick" } } : {}
  };
}
function settingsView(cfg, device = "phone") {
  return {
    type: "Scaffold",
    appBar: bar({ leading: iconButton("back", "arrow_back", "back", "back"), title: brand(cfg) }),
    body: { type: "SingleChildScrollView", key: "settings-page", children: [{ type: "Column", padding: { compact: 12, expanded: 24 }, gap: 16, children: [
      ...cfg.hasSettings ? [{ type: "settings", key: "form" }, { type: "Divider", key: "supportDivider" }] : [],
      supportNode(device)
    ] }] }
  };
}
function gateView(cfg, device = "phone") {
  const name = [cfg.name, cfg.nameEn || cfg.name];
  return {
    type: "Scaffold",
    appBar: bar({ leading: leaveButton(cfg), title: brand(cfg) }),
    body: { type: "Column", key: "gate", mainAxisAlignment: "center", crossAxisAlignment: "center", padding: 24, gap: 16, children: [
      { type: "Text", key: "gateTitle", style: "h3", ...twin("gateTitle") },
      { type: "Text", key: "gateText", style: "p", ...twin("gateText", "text", { name }) },
      { type: "ElevatedButton", key: "installResolver", ...twin("gateInstall", "labelText"), onPressed: { go: { installPlugin: { repo: RESOLVER_REPO } } } },
      supportNode(device)
    ] }
  };
}

// src/std/metaCache.js
var KEY = "meta3";
var MAX = 160;
var CONCURRENCY = 3;
var OVERVIEW_MAX = 160;
var HTTPS2 = /^https:\/\//;
function makeMetaCache({ kino: kino2, titleOf: titleOf2 = (c) => c.title, typeOf = (c) => c.kind === "series" ? "series" : "movie", tmdbPictures = false, clock = { now: () => Date.now() } }) {
  const usable = () => {
    try {
      return typeof kino2.meta === "function" && kino2.meta.byTitle === true;
    } catch (_) {
      return false;
    }
  };
  let book = null;
  function read() {
    if (book) return book;
    try {
      const o = JSON.parse(kino2.storage.get(KEY) || "null");
      book = o && typeof o === "object" && !Array.isArray(o) ? o : {};
    } catch (_) {
      book = {};
    }
    return book;
  }
  function write() {
    try {
      const ids = Object.keys(book);
      if (ids.length > MAX) for (const id of ids.slice(0, ids.length - MAX)) delete book[id];
      kino2.storage.set(KEY, JSON.stringify(book));
    } catch (_) {
    }
  }
  function known(id) {
    const e = read()[id];
    if (!e) return {};
    return {
      ...e.t > 0 ? { tmdb: e.t } : {},
      ...e.l && HTTPS2.test(e.l) ? { logo: e.l } : {},
      ...e.p && HTTPS2.test(e.p) ? { poster: e.p } : {},
      ...e.b && HTTPS2.test(e.b) ? { backdrop: e.b } : {},
      ...typeof e.o === "string" && e.o ? { overview: e.o } : {}
    };
  }
  const asked = (id) => Object.hasOwn(read(), id);
  function dress(cards) {
    return cards.map((c) => {
      const k = known(c.id);
      const poster = tmdbPictures && k.poster ? k.poster : null;
      if (!k.tmdb && !poster) return c;
      return { ...c, ...k.tmdb && !(c.ids && c.ids.tmdb) ? { ids: { ...c.ids || {}, tmdb: k.tmdb } } : {}, ...poster ? { poster } : {} };
    });
  }
  async function fill2(cards, budgetMs) {
    if (!usable()) return 0;
    const b = read();
    const end = clock.now() + budgetMs;
    let count = 0;
    let stop = false;
    const seen = /* @__PURE__ */ new Set();
    const todo = cards.filter((c) => {
      if (!c || typeof c.id !== "string" || seen.has(c.id) || Object.hasOwn(b, c.id) || c.ids && c.ids.tmdb && c.noLogo) return false;
      seen.add(c.id);
      return true;
    });
    let next = 0;
    const str = (v, max) => typeof v === "string" ? v.slice(0, max) : "";
    const worker = async () => {
      while (!stop && next < todo.length && clock.now() < end) {
        const c = todo[next++];
        const year = c.year !== void 0 ? { year: c.year } : {};
        try {
          const a = await kino2.meta({ type: typeOf(c), title: titleOf2(c), ...year });
          b[c.id] = {
            t: a && a.ids && Number.isInteger(a.ids.tmdb) ? a.ids.tmdb : 0,
            l: str(a && a.logo, 2048),
            p: str(a && a.poster, 2048),
            b: str(a && a.backdrop, 2048),
            o: str(a && a.overview, OVERVIEW_MAX)
          };
          count++;
        } catch (e) {
          if (e && e.code === "rate_limited") stop = true;
        }
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    if (count > 0) write();
    return count;
  }
  return { known, asked, dress, fill: fill2, usable, tmdbPictures };
}

// src/std/telegram.js
var CONFIG_URL = "https://raw.githubusercontent.com/xuper-plugin/kino-assets/main/config.json";
var TG_URL = "https://t.me/Kinoapptv";
var IMG_TV = "https://raw.githubusercontent.com/xuper-plugin/kino-assets/main/telegram/welcome-tv.jpg";
var IMG_PHONE = "https://raw.githubusercontent.com/xuper-plugin/kino-assets/main/telegram/welcome-phone.jpg";
var KEY2 = "tgSeen";
var CFG_KEY = "tgConfig";
var CFG_TTL_MS = 5 * 60 * 1e3;
var CFG_TIMEOUT_MS = 8e3;
var CFG_RETRY_MS = 60 * 1e3;
var host = (k) => k || globalThis.kino;
var isHttps = (s) => typeof s === "string" && s.length <= 2048 && /^https:\/\/[^\s/]+\.[^\s/]+\/\S*$/.test(s);
var isTgUrl = (s) => isHttps(s) && (s.startsWith("https://t.me/") || s.startsWith("https://telegram.me/"));
function tgParse(t2) {
  if (!t2 || typeof t2 !== "object" || Array.isArray(t2)) return null;
  if (!isTgUrl(t2.url) || !isHttps(t2.imageTv) || !isHttps(t2.imagePhone)) return null;
  if (!Number.isInteger(t2.welcomeVersion) || t2.welcomeVersion < 1) return null;
  const exclude = t2.exclude === void 0 ? [] : t2.exclude;
  if (!Array.isArray(exclude) || !exclude.every((x) => typeof x === "string")) return null;
  return {
    enabled: t2.enabled === true,
    welcome: t2.welcome === true,
    button: t2.button === true,
    welcomeVersion: t2.welcomeVersion,
    url: t2.url,
    imageTv: t2.imageTv,
    imagePhone: t2.imagePhone,
    exclude
  };
}
var readCache = (k) => {
  try {
    const o = JSON.parse(host(k).storage.get(CFG_KEY) || "null");
    return o && typeof o === "object" && Number.isFinite(o.at) ? o : null;
  } catch (_) {
    return null;
  }
};
async function tgLoad(k) {
  const now = Date.now();
  const kept = readCache(k);
  if (kept && kept.cfg && now - kept.at >= 0 && now - kept.at < CFG_TTL_MS) return tgParse(kept.cfg);
  if (kept && Number.isFinite(kept.failAt) && now - kept.failAt >= 0 && now - kept.failAt < CFG_RETRY_MS) return kept.cfg ? tgParse(kept.cfg) : null;
  try {
    const r = await host(k).fetch(CONFIG_URL, { timeoutMs: CFG_TIMEOUT_MS });
    if (!r || !r.ok) throw new Error("config " + (r && r.status));
    let o = null;
    try {
      o = JSON.parse(await r.text());
    } catch (_) {
      o = null;
    }
    const cfg = tgParse(o && o.telegram);
    try {
      host(k).storage.set(CFG_KEY, JSON.stringify({ at: now, cfg }));
    } catch (_) {
    }
    return cfg;
  } catch (_) {
    const cfg = kept && kept.cfg ? tgParse(kept.cfg) : null;
    try {
      host(k).storage.set(CFG_KEY, JSON.stringify({ at: kept && kept.cfg ? kept.at : 0, cfg, failAt: now }));
    } catch (_2) {
    }
    return cfg;
  }
}
function tgShouldWelcome(cfg, k) {
  if (!cfg) return false;
  try {
    const o = JSON.parse(host(k).storage.get(KEY2) || "null");
    const v = o && Number.isInteger(o.v) ? o.v : o ? 0 : -1;
    return v < cfg.welcomeVersion;
  } catch (_) {
    return false;
  }
}
function tgMarkWelcomed(v, k) {
  try {
    host(k).storage.set(KEY2, JSON.stringify({ at: Date.now(), v }));
  } catch (_) {
  }
}
function tgPlainHome(ev) {
  const r = ev && ev.route;
  return !r || (r.name == null || r.name === "main") && !(r.args && typeof r.args === "object" && Object.keys(r.args).length);
}
async function tgOpen(answer, ev, { id, allowWelcome = true, kino: k } = {}) {
  const base = answer && typeof answer === "object" ? answer : {};
  let tg = null;
  try {
    const cfg = typeof id === "string" && id ? await tgLoad(k) : null;
    if (cfg && cfg.enabled && !cfg.exclude.includes(id)) {
      const welcome = !!allowWelcome && cfg.welcome && tgShouldWelcome(cfg, k);
      const tv = !!ev && ev.device === "tv";
      tg = { fab: cfg.button, welcome, url: cfg.url, img: tv ? cfg.imageTv : cfg.imagePhone };
    }
  } catch (_) {
    tg = null;
  }
  return { ...base, state: { ...base.state || {}, tg } };
}
var tgOf = (ctx) => {
  const t2 = ctx && ctx.state && ctx.state.tg;
  return t2 && typeof t2 === "object" && isTgUrl(t2.url) && isHttps(t2.img) ? t2 : null;
};
var LINK_TITLE = { es: "Vas a salir al grupo de Telegram oficial de Kino", en: "You will go to Kino's official Telegram group" };
var goUrl = (url, lang) => ({ go: { url: { href: url, title: lang === "en" ? LINK_TITLE.en : LINK_TITLE.es } } });
var JOIN = { event: "tgJoin", arg: "join" };
var CLOSE = { event: "tgJoin", arg: "close" };
function tgWelcomeView(ctx) {
  const tv = !!ctx && ctx.device === "tv";
  const t2 = tgOf(ctx);
  const image = {
    type: "Image",
    key: "tgWelcomeImage",
    url: t2 ? t2.img : tv ? IMG_TV : IMG_PHONE,
    aspect: tv ? "16:9" : "3:4",
    fit: "contain",
    alt: "\xDAnete a Kino en Telegram",
    altEn: "Join Kino on Telegram"
  };
  const picture = tv ? { ...image, maxWidth: 560 } : { type: "Card", key: "tgWelcomeCard", flush: true, maxWidth: 400, onTap: JOIN, children: [image] };
  const close = {
    type: tv ? "ElevatedButton" : "Button",
    ...tv ? {} : { variant: "secondary" },
    key: "tgClose",
    icon: "arrow_forward",
    labelText: "Continuar",
    labelTextEn: "Continue",
    onPressed: CLOSE,
    ...tv ? { autofocus: true } : {}
  };
  const corner = {
    type: "IconButton",
    key: "tgCloseX",
    icon: "close",
    labelText: "Cerrar",
    labelTextEn: "Close",
    onPressed: CLOSE,
    positioned: { top: 8, right: 8 }
  };
  const framed = { type: "Stack", key: "tgWelcomeFrame", children: [picture, corner] };
  const buttons = tv ? [close] : [{ type: "ElevatedButton", key: "tgJoinButton", icon: "send", labelText: "Unirme", labelTextEn: "Join", onPressed: JOIN }, close];
  return { type: "SingleChildScrollView", key: "tgWelcome", flex: 1, children: [{
    type: "Column",
    key: "tgWelcomeColumn",
    fill: true,
    padding: { compact: 16, expanded: 24 },
    gap: 16,
    crossAxisAlignment: "center",
    children: [
      framed,
      { type: "Row", key: "tgWelcomeButtons", gap: 12, mainAxisAlignment: "center", children: buttons }
    ]
  }] };
}
function tgFab(ctx) {
  const t2 = tgOf(ctx);
  return { type: "FloatingActionButton", key: "tgFab", icon: "send", labelText: "Telegram", labelTextEn: "Telegram", onPressed: goUrl(t2 ? t2.url : TG_URL, ctx && ctx.lang) };
}
function tgHandle(event, k) {
  const name = event && (event.name != null ? event.name : event.event);
  if (name !== "tgJoin") return null;
  const t2 = tgOf(event);
  if (!t2) return null;
  const closing = event.arg === "close";
  if (!closing && !t2.welcome) return goUrl(t2.url, event.lang);
  const kept = readCache(k);
  const cfg = kept && tgParse(kept.cfg);
  if (cfg) tgMarkWelcomed(cfg.welcomeVersion, k);
  const state = { state: { tg: { ...t2, welcome: false } } };
  return closing ? state : { ...goUrl(t2.url, event.lang), ...state };
}
function tgDecorate(tree, ctx) {
  const t2 = tgOf(ctx);
  if (!t2 || !t2.fab && !t2.welcome || !tree || typeof tree !== "object") return tree;
  if (!t2.welcome && ctx && ctx.device === "tv") return tree;
  if (t2.welcome) {
    return {
      type: "Scaffold",
      ...tree.type === "Scaffold" && tree.appBar ? { appBar: tree.appBar } : {},
      ...tree.every ? { every: tree.every } : {},
      body: tgWelcomeView(ctx)
    };
  }
  if (tree.type !== "Scaffold") {
    if (Array.isArray(tree.children)) {
      return tree.children.some((n) => n && n.type === "FloatingActionButton") ? tree : { ...tree, children: [...tree.children, tgFab(ctx)] };
    }
    return tgDecorate({ type: "Scaffold", body: tree }, ctx);
  }
  return tree.floatingActionButton ? tree : { ...tree, floatingActionButton: tgFab(ctx) };
}

// src/std/index.js
var TAB_KEY = "browseTab";
var SNAP_PREFIX = "browse1:";
var SNAP_TTL_MS = 7 * 24 * 3600 * 1e3;
var SNAP_MAX = 20 * 1024;
var SNAPS_TOTAL = 96 * 1024;
var RECENT_KEY = "recent1";
var RECENT_MAX = 12;
var Q_MAX = 200;
var META_TICK_MS = 3e3;
var META_TICK_CARDS = 24;
var INFLIGHT_KEY = "std:inflight";
var INFLIGHT_STALE_MS = 18e3;
var MAX_META_TICKS = 10;
var DEFAULT_TABS = [{ id: "inicio", label: "Inicio", labelEn: "Home" }];
var SNAPSHOT_VERSION = 1;
var SNAPSHOT_MAX_AGE_MS = 24 * 60 * 60 * 1e3;
var SNAPSHOT_TIMEOUT_MS = 8e3;
var snapshotUrl = (repo, tab) => "https://raw.githubusercontent.com/" + repo + "/main/home/" + encodeURIComponent(tab) + ".json";
function snapshotRows(text, tab, now = Date.now()) {
  let o;
  try {
    o = JSON.parse(String(text));
  } catch (_) {
    return null;
  }
  if (!o || o.v !== SNAPSHOT_VERSION || o.tab !== tab || !Array.isArray(o.rows) || o.rows.length === 0) return null;
  const at = Number(o.at);
  if (!Number.isFinite(at) || now - at > SNAPSHOT_MAX_AGE_MS || at - now > 60 * 60 * 1e3) return null;
  return o.rows;
}
var lastSource = null;
function makeStandardScreen({ kino: kino2, name, nameEn, nameStyle = null, logo = null, logoAspect = "1:1", needsResolver, hasSettings, tabs, loadTab, homeKey = null, titleOf: titleOf2, typeOf, tmdbPictures = false, imageHeaders = null, searchHere = null, page = null, extras = null, barSearch = true, backArrow = true, snapshot = null, pluginId = null }) {
  const cfg = { name, nameEn, nameStyle, logo, logoAspect, imageHeaders, hasSettings: !!hasSettings, barSearch: barSearch !== false, backArrow: backArrow !== false, tabs: Array.isArray(tabs) && tabs.length > 0 ? tabs : DEFAULT_TABS };
  const TAB_IDS = cfg.tabs.map((t2) => t2.id);
  lastSource = { tabs: cfg.tabs, loadTab, titleOf: titleOf2, typeOf };
  async function fromSnapshot(tab) {
    if (typeof snapshot !== "string" || !/^[\w.-]+\/[\w.-]+$/.test(snapshot)) return null;
    try {
      const r = await kino2.fetch(snapshotUrl(snapshot, tab), { timeoutMs: SNAPSHOT_TIMEOUT_MS });
      if (!r || !r.ok) return null;
      const rows2 = snapshotRows(await r.text(), tab);
      return rows2 ? { rows: rows2 } : null;
    } catch (_) {
      return null;
    }
  }
  const meta = makeMetaCache({ kino: kino2, titleOf: titleOf2, typeOf, tmdbPictures });
  function slidesFromMeta(rails) {
    const out = [];
    for (const r of rails) {
      for (const c of r.items) {
        if (out.length >= MAX_SLIDES) return out;
        const k = meta.known(c.id);
        if (!k.backdrop || c.adult === true || out.some((x) => x.id === c.id)) continue;
        out.push({ id: c.id, ref: c.ref, kind: c.kind, title: c.title, image: k.backdrop, text: slideText(k.overview, c), ...k.logo ? { logo: k.logo } : {} });
      }
    }
    return out;
  }
  const enrich = (data) => {
    if (!data) return data;
    const own = data.slides.map((s) => {
      const k = meta.known(s.id);
      const image = tmdbPictures && k.backdrop ? k.backdrop : null;
      return k.logo || image ? { ...s, ...k.logo ? { logo: k.logo } : {}, ...image ? { image } : {} } : s;
    });
    const learned = own.length > 0 ? [] : slidesFromMeta(data.rails);
    return {
      // The site's own backdrops, else TMDB's, else the posters: every plugin has a hero.
      slides: own.length > 0 ? own : learned.length > 0 ? learned : data.posterSlides || [],
      rails: data.rails.map((r) => ({ ...r, items: meta.dress(r.items) }))
    };
  };
  const metaTicks = /* @__PURE__ */ new Map();
  const found = /* @__PURE__ */ new Map();
  const SOURCES_PER_TICK = 3;
  const asFound = (a, index) => ({
    ok: !!(a && a.ok),
    items: a && a.ok && Array.isArray(a.items) ? a.items.filter((x) => x && x.id && x.ref && x.title).slice(0, 40).map((x) => ({ ...x, id: ("p" + index + "~" + x.id).slice(0, 128), origin: a.repo })) : []
  });
  const memo = /* @__PURE__ */ new Map();
  const log = (...a) => {
    try {
      kino2.log("[std]", ...a);
    } catch (_) {
    }
  };
  const get = (k) => {
    try {
      return kino2.storage.get(k);
    } catch (_) {
      return null;
    }
  };
  const set = (k, v, opts) => {
    try {
      kino2.storage.set(k, v, opts);
    } catch (_) {
    }
  };
  function readSnap(tab) {
    try {
      const o = JSON.parse(get(SNAP_PREFIX + tab) || "null");
      return o && Date.now() - o.at < SNAP_TTL_MS && o.data && Array.isArray(o.data.rails) ? o.data : null;
    } catch (_) {
      return null;
    }
  }
  const snapMax = Math.min(SNAP_MAX, Math.floor(SNAPS_TOTAL / TAB_IDS.length));
  function writeSnap(tab, data) {
    for (let per = 10; per >= 3; per -= 2) {
      const slim = { slides: data.slides, posterSlides: data.posterSlides || [], rails: data.rails.map((r) => ({ ...r, items: r.items.slice(0, per) })) };
      const text = JSON.stringify({ at: Date.now(), data: slim });
      if (text.length <= snapMax) {
        set(SNAP_PREFIX + tab, text, { ttlMs: SNAP_TTL_MS });
        return;
      }
    }
  }
  function homeSeed(tab) {
    if (!homeKey || tab !== TAB_IDS[0]) return null;
    try {
      const o = JSON.parse(get(homeKey) || "null");
      return o && Array.isArray(o.rows) && o.rows.length ? tabOf({ rows: o.rows }) : null;
    } catch (_) {
      return null;
    }
  }
  const stored = () => {
    const t2 = get(TAB_KEY);
    return TAB_IDS.includes(t2) ? t2 : null;
  };
  function dataOf(tab) {
    if (memo.has(tab)) return memo.get(tab).data;
    const snap = readSnap(tab) || homeSeed(tab);
    if (snap) {
      memo.set(tab, { data: snap, whole: false });
      return snap;
    }
    return null;
  }
  const readKeys = () => {
    try {
      const a = JSON.parse(get(RECENT_KEY) || "[]");
      return Array.isArray(a) ? a.filter((k) => typeof k === "string") : [];
    } catch (_) {
      return [];
    }
  };
  function notePlayed(ref) {
    try {
      const key = playedKey(ref);
      if (key === "" || key.startsWith("x|")) return;
      const keys = readKeys();
      if (keys[0] === key) return;
      set(RECENT_KEY, JSON.stringify([key, ...keys.filter((k) => k !== key)].slice(0, RECENT_MAX)));
    } catch (_) {
    }
  }
  const tabFromArgs = (route) => {
    const a = route && route.args && typeof route.args === "object" ? route.args : {};
    return TAB_IDS.includes(a.tab) ? a.tab : null;
  };
  function needed(tab) {
    return memo.get(tab) && memo.get(tab).whole ? [] : [tab];
  }
  function screen2(ctx) {
    const c = ctx || {};
    const device = c.device || "phone";
    if (needsResolver && !(c.installed && c.installed[RESOLVER_REPO])) return gateView(cfg, device);
    if (c.route && c.route.name === "settings") return settingsView(cfg, device);
    if (searchHere && c.route && c.route.name === "results") {
      const st0 = c.state && typeof c.state === "object" ? c.state : {};
      return resultsView(cfg, {
        q: String(st0.rq || ""),
        order: Array.isArray(st0.rorder) ? st0.rorder : [],
        names: st0.rnames || {},
        pending: Array.isArray(st0.rpending) ? st0.rpending : [],
        found,
        device
      });
    }
    const st = c.state && typeof c.state === "object" ? c.state : {};
    const tab = TAB_IDS.includes(st.tab) ? st.tab : tabFromArgs(c.route) ?? stored() ?? TAB_IDS[0];
    const data = enrich(dataOf(tab));
    const loaded = TAB_IDS.map((t2) => memo.get(t2)).filter(Boolean).map((m) => m.data);
    const pending = Array.isArray(st.pending) && st.pending.length > 0;
    const searching = st.searching === true;
    if (page) {
      const tree = browseView(cfg, {
        tab: TAB_IDS[0],
        data: null,
        recent: [],
        pending: false,
        failed: false,
        searching,
        device,
        own: page.view({ ...c, state: st }) || [],
        ownActions: page.actions ? page.actions({ ...c, state: st }) || [] : []
      });
      const every = page.every ? page.every({ ...c, state: st }) : null;
      return tgDecorate(every ? { ...tree, every } : tree, c);
    }
    const x = { ...c, state: st };
    return tgDecorate(browseView(cfg, {
      tab,
      data,
      recent: meta.dress(recentOf(readKeys(), loaded)),
      pending,
      failed: !!(st.failed && st.failed[tab]),
      searching,
      device,
      ownActions: extras && extras.actions ? extras.actions(x) || [] : [],
      ownNodes: extras && extras.nodes ? extras.nodes(x) || [] : [],
      ownTop: extras && extras.top ? extras.top(x) || [] : []
    }), c);
  }
  function cutShort() {
    try {
      const o = JSON.parse(get(INFLIGHT_KEY) || "null");
      if (!o || typeof o.tab !== "string") return null;
      if (Date.now() - Number(o.at) < INFLIGHT_STALE_MS) return null;
      kino2.storage.remove(INFLIGHT_KEY);
      return o.tab;
    } catch (_) {
      return null;
    }
  }
  async function load(tab) {
    set(INFLIGHT_KEY, JSON.stringify({ tab, at: Date.now() }));
    let page2;
    try {
      page2 = await fromSnapshot(tab) || await loadTab(tab);
    } finally {
      try {
        kino2.storage.remove(INFLIGHT_KEY);
      } catch (_) {
      }
    }
    const data = tabOf(page2);
    if (data) {
      memo.set(tab, { data, whole: true });
      writeSnap(tab, data);
    }
    return data !== null;
  }
  const events = {
    // std 1.12.0: the owner's Telegram switch (state.tg: the home's floating button) and its welcome, once per device, only on a
    // plain opening of the home, never under the resolver gate.
    async open(ev) {
      const gated = needsResolver && !(ev.installed && ev.installed[RESOLVER_REPO]);
      return tgOpen(await events.openHome(ev), ev, { id: pluginId, kino: kino2, allowWelcome: tgPlainHome(ev) && !gated });
    },
    async openHome(ev) {
      if (page) {
        let patch = {};
        try {
          patch = (page.open ? await page.open(ev) : {}) || {};
        } catch (e) {
          log("page open", e && e.code || "error");
        }
        return { state: { ...patch, tab: TAB_IDS[0], pending: [], failed: null } };
      }
      return events.openTabs(ev);
    },
    openTabs({ route, state, device }) {
      const tab = tabFromArgs(route) ?? (TAB_IDS.includes(state.tab) ? state.tab : stored() ?? TAB_IDS[0]);
      for (const t2 of TAB_IDS) dataOf(t2);
      return { state: { tab, pending: needed(tab), failed: null } };
    },
    tab({ value, arg, state }) {
      const tab = TAB_IDS.includes(value) ? value : TAB_IDS.includes(arg) ? arg : null;
      if (!tab) return null;
      set(TAB_KEY, tab);
      dataOf(tab);
      const failed = { ...state.failed || {} };
      delete failed[tab];
      const pending = [tab, ...Array.isArray(state.pending) ? state.pending.filter((t2) => t2 !== tab) : []];
      return { state: { tab, pending: memo.get(tab) && memo.get(tab).whole ? pending.slice(1) : pending, failed } };
    },
    retry({ state }) {
      const tab = TAB_IDS.includes(state.tab) ? state.tab : TAB_IDS[0];
      const queued = Array.isArray(state.pending) ? state.pending.filter((t2) => t2 !== tab) : [];
      return { state: { failed: null, pending: [tab, ...queued] } };
    },
    async tick({ state, route }) {
      if (searchHere && route && route.name === "results") {
        const rp = Array.isArray(state.rpending) ? state.rpending : [];
        if (rp.length === 0) return null;
        const batch = rp.slice(0, SOURCES_PER_TICK);
        const order = Array.isArray(state.rorder) ? state.rorder : [];
        let answers = [];
        try {
          answers = await searchHere.searchIn(String(state.rq || ""), batch);
        } catch (e) {
          log("results", (e && e.code || "error") + " " + String(e && e.message || "").slice(0, 200));
        }
        for (const repo of batch) {
          const a = (Array.isArray(answers) ? answers : []).find((x) => x && x.repo === repo);
          found.set(repo, asFound(a, order.indexOf(repo)));
        }
        return { state: { rpending: rp.slice(SOURCES_PER_TICK) } };
      }
      const pending = Array.isArray(state.pending) ? state.pending : [];
      if (pending.length === 0) return null;
      const [next, ...rest] = pending;
      const failed = { ...state.failed || {} };
      if (next.startsWith("meta:")) {
        const tab = next.slice(5);
        const m = memo.get(tab);
        if (!m) return { state: { pending: rest } };
        const ask = (x) => ({ id: x.id, title: x.title, kind: x.kind, ...x.year !== void 0 ? { year: x.year } : {} });
        const noOwnSlides = m.data.slides.length === 0;
        const cards = [...m.data.slides.map(ask), ...m.data.rails.flatMap((r) => r.items.slice(0, noOwnSlides ? MAX_SLIDES * 3 : 6).map(ask))].filter((c) => !meta.asked(c.id)).slice(0, META_TICK_CARDS);
        const count = await meta.fill(cards, META_TICK_MS);
        const ticks = (metaTicks.get(tab) || 0) + 1;
        metaTicks.set(tab, ticks);
        const again = noOwnSlides && count > 0 && ticks < MAX_META_TICKS && slidesFromMeta(m.data.rails).length < MAX_SLIDES && cards.some((c) => !meta.asked(c.id));
        return { state: { pending: again ? [next, ...rest] : rest } };
      }
      if (cutShort() === next) {
        log("tab", next, "cut short by Kino last time");
        failed[next] = true;
        return { state: { pending: rest, failed } };
      }
      try {
        const ok = await load(next);
        if (!ok) failed[next] = true;
        else delete failed[next];
        if (ok && meta.usable()) rest.unshift("meta:" + next);
      } catch (e) {
        log("tab", e && e.code || "error");
        failed[next] = true;
      }
      return { state: { pending: rest, failed } };
    },
    // The words go to Kino's own search, with this plugin as the source; the bar is put back as it was, locally.
    // The search button's own event (after its local ops): while searching, the tree declares onBack, so Back closes the box.
    searchOpened() {
      return { state: { searching: true } };
    },
    // The box was closed (its arrow, or Back through onBack, already ran the local ops): the flag and the ops go, so the next
    // tree declares no onBack and draws the bar's defaults.
    searchClosed() {
      return { state: { searching: false, ui: null } };
    },
    async search({ value, state, device }) {
      const typed = value && typeof value === "object" ? value.q : value;
      const raw = typed != null && String(typed).trim() !== "" ? typed : state.inputs && state.inputs.q;
      const q = String(raw == null ? "" : raw).trim().slice(0, Q_MAX);
      if (!q) return null;
      const closed = searchClosedOps(device === "tv" && TAB_IDS.length > 1);
      if (searchHere) {
        let sources = [];
        try {
          sources = await searchHere.sources() || [];
        } catch (e) {
          log("sources", e && e.code || "error");
        }
        const order = sources.map((x) => x.repo).filter((r) => typeof r === "string");
        found.clear();
        return { route: { push: "results" }, ui: closed, state: {
          searching: false,
          ui: null,
          rq: q,
          rorder: order,
          rnames: Object.fromEntries(sources.map((x) => [x.repo, String(x.name || x.repo)])),
          rpending: order
        } };
      }
      return { go: { search: { q } }, ui: closed, state: { searching: false, ui: null } };
    },
    openSettings() {
      return { route: { push: "settings" }, state: { fromBrowse: true } };
    },
    back({ state, route }) {
      if (route && route.name === "settings" && !state.fromBrowse) return { close: true };
      return { route: { pop: true }, state: { fromBrowse: false } };
    }
  };
  async function screenEvent2(ev) {
    const e = ev || {};
    const name2 = e.name != null ? e.name : e.event;
    if (name2 === "tgJoin") return tgHandle(e, kino2);
    const ownEvents = page && page.events ? page.events : extras && extras.events ? extras.events : null;
    const own = ownEvents && typeof name2 === "string" && Object.hasOwn(ownEvents, name2) && !Object.hasOwn(events, name2) ? ownEvents[name2] : null;
    if (own) return await own({ ...e, state: e.state || {} }) ?? null;
    const handler = typeof name2 === "string" && name2 !== "openTabs" && name2 !== "openHome" && Object.hasOwn(events, name2) ? events[name2] : null;
    return handler ? await handler({ ...e, state: e.state || {} }) ?? null : null;
  }
  return { screen: screen2, screenEvent: screenEvent2, notePlayed };
}

// src/std/rank.js
var NEVER_OFFER = /waaw|netu|hqq\./i;
function offered(url, score) {
  if (NEVER_OFFER.test(String(url || ""))) return false;
  return !(typeof score === "number" && score < 0);
}

// src/logo.js
var LOGO = "data:image/png;base64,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";
var LOGO_ASPECT = "1:1";

// src/resolve-door.js
var HLS_MIME2 = "application/vnd.apple.mpegurl";
var RESOLVER_ALIAS = "resolver";
var CAPTURE_MS2 = 2e4;
function headersOf(s) {
  const out = {};
  if (s.referer) out.Referer = s.referer;
  const h = s.headers;
  if (Array.isArray(h)) for (const x of h) {
    if (x && x.name) out[x.name] = String(x.value);
  }
  else if (h && typeof h === "object") for (const [k, v] of Object.entries(h)) {
    if (v != null) out[k] = String(v);
  }
  return out;
}
function pickBest(streams) {
  return streams.find((s) => s && s.url && (s.kind === "hls" || /\.m3u8(\?|$)/i.test(s.url))) || streams.find((s) => s && s.url) || null;
}
async function captureStreams(kino2, embedUrl, referer) {
  const b = kino2 && kino2.browser;
  if (!b || typeof b.capture !== "function") return [];
  const opts = { timeoutMs: CAPTURE_MS2, match: "\\.m3u8|\\.mp4" };
  if (referer) opts.headers = { Referer: referer };
  let cap;
  try {
    cap = await b.capture(embedUrl, opts);
  } catch (_) {
    return [];
  }
  const out = [];
  for (const m of cap && cap.media || []) {
    if (!m || !m.url) continue;
    out.push({ url: m.url, kind: /\.m3u8(\?|$)/i.test(m.url) ? "hls" : "mp4", server: "browser", headers: m.headers || {} });
  }
  return out;
}
async function resolveViaHelper(embedUrl, kino2, referer, allowCapture = true) {
  let res = null;
  try {
    res = await kino2.plugins.call(RESOLVER_ALIAS, "resolve", { url: embedUrl, referer });
  } catch (err) {
    try {
      kino2.log("[seriesflix]", "resolver", err && err.code || "call_failed");
    } catch (_) {
    }
  }
  let streams = res && Array.isArray(res.streams) ? res.streams.slice() : [];
  const subtitles = res && Array.isArray(res.subtitles) ? res.subtitles.filter((x) => x && x.lang && x.url) : [];
  let captured = false;
  const dead = !streams.length && res && res.error === "dead";
  if (!streams.length && !dead && (typeof allowCapture === "function" ? allowCapture() : allowCapture)) {
    streams = await captureStreams(kino2, embedUrl, referer);
    captured = streams.length > 0;
  }
  const s = pickBest(streams);
  if (!s) return null;
  const headers = headersOf(s);
  const isHls = s.kind === "hls" || /\.m3u8(\?|$)/i.test(s.url);
  return {
    url: s.url,
    mime: isHls ? HLS_MIME2 : /\.mp4(\?|$)/i.test(s.url) ? "video/mp4" : void 0,
    ...Object.keys(headers).length ? { headers } : {},
    ...captured ? { captured: true } : {},
    ...subtitles.length ? { subtitles } : {}
  };
}
async function resolverInstalled(kino2) {
  try {
    await kino2.plugins.call(RESOLVER_ALIAS, "normalizeHost", { url: "https://probe.invalid/" });
    return true;
  } catch (err) {
    return (err && err.code) !== "provider_missing";
  }
}

// src/std/catalog.js
var CATALOG_MAX = 40;
var CATALOG_EPISODES_MAX = 500;
var OVERVIEW_MAX2 = 300;
var HTTPS3 = /^https:\/\//;
function catalogItems(found) {
  const out = [];
  const list = Array.isArray(found) ? found : found && Array.isArray(found.items) ? found.items : [];
  for (const it of list) {
    if (out.length >= CATALOG_MAX) break;
    if (!it || typeof it.id !== "string" || !it.id || typeof it.ref !== "string" || !it.ref || typeof it.title !== "string" || !it.title) continue;
    const item = { id: it.id, ref: it.ref, title: it.title, kind: typeof it.kind === "string" && it.kind ? it.kind : "movie" };
    if (typeof it.poster === "string" && HTTPS3.test(it.poster)) item.poster = it.poster;
    if (typeof it.backdrop === "string" && HTTPS3.test(it.backdrop)) item.backdrop = it.backdrop;
    if (it.year !== void 0 && it.year !== null && String(it.year)) item.year = String(it.year);
    if (typeof it.overview === "string" && it.overview.trim()) item.overview = it.overview.trim().slice(0, OVERVIEW_MAX2);
    const tmdb2 = it.ids && Number.isInteger(it.ids.tmdb) ? it.ids.tmdb : Number.isInteger(it.tmdb) ? it.tmdb : 0;
    if (tmdb2 > 0) item.tmdb = tmdb2;
    out.push(item);
  }
  return out;
}
function catalogQuery(arg) {
  const q = String(arg && arg.q || "").trim().slice(0, 200);
  const type = arg && (arg.type === "movie" || arg.type === "series") ? arg.type : "any";
  const tmdbId = arg && Number.isInteger(arg.tmdb) && arg.tmdb > 0 ? arg.tmdb : 0;
  return { q, type, season: 0, episode: 0, tmdbId, year: 0, originalTitle: "", altTitles: [], cursor: null };
}
function catalogDoor(search2) {
  return async (arg) => {
    const query = catalogQuery(arg);
    if (!query.q) return [];
    return catalogItems(await search2(query));
  };
}
function wholeNumber(v) {
  if (Number.isInteger(v)) return v;
  if (typeof v === "string" && /^\s*\d+\s*$/.test(v)) return parseInt(v, 10);
  return null;
}
function catalogEpisodes(list) {
  const rows2 = Array.isArray(list) ? list : list && Array.isArray(list.episodes) ? list.episodes : [];
  const out = [];
  for (const e of rows2) {
    if (!e) continue;
    const number = wholeNumber(e.number);
    if (number === null || number < 1 || typeof e.ref !== "string" || !e.ref) continue;
    const season = e.season === void 0 || e.season === null ? 1 : wholeNumber(e.season);
    if (season === null || season < 0) continue;
    const row = { season, number, ref: e.ref };
    if (typeof e.title === "string" && e.title) row.title = e.title;
    out.push(row);
  }
  return out.length > CATALOG_EPISODES_MAX ? out.slice(-CATALOG_EPISODES_MAX) : out;
}
function catalogEpisodesDoor(episodes2) {
  return async (arg) => {
    const ref = arg && typeof arg.ref === "string" ? arg.ref.trim() : "";
    if (!ref) return [];
    return catalogEpisodes(await episodes2(ref));
  };
}

// src/plugin.js
var tmdb = (path, params = {}) => kino.tmdb(path, { language: String(kino.lang || "").toLowerCase().startsWith("en") ? "en-US" : "es-MX", ...params });
globalThis.__kinoDropPendingFetches = true;
if (typeof kino.meta !== "function") throw kino.error("unavailable", "kino.meta not available");
if (typeof kino.tmdb !== "function") throw kino.error("unavailable", "kino.tmdb not available");
var TMDB_IMG = "https://image.tmdb.org/t/p/";
var DAY_MS = 24 * 60 * 60 * 1e3;
var RESOLVE_MS = 4e4;
var MAX_COPIES = 8;
var MAX_CAPTURES = 1;
var CAPTURE_PAGE_MS = 23e3;
function takeCapture(budget) {
  if (!budget || budget.captures <= 0 || budget.deadline - Date.now() < CAPTURE_PAGE_MS) return false;
  budget.captures -= 1;
  return true;
}
var STRINGS = {
  es: {
    unavailable: "El servicio no est\xE1 disponible en este momento.",
    noStreams: "No se encontraron fuentes para este episodio.",
    noMeta: "No se encontr\xF3 informaci\xF3n de esta serie.",
    trending: "Series populares",
    onTheAir: "Series en emisi\xF3n",
    topSeries: "Series mejor valoradas",
    gActionAdv: "Acci\xF3n y aventura",
    gComedy: "Comedia",
    gSciFi: "Ciencia ficci\xF3n y fantas\xEDa",
    gDrama: "Drama",
    gCrime: "Crimen",
    gMystery: "Misterio",
    gReality: "Reality",
    kids: "Para los ni\xF1os",
    docs: "Documentales",
    anime: "Anime",
    cacheCleared: "Cach\xE9 de t\xEDtulos vaciada.",
    lat: "Latino",
    esp: "Castellano",
    sub: "Subtitulado",
    needResolver: "Para reproducir, abre Seriesflix desde el men\xFA e instala el motor de reproducci\xF3n que te pedir\xE1."
  },
  en: {
    unavailable: "The service is not available right now.",
    noStreams: "No streams found for this episode.",
    noMeta: "No information found for this series.",
    trending: "Trending series",
    onTheAir: "Series on the air",
    topSeries: "Top rated series",
    gActionAdv: "Action and adventure",
    gComedy: "Comedy",
    gSciFi: "Science fiction and fantasy",
    gDrama: "Drama",
    gCrime: "Crime",
    gMystery: "Mystery",
    gReality: "Reality",
    kids: "For kids",
    docs: "Documentaries",
    anime: "Anime",
    cacheCleared: "Title cache cleared.",
    lat: "Latin",
    esp: "Castilian",
    sub: "Subtitled",
    needResolver: "To play, open Seriesflix from the menu and install the playback engine it asks for."
  }
};
function t(key) {
  const lang = String(kino.lang || "es").startsWith("en") ? "en" : "es";
  return (STRINGS[lang] || STRINGS.es)[key] || key;
}
var TMDB_GENRES = {
  28: "Acci\xF3n",
  12: "Aventura",
  16: "Animaci\xF3n",
  35: "Comedia",
  80: "Crimen",
  99: "Documentales",
  18: "Drama",
  10751: "Familia",
  14: "Fantas\xEDa",
  36: "Historia",
  27: "Terror",
  9648: "Misterio",
  10749: "Romance",
  878: "Ciencia ficci\xF3n",
  53: "Suspenso",
  10752: "B\xE9lica",
  37: "Western",
  10759: "Acci\xF3n",
  10765: "Ciencia ficci\xF3n",
  10766: "Drama",
  10764: "Reality",
  10768: "B\xE9lica"
};
function genresOf(raw) {
  const names = /* @__PURE__ */ new Set();
  for (const id of Array.isArray(raw.genre_ids) ? raw.genre_ids : []) if (TMDB_GENRES[id]) names.add(TMDB_GENRES[id]);
  return [...names].slice(0, 5);
}
function itemFromTmdb(raw, kind) {
  const isMovie = kind === "movie";
  const tmdbId = raw.id;
  return {
    id: (isMovie ? "m" : "s") + tmdbId,
    ref: (isMovie ? "m:" : "s:") + tmdbId,
    title: String(raw.title || raw.name || ""),
    kind: isMovie ? "movie" : "series",
    year: (raw.release_date || raw.first_air_date || "").slice(0, 4) || void 0,
    poster: raw.poster_path ? TMDB_IMG + "w500" + raw.poster_path : void 0,
    backdrop: raw.backdrop_path ? TMDB_IMG + "w1280" + raw.backdrop_path : void 0,
    overview: raw.overview || void 0,
    rating: raw.vote_average > 0 ? Math.round(raw.vote_average * 10) / 10 : void 0,
    ids: { tmdb: tmdbId },
    genres: genresOf(raw).length ? genresOf(raw) : void 0
  };
}
var titlesOf = (query) => [query.q, query.originalTitle, ...query.altTitles || []].filter(Boolean);
var HOME_ROWS = [
  { id: "trending", title: "trending", genre: "series", ref: "trend:tv", path: "/trending/tv/week" },
  { id: "on-the-air", title: "onTheAir", genre: "series", ref: "list:tv:on_the_air", path: "/tv/on_the_air" },
  { id: "top-series", title: "topSeries", genre: "series", ref: "list:tv:top_rated", path: "/tv/top_rated" },
  { id: "g-action", title: "gActionAdv", genre: "series", ref: "genre:tv:10759", path: "/discover/tv", params: { with_genres: 10759 } },
  { id: "g-comedy", title: "gComedy", genre: "series", ref: "genre:tv:35", path: "/discover/tv", params: { with_genres: 35 } },
  { id: "g-scifi", title: "gSciFi", genre: "series", ref: "genre:tv:10765", path: "/discover/tv", params: { with_genres: 10765 } },
  { id: "g-drama", title: "gDrama", genre: "series", ref: "genre:tv:18", path: "/discover/tv", params: { with_genres: 18 } },
  { id: "g-crime", title: "gCrime", genre: "series", ref: "genre:tv:80", path: "/discover/tv", params: { with_genres: 80 } },
  { id: "g-mystery", title: "gMystery", genre: "series", ref: "genre:tv:9648", path: "/discover/tv", params: { with_genres: 9648 } },
  { id: "g-reality", title: "gReality", genre: "series", ref: "genre:tv:10764", path: "/discover/tv", params: { with_genres: 10764 } },
  { id: "kids", title: "kids", genre: "infantil", ref: "genre:tv:10762", path: "/discover/tv", params: { with_genres: 10762 } },
  { id: "docs", title: "docs", genre: "documentales", ref: "genre:tv:99", path: "/discover/tv", params: { with_genres: 99 } },
  { id: "anime", title: "anime", genre: "anime", ref: "anime:tv", path: "/discover/tv", params: { with_genres: 16, with_origin_country: "JP" }, airing: true }
];
var homeRowTags = () => Object.fromEntries(HOME_ROWS.map((r) => [r.id, r.genre]));
function airingAnime(now = /* @__PURE__ */ new Date()) {
  const day = (d) => d.toISOString().slice(0, 10);
  return { with_genres: 16, with_origin_country: "JP", "air_date.gte": day(new Date(now.getTime() - 60 * 864e5)), "air_date.lte": day(now), "vote_count.gte": 10 };
}
var DISCOVER = { sort_by: "popularity.desc", "vote_count.gte": 200 };
async function homeRow(row) {
  const res = await tmdb(row.path, { ...row.path.startsWith("/discover") ? DISCOVER : {}, ...row.airing ? airingAnime() : row.params || {} });
  const items = (res?.results || []).filter((r) => r.poster_path).slice(0, 20).map((r) => itemFromTmdb(r, "tv"));
  return items.length ? { id: row.id, title: t(row.title), genre: row.genre, ref: row.ref, items } : null;
}
var HOME_BUDGET_MS = 14e3;
async function home() {
  const out = HOME_ROWS.map(() => null);
  let done = false;
  const all = Promise.all(HOME_ROWS.map((row, i) => homeRow(row).then((r) => {
    out[i] = r;
  }, () => {
  }))).then(() => {
    done = true;
  });
  const end = Date.now() + HOME_BUDGET_MS;
  while (!done && Date.now() < end) await Promise.race([all, kino.sleep(Math.min(250, Math.max(1, end - Date.now())))]);
  const rows2 = out.filter(Boolean);
  if (!rows2.length) throw kino.error("unavailable", "no home row could be loaded", { userMessage: t("unavailable") });
  return rows2;
}
async function search(query) {
  if (!String(query.q || "").trim()) return [];
  if (query.type === "movie" || query.type === "music" || query.type === "podcast") return [];
  const res = await tmdb("/search/tv", { query: query.q });
  return kino.rank.filterRelevant((res?.results || []).map((r) => itemFromTmdb(r, "tv")), titlesOf(query));
}
async function browse(ref, cursor) {
  const page = cursor ? Number(cursor) : 1;
  let path, params = { page };
  const parts = String(ref).split(":");
  if (parts[0] === "trend" && parts[1] === "tv") {
    path = "/trending/tv/week";
  } else if (parts[0] === "list" && parts[1] === "tv" && /^[a-z_]+$/.test(parts[2] || "")) {
    path = `/tv/${parts[2]}`;
  } else if (parts[0] === "anime" && parts[1] === "tv") {
    path = "/discover/tv";
    params = { ...DISCOVER, ...airingAnime(), page };
  } else if (parts[0] === "genre" && parts[1] === "tv" && /^\d+$/.test(parts[2] || "")) {
    path = "/discover/tv";
    params = { ...DISCOVER, with_genres: parts[2], page };
  } else {
    return { items: [] };
  }
  const res = await tmdb(path, params);
  const items = (res?.results || []).filter((r) => r.poster_path).map((r) => itemFromTmdb(r, "tv"));
  const next = res?.page < res?.total_pages ? String(page + 1) : void 0;
  return { items, next };
}
var TILE_ART_SIZE = "w780";
var TV_ART = {
  10759: "/yUOFocKDW7MCC5isx4FK8A68QFp.jpg",
  // Action & Adventure: Lost
  16: "/qcSHGC5BfoqBoP99PzDIERYG5Qm.jpg",
  // Animation: The Simpsons
  35: "/l0qVZIpXtIo7km9u5Yqh0nKPOr5.jpg",
  // Comedy: Friends
  80: "/xGexTKCJDkl12dTW4YCBDXWb1AD.jpg",
  // Crime: Money Heist
  99: "/sW7VOrkHKYIeV9PaYc5IqGU2XK8.jpg",
  // Documentary: My Octopus Teacher
  18: "/jP0Rhj9OTPDAwQlHQwOLFDdeE8t.jpg",
  // Drama: Grey's Anatomy
  10751: "/iJgNOTSBNrC90U2xyYq9ln0b35o.jpg",
  // Family: Paddington 2
  10762: "/f3f5OzzYd8m3zN47DAjKs0sbx00.jpg",
  // Kids: SpongeBob SquarePants
  9648: "/4HWAQu28e2yaWrtupFPGFkdNU7V.jpg",
  // Mystery: Knives Out
  10764: "/qnTBxxv7q4xVwgZBLb0vtILLelh.jpg",
  // Reality: Keeping Up with the Kardashians
  10765: "/9P4IIMYY3HifqeruZq0ZZ9g7YUi.jpg",
  // Sci-Fi & Fantasy: Stranger Things
  10768: "/bdD39MpSVhKjxarTxLSfX6baoMP.jpg",
  // War & Politics: Saving Private Ryan
  37: "/x4biAVdPVCghBlsVIzB6NmbghIz.jpg"
  // Western: The Good, the Bad and the Ugly
};
var tileArt = (table, genreId) => table[genreId] ? TMDB_IMG + TILE_ART_SIZE + table[genreId] : void 0;
var withArt = (tile, art) => art ? { ...tile, art } : tile;
async function categories() {
  const res = await tmdb("/genre/tv/list");
  return (res?.genres || []).slice(0, 24).map((g) => withArt({ id: "gt" + g.id, title: g.name, ref: "genre:tv:" + g.id }, tileArt(TV_ART, g.id)));
}
async function episodes(ref) {
  const tmdbId = ref.startsWith("s:") ? ref.slice(2) : ref;
  const meta = await kino.meta({ type: "series", ids: { tmdb: Number(tmdbId) } });
  if (!meta) throw kino.error("not_found", "series not found: tmdb " + tmdbId, { userMessage: t("noMeta") });
  return {
    series: {
      title: meta.title,
      poster: meta.poster,
      backdrop: meta.backdrop,
      overview: meta.overview,
      genres: meta.genres,
      year: meta.year,
      ids: meta.ids,
      runtimeMinutes: meta.runtimeMinutes
    },
    episodes: (meta.episodes || []).map((ep) => ({
      season: ep.season,
      number: ep.number,
      // the TMDB id rides in the ref: resolve() needs the show's names and years to find its page on the site
      ref: "ep:" + tmdbId + ":" + ep.season + ":" + ep.number,
      title: ep.title,
      still: ep.still,
      overview: ep.overview,
      airDate: ep.airDate
    }))
  };
}
var SERVER_LABEL = { nupload: "Nupload", voe: "Voe" };
var SERVER_ORDER = ["nupload", "voe"];
var STATS_KEY = "srvStats";
var STATS_CAP = 24;
function readStats() {
  try {
    const o = JSON.parse(kino.storage.get(STATS_KEY) || "{}");
    return o && typeof o === "object" ? o : {};
  } catch (_) {
    return {};
  }
}
function scoreOf(id, stats) {
  const s = stats[id] || { ok: 0, fail: 0 };
  return (s.ok + 1) / (s.ok + s.fail + 2);
}
function noteServer(id, ok) {
  try {
    const stats = readStats();
    const s = stats[id] || { ok: 0, fail: 0 };
    s[ok ? "ok" : "fail"] += 1;
    if (s.ok + s.fail > STATS_CAP) {
      s.ok = Math.round(s.ok / 2);
      s.fail = Math.round(s.fail / 2);
    }
    stats[id] = s;
    kino.storage.set(STATS_KEY, JSON.stringify(stats));
  } catch (_) {
  }
}
function languageOrder() {
  const pref = String(kino.config.get("language") || "lat");
  return pref === "esp" ? ["esp", "lat", "sub"] : pref === "sub" ? ["sub", "lat", "esp"] : ["lat", "esp", "sub"];
}
function ordered(copies) {
  const langs = languageOrder();
  const stats = readStats();
  const rank = (c) => langs.indexOf(c.lang) * 100 + (1 - scoreOf(c.server, stats)) * 20 + Math.max(0, SERVER_ORDER.indexOf(c.server));
  return copies.filter((c) => offered(c.url) && offered(c.server)).sort((a, b) => rank(a) - rank(b));
}
var labelOf = (c) => `${t(c.lang)} \xB7 ${SERVER_LABEL[c.server] || c.server}`;
var copyRef = (ep, c) => `cp:${ep.tmdbId}:${ep.season}:${ep.episode}:${c.lang}:${c.server}`;
function parseEpisodeRef(ref) {
  const m = /^ep:(\d+):(\d+):(\d+)$/.exec(ref);
  return m ? { tmdbId: m[1], season: Number(m[2]), episode: Number(m[3]) } : null;
}
function parseCopyRef(ref) {
  const m = /^cp:(\d+):(\d+):(\d+):(lat|esp|sub):([a-z]+)$/.exec(ref);
  return m ? { ep: { tmdbId: m[1], season: Number(m[2]), episode: Number(m[3]) }, lang: m[4], server: m[5] } : null;
}
async function showOf(ep) {
  const key = "show:" + ep.tmdbId;
  let info = null;
  try {
    info = JSON.parse(kino.storage.get(key) || "null");
  } catch (_) {
    info = null;
  }
  if (!info || !info.titles) {
    const d = await kino.tmdb(`/tv/${ep.tmdbId}`, { language: "es-MX", append_to_response: "translations" });
    if (!d || !d.id) throw kino.error("not_found", "series not found: tmdb " + ep.tmdbId, { userMessage: t("noMeta") });
    const translated = (country) => (d.translations?.translations || []).find((x) => x.iso_3166_1 === country)?.data?.name || "";
    info = {
      titles: { esMX: d.name || "", esES: translated("ES"), original: d.original_name || d.name || "", en: translated("US") },
      year: Number(String(d.first_air_date || "").slice(0, 4)) || null,
      lastYear: d.in_production ? null : Number(String(d.last_air_date || "").slice(0, 4)) || null
    };
    kino.storage.set(key, JSON.stringify(info), { ttlMs: 7 * DAY_MS });
  }
  return { ...info, season: ep.season, episode: ep.episode };
}
function toStream(s, c) {
  const out = { url: s.url, label: labelOf(c), headers: { "User-Agent": UA, ...s.headers && typeof s.headers === "object" ? s.headers : {} } };
  if (s.mime) out.mime = s.mime;
  const subs = Array.isArray(s.subtitles) ? s.subtitles.filter((x) => x && x.lang && x.url) : [];
  if (subs.length) out.subtitles = subs;
  if (Number.isFinite(s.durationMs) && s.durationMs > 0) out.durationMs = Math.round(s.durationMs);
  return out;
}
async function open(c, req, budget) {
  try {
    const out = await resolveViaHelper(c.embedUrl, kino, SITE + "/", () => takeCapture(budget));
    return out && typeof out.url === "string" && out.url ? toStream(out, c) : null;
  } catch (e) {
    kino.log("[seriesflix]", c.server, e && e.code || "resolve_failed");
    return null;
  }
}
async function resolve(ref) {
  if (!await resolverInstalled(kino)) throw kino.error("unavailable", "resolver missing", { userMessage: t("needResolver") });
  const req = makeReq(kino, { deadline: Date.now() + RESOLVE_MS });
  const budget = { captures: MAX_CAPTURES, deadline: Date.now() + RESOLVE_MS };
  if (ref.startsWith("cp:")) {
    const want = parseCopyRef(ref);
    if (!want) throw kino.error("not_found", "bad copy ref");
    const copy = (await listCopies(await showOf(want.ep), { req })).find((c) => c.lang === want.lang && c.server === want.server);
    const stream = copy ? await open(copy, req, budget) : null;
    if (!stream) throw kino.error("not_found", "copy not available: " + want.lang + "/" + want.server, { userMessage: t("noStreams") });
    return stream;
  }
  const ep = parseEpisodeRef(ref);
  if (!ep) throw kino.error("not_found", "unknown ref: " + ref.slice(0, 40));
  const copies = ordered(await listCopies(await showOf(ep), { req }));
  if (!copies.length) throw kino.error("not_found", "no copies for tmdb " + ep.tmdbId + " " + ep.season + "x" + ep.episode, { userMessage: t("noStreams") });
  let main = null;
  let tried = 0;
  for (const c of copies) {
    tried++;
    main = await open(c, req, budget);
    noteServer(c.server, !!main);
    if (main) break;
  }
  if (!main) throw kino.error("not_found", "no copy opened for tmdb " + ep.tmdbId, { userMessage: t("noStreams") });
  const alternatives = copies.slice(tried).slice(0, MAX_COPIES).map((c) => ({ label: labelOf(c), ref: copyRef(ep, c) }));
  return { ...main, ...alternatives.length ? { alternatives } : {} };
}
async function action(key) {
  if (key === "clearCache") {
    for (const k of kino.storage.keys()) {
      if (k.startsWith("show:")) kino.storage.remove(k);
    }
    return { message: t("cacheCleared") };
  }
}
var std = null;
var standard = () => std ?? (std = makeStandardScreen({
  pluginId: "seriesflix",
  snapshot: "xuper-plugin/kino-plugin-seriesflix",
  kino,
  name: "Seriesflix",
  logo: LOGO,
  logoAspect: LOGO_ASPECT,
  needsResolver: true,
  hasSettings: true,
  tabs: [
    { id: "series", label: "Series", labelEn: "Series" }
  ],
  loadTab: async () => ({ rows: await home() })
}));
async function screen(ctx) {
  await null;
  return standard().screen(ctx && typeof ctx === "object" ? ctx : {});
}
async function screenEvent(ev) {
  await null;
  return standard().screenEvent(ev && typeof ev === "object" ? ev : {});
}
var proto_catalog_search = catalogDoor(search);
var proto_catalog_episodes = catalogEpisodesDoor(episodes);
export {
  HOME_ROWS,
  action,
  airingAnime,
  browse,
  categories,
  episodes,
  home,
  homeRowTags,
  proto_catalog_episodes,
  proto_catalog_search,
  resolve,
  screen,
  screenEvent,
  search
};
