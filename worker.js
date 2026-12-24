// Bot PAPER: quét Binance Futures NGAY TRÊN ĐIỆN THOẠI, Worker chỉ đưa trang và gửi Telegram.
const PAGE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Bot PAPER</title><body style="font:17px system-ui;background:#111;color:#eee;padding:16px">
<h2>Bot PAPER · BTC ETH Vàng</h2><div id="out">Đang tải...</div><p id="info"></p>
<button id="test" style="font-size:17px;padding:12px">Thử Telegram</button>
<p>Giữ trang này mở thì bot mới quét.</p><script src="/app.js"></script>`;

const APP = `
const SYMBOLS=["BTCUSDT","ETHUSDT","XAUUSDT"],COST=0.0007;
let st={open:{},seen:{},done:[]},busy=false;
try{st=JSON.parse(localStorage.getItem("bot"))||st}catch(e){}
function save(){try{localStorage.setItem("bot",JSON.stringify(st))}catch(e){}}
async function klines(s,i,extra){
  const r=await fetch("https://fapi.binance.com/fapi/v1/klines?symbol="+s+"&interval="+i+"&"+extra);
  if(!r.ok)throw new Error("Binance "+r.status);
  return (await r.json()).map(k=>({t:k[0],end:k[6],o:+k[1],h:+k[2],l:+k[3],c:+k[4]}));
}
function ema(v,a){let e=v[0];return v.map(x=>(e+=a*(x-e)))}
function signal(k){
  if(k.length<250)return null;
  const c=k.map(x=>x.c),a=ema(c,2/51),b=ema(c,2/201),d=c.map((v,i)=>i?v-c[i-1]:0);
  const up=ema(d.map(x=>Math.max(x,0)),1/14),all=ema(d.map(Math.abs),1/14);
  const atr=ema(k.map((x,i)=>i?Math.max(x.h-x.l,Math.abs(x.h-c[i-1]),Math.abs(x.l-c[i-1])):x.h-x.l),1/14);
  const n=k.length-1,r=i=>100*up[i]/all[i];
  let side=0;
  if(a[n]>b[n]&&c[n]>a[n]&&r(n)>50&&r(n-1)<=50)side=1;
  if(a[n]<b[n]&&c[n]<a[n]&&r(n)<50&&r(n-1)>=50)side=-1;
  if(!side)return null;
  const risk=1.5*atr[n];
  return {side,entry:c[n],sl:c[n]-side*risk,tp:c[n]+side*risk*2,candle:k[n].t,end:k[n].end};
}
async function send(text){
  const r=await fetch("/send",{method:"POST",body:text});
  if(!r.ok)throw new Error("Telegram lỗi "+r.status+" "+await r.text());
}
const name=s=>s===1?"LONG":"SHORT",f=v=>v.toFixed(2);
const line=t=>name(t.side)+" · Entry "+f(t.entry)+" · SL "+f(t.sl)+" · TP "+f(t.tp);
async function scanOne(s,msgs){
  let t=st.open[s];
  if(t){
    const k=(await klines(s,"5m","startTime="+t.last+"&limit=1000")).filter(x=>x.end<Date.now());
    for(const x of k){
      const lose=t.side===1?x.l<=t.sl:x.h>=t.sl,win=t.side===1?x.h>=t.tp:x.l<=t.tp;
      t.last=x.end+1;
      if(!lose&&!win)continue;
      let px=lose?t.sl:t.tp;
      if(lose&&(x.o-t.sl)*t.side<0)px=x.o;
      const R=(t.side*(px-t.entry)-COST*(t.entry+px))/Math.abs(t.entry-t.sl);
      st.done.push({s,R});delete st.open[s];
      msgs.push(s+" đóng: "+(lose?"chạm SL":"chạm TP")+" ("+f(R)+"R)");
      break;
    }
  }
  const all=await klines(s,"1h","limit=500"),price=all[all.length-1].c;
  const g=st.open[s]?null:signal(all.filter(x=>x.end<Date.now()));
  if(g&&st.seen[s]!==g.candle&&Date.now()-g.end<900000){
    st.seen[s]=g.candle;st.open[s]=Object.assign(g,{last:g.end+1});
    msgs.push("[PAPER] "+s+" "+line(g));
  }
  return "<p><b>"+s+"</b>: "+f(price)+"<br>"+(st.open[s]?line(st.open[s]):"đứng ngoài")+"</p>";
}
async function scan(){
  if(busy)return;busy=true;
  const msgs=[],rows=[];
  for(const s of SYMBOLS){
    try{rows.push(await scanOne(s,msgs))}catch(e){rows.push("<p><b>"+s+"</b>: lỗi "+e.message+"</p>")}
  }
  save();
  out.innerHTML=rows.join("");
  const total=st.done.reduce((a,x)=>a+x.R,0),wins=st.done.filter(x=>x.R>0).length;
  info.textContent="Đã đóng "+st.done.length+" · thắng "+wins+" · tổng "+f(total)+"R · quét lúc "+new Date().toLocaleTimeString();
  for(const m of msgs){try{await send(m)}catch(e){info.textContent=e.message}}
  busy=false;
}
function awake(){if(navigator.wakeLock)navigator.wakeLock.request("screen").catch(()=>{})}
test.onclick=()=>{awake();send("Bot đã kết nối Telegram.").then(()=>alert("Đã gửi"),e=>alert(e.message))};
document.addEventListener("visibilitychange",()=>{if(!document.hidden){awake();scan()}});
awake();scan();setInterval(scan,60000);
`;

export default {
  async scheduled() {},
  async fetch(req, env) {
    let pass = "";
    try { pass = atob((req.headers.get("authorization") || "").slice(6)).split(":").slice(1).join(":"); } catch {}
    if (!env.PASS || pass !== env.PASS)
      return new Response("Cần mật khẩu", { status: 401, headers: { "www-authenticate": 'Basic realm="bot"' } });
    const path = new URL(req.url).pathname;
    if (path === "/send" && req.method === "POST") {
      if (req.headers.get("origin") !== new URL(req.url).origin) return new Response("Từ chối", { status: 403 });
      const api = async (method, body) => (await fetch(`https://api.telegram.org/bot${(env.TG_TOKEN || "").trim()}/${method}`, {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body)
      })).json();
      const text = (await req.text()).slice(0, 1000);
      let res = await api("sendMessage", { chat_id: (await env.KV.get("chat")) || (env.TG_CHAT || "").trim(), text });
      if (!res.ok && res.error_code === 400) {           // Chat ID sai: tự tìm từ tin bạn đã gửi cho bot
        const up = await api("getUpdates", {});
        const chat = (up.result || []).map(u => u.message?.chat).filter(c => c?.type === "private").pop();
        if (chat) {
          res = await api("sendMessage", { chat_id: chat.id, text });
          if (res.ok) await env.KV.put("chat", String(chat.id));
        } else res.description += ". Hãy gửi hi cho bot rồi thử lại";
      }
      return new Response(res.ok ? "OK" : res.description, { status: res.ok ? 200 : res.error_code });
    }
    const js = path === "/app.js";
    return new Response(js ? APP : PAGE, {
      headers: { "content-type": (js ? "text/javascript" : "text/html") + "; charset=utf-8", "cache-control": "no-store" }
    });
  }
};
