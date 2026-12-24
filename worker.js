// Bot PAPER Vàng BTC ETH: giao diện đầy đủ, quét Binance Futures trên điện thoại. KHÔNG đặt lệnh thật.
const PAGE = String.raw`<!doctype html><html lang="vi"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<meta name="apple-mobile-web-app-capable" content="yes"><title>Bot Vàng BTC ETH</title>
<style>
body{margin:0;padding:8px 8px 80px;font:15px system-ui;background:#10141b;color:#e8edf4}
button,input{font:15px system-ui;border:1px solid #2c3a4d;border-radius:10px;background:#1a2330;color:#e8edf4;padding:10px}
[data-act]{cursor:pointer}
input{width:100%;box-sizing:border-box;font-size:16px}
header,.row,.head{display:flex;gap:6px;align-items:center}header b,.head b{flex:1}
.row{overflow-x:auto;margin:6px 0}.row button{flex:0 0 auto}.wrap{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:8px 0}.two{grid-template-columns:1fr 1fr}
button.on{background:#d9a21b;border-color:#d9a21b;color:#111;font-weight:700}
.long{background:#14603f}.short{background:#7a2b38}.g{color:#3fd28b}.r{color:#ff6b7a}.m{color:#94a3b8}
.card{background:#161d28;border:1px solid #2c3a4d;border-radius:12px;padding:10px;margin:8px 0}
canvas{width:100%;height:370px;background:#141a24;border-radius:12px;touch-action:pan-y;display:block}
table{width:100%;border-collapse:collapse;text-align:center}td,th{padding:5px;border-bottom:1px solid #2c3a4d}
nav{position:fixed;left:0;right:0;bottom:0;display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:6px 6px 18px;background:#0b0e13}
</style><body>
<header><b>Bot PAPER</b><span id="state"></span><button id="run" data-act="run"></button></header>
<div id="prices" class="grid"></div>
<section id="t-chart">
<div id="tf" class="row"></div><canvas id="cv"></canvas><button id="latest" data-act="latest" style="width:100%;margin-top:8px;background:#7a5b12" hidden>Đang xem nến cũ · Bấm để về mới nhất</button>
<div class="row"><button data-act="zin">Phóng to</button><button data-act="zout">Thu nhỏ</button><button data-act="older">◀ Cũ</button><button data-act="newer">Mới ▶</button></div>
<div class="grid two"><button class="long" data-act="long">Vào LONG</button><button class="short" data-act="short">Vào SHORT</button></div>
<div id="form" class="card" hidden></div><div id="review" class="card">Đang tải...</div>
</section>
<section id="t-bot" hidden><div id="bots"></div><button data-act="matrix">Bảng xu hướng 3 mã</button><div id="matrix"></div></section>
<section id="t-orders" hidden><div id="orders"></div></section>
<section id="t-set" hidden><div id="settings"></div></section>
<p id="info" class="m"></p>
<nav><button data-tab="chart">Biểu đồ</button><button data-tab="bot">Bot</button><button data-tab="orders">Lệnh</button><button data-tab="set">Cài đặt</button></nav>
<script src="/app.js"></script>
`;

