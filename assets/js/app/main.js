/* Alice web app: app shell, navigation and background work. */
import {
  A, $, $$, html, raw, esc, icon, session, plan, isPaid, refreshMe, loadConfig, route, parseHash, match, go, back, navStack,
  makeCtx, on, emit, mountAd, toast, api, store, errorBox, int,
} from "./core.js";
import { LANGS, lang, loadLang, setLang } from "./i18n.js";
import * as push from "./push.js";
import * as popups from "./popups.js";

/* ------------------------------------------------------------------ routes (screens load on demand) */
const S = (file) => () => import("./screens/" + file + ".js?v=" + (A.v || ""));
route("/home", S("home"), { tab: "home" });
route("/scanner", S("scanner"), { tab: "scanner" });
route("/m/:market/:symbol", S("detail"), { tab: "scanner", back: true });
route("/best", S("insights"), { tab: "tools", fn: "best", back: true });
route("/vip", S("vip"), { tab: "vip" });
route("/vip/:feed", S("vip"), { tab: "vip" });
route("/activity", S("insights"), { tab: "tools", fn: "activity", back: true });
route("/tools", S("tools"), { tab: "tools" });
route("/gold", S("deep"), { tab: "tools", fn: "gold", back: true });
route("/btc", S("deep"), { tab: "tools", fn: "btc", back: true });
route("/ai", S("ai"), { tab: "tools", back: true });
route("/fib", S("market-tools"), { tab: "tools", fn: "fib", back: true });
route("/strength", S("market-tools"), { tab: "tools", fn: "strength", back: true });
route("/hours", S("market-tools"), { tab: "tools", fn: "hours", back: true });
route("/funding", S("market-tools"), { tab: "tools", fn: "funding", back: true });
route("/converter", S("market-tools"), { tab: "tools", fn: "converter", back: true });
route("/risk", S("risk"), { tab: "tools", back: true });
route("/journal", S("journal"), { tab: "tools", fn: "journal", back: true });
route("/portfolio", S("journal"), { tab: "tools", fn: "portfolio", back: true });
route("/alerts", S("alerts"), { tab: "tools", back: true });
route("/news", S("news"), { tab: "tools", fn: "news", back: true });
route("/calendar", S("news"), { tab: "tools", fn: "calendar", back: true });
route("/academy", S("learn"), { tab: "tools", fn: "academy", back: true });
route("/lesson/:id", S("learn"), { tab: "tools", fn: "lesson", back: true });
route("/stories", S("learn"), { tab: "tools", fn: "stories", back: true });
route("/story/:id", S("learn"), { tab: "tools", fn: "story", back: true });
route("/exchanges", S("learn"), { tab: "tools", fn: "exchanges", back: true });
route("/rewards", S("rewards"), { tab: "profile", fn: "rewards", back: true });
route("/spin", S("rewards"), { tab: "home", fn: "spin", back: true });
route("/chat/:room", S("chat"), { tab: "home", back: true });
route("/profile", S("profile"), { tab: "profile", fn: "profile" });
route("/edit-profile", S("profile"), { tab: "profile", fn: "edit", back: true, auth: true });
route("/password", S("profile"), { tab: "profile", fn: "password", back: true, auth: true });
route("/delete", S("profile"), { tab: "profile", fn: "delete", back: true, auth: true });
route("/payments", S("profile"), { tab: "profile", fn: "payments", back: true, auth: true });
route("/contact", S("profile"), { tab: "profile", fn: "contact", back: true });
route("/install", S("profile"), { tab: "profile", fn: "install", back: true });
route("/upgrade", S("pay"), { tab: "profile", fn: "upgrade", back: true });
route("/telegram", S("pay"), { tab: "profile", fn: "telegram", back: true });
route("/elite-pro", S("pay"), { tab: "profile", fn: "elitePro", back: true });
route("/pay/:plan/:period", S("pay"), { tab: "profile", fn: "pay", back: true, auth: true });
route("/notifications", S("notify"), { tab: "profile", back: true });
route("/language", S("profile"), { tab: "profile", fn: "language", back: true });
route("/login", S("auth"), { fn: "login", bare: true });
route("/signup", S("auth"), { fn: "signup", bare: true });
route("/forgot", S("auth"), { fn: "forgot", bare: true, back: true });

