/* VIP Signal Rooms: Forex & Gold room and Crypto Futures room. Trades: Elite only; everyone sees the results summary. */
import { html, raw, api, session, toast, copy, skeleton, errorBox, ago, icon, featList, loadConfig } from "../core.js";
import { proInfo } from "../components.js";

let cfgCache = {};
loadConfig().then((c) => { cfgCache = c || {}; }).catch(() => {});
import * as push from "../push.js";

const ROOM_OF = { forex: "forex", crypto_futures: "crypto" };
const PERKS = ["Forex & Gold VIP: 5–7 entries a day + gold scalps in London and New York",
  "Crypto Futures: long and short entries with 5 targets, stop to break-even after TP2",
  "Instant alerts on your phone and in the browser",
  "Every result tracked on real candles: TP hits and stops"];

const resultTag = (it) => {
  const u = it.unit === "pips" ? " pips" : "%";
  if (it.status === "active") return it.hits.length ? html`<span class="tag bull">✅ TP${Math.max(...it.hits)} hit · WIN</span><span class="tag sky">● Live</span>` : html`<span class="tag sky">● Live</span>`;
  if (/^TP/.test(it.result)) return html`<span class="tag bull">✅ ${it.result} hit · WIN +${it.result_value}${u}</span>`;
  if (it.result === "BE" && it.hits.length) return html`<span class="tag bull">✅ TP${Math.max(...it.hits)} hit · WIN</span>`;
  if (it.result === "BE") return html`<span class="tag">⚖️ Break-even</span>`;
  if (it.result === "SL") return html`<span class="tag bear">❌ Stop -${Math.abs(it.result_value)}${it.unit === "pips" ? " pips" : "%"}</span>`;
  return html`<span class="tag">Closed</span>`;
};

function card(it) {
  const buy = /BUY|LONG/.test(it.side);
  if (it.locked) {
    return html`<div class="vip-card locked"><div class="vip-top"><b>${it.display}</b><span class="tag ${buy ? "bull" : "bear"}">${it.side}</span></div>
      <div class="vip-rows"><span>Entry ●●●</span><span>TP ●●● · ●●● · ●●●</span><span>SL ●●●</span></div>
      <a class="btn btn-gold btn-sm" href="#/upgrade?plan=elite">👑 Unlock with Elite</a></div>`;
  }
  const tps = (it.tps_fmt || []).map((v, i) => html`<li class="${it.hits.includes(i + 1) ? "hit" : ""}"><span>TP${i + 1}</span><b>${v}</b><small>${(it.tp_labels || [])[i] || ""}</small>${it.hits.includes(i + 1) ? html`<em>✓</em>` : ""}</li>`);
  return html`<article class="vip-card ${buy ? "buy" : "sell"} ${it.status}">
    <div class="vip-top"><span><b class="vip-pair">${it.display}</b>${it.kind === "scalp" && it.feed === "forex" ? html` <span class="tag gold">⚡ Gold scalp</span>` : ""}</span>
      <span class="tag ${buy ? "bull" : "bear"}">${it.side}</span></div>
    <div class="vip-meta">${resultTag(it)}<span class="note">${it.model}${it.leverage ? " · " + it.leverage : ""} · ${ago(it.created_at)}</span>${it.strength ? html`<span class="note">💪 ${Math.round(it.strength)}%</span>` : ""}</div>
    <div class="vip-entry"><span>Entry</span><b>${it.entry_fmt}</b><span>Stop loss</span><b class="down">${it.be && it.status === "active" ? it.sl_fmt + " (entry)" : it.sl_initial_fmt} <small>${it.sl_label}</small></b></div>
    <ol class="vip-tps">${tps}</ol>
    ${it.reason ? html`<p class="vip-reason">💡 ${it.reason}</p>` : ""}
    <div class="btn-row" style="margin:8px 0 0"><button class="btn btn-line btn-sm" data-copy="${it.id}">📋 Copy signal</button></div>
  </article>`;
}

