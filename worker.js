// Bot tín hiệu PAPER: BTC, ETH, vàng (Binance Futures). KHÔNG đặt lệnh thật.
// Cần: KV binding "KV"; secrets PASS, TG_TOKEN, TG_CHAT; cron */5 * * * *
const SYMBOLS = ["BTCUSDT", "ETHUSDT", "XAUUSDT"];
const SL_ATR = 1.5, RR = 2, COST = 0.0007;   // phí + trượt giá mỗi chiều

async function klines(symbol, interval, extra = "limit=500") {
  const r = await fetch(`https://fapi.binance.com/fapi/v1/klines?symbol=${symbol}&interval=${interval}&${extra}`);
  if (!r.ok) throw new Error(`Binance ${r.status} ${symbol}`);
  return (await r.json()).filter(k => k[6] < Date.now())   // chỉ nến đã đóng
    .map(k => ({ t: k[0], end: k[6], o: +k[1], h: +k[2], l: +k[3], c: +k[4] }));
}

function ema(values, alpha) {
  let e = values[0];
  return values.map(v => (e += alpha * (v - e)));
}

function signal(k) {
  if (k.length < 250) return null;
  const c = k.map(x => x.c);
  const e50 = ema(c, 2 / 51), e200 = ema(c, 2 / 201);
  const diff = c.map((v, i) => (i ? v - c[i - 1] : 0));
  const up = ema(diff.map(d => Math.max(d, 0)), 1 / 14), all = ema(diff.map(Math.abs), 1 / 14);
  const atr = ema(k.map((x, i) => i ? Math.max(x.h - x.l, Math.abs(x.h - c[i - 1]), Math.abs(x.l - c[i - 1])) : x.h - x.l), 1 / 14);
  const n = k.length - 1, rsi = i => 100 * up[i] / all[i];
  let side = 0;
  if (e50[n] > e200[n] && c[n] > e50[n] && rsi(n) > 50 && rsi(n - 1) <= 50) side = 1;
  if (e50[n] < e200[n] && c[n] < e50[n] && rsi(n) < 50 && rsi(n - 1) >= 50) side = -1;
  if (!side) return null;
  const risk = SL_ATR * atr[n];
  return { side, entry: c[n], sl: c[n] - side * risk, tp: c[n] + side * risk * RR, candle: k[n].t, end: k[n].end };
}

async function telegram(env, text) {
  const r = await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: env.TG_CHAT, text })
  });
  if (!r.ok) console.log("Telegram lỗi", r.status);
}

const load = async env => (await env.KV.get("state", "json")) || { open: {}, seen: {}, done: [] };
const fmt = v => v.toFixed(2);
const name = side => (side === 1 ? "LONG" : "SHORT");

async function scan(env) {
  const st = await load(env), msgs = [];
  let changed = false;
  for (const s of SYMBOLS) {
    try {
      const t = st.open[s];
      if (t) {                                   // theo dõi lệnh giả lập bằng nến 5 phút
        const k = await klines(s, "5m", `startTime=${t.last}&limit=1000`);
        for (const x of k) {
          const lose = t.side === 1 ? x.l <= t.sl : x.h >= t.sl;
          const win = t.side === 1 ? x.h >= t.tp : x.l <= t.tp;
          if (!lose && !win) continue;           // chạm cả hai thì tính thua
          let px = lose ? t.sl : t.tp;
          if (lose && (x.o - t.sl) * t.side < 0) px = x.o;
          const R = (t.side * (px - t.entry) - COST * (t.entry + px)) / Math.abs(t.entry - t.sl);
          st.done.push({ s, side: t.side, R });
          delete st.open[s]; changed = true;
          msgs.push(`${s} ${name(t.side)} đóng: ${lose ? "chạm SL" : "chạm TP"} (${R.toFixed(2)}R)`);
          break;
        }
        if (st.open[s] && k.length && k.at(-1).end - t.last > 86400000) { t.last = k.at(-1).end + 1; changed = true; }
        continue;                                // mỗi mã 1 lệnh
      }
      const g = signal(await klines(s, "1h"));
      if (!g || st.seen[s] === g.candle || Date.now() - g.end > 900000) continue;
      st.seen[s] = g.candle;
      st.open[s] = { ...g, last: g.end + 1 }; changed = true;
      msgs.push(`[PAPER] ${s} ${name(g.side)}\nEntry ${fmt(g.entry)}\nSL ${fmt(g.sl)}\nTP ${fmt(g.tp)}`);
    } catch (e) { console.log(s, e.message); }
  }
  if (changed) await env.KV.put("state", JSON.stringify(st));
  for (const m of msgs) await telegram(env, m);
}

async function page(env) {
  const st = await load(env);
  const total = st.done.reduce((a, x) => a + x.R, 0), wins = st.done.filter(x => x.R > 0).length;
  const checks = await Promise.all(SYMBOLS.map(async s => {
    try {
      const k = await klines(s, "1h", "limit=2"), t = st.open[s];
      return `<p><b>${s}</b>: ${fmt(k.at(-1).c)}<br>${t ? `${name(t.side)} · Entry ${fmt(t.entry)} · SL ${fmt(t.sl)} · TP ${fmt(t.tp)}` : "đứng ngoài"}</p>`;
    } catch (e) { return `<p><b>${s}</b>: lỗi ${e.message}</p>`; }
  }));
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Bot PAPER</title><body style="font:17px system-ui;background:#111;color:#eee;padding:16px">
<h2>Bot PAPER · BTC ETH Vàng</h2>${checks.join("")}
<p>Đã đóng: ${st.done.length} lệnh · thắng ${wins} · tổng ${total.toFixed(2)}R</p>`;
}

export default {
  async scheduled(event, env, ctx) { ctx.waitUntil(scan(env)); },
  async fetch(req, env) {
    let pass = "";
    try { pass = atob((req.headers.get("authorization") || "").slice(6)).split(":").slice(1).join(":"); } catch {}
    if (!env.PASS || pass !== env.PASS)
      return new Response("Cần mật khẩu", { status: 401, headers: { "www-authenticate": 'Basic realm="bot"' } });
    if (new URL(req.url).pathname === "/test") await telegram(env, "Bot đã kết nối Telegram.");
    return new Response(await page(env), { headers: { "content-type": "text/html; charset=utf-8" } });
  }
};