/* ------------------------------------------------------------------ navigation shell */
const TABS = [
  ["home", "#/home", "Home", icon.home], ["scanner", "#/scanner", "Scanner", icon.radar], ["vip", "#/vip", "VIP Signals", icon.trophy],
  ["tools", "#/tools", "Tools", icon.grid], ["profile", "#/profile", "Profile", icon.user],
];
const SIDE = [
  ["", [["home", "#/home", "Home", icon.home], ["scanner", "#/scanner", "Scanner", icon.radar], ["vip", "#/vip", "VIP signal rooms", icon.trophy, "elite"], ["tools", "#/tools", "All tools", icon.grid]]],
  ["Analysis", [["best", "#/best", "Best Trades", icon.chart || icon.radar, "elite"], ["gold", "#/gold", "Gold deep analysis", icon.gold, "elite"], ["btc", "#/btc", "BTC deep analysis", icon.btc, "elite"], ["ai", "#/ai", "AI chart analyzer", icon.ai], ["activity", "#/activity", "Whale radar", icon.whale, "elite"]]],
  ["Market", [["alerts", "#/alerts", "Alerts", icon.bell], ["calendar", "#/calendar", "Economic calendar", icon.cal], ["news", "#/news", "News", icon.news], ["hours", "#/strength", "Strength and hours", icon.clock], ["chat", "#/chat/crypto", "Discussion rooms", icon.chat]]],
  ["You", [["rewards", "#/rewards", "Rewards and coins", icon.coin], ["spin", "#/spin", "Spin and earn", icon.wheel], ["journal", "#/journal", "Trading journal", icon.journal], ["academy", "#/academy", "Academy", icon.book], ["exchanges", "#/exchanges", "Best exchanges", icon.bank], ["robots", (A.base || "/") + "trading-robots/", "Trading robots (EA)", icon.ai]]],
  ["Settings", [["notifications", "#/notifications", "Notifications", icon.bell], ["language", "#/language", "Language", icon.globe], ["profile", "#/profile", "Profile", icon.user]]],
];
function drawShell(activeTab, path) {
  $("#tabbar").innerHTML = TABS.map(([id, href, label, ic]) =>
    `<a href="${href}" class="${id === activeTab ? "on" : ""}" ${id === activeTab ? 'aria-current="page"' : ""}><i>${ic}</i><span>${label}</span></a>`).join("");
  const p = plan();
  $("#side-nav").innerHTML = SIDE.map(([g, items]) => (g ? `<div class="side-group">${g}</div>` : "") + items.map(([id, href, label, ic, tier]) => {
    const on = path === href.slice(1) || (id === "chat" && path.startsWith("/chat")) || (id === activeTab && ["home", "scanner", "vip", "profile"].includes(id) && path.split("/").length <= 2 && path === "/" + id);
    const need = href.startsWith("#") ? featureTier(href.slice(1)) : "";
    const lock = (tier === "elite" || need === "elite") && p !== "elite" ? `<span class="tag gold">${p === "free" ? "🔒 " : ""}Elite</span>`
      : need === "premium" && p === "free" ? `<span class="tag sky">🔒 Premium</span>` : "";
    return `<a href="${href}" class="${on ? "on" : ""}">${ic}<span>${label}</span>${lock}</a>`;
  }).join("")).join("");
  const u = session.user;
  const ch = (A.join ? `<a class="side-channel" href="${A.join}" target="_blank" rel="noopener">${icon.telegram}<span><b>Join our Telegram Channel</b><small>Free daily analysis and signals</small></span></a>` : "")
    + (A.fx ? `<a class="side-channel fx" href="${A.fx}" target="_blank" rel="noopener"><i>💹</i><span><b>Join Forex Signals Group</b><small>Free forex and gold signals</small></span></a>` : "")
    + (A.crypto ? `<a class="side-channel cr" href="${A.crypto}" target="_blank" rel="noopener"><i>₿</i><span><b>Join Crypto Free Signals Group</b><small>Free Bitcoin and altcoin signals</small></span></a>` : "")
    + (A.robot ? `<a class="side-channel rb" href="${A.robot}" target="_blank" rel="noopener"><i>🤖</i><span><b>Automatic Trading Robot Forex</b><small>Automatic trading, weekly results</small></span></a>` : "")
    + (A.bot ? `<a class="side-channel bot" href="${A.bot}" target="_blank" rel="noopener">${icon.telegram}<span><b>AliceCryptoScanner Bot</b><small>All tools and market news on Telegram</small></span></a>` : "");
  $("#side-foot").innerHTML = ch + (u
    ? `<div class="panel" style="padding:12px"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><b style="font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(u.name || u.email)}</b><span class="plan-badge ${p}">${p[0].toUpperCase() + p.slice(1)}</span></div>${p === "free" ? `<a class="btn btn-gold btn-sm btn-block" style="margin-top:10px" href="#/upgrade">Upgrade</a>` : ""}</div>`
    : `<div class="panel" style="padding:12px"><b style="font-size:14px">Premium from 10 USDT</b><p class="note" style="margin:4px 0 10px">The full scanner, alerts, analysis and every pro tool.</p><a class="btn btn-gold btn-sm btn-block" href="#/signup">Create account</a><a class="btn btn-quiet btn-sm btn-block" href="#/login">Log in</a></div>`);
}
function setTop({ title = "Alice", sub = "", actions = null, back: showBack = false } = {}) {
  $("#top-title").textContent = title;
  $("#top-sub").textContent = sub || "";
  document.title = title + " | Alice Forex/Crypto Scanner";
  const b = $("#back-btn");
  b.hidden = !showBack; b.innerHTML = icon.back;
  const coins = session.user ? `<a class="coin-pill" href="#/rewards" title="Your coins">${icon.coin}${int(session.user.coins || 0)}</a>` : "";
  const alertsBtn = `<a class="icon-btn" href="#/alerts" aria-label="Alerts">${icon.bell}${unseenAlerts ? '<span class="dot"></span>' : ""}</a>`;
  const langBtn = `<a class="icon-btn lang-btn" href="#/language" aria-label="Language" title="Language">${icon.globe}<small>${lang.toUpperCase()}</small></a>`;
  const themeBtn = `<button class="icon-btn theme-ic" type="button" data-theme-toggle aria-label="Dark or light mode" title="Dark or light mode">${document.documentElement.getAttribute("data-theme") === "light" ? icon.moon : icon.sun}</button>`;
  $("#top-actions").innerHTML = actions != null ? String(actions) : (session.user ? coins + themeBtn + langBtn + alertsBtn : themeBtn + langBtn + `<a class="btn btn-gold btn-sm" href="#/login">Log in</a>`);
}
$("#back-btn").addEventListener("click", () => back());

