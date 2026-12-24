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
button:disabled{opacity:.6}canvas{width:100%;height:280px;background:#141a24;border-radius:12px;touch-action:pan-y;display:block}
table{width:100%;border-collapse:collapse;text-align:center}td,th{padding:5px;border-bottom:1px solid #2c3a4d}
nav{position:fixed;left:0;right:0;bottom:0;display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:6px 6px 18px;background:#0b0e13}
</style><body>
<header><b>Bot PAPER</b><span id="state"></span><button id="run" data-act="run"></button></header>
<div id="prices" class="grid"></div>
<section id="t-chart">
<div id="tf" class="row"></div><div class="grid two"><button id="autobtn" data-act="auto">Tự chọn</button><button id="indbtn" data-act="indopen">Chỉ báo</button></div><div id="indlist" class="card" hidden></div><canvas id="cv"></canvas><div id="legend" class="wrap"></div><button id="latest" data-act="latest" style="width:100%;margin-top:8px;background:#7a5b12" hidden>Đang xem nến cũ · Bấm để về mới nhất</button>
<div class="row"><button data-act="zin">Phóng to</button><button data-act="zout">Thu nhỏ</button><button data-act="older">◀ Cũ</button><button data-act="newer">Mới ▶</button></div>
<div class="grid two"><button class="long" data-act="long">Vào LONG</button><button class="short" data-act="short">Vào SHORT</button></div>
<div id="form" class="card" hidden></div><div id="mlcard" class="card"></div><button id="aiask" data-act="aiask" style="width:100%;margin-top:8px;background:#4c3a8f;font-weight:700">🤖 Hỏi AI đọc biểu đồ</button><div id="aicard" class="card"></div>
<div id="review" class="card">Đang tải...</div>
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
/* Thư viện chỉ báo: mỗi chỉ báo trả về phiếu v (+1 tăng, -1 giảm, 0 đứng ngoài) và đường để vẽ.
   Mọi giá trị tại nến i chỉ dùng dữ liệu đến nến i (không nhìn trước tương lai). */
const sgn=x=>x>0?1:x<0?-1:0;
const emaP=(a,p)=>ema(a,2/(p+1)),rma=(a,p)=>ema(a,1/p);
function roll(a,p,fn){return a.map((_,i)=>fn(a.slice(Math.max(0,i-p+1),i+1)))}
const avg=w=>w.reduce((x,y)=>x+y,0)/w.length,sum=w=>w.reduce((x,y)=>x+y,0);
const sma=(a,p)=>roll(a,p,avg),hhv=(a,p)=>roll(a,p,w=>Math.max(...w)),llv=(a,p)=>roll(a,p,w=>Math.min(...w));
const sdv=(a,p)=>roll(a,p,w=>{const m=avg(w);return Math.sqrt(avg(w.map(x=>(x-m)*(x-m))))});
function series(k){
  const d={k,o:k.map(x=>x.o),h:k.map(x=>x.h),l:k.map(x=>x.l),c:k.map(x=>x.c),vol:k.map(x=>x.v)};
  d.tr=k.map((x,i)=>i?Math.max(x.h-x.l,Math.abs(x.h-d.c[i-1]),Math.abs(x.l-d.c[i-1])):x.h-x.l);
  d.atr=rma(d.tr,14);d.tp=k.map(x=>(x.h+x.l+x.c)/3);
  return d;
}
function rsiOf(c,p){
  const d=c.map((v,i)=>i?v-c[i-1]:0),up=rma(d.map(x=>Math.max(x,0)),p),ab=rma(d.map(Math.abs),p);
  return up.map((u,i)=>ab[i]?100*u/ab[i]:50);
}
function stochOf(src,hi,lo,p){const H=hhv(hi,p),L=llv(lo,p);return src.map((v,i)=>H[i]>L[i]?100*(v-L[i])/(H[i]-L[i]):50)}
const cmp=(a,b)=>a.map((v,i)=>sgn(v-b[i]));
function stateful(n,next){let s=0;const out=[0];for(let i=1;i<n;i++){s=next(s,i);out.push(s)}return out}
const GROUPS={xu:"Xu hướng",kenh:"Kênh giá",luc:"Động lượng",kl:"Khối lượng"};
const C1="#e7b93c",C2="#4c9bff",C3="#c084fc",C4="#f97316",C5="#22d3ee",CG="#56657d",UP="#3fd28b",DN="#ff6b7a";
const two=(fa,fb,x,y)=>d=>{const a=fa(d),b=fb(d);return {v:cmp(a,b),lines:[[a,x||C1],[b,y||C2]]}};
const IND=[
 {id:"ema921",name:"EMA 9/21",g:"xu",over:1,f:two(d=>emaP(d.c,9),d=>emaP(d.c,21),"#22d3ee","#f472b6")},
 {id:"ema50",name:"EMA 50/200",g:"xu",over:1,f:two(d=>emaP(d.c,50),d=>emaP(d.c,200))},
 {id:"sma",name:"SMA 20/50",g:"xu",over:1,f:d=>{const a=sma(d.c,20),b=sma(d.c,50);return {v:cmp(a,b),lines:[[a,C3],[b,C4]]}}},
 {id:"st",name:"Supertrend 10/3",g:"xu",over:1,f:d=>{
   const at=rma(d.tr,10),up=[],lo=[],v=[],line=[];
   d.c.forEach((c,i)=>{
     const m=(d.h[i]+d.l[i])/2,bu=m+3*at[i],bl=m-3*at[i];
     up[i]=!i||bu<up[i-1]||d.c[i-1]>up[i-1]?bu:up[i-1];
     lo[i]=!i||bl>lo[i-1]||d.c[i-1]<lo[i-1]?bl:lo[i-1];
     v[i]=!i?1:v[i-1]<0&&c>up[i]?1:v[i-1]>0&&c<lo[i]?-1:v[i-1];
     line[i]=v[i]>0?lo[i]:up[i];
   });
   return {v,lines:[[line,"#14b8a6"]]};
 }},
 {id:"psar",name:"Parabolic SAR",g:"xu",over:1,f:d=>{
   const v=[1],line=[d.l[0]];let dir=1,sar=d.l[0],ep=d.h[0],af=0.02;
   for(let i=1;i<d.c.length;i++){
     sar+=af*(ep-sar);
     if(dir>0){
       sar=Math.min(sar,d.l[i-1],d.l[Math.max(0,i-2)]);
       if(d.l[i]<sar){dir=-1;sar=ep;ep=d.l[i];af=0.02}else if(d.h[i]>ep){ep=d.h[i];af=Math.min(0.2,af+0.02)}
     }else{
       sar=Math.max(sar,d.h[i-1],d.h[Math.max(0,i-2)]);
       if(d.h[i]>sar){dir=1;sar=ep;ep=d.h[i];af=0.02}else if(d.l[i]<ep){ep=d.l[i];af=Math.min(0.2,af+0.02)}
     }
     v.push(dir);line.push(sar);
   }
   return {v,lines:[[line,"#f472b6","dot"]]};
 }},
 {id:"ichi",name:"Ichimoku",g:"xu",over:1,f:d=>{
   const mid=p=>{const H=hhv(d.h,p),L=llv(d.l,p);return H.map((x,i)=>(x+L[i])/2)};
   const t=mid(9),kj=mid(26),b=mid(52);
   const a=t.map((x,i)=>{const j=Math.max(0,i-26);return (t[j]+kj[j])/2}),bb=b.map((x,i)=>b[Math.max(0,i-26)]);
   const v=d.c.map((c,i)=>c>Math.max(a[i],bb[i])&&t[i]>kj[i]?1:c<Math.min(a[i],bb[i])&&t[i]<kj[i]?-1:0);
   return {v,lines:[[t,C5],[kj,C4],[a,"#2f855a"],[bb,"#9b2c2c"]]};
 }},
 {id:"vwap",name:"VWAP 48 nến",g:"xu",over:1,f:d=>{
   const pv=roll(d.tp.map((p,i)=>p*d.vol[i]),48,sum),vv=roll(d.vol,48,sum),w=pv.map((x,i)=>vv[i]?x/vv[i]:d.c[i]);
   return {v:cmp(d.c,w),lines:[[w,"#a3e635"]]};
 }},
 {id:"boll",name:"Bollinger 20/2.2",g:"kenh",over:1,f:d=>{
   const m=sma(d.c,20),s=sdv(d.c,20),up=m.map((x,i)=>x+2.2*s[i]),lo=m.map((x,i)=>x-2.2*s[i]),c=d.c;
   const v=stateful(c.length,(st,i)=>c[i-1]<lo[i-1]&&c[i]>lo[i]?1:c[i-1]>up[i-1]&&c[i]<up[i]?-1:(st>0&&c[i]>=m[i])||(st<0&&c[i]<=m[i])?0:st);
   return {v,lines:[[up,CG],[lo,CG]]};
 }},
 {id:"kelt",name:"Keltner 20/2",g:"kenh",over:1,f:d=>{
   const m=emaP(d.c,20),up=m.map((x,i)=>x+2*d.atr[i]),lo=m.map((x,i)=>x-2*d.atr[i]),c=d.c;
   const v=stateful(c.length,(st,i)=>c[i]>up[i]?1:c[i]<lo[i]?-1:(st>0&&c[i]<m[i])||(st<0&&c[i]>m[i])?0:st);
   return {v,lines:[[up,"#7c6f9f"],[lo,"#7c6f9f"]]};
 }},
 {id:"donch",name:"Donchian 20",g:"kenh",over:1,f:d=>{
   const H=hhv(d.h,20),L=llv(d.l,20),up=H.map((x,i)=>H[Math.max(0,i-1)]),lo=L.map((x,i)=>L[Math.max(0,i-1)]),c=d.c;
   const v=stateful(c.length,(st,i)=>c[i]>up[i]?1:c[i]<lo[i]?-1:st);
   return {v,lines:[[up,"#0e7490"],[lo,"#0e7490"]]};
 }},
 {id:"rsi",name:"RSI 14",g:"luc",levels:[30,70],f:d=>{const r=rsiOf(d.c,14);return {v:r.map(x=>sgn(x-50)),lines:[[r,"#b794ff"]]}}},
 {id:"macd",name:"MACD",g:"luc",levels:[0],f:d=>{
   const a=emaP(d.c,12),b=emaP(d.c,26),m=a.map((x,i)=>x-b[i]),s=emaP(m,9);
   return {v:cmp(m,s),lines:[[m,C2],[s,C4]],hist:m.map((x,i)=>x-s[i])};
 }},
 {id:"stoch",name:"Stochastic",g:"luc",levels:[20,80],f:d=>{const K=sma(stochOf(d.c,d.h,d.l,14),3),D=sma(K,3);return {v:cmp(K,D),lines:[[K,C2],[D,C4]]}}},
 {id:"srsi",name:"Stoch RSI",g:"luc",levels:[20,80],f:d=>{const r=rsiOf(d.c,14),K=sma(stochOf(r,r,r,14),3),D=sma(K,3);return {v:cmp(K,D),lines:[[K,C5],[D,C4]]}}},
 {id:"cci",name:"CCI 20",g:"luc",levels:[-100,100],f:d=>{
   const x=roll(d.tp,20,w=>{const m=avg(w),md=avg(w.map(y=>Math.abs(y-m)));return md?(w[w.length-1]-m)/(0.015*md):0});
   return {v:x.map(y=>y>100?1:y<-100?-1:0),lines:[[x,C1]]};
 }},
 {id:"wr",name:"Williams %R",g:"luc",levels:[-80,-20],f:d=>{const w=stochOf(d.c,d.h,d.l,14).map(x=>x-100);return {v:w.map(x=>sgn(x+50)),lines:[[w,C3]]}}},
 {id:"adx",name:"ADX/DMI 14",g:"luc",levels:[20],f:d=>{
   const up=d.h.map((x,i)=>i?x-d.h[i-1]:0),dn=d.l.map((x,i)=>i?d.l[i-1]-x:0),tr=rma(d.tr,14);
   const p=rma(up.map((u,i)=>u>dn[i]&&u>0?u:0),14).map((x,i)=>tr[i]?100*x/tr[i]:0);
   const m=rma(dn.map((u,i)=>u>up[i]&&u>0?u:0),14).map((x,i)=>tr[i]?100*x/tr[i]:0);
   const a=rma(p.map((x,i)=>x+m[i]?100*Math.abs(x-m[i])/(x+m[i]):0),14);
   return {v:a.map((x,i)=>x>20?sgn(p[i]-m[i]):0),lines:[[a,C1],[p,UP],[m,DN]]};
 }},
 {id:"roc",name:"ROC 10",g:"luc",levels:[0],f:d=>{const r=d.c.map((v,i)=>i<10?0:100*(v/d.c[i-10]-1));return {v:r.map(sgn),lines:[[r,C5]]}}},
 {id:"aroon",name:"Aroon 25",g:"luc",levels:[50],f:d=>{
   const up=roll(d.h,26,w=>100*(w.lastIndexOf(Math.max(...w))+26-w.length)/25);
   const dn=roll(d.l,26,w=>100*(w.lastIndexOf(Math.min(...w))+26-w.length)/25);
   return {v:up.map((x,i)=>x-dn[i]>50?1:x-dn[i]<-50?-1:0),lines:[[up,UP],[dn,DN]]};
 }},
 {id:"mfi",name:"MFI 14",g:"kl",levels:[20,80],f:d=>{
   const flow=d.tp.map((p,i)=>i?sgn(p-d.tp[i-1])*p*d.vol[i]:0);
   const pos=roll(flow,14,w=>sum(w.map(x=>Math.max(x,0)))),all=roll(flow,14,w=>sum(w.map(Math.abs)));
   const m=pos.map((x,i)=>all[i]?100*x/all[i]:50);
   return {v:m.map(x=>sgn(x-50)),lines:[[m,C3]]};
 }},
 {id:"obv",name:"OBV",g:"kl",levels:[],f:d=>{
   let t=0;const o=d.c.map((v,i)=>t+=i?sgn(v-d.c[i-1])*d.vol[i]:0),s=emaP(o,20);
   return {v:cmp(o,s),lines:[[o,C2],[s,C4]]};
 }},
 {id:"cmf",name:"CMF 20",g:"kl",levels:[0],f:d=>{
   const mv=d.k.map(x=>x.h>x.l?((x.c-x.l)-(x.h-x.c))/(x.h-x.l)*x.v:0),a=roll(mv,20,sum),b=roll(d.vol,20,sum),m=a.map((x,i)=>b[i]?x/b[i]:0);
   return {v:m.map(x=>x>0.05?1:x<-0.05?-1:0),lines:[[m,C5]]};
 }},
 {id:"vol",name:"Khối lượng",g:"kl",levels:[],f:d=>{
   const m=sma(d.vol,20);
   return {v:d.vol.map((x,i)=>x>m[i]?sgn(d.c[i]-d.o[i]):0),lines:[[m,C1]],bars:d.vol};
 }}
];
const indName=id=>IND.find(x=>x.id===id).name;
const votes2sig=v=>v.map((x,i)=>i>=200&&x&&x!==v[i-1]?x:0);
function combine(list,n){
  const need=Math.floor(list.length/2)+1;
  return Array.from({length:n},(_,i)=>{if(!list.length)return 0;let s=0;for(const v of list)s+=v[i];return s>=need?1:s<=-need?-1:0});
}
/* Tự chọn: chấm từng chỉ báo trên 70% nến đầu, lấy tối đa 5 cái tốt nhất (mỗi nhóm tối đa 2),
   rồi kiểm lại cả bộ trên 30% nến sau mà phần chọn chưa nhìn thấy. */
function analyze(k,auto,chosen){
  const I=calc(k),d=series(k),split=200+Math.floor((k.length-200)*0.7);
  const rows=IND.map(x=>{
    const v=x.f(d).v,row={id:x.id,g:x.g,v};
    if(auto)row.train=backtest(k.slice(0,split),I,votes2sig(v),()=>true);
    return row;
  });
  let pick=[];
  if(auto){
    const score=r=>r.train.sum/r.train.n*Math.sqrt(r.train.n),per={};
    for(const r of rows.filter(r=>r.train.n>=12&&r.train.sum/r.train.n>0.05).sort((a,b)=>score(b)-score(a))){
      if(pick.length>=5)break;
      if((per[r.g]||0)>=2)continue;
      per[r.g]=(per[r.g]||0)+1;pick.push(r.id);
    }
  }else pick=IND.map(x=>x.id).filter(id=>chosen[id]);
  const comb=combine(rows.filter(r=>pick.includes(r.id)).map(r=>r.v),k.length),sig=votes2sig(comb);
  const test=backtest(k,I,sig,()=>true,auto?split:200);
  const why=!pick.length?"":auto?(test.n<10?"Kiểm lại quá ít lệnh để tin":test.sum/test.n<=0.1?"Kiểm lại trên dữ liệu sau không đủ lãi":""):(test.n&&test.sum<=0?"Kiểm thử bộ này đang lỗ":"");
  return {I,rows,pick,comb,sig,test,why,dir:comb[k.length-1]};
}
/* Bot tự học: hồi quy logistic học từ nến đã đóng, chạy ngay trên điện thoại (không tốn tiền).
   Nó học: "trong tình huống này, vào lệnh theo chiều này thì chạm TP hay SL trước".
   Trước khi tin, nó phải có lãi trên những đoạn nến nằm SAU phần đã học (4 đoạn nối tiếp). */
const ML_NAMES=["RSI","giá so với EMA50","EMA50 so với EMA200","đà 3 nến","đà 20 nến","thân nến","nến nhấn chìm","nến rút râu","khối lượng theo hướng"];
const ML_MARGIN=0.06,ML_MIN_N=25,ML_MIN_AVG=0.12,ML_L2=0.02;
const clip=(x,a)=>Math.max(-a,Math.min(a,x))/a;
function mlFeatures(k,I){
  const d=series(k),votes=IND.map(x=>x.f(d).v),vm=sma(d.vol,20);
  return k.map((x,i)=>{
    const a=I.atr[i]||1e-9,p=k[i-1]||x,row=votes.map(v=>v[i]);
    const body=x.c-x.o,range=x.h-x.l||1e-9,upper=x.h-Math.max(x.o,x.c),lower=Math.min(x.o,x.c)-x.l;
    row.push((I.rsi[i]-50)/50,clip((x.c-I.e50[i])/a,4),clip((I.e50[i]-I.e200[i])/a,8),
      clip((x.c-k[Math.max(0,i-3)].c)/a,4),clip((x.c-k[Math.max(0,i-20)].c)/a,8),clip(body/a,2),
      x.c>x.o&&p.c<p.o&&x.c>=p.o&&x.o<=p.c?1:x.c<x.o&&p.c>p.o&&x.c<=p.o&&x.o>=p.c?-1:0,
      lower>0.6*range?1:upper>0.6*range?-1:0,
      Math.sign(body)*Math.max(0,clip(x.v/(vm[i]||1)-1,3)));
    return row;
  });
}
function mlOutcomes(k,I){
  const out=new Map();
  for(let i=200;i<k.length-1;i++)for(const side of [1,-1]){
    const entry=k[i+1].o,dist=S.set.atr*I.atr[i],o={side,entry,sl:entry-side*dist,tp:entry+side*dist*S.set.rr,status:"open"};
    for(let j=i+1;j<k.length;j++){const r=step(o,k[j]);if(r){const R=net(side,entry,r.px,dist);out.set(i*side,{i,side,y:R>0?1:0,R,exit:j});break}}
  }
  return out;
}
/* Một mô hình dùng chung cho LONG và SHORT: SHORT là LONG soi gương, nên đỡ học vẹt theo một chiều giá */
function mlTrain(F,list){
  const D=F[0].length,N=list.length,X=new Float64Array(N*D),Y=new Float64Array(N),w=new Float64Array(D+1),m=new Float64Array(D+1),g=new Float64Array(D+1);
  for(let n=0;n<N;n++){const s=list[n],f=F[s.i];for(let j=0;j<D;j++)X[n*D+j]=s.side*f[j];Y[n]=s.y}
  for(let it=0;it<80;it++){
    g.fill(0);
    for(let n=0;n<N;n++){
      const o=n*D;let z=w[D];for(let j=0;j<D;j++)z+=w[j]*X[o+j];
      const e=1/(1+Math.exp(-z))-Y[n];
      for(let j=0;j<D;j++)g[j]+=e*X[o+j];
      g[D]+=e;
    }
    for(let j=0;j<=D;j++){m[j]=0.9*m[j]-0.2*(g[j]/(N||1)+(j<D?ML_L2*w[j]:0));w[j]+=m[j]}
  }
  return w;
}
function mlProb(w,f,side){let z=w[f.length];for(let j=0;j<f.length;j++)z+=w[j]*side*f[j];return 1/(1+Math.exp(-z))}
/* need = tỷ lệ thắng tối thiểu để hoà vốn sau phí; chỉ vào lệnh khi mô hình thấy cao hơn hẳn mức đó */
function mlSignal(w,f,price,dist){
  const pl=mlProb(w,f,1),ps=mlProb(w,f,-1),need=(1+2*S.set.fee/100*price/dist)/(1+S.set.rr);
  return {pl,ps,need,side:!tight(price,dist)&&Math.max(pl,ps)>need+ML_MARGIN?(pl>ps?1:-1):0};
}
function mlLearn(k){
  const I=calc(k),F=mlFeatures(k,I),O=mlOutcomes(k,I),all=[...O.values()],n=k.length;
  const start=200+Math.floor((n-200)*0.5),size=Math.ceil((n-start)/4),allow=(i,side)=>!S.set.trend||(k[i].c-I.e200[i])*side>=0;
  let trades=0,wins=0,total=0,peak=0,dd=0,next=start;
  for(let b=0;b<4;b++){
    const from=start+b*size,to=Math.min(n-1,from+size),w=mlTrain(F,all.filter(s=>s.exit<from));
    for(let i=Math.max(from,next);i<to;i++){
      const side=mlSignal(w,F[i],k[i].c,S.set.atr*I.atr[i]).side;
      if(!side||!allow(i,side))continue;
      const t=O.get(i*side);if(!t){next=n;break}
      trades++;total+=t.R;if(t.R>0)wins++;peak=Math.max(peak,total);dd=Math.max(dd,peak-total);
      i=t.exit;next=t.exit+1;
    }
  }
  const w=mlTrain(F,all),last=n-1,now=mlSignal(w,F[last],k[last].c,S.set.atr*I.atr[last]);
  const pass=trades>=ML_MIN_N&&total/trades>ML_MIN_AVG;
  const names=IND.map(x=>x.name).concat(ML_NAMES);
  const top=names.map((name,j)=>({name,w:w[j],id:j<IND.length?IND[j].id:""})).sort((a,b)=>Math.abs(b.w)-Math.abs(a.w)).slice(0,6);
  const picks=IND.map((x,j)=>({id:x.id,w:w[j]})).sort((a,b)=>Math.abs(b.w)-Math.abs(a.w)).slice(0,5).map(x=>x.id);
  return {picks,side:pass&&allow(last,now.side)?now.side:0,pl:now.pl,ps:now.ps,need:now.need,pass,test:{n:trades,w:wins,sum:total,dd},top,candle:k[last].t,atr:I.atr[last],bars:n};
}
/* Lấy tối đa 4500 nến (3 lượt tải) rồi học; chỉ học lại khi có nến mới hoặc đổi cài đặt */
const ML={},LEARNING={},MLERR={},pct=v=>Math.round(100*v)+"%";
async function longBars(s,t){
  const key="h"+s+t,e=CACHE[key];
  if(e&&Date.now()<e.until)return e.k;
  let all=await klines(s,t,1500),old=e&&e.k.length&&all.length?e.k.filter(x=>x.t<all[0].t):[];
  if(old.length&&old[old.length-1].t+1.5*dur(t)>=all[0].t)all=old.concat(all);
  else for(let i=1;i<3&&all.length===1500*i;i++)all=(await klines(s,t,1500,0,all[0].t-1)).concat(all);
  const k=all.filter(x=>x.end<Date.now()).slice(-4500);
  CACHE[key]={k,until:all.length?all[all.length-1].end+1000:0};
  return k;
}
async function learn(s,t){
  const key=s+t;
  if(LEARNING[key])return LEARNING[key];
  LEARNING[key]=(async()=>{
    const k=await longBars(s,t),sig=[k.length?k[k.length-1].t:0,S.set.atr,S.set.rr,S.set.fee,S.set.trend].join();
    if(ML[key]&&ML[key].sig===sig)return ML[key];
    if(k.length<800)return ML[key]={sig,short:true,side:0};
    await new Promise(r=>setTimeout(r,30));
    return ML[key]=Object.assign(mlLearn(k),{sig});
  })();
  try{return await LEARNING[key]}finally{delete LEARNING[key]}
}
async function learnView(){
  const s=S.sym,t=S.tf,key=s+t;
  try{await learn(s,t);delete MLERR[key]}catch(e){MLERR[key]=e.message}
  renderML();
}
function renderML(){
  const key=S.sym+S.tf,M=ML[key];
  let h="<b>🧠 Tự học · "+short(S.sym)+" "+S.tf;
  if(MLERR[key])h+="</b><div class='r'>Chưa học được: "+esc(MLERR[key])+"</div>";
  else if(!M)h+="</b><div class='m'>Đang học từ các nến đã đóng...</div>";
  else if(M.short)h+="</b><div class='m'>Khung này chưa đủ 800 nến để học.</div>";
  else{
    const side=M.side,price=PRICE[S.sym],dist=S.set.atr*M.atr;
    h+=": <span class='"+(side>0?"g":side<0?"r":"m")+"'>"+(side?nm(side):"CHỜ")+"</span></b>"+
      "<div class='m'>Đã học "+M.bars+" nến. Khả năng thắng: LONG "+pct(M.pl)+" · SHORT "+pct(M.ps)+" (vào lệnh khi trên "+pct(M.need+ML_MARGIN)+")</div>"+
      "<div>Thử trên nến chưa học: "+btText(M.test)+"</div>";
    if(!M.pass)h+="<div>⛔ Chưa đủ lãi trên nến chưa học, nên chưa tin tín hiệu.</div>";
    if(side&&price)h+="<p>Entry "+f(price)+"<br><span class='r'>SL "+f(price-side*dist)+"</span><br><span class='g'>TP "+f(price+side*dist*S.set.rr)+"</span></p><button class='"+(side>0?"long":"short")+"' data-act='mlenter'>Vào lệnh giả</button> ";
    const list=w=>M.top.filter(x=>x.w*w>0).map(x=>x.name).join(", ");
    h+="<div class='m'>"+(list(1)?"Học được là nên theo: "+list(1)+". ":"")+(list(-1)?"Nên làm ngược: "+list(-1)+".":"")+"</div>"+
      "<button data-act='mlshow'>Hiện chỉ báo nó dùng lên biểu đồ</button>";
  }
  $("mlcard").innerHTML=h;
}
const SYMS=["BTCUSDT","ETHUSDT","XAUUSDT"],TFS=["1m","3m","5m","15m","30m","1h","2h","4h","6h","8h","12h","1d","1w"];
const HIGH={"1m":"15m","3m":"15m","5m":"1h","15m":"1h","30m":"4h","1h":"4h","2h":"12h","4h":"1d","6h":"1d","8h":"1d","12h":"1d","1d":"1w","1w":"1w"};
const DUR={m:6e4,h:36e5,d:864e5,w:6048e5},dur=t=>parseInt(t)*DUR[t.slice(-1)];
const BOTS=[["auto","Tự chọn chỉ báo"],["hoc","Tự học (máy học)"],["mix","Tổng hợp 5 chỉ báo"],["ema","EMA 9/21 giao cắt"],["macd","MACD giao cắt"],["boll","Bollinger 20/2.2"],["brk","Phá đỉnh đáy 20 nến"],["ai","AI đọc biểu đồ"]];
const SET=[["capital","Vốn giả (USDT)"],["risk","Rủi ro mỗi lệnh (%)"],["lev","Đòn bẩy (x)"],["atr","SL = mấy lần ATR"],["rr","TP = mấy lần SL"],["fee","Phí + trượt giá mỗi chiều (%)"]];
let S={run:false,sym:SYMS[0],tf:"15m",tab:"chart",bars:70,off:0,auto:true,ind:{ema50:true,boll:true,rsi:true},orders:[],hist:[],seen:{},bots:{},ai:{},ailog:[],set:{capital:1000,risk:1,lev:5,atr:1.5,rr:2,fee:0.07,trend:false,guard:true,tg:true}};
try{S=Object.assign(S,JSON.parse(localStorage.getItem("bot4"))||{})}catch(e){}
S.off=0;
BOTS.forEach(b=>{if(!S.bots[b[0]]){const tf=b[0]==="ai"?["4h"]:["15m","1h"];S.bots[b[0]]={on:b[0]==="mix"||b[0]==="auto"||b[0]==="hoc",long:tf,short:tf.slice()}}});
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
async function klines(s,t,limit,start,end){
  const a=await api("klines?symbol="+s+"&interval="+t+"&limit="+limit+(start?"&startTime="+start:"")+(end?"&endTime="+end:""));
  return a.map(k=>({t:k[0],end:k[6],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]}));
}
async function closed(s,t){
  const key=s+t,e=CACHE[key];if(e&&Date.now()<e.until)return e.k;
  const all=await klines(s,t,1500),k=all.filter(x=>x.end<Date.now());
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
function backtest(k,I,sig,allow,from=200){
  let n=0,w=0,sum=0,peak=0,dd=0;
  for(let i=from;i<k.length-1;i++){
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
  notify("[PAPER] "+botName(o.bot)+"\n"+short(o.sym)+" "+o.tf+" "+nm(o.side)+(o.status==="pending"?" (chờ giá)":"")+(o.ind?"\nChỉ báo: "+o.ind:"")+"\nEntry "+f(o.entry)+"\nSL "+f(o.sl)+"\nTP "+f(o.tp)+"\nKhối lượng "+o.qty.toFixed(4));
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
        if(o.status==="pending"&&o.expires&&x.t>o.expires){S.orders=S.orders.filter(y=>y!==o);notify("[PAPER] "+short(o.sym)+" "+o.tf+" hủy lệnh chờ quá hạn");continue}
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
    const b=S.bots[id];if(!b.on||id==="ai")continue;
    for(const s of SYMS)for(const t of TFS.filter(t=>b.long.includes(t)||b.short.includes(t))){
      try{
        const k=await closed(s,t),n=k.length-1;if(n<200)continue;
        if(Date.now()-k[n].end>Math.max(9e4,Math.min(dur(t)/4,9e5)))continue;
        const M=id==="hoc"?await learn(s,t):null,A=id==="auto"?analyze(k,true):null,I=A?A.I:calc(k),d=M?(M.candle===k[n].t?M.side:0):A?(A.why?0:A.sig[n]):signals(id,k,I)[n],key=id+s+t;
        if(!d||S.seen[key]===k[n].t||!(d>0?b.long:b.short).includes(t))continue;
        const price=PRICE[s],dist=S.set.atr*I.atr[n];
        const skip=!price||(S.set.trend&&(k[n].c-I.e200[n])*d<0)||(S.set.guard&&(tight(price,dist)||await trendOf(s,t)!==d))||S.orders.some(o=>o.bot===id&&o.sym===s&&o.tf===t);
        S.seen[key]=k[n].t;
        if(!skip)place({sym:s,tf:t,bot:id,side:d,ind:M?M.picks.map(indName).join(", "):A?A.pick.map(indName).join(", "):"",status:"open",entry:price,sl:price-d*dist,tp:price+d*dist*S.set.rr});
      }catch(e){lastErr=e.message}
    }
  }
  save();
}
/* AI đọc biểu đồ: máy chủ gọi Claude, khoá AI không nằm trên điện thoại */
const CONF={thap:"thấp",vua:"vừa",cao:"cao"},PENDING={},AIERR={};
const esc=v=>String(v).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";"),r2=v=>Math.round(v*100)/100;
const verdictText=v=>v==="CHO"?"CHỜ":v;
const isStale=(r,t)=>Date.now()>=r.candle+2*dur(t);
function aiData(s,t,k,A,higher,price){
  const n=k.length-1,D=series(k),last=k.slice(-300);
  return {symbol:s,timeframe:t,price,atr:r2(A.I.atr[n]),ema200:r2(A.I.e200[n]),higher_timeframe:HIGH[t],higher_trend:higher>0?"tăng":"giảm",
    high_300:r2(Math.max(...last.map(x=>x.h))),low_300:r2(Math.min(...last.map(x=>x.l))),fee_percent_per_side:S.set.fee,
    candles:k.slice(-80).map(x=>[r2(x.o),r2(x.h),r2(x.l),r2(x.c),Math.round(x.v)]),
    indicators:IND.map((x,i)=>{
      const lines=x.f(D).lines,row=A.rows[i];
      return {id:x.id,name:x.name,vote:row.v[n],now:lines.map(l=>r2(l[0][n])),before5:lines.map(l=>r2(l[0][n-5])),past_trades:row.train.n,past_total_R:r2(row.train.sum)};
    })};
}
async function askAI(s,t){
  const key=s+t;
  if(PENDING[key])return PENDING[key];
  PENDING[key]=(async()=>{
    const k=await closed(s,t),n=k.length-1;
    if(n<209)throw new Error("Khung này chưa đủ nến để hỏi AI.");
    const A=analyze(k,true),higher=await trendOf(s,t),price=+(await api("ticker/price?symbol="+s)).price;
    const res=await fetch("/ai",{method:"POST",body:JSON.stringify({data:aiData(s,t,k,A,higher,price)})});
    const text=await res.text();let j=null;try{j=JSON.parse(text)}catch(e){}
    if(!res.ok||!j)throw new Error((j&&j.error)||"Lỗi AI "+res.status+": "+text.slice(0,100));
    const ind=IND.map(x=>x.id).filter(id=>j.indicators.includes(id));
    return S.ai[key]=Object.assign(j,{ind,higher,price,atr:A.I.atr[n],candle:k[n].t,time:Date.now(),show:true});
  })();
  try{return await PENDING[key]}finally{delete PENDING[key];save()}
}
const aiValid=(r,side)=>side*(r.entry-r.sl)>0&&side*(r.tp-r.entry)>0;
function aiPlan(r,price){
  const side=r.verdict==="LONG"?1:r.verdict==="SHORT"?-1:0;
  if(!side||!(side*(price-r.sl)>0&&side*(r.tp-price)>0))return null;
  const now=Math.abs(r.entry-price)<=0.1*r.atr,entry=now?price:r.entry;
  return side*(entry-r.sl)>0&&side*(r.tp-entry)>0?{side,now,entry,sl:r.sl,tp:r.tp}:null;
}
function renderAI(){
  const key=S.sym+S.tf,r=S.ai[key],wait=!!PENDING[key];
  $("aiask").textContent=wait?"AI đang đọc biểu đồ... (có thể mất 1 phút)":"🤖 Hỏi AI đọc biểu đồ "+short(S.sym)+" "+S.tf;
  $("aiask").disabled=wait;
  let h="";
  if(AIERR[key])h+="<div class='r'>⛔ "+esc(AIERR[key])+"</div>";
  if(!r)h+="<div class='m'>AI đọc nến và 23 chỉ báo, tự chọn chỉ báo rồi trả lời LONG, SHORT hoặc CHỜ. Dùng AI miễn phí của Cloudflare, mỗi ngày được khoảng vài chục lần.</div>";
  else{
    const side=r.verdict==="LONG"?1:r.verdict==="SHORT"?-1:0,stale=isStale(r,S.tf),p=aiPlan(r,PRICE[S.sym]||r.price);
    h+="<p><b>AI · "+short(S.sym)+" "+S.tf+": <span class='"+(side>0?"g":side<0?"r":"m")+"'>"+verdictText(r.verdict)+"</span></b> <span class='m'>tin cậy "+esc(CONF[r.confidence]||r.confidence)+"</span></p>";
    if(side&&!aiValid(r,side))h+="<div>⛔ AI đưa mức SL/TP sai phía, không dùng được. Bấm hỏi lại.</div>";
    else if(side){
      const rr=(Math.abs(r.tp-r.entry)-S.set.fee/100*(r.entry+r.tp))/(Math.abs(r.entry-r.sl)+S.set.fee/100*(r.entry+r.sl));
      h+="<p>Entry "+f(r.entry)+"<br><span class='r'>SL "+f(r.sl)+"</span><br><span class='g'>TP "+f(r.tp)+"</span><br>RR sau phí 1:"+f(rr)+"</p>";
    }
    h+="<p>"+esc(r.reason)+"</p><p>⚠️ "+esc(r.risk)+"</p><p class='m'>Chỉ báo AI chọn: "+(r.ind.map(indName).join(", ")||"không có")+"</p>";
    if(side&&r.higher!==side)h+="<div>⛔ Ngược xu hướng khung "+HIGH[S.tf]+"</div>";
    if(side&&aiValid(r,side)&&tight(r.entry,Math.abs(r.entry-r.sl)))h+="<div>⛔ SL quá sát so với phí</div>";
    if(stale)h+="<div>⚠️ Đã có nến mới đóng, câu trả lời này đã cũ. Bấm hỏi lại.</div>";
    else if(side&&!p&&aiValid(r,side))h+="<div>⚠️ Giá đã lệch khỏi mức AI đưa, không nên vào lệnh này.</div>";
    h+="<div class='wrap'>"+(p&&!stale?"<button class='"+(side>0?"long":"short")+"' data-act='aienter'>Vào lệnh giả theo AI</button>":"")+"<button data-act='aiview'>"+(r.show?"Ẩn trên biểu đồ":"Hiện trên biểu đồ")+"</button></div>"+
      "<p class='m'>"+new Date(r.time).toLocaleTimeString("vi-VN")+" · "+esc(r.free?"AI miễn phí "+r.model:r.model+" · phí ≈ "+Number(r.usd).toFixed(4)+" USD")+" · đã dùng "+r.used+"/"+r.limit+" lượt ngày đó</p>";
  }
  $("aicard").innerHTML=h;
}
function hideAI(){const r=S.ai[S.sym+S.tf];if(r&&r.show){r.show=false;return true}return false}
const aiLogHtml=()=>S.ailog.map(x=>"<div>"+esc(x)+"</div>").join("")||"<div class='m'>Bot AI chưa hỏi lần nào.</div>";
function aiLog(x){S.ailog.unshift(new Date().toLocaleString("vi-VN")+" · "+x);S.ailog=S.ailog.slice(0,10);save();const el=$("ailog");if(el)el.innerHTML=aiLogHtml()}
async function aiTrade(s,t,r,k){
  const name=verdictText(r.verdict),d=r.verdict==="LONG"?1:r.verdict==="SHORT"?-1:0,b=S.bots.ai;
  if(!d)return name;
  if(!aiValid(r,d))return name+", bỏ vì AI đưa mức SL/TP sai phía";
  if(!(d>0?b.long:b.short).includes(t))return name+", khung này đang tắt chiều đó";
  const price=+(await api("ticker/price?symbol="+s)).price,p=aiPlan(r,price),I=calc(k),n=k.length-1;
  if(!p)return name+", bỏ vì giá đã lệch khỏi mức AI đưa";
  if(S.set.trend&&(k[n].c-I.e200[n])*d<0)return name+", bỏ vì ngược EMA200";
  if(S.set.guard&&(tight(p.entry,Math.abs(p.entry-p.sl))||await trendOf(s,t)!==d))return name+", bị phản biện chặn (ngược khung lớn hoặc SL quá sát)";
  if(S.orders.some(o=>o.bot==="ai"&&o.sym===s&&o.tf===t))return name+", đang có lệnh";
  place({sym:s,tf:t,bot:"ai",side:d,ind:r.ind.map(indName).join(", "),status:p.now?"open":"pending",from:price,entry:p.entry,sl:p.sl,tp:p.tp,expires:p.now?0:Date.now()+3*dur(t)});
  return name+", đã đặt lệnh giả"+(p.now?"":" chờ giá");
}
let aiBusy=false;
async function aiScan(){
  const b=S.bots.ai;if(!S.run||!b.on||aiBusy)return;aiBusy=true;
  try{
    for(const s of SYMS)for(const t of TFS.filter(t=>b.long.includes(t)||b.short.includes(t))){
      if(!S.run||!b.on)return;
      const k=await closed(s,t),n=k.length-1,key="ai"+s+t;
      if(n<209||S.seen[key]===k[n].t||Date.now()-k[n].end>Math.max(9e4,Math.min(dur(t)/4,9e5)))continue;
      if(S.orders.some(o=>o.bot==="ai"&&o.sym===s&&o.tf===t))continue;
      S.seen[key]=k[n].t;
      const old=S.ai[s+t],r=old&&old.candle===k[n].t?old:await askAI(s,t);
      if(!S.run||!b.on)return;
      aiLog(short(s)+" "+t+": "+await aiTrade(s,t,r,k));
      await flush();
    }
  }catch(e){aiLog("lỗi: "+e.message)}finally{aiBusy=false}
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
  const all=await klines(s,t,1500);
  if(s!==S.sym||t!==S.tf)return;
  chart={s,t,all,price:all[all.length-1].c};
  await paint();
  renderML();safe(learnView);
}
function renderInd(){
  const shown=chart&&chart.shown?chart.shown:[];
  const ai=chart&&chart.aiOn;$("autobtn").textContent=ai?"AI đang chọn":"Tự chọn: "+(S.auto?"BẬT":"TẮT");$("autobtn").className=S.auto||ai?"on":"";
  $("indbtn").textContent="Chỉ báo ("+shown.length+"/"+IND.length+") "+(OPEN.ind?"▲":"▼");
  $("indlist").hidden=!OPEN.ind;
  $("indlist").innerHTML=Object.keys(GROUPS).map(g=>"<div class='m'>"+GROUPS[g]+"</div><div class='wrap'>"+
    IND.filter(x=>x.g===g).map(x=>"<button data-act='ind' data-v='"+x.id+"' class='"+(shown.includes(x.id)?"on":"")+"'>"+x.name+"</button>").join("")+"</div>").join("")+
    "<button data-act='indclear'>Tắt hết</button>";
}
const dirText=v=>v>0?"<span class='g'>tăng</span>":v<0?"<span class='r'>giảm</span>":"đứng ngoài";
async function paint(){
  if(!chart)return;
  const c=chart,s=c.s,t=c.t,all=c.all,price=c.price,k=all.filter(x=>x.end<Date.now()),my=c.seq=(c.seq||0)+1;
  if(k.length<30){c.aiOn=false;c.shown=[];c.draw=[];c.plan=null;c.atr=series(all).atr[all.length-1];draw();renderInd();renderAI();$("review").textContent="Khung này chưa đủ nến để phân tích.";return}
  const A=analyze(k,S.auto,S.ind),n=k.length-1,d=A.dir,dist=S.set.atr*A.I.atr[n],D=series(all);
  const r=S.ai[s+t];c.aiOn=!!(r&&r.show);
  c.res=A;c.atr=A.I.atr[n];c.shown=c.aiOn?r.ind:A.pick;
  c.draw=IND.filter(x=>c.shown.includes(x.id)).map(x=>Object.assign({ind:x},x.f(D)));
  c.plan=d?{side:d,entry:price,sl:price-d*dist,tp:price+d*dist*S.set.rr}:null;
  const own=c.plan;
  if(c.aiOn){const p=isStale(r,t)?null:aiPlan(r,price);c.plan=p?Object.assign(p,{ai:true}):null}
  draw();renderInd();renderAI();
  const higher=await trendOf(s,t);
  if(c!==chart||my!==c.seq)return;
  const plan=own,stop=[],warn=[],bt=A.test,rsi=A.I.rsi[n];
  if(d&&higher!==d)stop.push("Ngược xu hướng khung "+HIGH[t]);
  if(d&&tight(price,dist))stop.push("SL quá sát so với phí");
  if(A.why)stop.push(A.why);
  if(k.length<300)warn.push("Khung này còn ít nến, chưa đủ để chấm chỉ báo");
  if(A.pick.length&&bt.n<30)warn.push("Ít mẫu kiểm thử, chưa đáng tin");
  if(d>0&&rsi>70)warn.push("RSI quá mua");
  if(d<0&&rsi<30)warn.push("RSI quá bán");
  const verdict=!A.pick.length?(S.auto?"CHỜ (không chỉ báo nào đang có lãi)":"chưa chọn chỉ báo"):!d?"CHỜ (chỉ báo chưa đồng thuận)":stop.length?"CHỜ (nghiêng "+nm(d)+")":nm(d);
  const rr=plan?(Math.abs(plan.tp-price)-S.set.fee/100*(price+plan.tp))/(dist+S.set.fee/100*(price+plan.sl)):0;
  const rows=A.rows.filter(r=>A.pick.includes(r.id)).map(r=>indName(r.id)+": "+dirText(r.v[n])+(r.train?" <span class='m'>(học "+f(r.train.sum)+"R/"+r.train.n+" lệnh)</span>":""));
  const table=S.auto?"<details id='allind' "+(OPEN.allind?"open":"")+"><summary>Điểm cả "+IND.length+" chỉ báo</summary>"+A.rows.slice().sort((a,b)=>b.train.sum-a.train.sum).map(r=>"<div>"+(A.pick.includes(r.id)?"✅ ":"▫️ ")+indName(r.id)+": <span class='"+cls(r.train.sum)+"'>"+f(r.train.sum)+"R</span>/"+r.train.n+" lệnh</div>").join("")+"</details>":"";
  $("review").innerHTML="<b>PHẢN BIỆN · "+short(s)+" "+t+": "+verdict+"</b><br><span class='m'>"+(S.auto?"Tự chọn ":"Bạn chọn ")+A.pick.length+"/"+IND.length+" chỉ báo · khung "+HIGH[t]+" "+(higher>0?"tăng":"giảm")+"</span>"+(c.aiOn?"<br><span class='m'>Biểu đồ đang hiện chỉ báo của AI. Phần dưới là cách tính thống kê.</span>":"")+
    (plan?"<p>Entry "+f(price)+"<br><span class='r'>SL "+f(plan.sl)+"</span><br><span class='g'>TP "+f(plan.tp)+"</span><br>RR sau phí 1:"+f(rr)+"</p>":"")+
    "<p>"+rows.join("<br>")+"</p>"+stop.map(x=>"<div>⛔ "+x+"</div>").join("")+warn.map(x=>"<div>⚠️ "+x+"</div>").join("")+
    (A.pick.length?"<p class='m'>"+(S.auto?"Kiểm lại cả bộ trên 30% nến sau":"Kiểm thử bộ bạn chọn")+" (chưa tính funding): "+btText(bt)+"</p>":"")+table;
  const det=$("allind");if(det)det.ontoggle=()=>{OPEN.allind=det.open};
}
function draw(){
  const cv=$("cv"),W=cv.clientWidth,dpr=window.devicePixelRatio||1;
  if(!W)return;
  const list=chart&&chart.draw?chart.draw:[],over=list.filter(x=>x.ind.over),panels=list.filter(x=>!x.ind.over);
  const PH=78,H=280+panels.length*PH;
  cv.style.height=H+"px";cv.width=W*dpr;cv.height=H*dpr;const g=cv.getContext("2d");g.scale(dpr,dpr);g.clearRect(0,0,W,H);
  if(!chart){$("legend").innerHTML="";return}
  const all=chart.all;
  S.off=Math.max(0,Math.min(S.off,all.length-S.bars));
  const end=all.length-S.off,from=Math.max(0,end-S.bars),k=all.slice(from,end),PW=W-62,step=PW/S.bars;
  const lines=[];
  S.orders.filter(o=>o.sym===chart.s).forEach(o=>lines.push([o.entry,"#fff",""],[o.sl,DN,""],[o.tp,UP,""]));
  if(chart.plan){const a=chart.plan.ai?"AI ":"";if(a)lines.push([chart.plan.entry,"#f5c542","AI Entry"]);lines.push([chart.plan.sl,DN,a+"SL"],[chart.plan.tp,UP,a+"TP"])}
  let hi=Math.max(...k.map(x=>x.h)),lo=Math.min(...k.map(x=>x.l));
  if(chart.plan){hi=Math.max(hi,chart.plan.sl,chart.plan.tp);lo=Math.min(lo,chart.plan.sl,chart.plan.tp)}
  const y=v=>8+(hi-v)/(hi-lo||1)*260,x=i=>i*step+step/2;
  const path=(arr,color,fy,dot)=>{
    const a=arr.slice(from,end);
    if(dot){g.fillStyle=color;a.forEach((v,i)=>g.fillRect(x(i)-1,fy(v)-1,2,2));return}
    g.strokeStyle=color;g.lineWidth=1.3;g.beginPath();a.forEach((v,i)=>g.lineTo(x(i),fy(v)));g.stroke();
  };
  g.font="11px system-ui";
  for(let i=0;i<5;i++){const v=lo+(hi-lo)*i/4;g.fillStyle="#243042";g.fillRect(0,y(v),PW,1);g.fillStyle="#94a3b8";g.fillText(f(v),PW+4,y(v)+4)}
  k.forEach((c,i)=>{g.fillStyle=c.c>=c.o?UP:DN;g.fillRect(x(i),y(c.h),1,y(c.l)-y(c.h));g.fillRect(x(i)-step*.35,y(Math.max(c.o,c.c)),step*.7,Math.max(1,Math.abs(y(c.o)-y(c.c))))});
  g.save();g.beginPath();g.rect(0,0,PW,276);g.clip();
  over.forEach(o=>o.lines.forEach(l=>path(l[0],l[1],y,l[2])));
  g.restore();
  lines.forEach(l=>{if(l[0]>hi||l[0]<lo)return;g.strokeStyle=l[1];g.setLineDash(l[2]?[5,4]:[]);g.beginPath();g.moveTo(0,y(l[0]));g.lineTo(PW,y(l[0]));g.stroke();g.fillStyle=l[1];g.fillText(l[2],4,y(l[0])<20?y(l[0])+12:y(l[0])-3)});
  g.setLineDash([]);
  $("latest").hidden=!S.off;
  panels.forEach((p,pi)=>{
    const top=280+pi*PH,levels=p.ind.levels;
    const shown=p.lines.flatMap(l=>l[0].slice(from,end)).concat(levels,p.hist?p.hist.slice(from,end):[],p.bars?p.bars.slice(from,end).concat(0):[]);
    let mx=Math.max(...shown),mn=Math.min(...shown);if(mx===mn){mx+=1;mn-=1}
    const py=v=>top+18+(mx-v)/(mx-mn)*(PH-24);
    g.fillStyle="#243042";g.fillRect(0,top,W,1);
    levels.forEach(v=>{g.fillStyle="#243042";g.fillRect(0,py(v),PW,1);g.fillStyle="#94a3b8";g.fillText(v,PW+4,py(v)+4)});
    if(p.bars)p.bars.slice(from,end).forEach((v,i)=>{g.fillStyle=k[i].c>=k[i].o?"#1f6b4a":"#7a3440";g.fillRect(x(i)-step*.35,py(v),step*.7,py(0)-py(v))});
    if(p.hist)p.hist.slice(from,end).forEach((v,i)=>{g.fillStyle=v>=0?"#1f6b4a":"#7a3440";g.fillRect(x(i)-step*.35,Math.min(py(v),py(0)),step*.7,Math.abs(py(v)-py(0))||1)});
    p.lines.forEach(l=>path(l[0],l[1],py));
    const last=p.bars?p.bars[end-1]:p.lines[0][0][end-1];
    g.fillStyle="#cbd5e1";g.fillText(p.ind.name+": "+(Math.abs(last)>=1000?Math.round(last):f(last)),4,top+13);
  });
  $("legend").innerHTML=over.map(o=>"<span style='color:"+o.lines[0][1]+"'>● "+o.ind.name+"</span>").join(" ")||(list.length?"":"<span class='m'>Không có chỉ báo nào đang hiện.</span>");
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
      (id==="ai"?"<p class='m'>Mỗi nến đóng là một lần hỏi AI. Mặc định tối đa 30 lần/ngày: 3 mã khung 4h = 18 lần, khung 1h = 72 lần nên sẽ hết lượt giữa chừng.</p><div id='ailog'>"+aiLogHtml()+"</div>":
      "<button data-act='test' data-id='"+id+"'>Kiểm thử trên "+short(S.sym)+"</button><div id='bk-"+id+"'></div>")+"</div>";
  }).join("")+"<p class='m'>Bot chỉ tự vào lệnh giả khi nút “Bật bot” ở trên cùng đang chạy.</p>";
  document.querySelectorAll("details").forEach(d=>d.ontoggle=()=>{OPEN[d.dataset.id]=d.open});
}
async function testBot(id){
  const b=S.bots[id],box=$("bk-"+id),s=S.sym,out=[];box.textContent="Đang kiểm thử...";
  for(const t of TFS.filter(t=>b.long.includes(t)||b.short.includes(t))){
    const k=await closed(s,t),I=calc(k);
    if(id==="hoc"){
      const M=await learn(s,t);
      out.push("<div>"+t+": "+(M.short?"chưa đủ nến để học":btText(M.test)+(M.pass?" · đạt":" · chưa đạt, bot sẽ chờ"))+"</div>");
    }else if(id==="auto"){
      const A=analyze(k,true);
      out.push("<div>"+t+": "+(A.pick.length?A.pick.map(indName).join(", ")+"<br>Kiểm lại: "+btText(A.test):"không chỉ báo nào đạt")+"</div>");
    }else out.push("<div>"+t+": "+btText(backtest(k,I,signals(id,k,I),d=>(d>0?b.long:b.short).includes(t)))+"</div>");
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
  const by={};h.forEach(x=>{const b=by[x.bot]||(by[x.bot]={n:0,w:0,r:0});b.n++;b.r+=x.R;if(x.R>0)b.w++});
  const perBot=Object.keys(by).map(id=>"<div>"+botName(id)+": "+by[id].n+" lệnh · thắng "+Math.round(100*by[id].w/by[id].n)+"% · <b class='"+cls(by[id].r)+"'>"+f(by[id].r)+"R</b></div>").join("");
  $("orders").innerHTML="<div class='card'>Số dư giả: <b>"+f(S.set.capital+usd)+" USDT</b><br>Đã đóng "+h.length+" · thắng "+(h.length?Math.round(100*win/h.length):0)+"% · <b class='"+cls(sum)+"'>"+f(sum)+"R ("+f(usd)+" USDT)</b>"+perBot+"</div>"+
    "<b>Đang mở và đang chờ ("+S.orders.length+")</b>"+S.orders.map(o=>{
      const R=PRICE[o.sym]?net(o.side,o.entry,PRICE[o.sym],o.dist):0;
      const btn=(a,l)=>"<button data-act='"+a+"' data-v='"+o.id+"'>"+l+"</button>";
      return "<div class='card'><b class='"+(o.side>0?"g":"r")+"'>"+nm(o.side)+" "+short(o.sym)+" "+o.tf+"</b> <span class='m'>"+botName(o.bot)+"</span><br>Entry "+f(o.entry)+" · SL "+f(o.sl)+" · TP "+f(o.tp)+"<br>"+
        (o.status==="pending"?"⏳ Chờ khớp"+(o.expires?" (tự hủy "+new Date(o.expires).toLocaleString("vi-VN")+")":""):"Lãi lỗ tạm: <b class='"+cls(R)+"'>"+f(R)+"R ("+f(R*o.riskUsd)+" USDT)</b>")+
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
  safe(aiScan);
  if(S.tab==="chart")await safe(loadChart);
  if(S.tab==="orders")renderOrders();
  busy=false;status();
}
function show(){
  head();
  if(S.tab==="chart"){if(!chart)$("review").textContent="Đang phân tích...";draw();renderInd();renderAI();renderML();safe(loadChart)}
  if(S.tab==="bot")renderBots();
  if(S.tab==="orders")renderOrders();
  if(S.tab==="set")renderSettings();
}
const byId=v=>S.orders.find(o=>String(o.id)===v);
const ACT={
  auto(){if(hideAI())S.auto=true;else S.auto=!S.auto;renderInd();safe(paint)},
  aiask(){
    const s=S.sym,t=S.tf,key=s+t;if(PENDING[key])return;
    delete AIERR[key];
    safe(async()=>{
      try{await askAI(s,t)}catch(e){AIERR[key]=e.message}
      if(S.sym===s&&S.tf===t){await paint();renderAI()}
    });
    renderAI();
  },
  mlenter(){
    const M=ML[S.sym+S.tf],price=PRICE[S.sym];if(!M||!M.side||!price||!chart||chart.s!==S.sym)return;
    const side=M.side,d=S.set.atr*M.atr;
    F={sym:S.sym,tf:S.tf,side,type:"now",entry:f(price),sl:f(price-side*d),tp:f(price+side*d*S.set.rr),bot:"hoc",ind:M.picks.map(indName).join(", ")};
    renderForm();$("form").scrollIntoView({block:"nearest"});
  },
  mlshow(){const M=ML[S.sym+S.tf];if(!M||!M.picks)return;hideAI();S.auto=false;S.ind={};M.picks.forEach(id=>S.ind[id]=true);safe(paint);$("cv").scrollIntoView({block:"nearest"})},
  aiview(){const r=S.ai[S.sym+S.tf];if(r){r.show=!r.show;renderAI();safe(paint)}},
  aienter(){
    const r=S.ai[S.sym+S.tf],p=r&&aiPlan(r,PRICE[S.sym]||r.price);
    if(!p||!chart||chart.s!==S.sym||isStale(r,S.tf))return renderAI();
    F={sym:S.sym,tf:S.tf,side:p.side,type:p.now?"now":"wait",entry:f(p.entry),sl:f(p.sl),tp:f(p.tp),bot:"ai",ind:r.ind.map(indName).join(", ")};
    renderForm();$("form").scrollIntoView({block:"nearest"});
  },
  indopen(){OPEN.ind=!OPEN.ind;renderInd()},
  ind(v){const ai=hideAI();if(S.auto||ai){S.ind={};((chart&&chart.shown)||[]).forEach(id=>S.ind[id]=true);S.auto=false}S.ind[v]=!S.ind[v];safe(paint)},
  indclear(){hideAI();S.auto=false;S.ind={};safe(paint)},
  run(){S.run=!S.run;if(S.run){S.seen={};setTimeout(tick,50)}head()},
  sym(v){S.sym=v;S.off=0;F=null;renderForm();chart=null;show()},
  tf(v){S.tf=v;S.off=0;F=null;renderForm();chart=null;show()},
  zin(){S.bars=Math.max(30,S.bars-20);draw()},zout(){S.bars=Math.min(250,S.bars+20);draw()},
  latest(){S.off=0;draw()},older(){S.off+=Math.round(S.bars/2);draw()},newer(){S.off-=Math.round(S.bars/2);draw()},
  long(){openForm(1)},short(){openForm(-1)},
  ftype(v){F.type=v;renderForm()},cancel(){F=null;renderForm()},
  confirm(){
    const v=formValues(),err=formError(v);if(err)return preview();
    place({sym:F.sym,tf:F.tf,bot:F.bot||"tay",ind:F.ind||"",side:F.side,status:F.type==="now"?"open":"pending",from:PRICE[F.sym],entry:v.entry,sl:v.sl,tp:v.tp});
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

const AI_IDS = "ema921,ema50,sma,st,psar,ichi,vwap,boll,kelt,donch,rsi,macd,stoch,srsi,cci,wr,adx,roc,aroon,mfi,obv,cmf,vol".split(",");
// AI miễn phí của Cloudflare (không cần thẻ): thử lần lượt từng mô hình
const AI_FREE = ["@cf/openai/gpt-oss-120b", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"];
const AI_FORMAT = 'Chỉ trả về đúng một đối tượng JSON, không thêm chữ nào khác, theo mẫu: {"verdict":"LONG hoặc SHORT hoặc CHO","confidence":"thap hoặc vua hoặc cao","indicators":["id"],"entry":0,"sl":0,"tp":0,"reason":"...","risk":"..."}. indicators chỉ lấy từ các id: ' + AI_IDS.join(", ") + ".";
const AI_MODELS = {
  haiku: { id: "claude-haiku-5-5", effort: "medium", in: 0.1, out: 0.5 },     // giá USD / 1 triệu token
  sonnet: { id: "claude-sonnet-5-6", effort: "low", in: 2, out: 10 }
};
const AI_SYSTEM = [
  "Bạn là người phân tích kỹ thuật cho một bot giao dịch GIẢ (paper), không đặt lệnh thật.",
  "Bạn nhận dữ liệu JSON: các nến đã đóng [mở, cao, thấp, đóng, khối lượng] từ cũ đến mới, giá hiện tại, ATR, xu hướng khung lớn hơn, và 23 chỉ báo gồm phiếu hiện tại (1 tăng, -1 giảm, 0 đứng ngoài), giá trị gần nhất và thành tích thử trên quá khứ của từng cái.",
  "Hãy tự đọc biểu đồ: cấu trúc đỉnh đáy, vùng hỗ trợ và kháng cự, động lượng, khối lượng, đang có xu hướng hay đi ngang.",
  "Sau đó chọn 2 đến 6 chỉ báo hợp nhất với trạng thái thị trường lúc này, tránh chọn nhiều cái trùng ý nghĩa. Thành tích quá khứ là mẫu nhỏ, đừng tin tuyệt đối.",
  "Kết luận LONG, SHORT hoặc CHO. Chọn CHO khi tín hiệu mâu thuẫn, giá sát vùng cản, hoặc lợi nhuận kỳ vọng không đủ bù phí. Trước khi chốt, hãy tự phản biện kết luận của mình.",
  "Nếu LONG thì sl < entry < tp. Nếu SHORT thì tp < entry < sl. Entry cách giá hiện tại không quá 1 ATR. SL đặt sau cấu trúc giá và cách entry ít nhất 1 ATR. TP tối thiểu 1.5 lần khoảng cách SL. Nếu CHO thì entry, sl, tp đều bằng 0.",
  "Không bịa tin tức hay dữ liệu không có. Viết reason và risk bằng tiếng Việt dễ hiểu, mỗi mục tối đa 3 câu ngắn. risk là điều có thể làm kết luận này sai."
].join("\n");
const AI_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    verdict: { type: "string", enum: ["LONG", "SHORT", "CHO"] },
    confidence: { type: "string", enum: ["thap", "vua", "cao"] },
    indicators: { type: "array", items: { type: "string", enum: AI_IDS } },
    entry: { type: "number" },
    sl: { type: "number" },
    tp: { type: "number" },
    reason: { type: "string" },
    risk: { type: "string" }
  },
  required: ["verdict", "confidence", "indicators", "entry", "sl", "tp", "reason", "risk"]
};
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
function aiError(status, out) {
  const type = out?.error?.type || "", msg = out?.error?.message || "";
  if (status === 401) return "Khoá AI sai hoặc đã hết hạn. Tạo khoá mới rồi cập nhật secret ANTHROPIC_KEY.";
  if (type === "billing_error" || /credit balance/i.test(msg)) return "Tài khoản API chưa có tiền hoặc đã hết. Nạp tại platform.claude.com/spending/billing.";
  if (status === 429) return "Gọi AI quá nhanh hoặc chạm giới hạn chi tiêu. Thử lại sau.";
  if (status >= 500) return "Máy chủ AI đang bận. Thử lại sau.";
  return "Lỗi AI " + status + ": " + msg.slice(0, 200);
}
// Đọc chữ trả lời: mỗi mô hình Cloudflare trả về một kiểu khác nhau
function textOf(out) {
  if (!out) return "";
  if (typeof out === "string") return out;
  if (out.response) return typeof out.response === "string" ? out.response : JSON.stringify(out.response);
  if (out.choices) return out.choices[0]?.message?.content || out.choices[0]?.text || "";
  if (out.output_text) return out.output_text;
  return (out.output || []).filter(o => o.type === "message").flatMap(o => o.content || []).map(c => c.text || "").join("");
}
// Kiểm tra câu trả lời trước khi đưa về điện thoại
function parseAnswer(text) {
  let j;
  try { j = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)); } catch { return null; }
  const verdict = String(j?.verdict || "").trim().toUpperCase().replace("CHỜ", "CHO");
  if (!["LONG", "SHORT", "CHO"].includes(verdict)) return null;
  const num = v => Number.isFinite(Number(v)) ? Number(v) : 0;
  return {
    verdict, confidence: ["thap", "vua", "cao"].includes(j.confidence) ? j.confidence : "thap",
    indicators: (Array.isArray(j.indicators) ? j.indicators : []).filter(x => AI_IDS.includes(x)).slice(0, 8),
    entry: num(j.entry), sl: num(j.sl), tp: num(j.tp),
    reason: String(j.reason || "").slice(0, 600), risk: String(j.risk || "").slice(0, 600)
  };
}
async function freeAI(env, data) {
  let error = "AI miễn phí trả lời sai định dạng. Thử lại.", answered = "";
  const system = AI_SYSTEM + "\n" + AI_FORMAT;
  const chat = { messages: [{ role: "system", content: system }, { role: "user", content: data }], max_tokens: 4000 };
  // tài liệu Cloudflare ghi 2 kiểu gọi cho gpt-oss: messages, hoặc instructions + input. Thử cả hai rồi mới sang model dự phòng
  const tries = [[AI_FREE[0], chat], [AI_FREE[0], { instructions: system, input: data }], [AI_FREE[1], chat]];
  for (const [model, input] of tries) {
    if (model === answered) continue;          // model đã trả lời rồi (nhưng hỏng) thì không tốn thêm lượt cho nó
    try {
      const out = await env.AI.run(model, input);
      answered = model;
      const answer = parseAnswer(textOf(out));
      if (answer) return { ...answer, model: model.split("/").pop(), free: true, usd: 0 };
    } catch (e) {
      const msg = String(e?.message || e);
      if (/neurons|4006/i.test(msg)) return { error: "Đã hết lượt AI miễn phí hôm nay của Cloudflare. Có lượt mới từ 7:00 sáng giờ Việt Nam (9:00 giờ Hàn)." };
      error = "Lỗi AI miễn phí: " + msg.slice(0, 200);
    }
  }
  return { error };
}
async function claudeAI(env, data) {
  const model = AI_MODELS[env.AI_MODEL] || AI_MODELS.haiku;
  let res, out;
  try {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": env.ANTHROPIC_KEY.trim(), "anthropic-version": "2026-10-21", "content-type": "application/json" },
      body: JSON.stringify({
        model: model.id,
        max_tokens: 8000,
        system: AI_SYSTEM,
        output_config: { effort: model.effort, format: { type: "json_schema", schema: AI_SCHEMA } },
        messages: [{ role: "user", content: data }]
      })
    });
    out = await res.json();
  } catch { return { error: "Không gọi được AI. Kiểm tra mạng rồi thử lại." }; }
  if (!res.ok) return { error: aiError(res.status, out) };
  if (out.stop_reason === "refusal") return { error: "AI từ chối trả lời lần này.", billed: true };
  if (out.stop_reason === "max_tokens") return { error: "Câu trả lời của AI bị cắt giữa chừng. Thử lại.", billed: true };
  const answer = parseAnswer((out.content || []).filter(b => b.type === "text").map(b => b.text).join(""));
  if (!answer) return { error: "AI trả lời sai định dạng. Thử lại.", billed: true };
  const u = out.usage || {};
  return { ...answer, model: model.id, usd: ((u.input_tokens || 0) * model.in + (u.output_tokens || 0) * model.out) / 1e6 };
}
async function askAI(req, env) {
  const claude = !!(env.ANTHROPIC_KEY || "").trim();
  if (!claude && !env.AI) return json({ error: "AI miễn phí chưa được bật trên máy chủ (thiếu [ai] trong wrangler.toml)." }, 400);
  let body;
  try { body = JSON.parse(await req.text()); } catch { return json({ error: "Dữ liệu gửi lên bị lỗi." }, 400); }
  const data = body && body.data ? JSON.stringify(body.data) : "";
  if (!data || data.length > 30000) return json({ error: "Dữ liệu gửi AI không hợp lệ." }, 400);

  // Giới hạn số lần gọi mỗi ngày (UTC)
  const set = parseInt(env.AI_LIMIT ?? "", 10), limit = set >= 0 ? set : 30;
  const counter = "ai:" + new Date().toISOString().slice(0, 10);
  const used = Number(await env.KV.get(counter)) || 0;
  if (used >= limit) return json({ error: "Đã hết " + limit + " lượt hỏi AI hôm nay. Có lượt mới từ 7:00 sáng giờ Việt Nam (9:00 giờ Hàn).", capped: true }, 429);
  const count = n => env.KV.put(counter, String(n), { expirationTtl: 172800 });
  await count(used + 1);

  const result = claude ? await claudeAI(env, data) : await freeAI(env, data);
  if (result.error) {
    if (!result.billed) await count(used);      // lỗi mà không mất tiền thì không tính lượt
    return json({ error: result.error }, 502);
  }
  return json({ ...result, used: used + 1, limit });
}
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
    if (path === "/ai" && req.method === "POST") {
      if (req.headers.get("origin") !== new URL(req.url).origin) return new Response("Từ chối", { status: 403 });
      return askAI(req, env);
    }
    const js = path === "/app.js";
    return new Response(js ? APP : PAGE, {
      headers: { "content-type": (js ? "text/javascript" : "text/html") + "; charset=utf-8", "cache-control": "no-store" }
    });
  }
};