export default async function vip(ctx) {
  ctx.top({ title: "VIP Signal Rooms", sub: "Forex, gold and crypto signals · Elite" });
  let feed = ctx.params.feed && ROOM_OF[ctx.params.feed] ? ctx.params.feed : (ctx.query.feed || "forex");
  if (feed === "crypto_scalp") feed = "crypto_futures";            // the scalping room was retired
  if (!ROOM_OF[feed]) feed = "forex";
  let data = null, err = null, busy = false;
  const room = () => ROOM_OF[feed];

  const draw = () => {
    if (err) { ctx.render(errorBox(err)); return; }
    const f = data && data.feed;
    const s = f ? f.stats : null;
    const items = data ? data.items : [];
    const active = items.filter((x) => x.status === "active"), closed = items.filter((x) => x.status !== "active");
    ctx.render(html`
      <div class="tabs vip-rooms" role="group" aria-label="Room">
        <button type="button" data-room="forex" aria-pressed="${room() === "forex"}">💹 Forex & Gold Room</button>
        <button type="button" data-room="crypto" aria-pressed="${room() === "crypto"}">🏦 Crypto Futures Room</button></div>
      ${!data ? skeleton(4, 140) : html`
      <section class="panel vip-head ${room()}">
        <div class="panel-head"><h2>${f.emoji} ${f.title}</h2>${data.access ? html`<button class="btn btn-sm ${f.alerts ? "btn-gold" : "btn-line"}" data-alerts ${busy ? raw("disabled") : ""}>${f.alerts ? "🔔 Alerts on" : "🔕 Turn on alerts"}</button>` : html`<span class="tag gold">👑 Elite</span>`}</div>
        <p class="muted" style="margin:0 0 12px">${f.desc}</p>
        <div class="vip-stats">
          <div><b>${s.win_rate == null ? "–" : s.win_rate + "%"}</b><span>win rate (30 days)</span></div>
          <div><b>${s.wins} / ${s.losses}</b><span>wins / losses</span></div>
          <div><b>${s.all_targets}</b><span>hit every target</span></div>
          <div><b>${s.active}</b><span>live now</span></div></div>
        ${s.tp_hits ? html`<div class="vip-tps">${Object.entries(s.tp_hits).map(([k, v]) => html`<span><b>${v}</b> ${k} ✅</span>`)}<span class="note">targets hit · every TP counts as a win</span></div>` : ""}
        
      </section>
      ${session.user && session.user.pro ? html`<a class="banner pro-banner" href="#/elite-pro"><span class="emo">💎</span><span><b>Elite Pro is active</b><span class="muted">These signals also arrive in your Telegram. Tap to manage your rooms.</span></span>${icon.chev}</a>`
        : html`<button type="button" class="banner pro-banner" data-elitepro><span class="emo">💎</span><span><b>Get these signals in Telegram — Elite Pro</b><span class="muted">Every entry and every target hit, instantly. ${proInfo(cfgCache).monthly} USDT a month.</span></span>${icon.chev}</button>`}
      ${!data.access ? html`<div class="paywall lockfeat vip-lock">
        <div class="lf-emo">${room() === "forex" ? "💹" : "🏦"}<i>🔒</i></div>
        <span class="tag gold">👑 Elite feature</span>
        <h1>${data.live_count ? data.live_count + " live signal" + (data.live_count === 1 ? " is" : "s are") + " running right now" : "Live signals are for Elite members"}</h1>
        <p class="muted">Every entry, stop loss and target in this room, the moment it's published, with instant alerts.</p>
        <div class="lf-peek" aria-hidden="true"><div class="lf-blur">${[["BUY", 72], ["SELL", 38], ["BUY", 64]].map(([side, v]) => html`<div class="lf-row"><span></span><em class="tag ${side === "BUY" ? "bull" : "bear"}">${side}</em><span></span><b>TP${v > 60 ? 2 : 1}</b></div>`)}</div><div class="lf-lock">🔒 Unlocks with Elite</div></div>
        <h2 class="lf-sub">What you get</h2>${featList(PERKS)}
        ${data.need === "signup" ? html`<p class="note">Create your account first, then choose your plan.</p><div class="btn-row" style="justify-content:center"><a class="btn btn-gold" href="#/signup">Create account</a><a class="btn btn-line" href="#/login">I have an account</a></div>` : ""}
        <div class="btn-row" style="justify-content:center"><a class="btn btn-gold" href="#/upgrade?plan=elite">Get Elite · 15 USDT a month</a><a class="btn btn-line" href="#/upgrade">See all plans</a></div>
        <p class="note">Or 90 USDT a year (save 50%). The win rate and targets above are tracked automatically on live prices.</p></div>` : html`
      <h3 class="vip-h">● Live signals <span class="note">${active.length}</span></h3>
      ${active.length ? html`<div class="grid-2">${active.map(card)}</div>` : html`<div class="panel"><div class="empty"><b>Waiting for the best entries</b>The engine only publishes its strongest setups. Turn on alerts and you'll know the moment a signal is posted.</div></div>`}
      ${(data.recent_wins || []).length ? html`<h3 class="vip-h">🏆 Latest targets hit</h3><div class="vip-wins">${data.recent_wins.map((w) => html`<span><b>${w.display}</b> ${w.side} ✅ ${w.result} hit${w.running ? " · live" : ""} <em>+${w.gain}${w.unit === "pips" ? " pips" : "%"}</em></span>`)}</div>` : ""}
      ${closed.length ? html`<h3 class="vip-h">📊 Results (last 14 days)</h3><div class="grid-2">${closed.slice(0, 20).map(card)}</div>` : ""}`}`}`);
  };

  const load = async () => {
    try { data = await api("/api/vip/" + feed); err = null; } catch (e) { err = e; }
    if (ctx.alive) draw();
  };
  ctx.on("[data-room]", "click", (e, b) => { feed = b.dataset.room === "forex" ? "forex" : "crypto_futures"; data = null; draw(); load(); history.replaceState(null, "", "#/vip/" + feed); });
  ctx.on("[data-feed]", "click", (e, b) => { feed = b.dataset.feed; data = null; draw(); load(); history.replaceState(null, "", "#/vip/" + feed); });
  ctx.on("[data-copy]", "click", (e, b) => { const it = data.items.find((x) => String(x.id) === b.dataset.copy); if (it && it.text) copy(it.text, "Signal copied"); });
  ctx.on("[data-alerts]", "click", async () => {
    if (!data || busy) return;
    const on = !data.feed.alerts;
    busy = true; draw();
    try {
      await api("/api/vip/alerts", { method: "POST", body: { feed, on } });
      data.feed.alerts = on;
      if (on && push.support() && !push.enabled()) {
        try { await push.enable(); } catch { }
      }
      toast(on ? (push.enabled() ? "Alerts on — you'll get every new signal" : "Alerts on in the app. Allow browser notifications to get them here too.") : "Alerts off");
    } catch (e) { toast(e.message); }
    busy = false; draw();
  });
  draw(); await load(); ctx.every(60000, load);
}