/* ------------------------------------------------------------------ router */
let current = null, rendering = 0, gateShown = false;
async function render() {
  const { path, query } = parseHash();
  // keep an in-app history stack for the Back button
  if (navStack.length > 1 && navStack[navStack.length - 2] === path) navStack.pop();
  else if (navStack[navStack.length - 1] !== path) navStack.push(path);
  const m = match(path);
  const view = $("#view");
  if (!m) { go("/home"); return; }
  const { r, params } = m;
  if (r.opts.auth && !session.loggedIn) { go("/login?next=" + encodeURIComponent(location.hash.slice(1))); return; }
  if (current) current.destroy();
  const gate = gateFor(path);
  gateShown = !!gate;
  const ticket = ++rendering;
  drawShell(r.opts.tab, path);
  setTop({ title: "Alice", back: !!r.opts.back });
  document.body.classList.toggle("bare", !!r.opts.bare);
  document.body.classList.toggle("in-chat", path.startsWith("/chat"));
  const ctx = makeCtx(view, params, query, (o) => setTop({ back: !!r.opts.back, ...o }));
  current = ctx;
  trialBar(path);
  if (gate) { const f = featureOf(path); setTop({ title: f ? f[1] : "Alice", sub: f ? (f[2] === "elite" ? "👑 Elite feature" : "⭐ Premium feature") : "", back: !!r.opts.back }); view.innerHTML = gate; view.scrollTop = 0; window.scrollTo(0, 0); updateAd(); return; }
  try {
    const mod = await r.loader();
    if (ticket !== rendering) return;
    const fn = r.opts.fn ? mod[r.opts.fn] : mod.default;
    view.scrollTop = 0; window.scrollTo(0, 0);
    await fn(ctx);
    maybeInterstitial(path);
  } catch (e) {
    console.error(e);
    if (ticket === rendering) view.innerHTML = String(errorBox({ message: "This screen could not be loaded. Check your connection and try again." }));
  }
  updateAd();
}
/* ------------------------------------------------------------------ free access + locked feature previews (no free trial)
   Free accounts and visitors: Home, a limited scanner, VIP results and a few free tools. Every other feature stays
   clickable and opens a preview of what it gives, locked until Premium or Elite. */