const APP = String.raw`
"use strict";
const SYMS=["BTCUSDT","ETHUSDT","XAUUSDT"],TFS=["1m","3m","5m","15m","30m","1h","2h","4h","6h","8h","12h","1d","1w"];
const HIGH={"1m":"15m","3m":"15m","5m":"1h","15m":"1h","30m":"4h","1h":"4h","2h":"12h","4h":"1d","6h":"1d","8h":"1d","12h":"1d","1d":"1w","1w":"1w"};
const DUR={m:6e4,h:36e5,d:864e5,w:6048e5},dur=t=>parseInt(t)*DUR[t.slice(-1)];
const BOTS=[["mix","Tổng hợp 5 chỉ báo"],["ema","EMA 9/21 giao cắt"],["macd","MACD giao cắt"],["boll","Bollinger 20/2.2"],["brk","Phá đỉnh đáy 20 nến"]];
const SET=[["capital","Vốn giả (USDT)"],["risk","Rủi ro mỗi lệnh (%)"],["lev","Đòn bẩy (x)"],["atr","SL = mấy lần ATR"],["rr","TP = mấy lần SL"],["fee","Phí + trượt giá mỗi chiều (%)"]];
let S={run:false,sym:SYMS[0],tf:"15m",tab:"chart",bars:70,off:0,orders:[],hist:[],seen:{},bots:{},set:{capital:1000,risk:1,lev:5,atr:1.5,rr:2,fee:0.07,trend:false,guard:true,tg:true}};
try{S=Object.assign(S,JSON.parse(localStorage.getItem("bot4"))||{})}catch(e){}
S.off=0;
BOTS.forEach(b=>{if(!S.bots[b[0]])S.bots[b[0]]={on:b[0]==="mix",long:["15m","1h"],short:["15m","1h"]}});
const $=id=>document.getElementById(id),PRICE={},CACHE={},OPEN={};
let chart=null,F=null,busy=false,queue=[],lastErr="";
function save(){try{localStorage.setItem("bot4",JSON.stringify(S))}catch(e){}}
const f=v=>Number(v).toFixed(2),nm=d=>d>0?"LONG":"SHORT",cls=v=>v>=0?"g":"r",short=s=>s==="XAUUSDT"?"VÀNG":s.replace("USDT","");
const botName=id=>id==="tay"?"Lệnh tay":BOTS.find(b=>b[0]===id)[1];
async function api(path){
  const r=await fetch("https://fapi.binance.com/fapi/v1/"+path);
  if(!r.ok)throw new Error("Binance "+r.status);
  return r.json();
}
async function klines(s,t,limit,start){
  const a=await api("klines?symbol="+s+"&interval="+t+"&limit="+limit+(start?"&startTime="+start:""));
  return a.map(k=>({t:k[0],end:k[6],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]}));
}
async function closed(s,t){
  const key=s+t,e=CACHE[key];if(e&&Date.now()<e.until)return e.k;
  const all=await klines(s,t,1000),k=all.filter(x=>x.end<Date.now());
  CACHE[key]={k,until:all.length?all[all.length-1].end+1000:0};return k;
}
function ema(v,a){let e=v[0];return v.map(x=>(e+=a*(x-e)))}
function calc(k){
  const c=k.map(x=>x.c),n=p=>ema(c,2/(p+1));
  const d=c.map((v,i)=>i?v-c[i-1]:0),up=ema(d.map(x=>Math.max(x,0)),1/14),ab=ema(d.map(Math.abs),1/14);
  const e12=n(12),e26=n(26),macd=c.map((v,i)=>e12[i]-e26[i]);
  const tr=k.map((x,i)=>i?Math.max(x.h-x.l,Math.abs(x.h-c[i-1]),Math.abs(x.l-c[i-1])):x.h-x.l);
  const hiB=[],loB=[],vol=[];
  c.forEach((v,i)=>{
    const w=c.slice(Math.max(0,i-19),i+1),m=w.reduce((a,b)=>a+b,0)/w.length;
    const sd=Math.sqrt(w.reduce((a,b)=>a+(b-m)*(b-m),0)/w.length);
    hiB.push(m+2.2*sd);loB.push(m-2.2*sd);
    const q=k.slice(Math.max(0,i-19),i+1);vol.push(q.reduce((a,x)=>a+x.v,0)/q.length);
  });
  const I={c,e9:n(9),e21:n(21),e50:n(50),e200:n(200),rsi:up.map((u,i)=>ab[i]?100*u/ab[i]:50),atr:ema(tr,1/14),macd,sig:ema(macd,0.2),hiB,loB};
  const sg=b=>b?1:-1;
  I.vote=k.map((x,i)=>[sg(I.e50[i]>I.e200[i]),sg(x.c>I.e50[i]),sg(I.rsi[i]>50),sg(macd[i]>I.sig[i]),x.v>vol[i]?sg(x.c>x.o):0]);
  I.score=I.vote.map(p=>p.reduce((a,b)=>a+b,0));
  return I;
}
function cross(a,b,i){return a[i]>b[i]&&a[i-1]<=b[i-1]?1:a[i]<b[i]&&a[i-1]>=b[i-1]?-1:0}
function signals(id,k,I){
  return k.map((x,i)=>{
    if(i<200)return 0;
    if(id==="ema")return cross(I.e9,I.e21,i);
    if(id==="macd")return cross(I.macd,I.sig,i);
    if(id==="boll")return k[i-1].c<I.loB[i-1]&&x.c>I.loB[i]?1:k[i-1].c>I.hiB[i-1]&&x.c<I.hiB[i]?-1:0;
    if(id==="brk"){
      const w=k.slice(i-20,i),hi=Math.max(...w.map(y=>y.h)),lo=Math.min(...w.map(y=>y.l));
      return x.c>hi&&k[i-1].c<=hi?1:x.c<lo&&k[i-1].c>=lo?-1:0;
    }
    return I.score[i]>=4&&I.score[i-1]<4?1:I.score[i]<=-4&&I.score[i-1]>-4?-1:0;
  });
}
function step(o,x){
  if(o.status==="pending"){
    if(o.from<o.entry?x.h<o.entry:x.l>o.entry)return null;
    o.status="open";
    return (o.side>0?x.l<=o.sl:x.h>=o.sl)?{px:o.sl,why:"SL"}:null;
  }
  if(o.side>0?x.l<=o.sl:x.h>=o.sl)return {px:(x.o-o.sl)*o.side<0?x.o:o.sl,why:"SL"};
  if(o.side>0?x.h>=o.tp:x.l<=o.tp)return {px:o.tp,why:"TP"};
  return null;
}
const net=(side,entry,exit,dist)=>(side*(exit-entry)-S.set.fee/100*(entry+exit))/dist;
function backtest(k,I,sig,allow){
  let n=0,w=0,sum=0,peak=0,dd=0;
  for(let i=200;i<k.length-1;i++){
    const d=sig[i];if(!d||!allow(d)||(S.set.trend&&(k[i].c-I.e200[i])*d<0))continue;
    const entry=k[i+1].o,dist=S.set.atr*I.atr[i],o={side:d,entry,sl:entry-d*dist,tp:entry+d*dist*S.set.rr,status:"open"};
    let j=i+1,r=null;for(;j<k.length;j++){r=step(o,k[j]);if(r)break}
    if(!r)break;
    const R=net(d,entry,r.px,dist);n++;sum+=R;if(R>0)w++;peak=Math.max(peak,sum);dd=Math.max(dd,peak-sum);i=j;
  }
  return {n,w,sum,dd};
}
const btText=b=>b.n?b.n+" lệnh · thắng "+Math.round(100*b.w/b.n)+"% · tổng <b class='"+cls(b.sum)+"'>"+f(b.sum)+"R</b> · sụt "+f(b.dd)+"R":"chưa đủ dữ liệu";
async function trendOf(s,t){const k=await closed(s,HIGH[t]),I=calc(k),n=k.length-1;return n<0?0:I.e50[n]>I.e200[n]?1:-1}
const tight=(price,dist)=>dist/price<6*S.set.fee/100;
function size(entry,sl){
  const riskUsd=S.set.capital*S.set.risk/100,qty=riskUsd/Math.abs(entry-sl);
  return {riskUsd,qty,value:qty*entry,margin:qty*entry/S.set.lev};
}
function notify(text){if(S.set.tg)queue.push(text)}
let sending=false;
async function flush(){
  if(sending)return;sending=true;
  try{while(queue.length){
    const r=await fetch("/send",{method:"POST",body:queue[0]});queue.shift();
    if(!r.ok)throw new Error("Telegram: "+await r.text());
  }}finally{sending=false}
}
function place(o){
  const z=size(o.entry,o.sl);
  Object.assign(o,{id:Date.now()+Math.random(),dist:Math.abs(o.entry-o.sl),riskUsd:z.riskUsd,qty:z.qty,time:Date.now(),last:Math.ceil(Date.now()/6e4)*6e4});
  S.orders.push(o);save();
  notify("[PAPER] "+botName(o.bot)+"\n"+short(o.sym)+" "+o.tf+" "+nm(o.side)+(o.status==="pending"?" (chờ giá)":"")+"\nEntry "+f(o.entry)+"\nSL "+f(o.sl)+"\nTP "+f(o.tp)+"\nKhối lượng "+o.qty.toFixed(4));
}
function finish(o,px,why){
  const R=net(o.side,o.entry,px,o.dist);
  S.orders=S.orders.filter(x=>x!==o);
  S.hist.unshift({sym:o.sym,tf:o.tf,bot:o.bot,side:o.side,entry:o.entry,exit:px,why,R,usd:R*o.riskUsd,time:Date.now()});
  S.hist=S.hist.slice(0,500);save();
  notify("[PAPER] "+short(o.sym)+" "+o.tf+" "+nm(o.side)+" đóng ("+why+"): "+f(R)+"R = "+f(R*o.riskUsd)+" USDT");
}
async function track(){
  for(const s of SYMS){
    const mine=()=>S.orders.filter(o=>o.sym===s);
    if(!mine().length)continue;
    let from=Math.min(...mine().map(o=>o.last));
    for(let page=0;page<10;page++){
      const k=(await klines(s,"1m",1500,from)).filter(x=>x.end<Date.now());
      for(const x of k)for(const o of mine()){
        if(x.t<o.last)continue;
        const r=step(o,x);o.last=x.end+1;
        if(r)finish(o,r.px,r.why);
      }
      if(k.length<1400)break;
      from=k[k.length-1].end+1;
    }
  }
  save();
}
async function autoScan(){
  if(!S.run)return;
  for(const [id] of BOTS){
    const b=S.bots[id];if(!b.on)continue;
    for(const s of SYMS)for(const t of TFS.filter(t=>b.long.includes(t)||b.short.includes(t))){
      try{
        const k=await closed(s,t),n=k.length-1;if(n<200)continue;
        if(Date.now()-k[n].end>Math.max(9e4,Math.min(dur(t)/4,9e5)))continue;
        const I=calc(k),d=signals(id,k,I)[n],key=id+s+t;
        if(!d||S.seen[key]===k[n].t||!(d>0?b.long:b.short).includes(t))continue;
        const price=PRICE[s],dist=S.set.atr*I.atr[n];
        const skip=!price||(S.set.trend&&(k[n].c-I.e200[n])*d<0)||(S.set.guard&&(tight(price,dist)||await trendOf(s,t)!==d))||S.orders.some(o=>o.bot===id&&o.sym===s&&o.tf===t);
        S.seen[key]=k[n].t;
        if(!skip)place({sym:s,tf:t,bot:id,side:d,status:"open",entry:price,sl:price-d*dist,tp:price+d*dist*S.set.rr});
      }catch(e){lastErr=e.message}
    }
  }
  save();
}
function chips(list,on,act,extra){return list.map(v=>"<button data-act='"+act+"' data-v='"+v+"' "+(extra||"")+" class='"+(on(v)?"on":"")+"'>"+v+"</button>").join("")}
function head(){
  $("state").innerHTML=S.run?"<span class='g'>● Đang chạy</span>":"<span class='m'>● Đã dừng</span>";
  $("run").textContent=S.run?"Dừng bot":"Bật bot";$("run").className=S.run?"short":"long";
  $("prices").innerHTML=SYMS.map(s=>"<button data-act='sym' data-v='"+s+"' class='"+(s===S.sym?"on":"")+"'>"+short(s)+"<br>"+(PRICE[s]?f(PRICE[s]):"...")+"</button>").join("");
  $("tf").innerHTML=chips(TFS,t=>t===S.tf,"tf");
  document.querySelectorAll("[data-tab]").forEach(b=>b.className=b.dataset.tab===S.tab?"on":"");
  ["chart","bot","orders","set"].forEach(t=>$("t-"+t).hidden=t!==S.tab);
}
async function loadChart(){
  const s=S.sym,t=S.tf;
  const all=await klines(s,t,1000),k=all.filter(x=>x.end<Date.now());
  if(s!==S.sym||t!==S.tf)return;
  if(k.length<30){chart=null;draw();$("review").textContent="Khung này chưa đủ nến để phân tích.";return}
  const I=calc(all),C=calc(k),n=k.length-1,price=all[all.length-1].c;
  const d=C.score[n]>=3?1:C.score[n]<=-3?-1:0,dist=S.set.atr*C.atr[n];
  const plan=d?{side:d,entry:price,sl:price-d*dist,tp:price+d*dist*S.set.rr}:null;
  chart={s,t,all,I,atr:C.atr[n],price,plan};draw();
  const bt=backtest(k,C,signals("mix",k,C),()=>true),higher=await trendOf(s,t);
  if(s!==S.sym||t!==S.tf)return;
  const stop=[],warn=[];
  if(d&&higher!==d)stop.push("Ngược xu hướng khung "+HIGH[t]);
  if(d&&tight(price,dist))stop.push("SL quá sát so với phí");
  if(bt.n&&bt.sum<=0)stop.push("Kiểm thử khung này đang lỗ");
  if(bt.n<30)warn.push("Ít mẫu kiểm thử, chưa đáng tin");
  if(k.length<200)warn.push("Chưa đủ 200 nến cho EMA200");
  if(d>0&&C.rsi[n]>70)warn.push("RSI quá mua");
  if(d<0&&C.rsi[n]<30)warn.push("RSI quá bán");
  const verdict=!d?"CHỜ (chỉ báo chưa đồng thuận)":stop.length?"CHỜ (nghiêng "+nm(d)+")":nm(d);
  const rr=plan?(Math.abs(plan.tp-price)-S.set.fee/100*(price+plan.tp))/(dist+S.set.fee/100*(price+plan.sl)):0;
  const names=["EMA50/200","Giá / EMA50","RSI "+Math.round(C.rsi[n]),"MACD","Khối lượng"];
  $("review").innerHTML="<b>PHẢN BIỆN · "+short(s)+" "+t+": "+verdict+"</b><br><span class='m'>Điểm "+C.score[n]+"/5 · khung "+HIGH[t]+" "+(higher>0?"tăng":"giảm")+"</span>"+
    (plan?"<p>Entry "+f(price)+"<br><span class='r'>SL "+f(plan.sl)+"</span><br><span class='g'>TP "+f(plan.tp)+"</span><br>RR sau phí 1:"+f(rr)+"</p>":"")+
    "<p>"+names.map((x,i)=>x+": "+["<span class='r'>giảm</span>","trung tính","<span class='g'>tăng</span>"][C.vote[n][i]+1]).join("<br>")+"</p>"+
    stop.map(x=>"<div>⛔ "+x+"</div>").join("")+warn.map(x=>"<div>⚠️ "+x+"</div>").join("")+
    "<p class='m'>Kiểm thử Tổng hợp (chưa tính funding): "+btText(bt)+"</p>";
}
function draw(){
  const cv=$("cv"),W=cv.clientWidth,H=370,dpr=window.devicePixelRatio||1;
  if(!W)return;
  cv.width=W*dpr;cv.height=H*dpr;const g=cv.getContext("2d");g.scale(dpr,dpr);g.clearRect(0,0,W,H);
  if(!chart)return;
  const all=chart.all,I=chart.I;
  S.off=Math.max(0,Math.min(S.off,all.length-S.bars));
  const end=all.length-S.off,from=Math.max(0,end-S.bars),k=all.slice(from,end),PW=W-62,step=PW/S.bars;
  const lines=[];
  S.orders.filter(o=>o.sym===chart.s).forEach(o=>lines.push([o.entry,"#fff",""],[o.sl,"#ff6b7a",""],[o.tp,"#3fd28b",""]));
  if(chart.plan)lines.push([chart.plan.sl,"#ff6b7a","SL"],[chart.plan.tp,"#3fd28b","TP"]);
  let hi=Math.max(...k.map(x=>x.h)),lo=Math.min(...k.map(x=>x.l));
  if(chart.plan){hi=Math.max(hi,chart.plan.sl,chart.plan.tp);lo=Math.min(lo,chart.plan.sl,chart.plan.tp)}
  const y=v=>8+(hi-v)/(hi-lo||1)*260,x=i=>i*step+step/2;
  g.font="11px system-ui";
  for(let i=0;i<5;i++){const v=lo+(hi-lo)*i/4;g.fillStyle="#243042";g.fillRect(0,y(v),PW,1);g.fillStyle="#94a3b8";g.fillText(f(v),PW+4,y(v)+4)}
  k.forEach((c,i)=>{g.fillStyle=c.c>=c.o?"#3fd28b":"#ff6b7a";g.fillRect(x(i),y(c.h),1,y(c.l)-y(c.h));g.fillRect(x(i)-step*.35,y(Math.max(c.o,c.c)),step*.7,Math.max(1,Math.abs(y(c.o)-y(c.c))))});
  const path=(arr,color,fy)=>{g.strokeStyle=color;g.lineWidth=1.3;g.beginPath();arr.slice(from,end).forEach((v,i)=>g.lineTo(x(i),fy(v)));g.stroke()};
  g.save();g.beginPath();g.rect(0,0,PW,276);g.clip();
  path(I.hiB,"#56657d",y);path(I.loB,"#56657d",y);path(I.e50,"#e7b93c",y);path(I.e200,"#4c9bff",y);
  g.restore();
  lines.forEach(l=>{if(l[0]>hi||l[0]<lo)return;g.strokeStyle=l[1];g.setLineDash(l[2]?[5,4]:[]);g.beginPath();g.moveTo(0,y(l[0]));g.lineTo(PW,y(l[0]));g.stroke();g.fillStyle=l[1];g.fillText(l[2],4,y(l[0])<20?y(l[0])+12:y(l[0])-3)});
  g.setLineDash([]);
  $("latest").hidden=!S.off;
  const ry=v=>290+(100-v)*0.72;
  [30,70].forEach(v=>{g.fillStyle="#243042";g.fillRect(0,ry(v),PW,1);g.fillStyle="#94a3b8";g.fillText(v,PW+4,ry(v)+4)});
  g.fillStyle="#94a3b8";g.fillText("RSI "+Math.round(I.rsi[end-1])+"   EMA50 vàng · EMA200 xanh · BB xám",4,287);
  path(I.rsi,"#b794ff",ry);
}
function openForm(side){
  if(!chart||chart.s!==S.sym)return;
  const p=chart.price,d=S.set.atr*chart.atr;
  F={sym:S.sym,tf:S.tf,side,type:"now",entry:f(p),sl:f(p-side*d),tp:f(p+side*d*S.set.rr)};renderForm();
}
const num=v=>parseFloat(String(v).replace(",","."));
function formValues(){return {entry:F.type==="now"?PRICE[F.sym]||num(F.entry):num(F.entry),sl:num(F.sl),tp:num(F.tp)}}
function formError(v){return !(v.entry>0&&v.sl>0&&v.tp>0)?"Nhập đủ số.":F.side*(v.entry-v.sl)<=0||F.side*(v.tp-v.entry)<=0?(F.side>0?"LONG cần SL < Entry < TP.":"SHORT cần TP < Entry < SL."):""}
function preview(){
  const v=formValues(),err=formError(v);
  if(err){$("pv").innerHTML="<span class='r'>"+err+"</span>";return}
  const z=size(v.entry,v.sl),liq=Math.abs(v.entry-v.sl)/v.entry>0.9/S.set.lev;
  $("pv").innerHTML="Rủi ro "+f(z.riskUsd)+" USDT · khối lượng "+z.qty.toFixed(4)+"<br>Giá trị "+f(z.value)+" · ký quỹ "+f(z.margin)+" USDT"+(liq?"<br><span class='r'>⛔ Đòn bẩy quá cao: có thể bị thanh lý trước SL.</span>":"");
}
function renderForm(){
  $("form").hidden=!F;if(!F)return;
  const inp=(k,l,off)=>"<label>"+l+"<input inputmode='decimal' data-f='"+k+"' value='"+F[k]+"' "+(off?"disabled":"")+"></label>";
  $("form").innerHTML="<b class='"+(F.side>0?"g":"r")+"'>Lệnh giả "+nm(F.side)+" "+short(F.sym)+" "+F.tf+"</b><div class='wrap'><button data-act='ftype' data-v='now' class='"+(F.type==="now"?"on":"")+"'>Vào ngay</button><button data-act='ftype' data-v='wait' class='"+(F.type==="wait"?"on":"")+"'>Chờ giá</button></div>"+
    inp("entry","Entry",F.type==="now")+inp("sl","SL")+inp("tp","TP")+"<p id='pv'></p><div class='grid two'><button class='"+(F.side>0?"long":"short")+"' data-act='confirm'>Xác nhận</button><button data-act='cancel'>Đóng</button></div>";
  preview();
}
function renderBots(){
  $("bots").innerHTML=BOTS.map(([id,name],i)=>{
    const b=S.bots[id],row=side=>"<div class='wrap'>"+chips(TFS,t=>b[side].includes(t),"bt","data-id='"+id+"' data-side='"+side+"'")+"</div>";
    return "<div class='card'><div class='head'><b>"+(i+1)+". "+name+"</b><button data-act='bon' data-id='"+id+"' class='"+(b.on?"on":"")+"'>"+(b.on?"Đang bật":"Đang tắt")+"</button></div>"+
      "<details data-id='"+id+"' "+(OPEN[id]?"open":"")+"><summary>LONG "+(b.long.join(" ")||"tắt")+" · SHORT "+(b.short.join(" ")||"tắt")+"</summary><p class='g'>Khung LONG</p>"+row("long")+"<p class='r'>Khung SHORT</p>"+row("short")+"</details>"+
      "<button data-act='test' data-id='"+id+"'>Kiểm thử trên "+short(S.sym)+"</button><div id='bk-"+id+"'></div></div>";
  }).join("")+"<p class='m'>Bot chỉ tự vào lệnh giả khi nút “Bật bot” ở trên cùng đang chạy.</p>";
  document.querySelectorAll("details").forEach(d=>d.ontoggle=()=>{OPEN[d.dataset.id]=d.open});
}
async function testBot(id){
  const b=S.bots[id],box=$("bk-"+id),s=S.sym,out=[];box.textContent="Đang kiểm thử...";
  for(const t of TFS.filter(t=>b.long.includes(t)||b.short.includes(t))){
    const k=await closed(s,t),I=calc(k);
    out.push("<div>"+t+": "+btText(backtest(k,I,signals(id,k,I),d=>(d>0?b.long:b.short).includes(t)))+"</div>");
  }
  box.innerHTML=out.join("")||"Chưa chọn khung.";
}
async function matrix(){
  const tfs=["5m","15m","1h","4h","1d"];$("matrix").textContent="Đang quét...";
  let h="<table><tr><th></th>"+tfs.map(t=>"<th>"+t+"</th>").join("")+"</tr>";
  for(const s of SYMS){
    h+="<tr><th>"+short(s)+"</th>";
    for(const t of tfs){
      const k=await closed(s,t),n=k.length-1,v=n>30?calc(k).score[n]:0;
      h+="<td data-act='go' data-v='"+s+"' data-t='"+t+"' class='"+(v>=3?"long":v<=-3?"short":"m")+"'>"+(v>=3?"LONG":v<=-3?"SHORT":"chờ")+"</td>";
    }
    h+="</tr>";
  }
  $("matrix").innerHTML=h+"</table><p class='m'>Bấm vào ô để mở biểu đồ.</p>";
}
function renderOrders(){
  const h=S.hist,sum=h.reduce((a,x)=>a+x.R,0),usd=h.reduce((a,x)=>a+x.usd,0),win=h.filter(x=>x.R>0).length;
  $("orders").innerHTML="<div class='card'>Số dư giả: <b>"+f(S.set.capital+usd)+" USDT</b><br>Đã đóng "+h.length+" · thắng "+(h.length?Math.round(100*win/h.length):0)+"% · <b class='"+cls(sum)+"'>"+f(sum)+"R ("+f(usd)+" USDT)</b></div>"+
    "<b>Đang mở và đang chờ ("+S.orders.length+")</b>"+S.orders.map(o=>{
      const R=PRICE[o.sym]?net(o.side,o.entry,PRICE[o.sym],o.dist):0;
      const btn=(a,l)=>"<button data-act='"+a+"' data-v='"+o.id+"'>"+l+"</button>";
      return "<div class='card'><b class='"+(o.side>0?"g":"r")+"'>"+nm(o.side)+" "+short(o.sym)+" "+o.tf+"</b> <span class='m'>"+botName(o.bot)+"</span><br>Entry "+f(o.entry)+" · SL "+f(o.sl)+" · TP "+f(o.tp)+"<br>"+
        (o.status==="pending"?"⏳ Chờ khớp":"Lãi lỗ tạm: <b class='"+cls(R)+"'>"+f(R)+"R ("+f(R*o.riskUsd)+" USDT)</b>")+
        "<div class='wrap'>"+btn("close",o.status==="pending"?"Hủy lệnh chờ":"Đóng ngay")+btn("esl","Sửa SL")+btn("etp","Sửa TP")+(o.status==="open"?btn("be","SL về giá vào"):"")+"</div></div>";
    }).join("")+
    "<p><b>Lịch sử</b></p><div class='card'>"+(h.slice(0,50).map(x=>"<div>"+new Date(x.time).toLocaleString("vi-VN")+" · "+short(x.sym)+" "+x.tf+" "+nm(x.side)+" · "+x.why+" <b class='"+cls(x.R)+"'>"+f(x.R)+"R</b></div>").join("")||"Chưa có lệnh.")+"</div>"+
    "<div class='wrap'><button data-act='csv'>Chép lịch sử (CSV)</button><button data-act='wipe'>Xóa lịch sử</button></div>";
}
function renderSettings(){
  const chk=(k,l)=>"<p><button data-act='flag' data-v='"+k+"' class='"+(S.set[k]?"on":"")+"'>"+(S.set[k]?"BẬT":"TẮT")+"</button> "+l+"</p>";
  $("settings").innerHTML="<div class='card'>"+SET.map(([k,l])=>"<p><label>"+l+"<input inputmode='decimal' data-s='"+k+"' value='"+S.set[k]+"'></label></p>").join("")+
    chk("guard","Phản biện chặn lệnh tự động (ngược khung lớn hoặc SL quá sát)")+chk("trend","Chỉ đánh thuận EMA200")+chk("tg","Gửi Telegram")+
    "<button data-act='tgtest'>Thử Telegram</button></div><p class='m'>Chỉ lệnh giả (PAPER), không đặt lệnh thật. Dữ liệu lưu trên điện thoại này. Giữ trang mở thì bot mới chạy.</p>";
}
function awake(){if(navigator.wakeLock)navigator.wakeLock.request("screen").catch(()=>{})}
function status(){$("info").textContent="Cập nhật "+new Date().toLocaleTimeString("vi-VN")+(lastErr?" · "+lastErr:"")}
async function safe(fn){try{await fn()}catch(e){lastErr=e.message;status()}}
async function tick(){
  if(busy)return;busy=true;lastErr="";
  await safe(async()=>{await Promise.all(SYMS.map(async s=>{PRICE[s]=+(await api("ticker/price?symbol="+s)).price}))});
  head();
  await safe(track);await safe(autoScan);await safe(flush);
  if(S.tab==="chart")await safe(loadChart);
  if(S.tab==="orders")renderOrders();
  busy=false;status();
}
function show(){
  head();
  if(S.tab==="chart"){draw();safe(loadChart)}
  if(S.tab==="bot")renderBots();
  if(S.tab==="orders")renderOrders();
  if(S.tab==="set")renderSettings();
}
const byId=v=>S.orders.find(o=>String(o.id)===v);
const ACT={
  run(){S.run=!S.run;if(S.run){S.seen={};setTimeout(tick,50)}head()},
  sym(v){S.sym=v;S.off=0;F=null;renderForm();chart=null;show()},
  tf(v){S.tf=v;S.off=0;F=null;renderForm();chart=null;show()},
  zin(){S.bars=Math.max(30,S.bars-20);draw()},zout(){S.bars=Math.min(250,S.bars+20);draw()},
  latest(){S.off=0;draw()},older(){S.off+=Math.round(S.bars/2);draw()},newer(){S.off-=Math.round(S.bars/2);draw()},
  long(){openForm(1)},short(){openForm(-1)},
  ftype(v){F.type=v;renderForm()},cancel(){F=null;renderForm()},
  confirm(){
    const v=formValues(),err=formError(v);if(err)return preview();
    place({sym:F.sym,tf:F.tf,bot:"tay",side:F.side,status:F.type==="now"?"open":"pending",from:PRICE[F.sym],entry:v.entry,sl:v.sl,tp:v.tp});
    F=null;renderForm();S.tab="orders";show();safe(flush);
  },
  bon(v,el){const b=S.bots[el.dataset.id];b.on=!b.on;renderBots()},
  bt(v,el){const b=S.bots[el.dataset.id],k=el.dataset.side;b[k]=b[k].includes(v)?b[k].filter(x=>x!==v):TFS.filter(t=>t===v||b[k].includes(t));renderBots()},
  test(v,el){safe(()=>testBot(el.dataset.id))},
  matrix(){safe(matrix)},
  go(v,el){S.sym=v;S.tf=el.dataset.t;S.tab="chart";chart=null;show()},
  close(v){const o=byId(v);if(!o||!confirm("Đóng lệnh này?"))return;
    if(o.status==="pending")S.orders=S.orders.filter(x=>x!==o);else if(PRICE[o.sym])finish(o,PRICE[o.sym],"đóng tay");renderOrders();safe(flush)},
  esl(v){edit(v,"sl")},etp(v){edit(v,"tp")},
  be(v){const o=byId(v);if(!o)return;if(o.side*(PRICE[o.sym]-o.entry)<=0)return alert("Chỉ dời được khi lệnh đang có lãi.");o.sl=o.entry;renderOrders()},
  csv(){const t="thời gian,mã,khung,bot,chiều,entry,thoát,lý do,R,USDT\n"+S.hist.map(x=>[new Date(x.time).toISOString(),x.sym,x.tf,botName(x.bot),nm(x.side),x.entry,x.exit,x.why,f(x.R),f(x.usd)].join(",")).join("\n");
    navigator.clipboard.writeText(t).then(()=>alert("Đã chép"),()=>alert("Không chép được"))},
  wipe(){if(confirm("Xóa toàn bộ lịch sử?")){S.hist=[];renderOrders()}},
  flag(v){S.set[v]=!S.set[v];renderSettings()},
  tgtest(){fetch("/send",{method:"POST",body:"Bot đã kết nối Telegram."}).then(async r=>alert(r.ok?"Đã gửi":"Lỗi: "+await r.text()),e=>alert(e.message))}
};
function edit(v,k){
  const o=byId(v);if(!o)return;
  const val=num(prompt("Giá "+k.toUpperCase()+" mới",f(o[k])));if(!(val>0))return;
  const ref=o.status==="pending"?o.entry:PRICE[o.sym];
  if(k==="sl"?o.side*(ref-val)<=0:o.side*(val-ref)<=0)return alert("Giá nằm sai phía so với giá hiện tại.");
  o[k]=val;renderOrders();
}
document.addEventListener("click",e=>{
  const el=e.target.closest("[data-act],[data-tab]");if(!el)return;
  awake();
  if(el.dataset.tab){S.tab=el.dataset.tab;show()}else ACT[el.dataset.act](el.dataset.v,el);
  save();
});
document.addEventListener("input",e=>{
  const d=e.target.dataset;
  if(d.f&&F){F[d.f]=e.target.value;preview()}
  if(d.s){const v=num(e.target.value);if(v>0||(d.s==="fee"&&v===0)){S.set[d.s]=v;save()}}
});
let drag=null;
$("cv").addEventListener("touchstart",e=>{const t=e.touches[0];drag={x:t.clientX,y:t.clientY,off:S.off,mode:""}},{passive:true});
$("cv").addEventListener("touchmove",e=>{
  if(!drag)return;
  const t=e.touches[0],dx=t.clientX-drag.x,dy=t.clientY-drag.y;
  if(!drag.mode){if(Math.abs(dx)<12&&Math.abs(dy)<12)return;drag.mode=Math.abs(dx)>1.7*Math.abs(dy)?"pan":"scroll"}
  if(drag.mode!=="pan")return;
  S.off=drag.off+Math.round(dx/(($("cv").clientWidth-62)/S.bars));draw();
},{passive:true});
document.addEventListener("visibilitychange",()=>{if(!document.hidden){awake();tick()}});
awake();show();tick();setInterval(tick,30000);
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