const FREE_ROUTES = /^\/(home|scanner|tools|strength|hours|converter|exchanges|rewards|spin|vip|upgrade|telegram|elite-pro|pay|payments|profile|edit-profile|password|delete|contact|install|notifications|language|login|signup|forgot)(\/|$)/;
const FEATURES = {
  gold: ["🥇", "Gold deep analysis", "elite", "One clear verdict for gold (XAU/USD), refreshed through the day.", ["Live analog and digital meter: bullish, bearish or neutral", "Trend on every timeframe from 15M to the daily chart", "Trade plan with entry zone, stop loss and TP1 to TP3", "Key support and resistance levels", "Dollar (DXY), US yields, news and economic events in one view", "How gold moved after similar setups in the past"]],
  btc: ["₿", "BTC deep analysis", "elite", "The full Bitcoin picture in one verdict.", ["Live analog and digital meter: bullish, bearish or neutral", "Trend on every timeframe from 15M to the daily chart", "Trade plan with entry zone, stop loss and TP1 to TP3", "Futures funding, open interest and whale activity", "US stocks, the dollar and news impact on Bitcoin", "Key support and resistance levels"]],
  best: ["🏆", "Best Trades", "elite", "The strongest setups across every market, ranked for you.", ["Top setups in crypto, forex, gold, indices and stocks", "Live score from 0 to 100 for each setup", "Entry, stop loss and targets for every idea", "Filter by market and timeframe"]],
  activity: ["🐋", "Whale radar", "elite", "See the big money before the move.", ["Large orders and whale trades as they happen", "Sudden pumps and dumps radar", "Unusual volume on any market", "One live feed for crypto and forex"]],
  ai: ["🤖", "AI chart analyzer", "premium", "Ask Alice about any pair, or upload a chart screenshot.", ["Analyze any crypto, forex, gold or stock chart", "Upload a screenshot and get a clear read", "Trend, key levels and a trade idea in seconds", "Answers in your language"]],
  fib: ["📐", "Fibonacci and levels", "premium", "Ready-made levels for any market.", ["Automatic Fibonacci retracements and extensions", "Daily, weekly and monthly pivot points", "Support and resistance on any timeframe"]],
  funding: ["📊", "Funding and open interest", "premium", "Crypto futures positioning at a glance.", ["Funding rates for every crypto future", "Open interest changes", "See when longs or shorts are crowded"]],
  risk: ["🧮", "Risk calculator pro", "premium", "Size every trade the professional way.", ["Position size from your risk percentage", "Lots, pip value and margin for forex and gold", "Liquidation price for crypto futures", "Risk to reward for every target"]],
  journal: ["📔", "Trading journal", "premium", "Track your trades and find your edge.", ["Log every trade with notes", "Win rate, profit factor and best setups", "Clear monthly statistics", "Private to your account"]],
  portfolio: ["💼", "Portfolio tracker", "premium", "Your holdings in one place.", ["Live value of your coins and assets", "Profit or loss for each position", "Total portfolio performance"]],
  alerts: ["🔔", "Smart alerts", "premium", "Never miss a move.", ["Price, RSI, breakout and trend alerts", "Push notifications on your phone and browser", "Any market and any timeframe", "Alert history"]],
  calendar: ["📅", "Economic calendar", "premium", "Know every market-moving event in advance.", ["Every high-impact event in your time zone", "Forecast, previous and actual numbers", "Expected impact on gold, forex and crypto"]],
  news: ["📰", "Market news", "premium", "The headlines that move your markets.", ["Forex, gold and crypto news", "Short, clear summaries", "Market impact for each story"]],
  academy: ["🎓", "Trading academy", "premium", "Learn trading step by step.", ["Full forex, crypto, gold and SMC course", "Lessons with charts and examples", "Learn at your own pace, in your language"]],
  stories: ["📖", "Trader stories", "premium", "Real journeys of famous traders.", ["How the greats started and what they learned", "Lessons you can use in your own trading", "New stories added over time"]],
  chat: ["💬", "Discussion rooms", "premium", "Talk markets with other members.", ["Live rooms for crypto, forex and gold", "Share ideas and charts", "Moderated and spam free"]],
  m: ["📈", "Full market view", "premium", "Everything about one market on one screen.", ["Live chart with the score on every timeframe", "Trend, momentum, volume and key levels", "Add to your watchlist and set alerts", "Every market: crypto, forex, gold, indices and stocks"]],
};
FEATURES.lesson = FEATURES.academy; FEATURES.story = FEATURES.stories;
const featureOf = (path) => FEATURES[(path.split("/")[1] || "").split("?")[0]];
export const featureTier = (path) => (FREE_ROUTES.test(path) ? "" : (featureOf(path) || [, , "premium"])[2]);
function access() {
  const u = session.user;
  if (!u) return session.loggedIn ? "loading" : "guest";
  if (plan() !== "free") return "paid";
  return "expired";              // no free trial: every free account (old or new) must choose Premium or Elite
}
function gateFor(path) {
  if (FREE_ROUTES.test(path)) return "";
  const a = access();
  if (a !== "guest" && a !== "expired") return "";
  const [emo, title, tier, desc, items] = featureOf(path) || ["🔒", "Members feature", "premium", "This part of Alice is for members.", ["Every market scored 0 to 100 on every timeframe", "Alerts, news, calendar and all pro tools"]];
  const elite = tier === "elite";
  const perks = items.map((x) => `<li>${icon.check || "✓"}<span>${esc(x)}</span></li>`).join("");
  const peek = Array.from({ length: 4 }, (_, k) => `<div class="lf-row"><span></span><span></span><b>${[72, 38, 64, 81][k]}</b></div>`).join("");
  const buy = elite
    ? `<a class="btn btn-gold" href="#/upgrade?plan=elite">Get Elite · 15 USDT a month</a><a class="btn btn-line" href="#/upgrade">See all plans</a>`
    : `<a class="btn btn-blue" href="#/upgrade?plan=premium">Get Premium · 10 USDT a month</a><a class="btn btn-gold" href="#/upgrade?plan=elite">Get Elite · 15 USDT</a>`;
  return `<div class="paywall lockfeat">
    <div class="lf-emo">${emo}<i>🔒</i></div>
    <span class="tag ${elite ? "gold" : "sky"}">${elite ? "👑 Elite feature" : "⭐ Premium feature"}</span>
    <h1>${esc(title)}</h1><p class="muted">${esc(desc)}</p>
    <div class="lf-peek" aria-hidden="true"><div class="lf-blur">${peek}</div><div class="lf-lock">🔒 Unlocks with ${elite ? "Elite" : "Premium or Elite"}</div></div>
    <h2 class="lf-sub">What you get</h2><ul class="pw-list">${perks}</ul>
    ${a === "guest" ? `<p class="note">Create your account first, then choose your plan.</p><div class="btn-row" style="justify-content:center"><a class="btn btn-gold" href="#/signup">Create account</a><a class="btn btn-line" href="#/login">I have an account</a></div>` : ""}
    <div class="btn-row" style="justify-content:center">${buy}</div>
    <p class="note">${elite ? "Elite includes everything in Premium plus VIP signal rooms, Best Trades, whale radar and Gold & BTC deep analysis." : "Premium unlocks every market, timeframe and pro tool. Elite adds VIP signal rooms and deep analysis."} Pay with USDT or Bitcoin, or Google Play in the Android app.</p>
    <p class="note"><a href="#/home">← Back to Home</a> · <a href="#/scanner">Free scanner</a></p></div>`;
}
function trialBar() {           // the old "Free days left" bar is gone for good (no free trial)
  const bar = document.getElementById("trial-bar");
  if (bar) bar.remove();
}
let hadUser = !!session.user;
on("user", (u) => {
  const { path } = parseHash();
  trialBar(path);
  const first = !hadUser && !!u; hadUser = !!u;
  if (first || !!gateFor(path) !== gateShown) render();   // the account loaded after the first paint: redraw (name, coins, paywall)
});

window.addEventListener("hashchange", render);
on("route", render);
on("auth", () => { toast("Please log in again"); go("/login"); });
on("user", (u) => { push.resync(); if (u && u.language && u.language !== "en" && u.language !== lang && LANGS.some((l) => l[0] === u.language) && !store.get("lang")) setLang(u.language).then(() => render()); });
on("user", () => { const { path } = parseHash(); const m = match(path); if (m) drawShell(m.r.opts.tab, path); });
document.addEventListener("click", (e) => { const t = e.target.closest("[data-retry]"); if (t) render(); });
/* dark / light mode — same choice as on the website (saved in this browser) */
export function setTheme(next) {
  document.documentElement.setAttribute("data-theme", next);
  store.set("theme", next);
  try { localStorage.setItem("alice-theme", next); } catch { }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", next === "light" ? "#F3F5F9" : "#0A0E17");
  document.querySelectorAll(".theme-ic").forEach((b) => { b.innerHTML = next === "light" ? icon.moon : icon.sun; });
  document.querySelectorAll("[data-theme-set]").forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-theme-set") === next)));
  emit("theme", next);
}
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-theme-toggle]");
  if (!t) return;
  const v = t.getAttribute("data-theme-set");
  setTheme(v || (document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light"));
});
if (document.documentElement.getAttribute("data-theme") === "light") { const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", "#F3F5F9"); }

/* ------------------------------------------------------------------ ads
   Same rules as the Android app (settings come from the server: Telegram /ads):
   Free: bottom banner + a full-screen ad every N screens (gap, first-minute and hourly caps).
   Premium / Elite: only the small bottom banner (when "paid_banner" is on), never full-screen ads. */
const appStart = Date.now();
function runScripts(box) {   // scripts inserted with innerHTML don't run, so recreate them
  box.querySelectorAll("script").forEach((old) => {
    const s = document.createElement("script");
    for (const a of old.attributes) s.setAttribute(a.name, a.value);
    s.text = old.text; old.replaceWith(s);
  });
}
function updateAd() {
  const ads = (session.config && session.config.ads) || {};
  const bare = document.body.classList.contains("bare");
  const path = parseHash().path;
  const free = !isPaid();
  const on = ads.enabled !== false && !bare;
  // bottom banner: free users always (sticky), Premium/Elite only when "paid_banner" is on (not sticky)
  fill($("#app-ad"), (A.slots && A.slots.app) || "", on && (free || ads.paid_banner !== false));
  // extra banners for FREE users only: under the top bar and at the end of each screen
  const extra = on && free && !/^\/(chat|pay|upgrade|spin)/.test(path);
  fill($("#app-ad-top"), (A.slots && A.slots.appTop) || "", extra);
  fill($("#app-ad-inline"), (A.slots && A.slots.appInline) || "", extra);
  document.body.classList.toggle("has-ad", !$("#app-ad").hidden);
  document.body.classList.toggle("ad-sticky", free && !$("#app-ad").hidden && !/^\/chat/.test(path));
}
function fill(box, code, show) {
  if (!box) return;
  if (!show || !code) { box.hidden = true; return; }      // keep the loaded ad, just hide it
  if (!box.dataset.filled) { mountAd(box, code); box.dataset.filled = "1"; }
  box.hidden = false;
}
let screensSinceAd = 0;
function maybeInterstitial(path) {
  const ads = (session.config && session.config.ads) || {};
  if (isPaid() || ads.enabled === false || document.body.classList.contains("bare")) return;
  if (/^\/(upgrade|pay|login|signup|forgot|spin|chat)/.test(path)) return;
  screensSinceAd++;
  const now = Date.now(), last = store.get("istLast", 0);
  const hour = (store.get("istHour", []) || []).filter((t) => now - t < 3600e3);
  if (screensSinceAd < (ads.interstitial_every || 4)) return;
  if (now - appStart < (ads.first_ad_after_s ?? 60) * 1000) return;
  if (now - last < (ads.interstitial_gap_s || 120) * 1000) return;
  if (hour.length >= (ads.max_per_hour || 12)) return;
  screensSinceAd = 0; store.set("istLast", now); store.set("istHour", [...hour, now]);
  showInterstitial();
}
function showInterstitial() {
  const code = (A.slots && A.slots.interstitial) || "";
  const d = document.createElement("div");
  d.className = "ist"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Advertisement");
  d.innerHTML = `<div class="ist-box"><div class="ist-top"><span class="tag">Ad</span><button class="ist-x" type="button" disabled>5</button></div>
    <div class="ist-body">${code || `<div class="ist-house"><div class="emo">⭐</div><b>Trade without full-screen ads</b><p>Premium removes full-screen ads and unlocks every market, every timeframe, the AI analyzer and the full academy.</p><a class="btn btn-gold" href="#/upgrade?plan=premium">See Premium</a>${A.channel ? `<a class="btn btn-line" href="${A.channel}" target="_blank" rel="noopener">Free daily analysis on Telegram</a>` : ""}</div>`}</div>
    <a class="ist-foot" href="#/upgrade?plan=premium">Remove full-screen ads with Premium</a></div>`;
  document.body.appendChild(d);
  if (code) mountAd(d.querySelector(".ist-body"), code);
  const x = d.querySelector(".ist-x");
  let n = 5;
  const close = () => d.remove();
  const t = setInterval(() => { n--; if (n > 0) x.textContent = n; else { clearInterval(t); x.disabled = false; x.innerHTML = icon.x; x.setAttribute("aria-label", "Close ad"); } }, 1000);
  x.addEventListener("click", close);
  d.querySelectorAll("a[href^='#']").forEach((a) => a.addEventListener("click", close));
}

/* ------------------------------------------------------------------ alerts that fire while the app is open */
let unseenAlerts = store.get("unseenAlerts", 0);
async function pollAlerts() {
  if (!session.loggedIn || document.hidden) return;
  try {
    let lastId = store.get("alertsLastId", null);
    if (lastId == null) {             // first run on this browser: start from the newest event, don't replay old ones
      const all = await api("/api/alerts");
      lastId = Math.max(0, ...(all.events || []).map((e) => e.id));
      store.set("alertsLastId", lastId);
      return;
    }
    const r = await api("/api/alerts/events?since=" + lastId);
    const ev = r.events || [];
    if (!ev.length) return;
    store.set("alertsLastId", Math.max(...ev.map((e) => e.id)));
    unseenAlerts += ev.length; store.set("unseenAlerts", unseenAlerts);
    const e = ev[ev.length - 1];
    toast("🔔 " + (e.title || "Alert triggered"), 5000);
    if ("Notification" in window && Notification.permission === "granted") {
      try { new Notification(e.title || "Alice alert", { body: e.body || "", icon: A.base + "static/img/icons/icon-192.png", tag: "alice-alert-" + e.id }); } catch { }
    }
    const { path } = parseHash(); const m = match(path); if (m) setTop({ title: $("#top-title").textContent, sub: $("#top-sub").textContent, back: !!m.r.opts.back });
  } catch { /* offline */ }
}
on("alerts-seen", () => { unseenAlerts = 0; store.set("unseenAlerts", 0); });

/* ------------------------------------------------------------------ iPhone: "Add to Home Screen" tip */
function iosHint() {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  if (!ios || standalone || store.get("iosHintDone")) return;
  const seen = store.get("iosHintSeen", 0);
  if (seen >= 3) return;
  store.set("iosHintSeen", seen + 1);
  const d = document.createElement("div");
  d.className = "ios-hint";
  d.innerHTML = `<button class="icon-btn x" aria-label="Close">${icon.x}</button><b>Install Alice on your iPhone</b>
    <ol class="ios-steps"><li><span>Tap the Share button ${icon.share} in Safari</span></li><li><span>Choose <b style="display:inline">Add to Home Screen</b></span></li><li><span>Open Alice from its new icon, full screen</span></li></ol>`;
  d.querySelector(".x").onclick = () => { d.remove(); store.set("iosHintDone", true); };
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 20000);
}

/* ------------------------------------------------------------------ start */
(async function start() {
  if (!location.hash) history.replaceState(null, "", "#/home");
  // referral links: /app/?ref=CODE or #/signup?ref=CODE
  const ref = new URLSearchParams(location.search).get("ref");
  if (ref) store.set("ref", ref.toUpperCase().slice(0, 12));
  await Promise.race([Promise.all([loadConfig(), loadLang()]), new Promise((r) => setTimeout(r, 2500))]);
  render();
  popups.start();
  push.resync();
  if (session.loggedIn) {
    refreshMe().then(() => { const { path } = parseHash(); const m = match(path); if (m) drawShell(m.r.opts.tab, path); updateAd(); });
    api("/api/me/device", { method: "POST", body: { fcm_token: "", flavor: "web", app_version: "web-" + (A.v || "") } }).catch(() => {});
  }
  setInterval(() => loadConfig(true).then(updateAd), 180000);
  setInterval(pollAlerts, 60000); setTimeout(pollAlerts, 8000);
  setTimeout(iosHint, 6000);
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register(A.base + "sw.js").catch(() => {});
})();
