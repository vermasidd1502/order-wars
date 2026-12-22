/* The live chart on the One screen: every trade of the day as the clock runs, with the icebergs, hidden orders, sweeps, vanishing walls and absorption drawn where they happened.
   Nothing after the clock is ever drawn, and a pattern appears only once it could be known.
   Data: data/tape_<day>.js (QQQ) and data/tapenq_<day>.js (NQ), written by tape.py. one.js gives it the day, the clock and the words.
   The controls follow Atlas's own chart (zoom at the pointer, drag with a glide, stretch the price axis, magnet crosshair, price tags, theatre and fullscreen); the drawing is ours, because single trades need a time axis in milliseconds.
   Uses fit, txt, C, load, sgn (game.js), KC (close.js). */
const CHART=(()=>{'use strict';
const SECS=23400,DARK='#12181b',WINS=[[30,'30 s'],[120,'2 min'],[600,'10 min'],[3600,'1 hour'],[SECS,'Day']],STEPS=[1,5,15,30,60,300,900],NOTE={ice:'Iceberg',hidden:'Hidden',sweep:'Sweep',ghost:'Wall gone',absorb:'Absorbed'};
const MK={QQQ:{file:'tape',v:'OWTICKS',tick:100,dp:2,unit:'shares',r:z=>Math.min(12,1.2+Math.sqrt(z)/8.5),min:8},NQ:{file:'tapenq',v:'OWTICKSNQ',tick:1,dp:2,unit:'contracts',r:z=>Math.min(12,1.1+Math.sqrt(z)*1.15),min:12}};
const LAY=[['ba','Bid and ask','#8fa3a8'],['ice','Icebergs',KC.ice],['hidden','Large hidden orders',KC.hidden],['sweep','Sweeps',KC.sweep],['ghost','Vanishing walls',KC.ghost],['absorb','Absorption',KC.absorb],['vwap','VWAP','#eef3ef'],['lev','Day open, high, low','#a3b3b5'],['spr','Spread','#fb923c'],['prof','Volume by price','#6f858d']];
const n0=v=>Math.round(v).toLocaleString('en-US'),clk=(s,ms)=>{const t=34200+Math.max(0,s),h=Math.floor(t/3600),q=Math.floor(t%60*1000+1e-6);return`${(h+11)%12+1}:${String(Math.floor(t/60)%60).padStart(2,'0')}:${String(Math.floor(q/1000)).padStart(2,'0')}${ms?'.'+String(q%1000).padStart(3,'0'):''}`};
const calm=matchMedia('(prefers-reduced-motion: reduce)');
let day=null,where=null,words=()=>'',next=()=>'',jump=()=>{},sym='QQQ',mode='ticks',W=120,on=new Set(['ba','ice','hidden','sweep','ghost','absorb','vwap','lev','spr','prof']),D=null,tok=0,msg='',I=0,at=0,playing=false,speed=1,shown=0,end=null,rng=null,dirty=true,hov=null,drag=null,V=null,marks=[],PF=null,DL=null,seen=true,hasNQ=true,yz=1,kin=0,big=false;
const cache=new Map();
// ---- reading a file
function ints(b){const s=atob(b);let i=0;return()=>{let v=0,m=1,c;do{c=s.charCodeAt(i++);v+=(c&127)*m;m*=128}while(c&128);return v}}
const zig=v=>v%2?-(v+1)/2:v/2;
function decode(o){const n=o.t.n,T=new Float64Array(n),P=new Int32Array(n),Z=new Int32Array(n),K=new Uint8Array(n);let f=ints(o.t.b),t=0,p=o.t.p0;
 const hi=new Int32Array(SECS),lo=new Int32Array(SECS),op=new Int32Array(SECS),cl=new Int32Array(SECS),vb=new Float64Array(SECS),vs=new Float64Array(SECS),vh=new Float64Array(SECS),pv=new Float64Array(SECS+1),vv=new Float64Array(SECS+1),st=new Int32Array(SECS+1);let s0=-1;
 for(let i=0;i<n;i++){t+=f();p+=zig(f());const x=f(),k=x%4,z=(x-k)/4;T[i]=t/1000;P[i]=p;Z[i]=z;K[i]=k;const s=Math.min(SECS-1,Math.floor(t/1000));while(s0<s)st[++s0]=i;
  if(!cl[s]){op[s]=hi[s]=lo[s]=p}else{if(p>hi[s])hi[s]=p;if(p<lo[s])lo[s]=p}cl[s]=p;(k===0?vb:k===1?vs:vh)[s]+=z;pv[s+1]+=p*z;vv[s+1]+=z}
 while(s0<SECS)st[++s0]=n;for(let s=1;s<=SECS;s++){pv[s]+=pv[s-1];vv[s]+=vv[s-1]}
 const m=o.q.n,QT=new Float64Array(m),QB=new Int32Array(m),QA=new Int32Array(m);f=ints(o.q.b);t=0;p=o.q.b0;for(let i=0;i<m;i++){t+=f();p+=zig(f());QT[i]=t*o.q.step/1000;QB[i]=p;QA[i]=p+f()}
 // when each pattern starts, and when it could first be known
 const ev=o.ev.map(e=>{const a=e[0]/1e9,l=e[6]/1e9,fwd=e[1]==='hidden'||e[1]==='sweep';return{e,a:fwd?a:a-l,k:fwd?a+l:a,p:e[3]/o.unit,kind:e[1],far:e[7]==='NQ'&&o.sym!=='NQ'}}).sort((a,b)=>a.k-b.k);
 return{u:o.unit,n,T,P,Z,K,hi,lo,op,cl,vb,vs,vh,pv,vv,st,QT,QB,QA,ev}}
const upto=(a,v)=>{let l=0,h=a.length;while(l<h){const m=l+h>>1;if(a[m]<=v)l=m+1;else h=m}return l};                       // how many entries are at or before v
async function open(){const k=++tok,M=MK[sym],key=sym+day;D=null;rng=null;PF=null;msg='Loading the trades…';dirty=true;if(!day)return;
 if(!cache.has(key)){let o=null;try{await load(where(day,M.file));const w=window[M.v]||{};for(const x in w){o=w[x];delete w[x]}}catch(e){}if(k!==tok)return;
  if(!o){msg=sym==='NQ'?'No futures trades for this day.':'No trade file for this day yet. Run: python3 tape.py '+day;dirty=true;return}
  cache.set(key,decode(o));if(cache.size>3)cache.delete(cache.keys().next().value)}
 if(k!==tok)return;D=cache.get(key);msg='';dirty=true}
// ---- the clock: the arenas report whole seconds; in between, run on smoothly
function now(){if(!playing)return shown=Math.min(SECS,I+1);const e=I+Math.min(Math.max(1,speed*.25),speed*(performance.now()-at)/1000);shown=e<shown&&shown-e<Math.max(2,speed*.6)?shown:e;return Math.min(SECS,shown)}
function view(t){if(end!=null){const b=Math.min(end,Math.max(W,t+W*.1));end=b;return[Math.max(0,b-W),Math.max(0,b-W)+W]}const a=Math.max(0,Math.min(SECS-W,t-W*.9));return[a,a+W]}
// open, high, low, close, bought, sold, hidden between two times, never past t
function agg(a,b,t){b=Math.min(b,t);let o=0,h=-1e12,l=1e12,c=0,vb=0,vs=0,vh=0;const add=(op,hi,lo,cl)=>{if(!o)o=op;if(hi>h)h=hi;if(lo<l)l=lo;c=cl};const full=Math.floor(b);
 for(let s=Math.floor(a);s<full;s++)if(D.cl[s]){add(D.op[s],D.hi[s],D.lo[s],D.cl[s]);vb+=D.vb[s];vs+=D.vs[s];vh+=D.vh[s]}
 if(b>full&&full<SECS)for(let i=D.st[Math.max(full,Math.floor(a))];i<D.n&&D.T[i]<=b;i++){const p=D.P[i],z=D.Z[i];add(p,p,p,p);if(D.K[i]===0)vb+=z;else if(D.K[i]===1)vs+=z;else vh+=z}
 return o?{o,h,l,c,vb,vs,vh}:null}
const nice=(x,b)=>{for(let m=b;;m*=10)for(const k of[1,2,5])if(m*k>=x)return m*k};
function profile(a,t,bin){const m=new Map();for(let i=D.st[Math.min(SECS,Math.floor(a))];i<D.n&&D.T[i]<=t;i++){if(D.T[i]<a)continue;const k=Math.floor(D.P[i]/bin+1e-9);let r=m.get(k);if(!r)m.set(k,r=[0,0,0]);r[D.K[i]===0?0:D.K[i]===1?1:2]+=D.Z[i]}return m}
// ---- drawing
function draw(){const c=$('ochart');if(!c||!c.clientWidth)return;const nar=c.clientWidth<720,[g,w,h]=fit(c,big?Math.max(260,innerHeight-c.getBoundingClientRect().top-$('cfoot').offsetHeight-22):(nar?320:400)+(on.has('spr')?nar?46:58:0)),M=MK[sym],prof=on.has('prof')&&!nar,AX=nar?66:104,PW=prof?120:0,L=2,R=AX+PW,pw=w-L-R,T=8,VH=nar?40:54,SH=on.has('spr')?nar?38:50:0,PH=h-T-VH-34-(SH?SH+8:0),SY=T+PH+16+VH,VY=T+PH+8,t=now(),[a,b]=view(t),X=s=>L+(s-a)/W*pw;marks=[];
 g.fillStyle=C.bg;g.fillRect(L,T,pw,PH);g.fillRect(L,VY,pw,VH);
 if(!D){V=null;txt(g,msg,L+pw/2,T+PH/2,C.sub,14,'center');return}
 const cut=Math.min(b,t),step=mode==='candles'?STEPS.find(s=>W/s<=130):null,i0=D.st[Math.floor(a)],i1=upto(D.T,cut);
 // price range on screen
 let lo=1e12,hi=-1e12;const r=agg(a,b,t);if(r){lo=r.l;hi=r.h}const q0=Math.max(0,upto(D.QT,a)-1),q1=upto(D.QT,cut);if(W<=600&&!step&&on.has('ba')||!r)for(let i=q0;i<q1;i++){if(D.QB[i]<lo)lo=D.QB[i];if(D.QA[i]>hi)hi=D.QA[i]}
 if(hi<lo){txt(g,'The first trade is about to arrive.',L+pw/2,T+PH/2,C.sub,14,'center');V=null;return}
 const pad=Math.max((hi-lo)*.09,(M.min*M.tick-(hi-lo))/2,M.tick);lo-=pad;hi+=pad;const key=sym+W+mode;
 if(!rng||rng.k!==key||calm.matches||end!=null||lo>rng.hi||hi<rng.lo)rng={k:key,lo,hi};else{const f=(x,y)=>x+(y-x)*.18;rng.lo=lo<rng.lo?f(rng.lo,lo-pad*.1):f(rng.lo,lo);rng.hi=f(rng.hi,hi);if(Math.abs(rng.lo-lo)+Math.abs(rng.hi-hi)>pad*.02)dirty=true}
 lo=rng.lo;hi=rng.hi;if(yz!==1){const m=(lo+hi)/2,q=(hi-lo)/2/yz;lo=m-q;hi=m+q}const Y=p=>T+PH*(1-(p-lo)/(hi-lo)),U=p=>(p*D.u).toFixed(M.dp);
 // grid, price axis, time axis
 const axis=[],gs=nice((hi-lo)/6,M.tick);g.lineWidth=1;for(let p=Math.ceil(lo/gs)*gs;p<=hi;p+=gs){const y=Math.round(Y(p))+.5;g.strokeStyle='#263238';g.beginPath();g.moveTo(L,y);g.lineTo(L+pw,y);g.stroke();if(y>T+6&&y<T+PH-2)axis.push([y,U(p)])}
 const ts=[1,5,10,15,30,60,120,300,600,900,1800,3600].find(s=>W/s<=(nar?4:8))||3600;for(let s=Math.ceil(a/ts)*ts;s<=b;s+=ts){const x=X(s);g.strokeStyle='#263238';g.beginPath();g.moveTo(Math.round(x)+.5,T);g.lineTo(Math.round(x)+.5,T+PH);g.stroke();if(x>28&&x<L+pw-24)txt(g,ts<60?clk(s):clk(s).slice(0,-3),x,h-6,C.sub,12,'center')}
 g.save();g.beginPath();g.rect(L,T,pw,PH);g.clip();
 // best bid and ask
 if(on.has('ba')&&!step&&W<=600&&q1>q0){const line=(A,col)=>{g.strokeStyle=col;g.beginPath();let y=Y(A[q0]);g.moveTo(X(Math.max(a,D.QT[q0])),y);for(let i=q0+1;i<q1;i++){const x=X(D.QT[i]);g.lineTo(x,y);y=Y(A[i]);g.lineTo(x,y)}g.lineTo(X(cut),y);g.stroke()};
  g.fillStyle='rgba(143,163,168,.10)';g.beginPath();let y=Y(D.QA[q0]);g.moveTo(X(Math.max(a,D.QT[q0])),y);for(let i=q0+1;i<q1;i++){const x=X(D.QT[i]);g.lineTo(x,y);y=Y(D.QA[i]);g.lineTo(x,y)}g.lineTo(X(cut),y);y=Y(D.QB[q1-1]);g.lineTo(X(cut),y);for(let i=q1-1;i>q0;i--){const x=X(D.QT[i]);g.lineTo(x,y);y=Y(D.QB[i-1]);g.lineTo(x,y)}g.lineTo(X(Math.max(a,D.QT[q0])),y);g.fill();
  g.lineWidth=1.2;g.globalAlpha=.75;line(D.QB,C.buy);line(D.QA,C.sell);g.globalAlpha=1}
 // average price paid since the open
 if(on.has('vwap')){g.strokeStyle='rgba(238,243,239,.6)';g.setLineDash([6,5]);g.lineWidth=1.4;g.beginPath();let k=0;const z=Math.max(1,Math.floor(W/pw));for(let s=Math.max(1,Math.floor(a));s<=cut;s+=z)if(D.vv[s])g[k++?'lineTo':'moveTo'](X(s),Y(D.pv[s]/D.vv[s]));g.stroke();g.setLineDash([])}
 // the day's open, high and low so far, as Atlas tags its levels
 const tags=[];if(on.has('lev')){const s1=Math.floor(t);let H=0,Q=1e12,O=0;if(!DL||DL.d!==D||DL.s>s1)DL={d:D,s:0,H:0,Q:1e12,O:0};for(;DL.s<s1;DL.s++)if(D.cl[DL.s]){if(!DL.O)DL.O=D.op[DL.s];if(D.hi[DL.s]>DL.H)DL.H=D.hi[DL.s];if(D.lo[DL.s]<DL.Q)DL.Q=D.lo[DL.s]}({H,Q,O}=DL);if(O)for(const[n,p]of[['High',H],['Open',O],['Low',Q]]){tags.push([n,p]);const y=Y(p);if(y>T&&y<T+PH){g.strokeStyle='rgba(163,179,181,.45)';g.lineWidth=1;g.setLineDash([8,6]);g.beginPath();g.moveTo(L,y);g.lineTo(L+pw,y);g.stroke();g.setLineDash([])}}}
 // the price: candles, or every trade
 if(step){const cw=step/W*pw,bw=Math.max(1,Math.min(16,cw*.68));for(let s=Math.floor(a/step)*step;s<cut;s+=step){const k=agg(s,s+step,t);if(!k)continue;const x=X(s+step/2),up=k.c>=k.o,y0=Y(Math.max(k.o,k.c)),y1=Y(Math.min(k.o,k.c));g.fillStyle=up?C.buy:C.sell;g.fillRect(x-.6,Y(k.h),1.2,Y(k.l)-Y(k.h));g.fillRect(x-bw/2,y0,bw,Math.max(1.5,y1-y0))}}
 else{const N=i1-i0,COL=[C.buy,C.sell,'#c3ccd0','#8fa3a8'];let least=0;
  if(N>5000){g.strokeStyle='#9fb0b4';g.lineWidth=1.3;g.beginPath();let k=0;const z=Math.max(1,W/pw);for(let s=Math.floor(a);s<cut;s+=z){const e=Math.min(cut,s+z);let H=-1e12,Q=1e12,c=0;for(let j=Math.floor(s);j<Math.max(Math.floor(s)+1,Math.floor(e))&&j<cut;j++)if(D.cl[j]&&j+1<=t){if(D.hi[j]>H)H=D.hi[j];if(D.lo[j]<Q)Q=D.lo[j];c=D.cl[j]}if(c){const x=X(s);if(!k++)g.moveTo(x,Y(c));else{g.lineTo(x,Y(H));g.lineTo(x,Y(Q));g.lineTo(x,Y(c))}}}g.stroke();
   const smp=[],sk=Math.ceil(N/4000);for(let i=i0;i<i1;i+=sk)smp.push(D.Z[i]);smp.sort((x,y)=>x-y);least=Math.max(smp[Math.floor(smp.length*(1-Math.min(1,1500/N)))]||0,1)+1}
  V={least};for(let i=i0;i<i1;i++){const z=D.Z[i];if(z<least||D.T[i]<a)continue;const x=X(D.T[i]),y=Y(D.P[i]),k=D.K[i],q=M.r(z);g.globalAlpha=q>5?.62:.85;g.fillStyle=COL[k];if(k===2){g.save();g.translate(x,y);g.rotate(Math.PI/4);g.fillRect(-q*.8,-q*.8,q*1.6,q*1.6);g.restore()}else{g.beginPath();g.arc(x,y,q,0,7);g.fill()}
   const old=t-D.T[i];if(!calm.matches&&playing&&old<.6*Math.max(1,speed)&&q>2.6){g.globalAlpha=.7*(1-old/(.6*Math.max(1,speed)));g.strokeStyle=COL[k];g.lineWidth=1.5;g.beginPath();g.arc(x,y,q+10*old/Math.max(1,speed),0,7);g.stroke()}}g.globalAlpha=1}
 // the patterns
 const tot={},vis=[];for(const v of D.ev){if(v.k>cut)break;if(v.k<a||!NOTE[v.kind])continue;tot[v.kind]=(tot[v.kind]||0)+1;if(on.has(v.kind))vis.push(v)}
 const cap={ice:40,hidden:25,sweep:25,ghost:20,absorb:12},by={};for(const v of vis)(by[v.kind]=by[v.kind]||[]).push(v);let few=false;const boxes=[];
 for(const k of['absorb','ghost','sweep','hidden','ice']){let l=by[k]||[];if(l.length>cap[k]){few=true;l=l.slice().sort((x,y)=>y.e[4]-x.e[4]).slice(0,cap[k])}
  for(const v of l){const x1=X(v.k),y=v.far?T+11:Y(v.p),x0=Math.min(X(v.a),x1-(k==='ice'?14:k==='ghost'?10:0)),d=v.e[2];g.lineWidth=2;
   if(v.far){g.strokeStyle='rgba(109,183,255,.35)';g.setLineDash([2,4]);g.beginPath();g.moveTo(x1,T+18);g.lineTo(x1,T+PH);g.stroke();g.setLineDash([]);dia(g,x1,y,6,KC.ice)}
   else if(k==='ice'){g.lineCap='round';g.strokeStyle=DARK;g.lineWidth=9;g.beginPath();g.moveTo(x0,y);g.lineTo(x1,y);g.stroke();g.strokeStyle=KC.ice;g.lineWidth=5;g.stroke();g.lineCap='butt'}
   else if(k==='hidden')dia(g,x1,y,Math.min(11,5+Math.sqrt(v.e[4])/28),KC.hidden);
   else if(k==='sweep')tri(g,x1,y,7,d,KC.sweep);
   else if(k==='ghost'){g.strokeStyle=KC.ghost;g.setLineDash([3,2]);g.strokeRect(x0,y-4,Math.max(8,x1-x0),8);g.setLineDash([])}
   else{g.fillStyle=KC.absorb;g.globalAlpha=.3;g.fillRect(x0,y-5,x1-x0,10);g.globalAlpha=1;g.fillRect(x1-2,y-8,3,16)}
   marks.push({x0:v.far?x1-6:x0,x1,y,v});
   if((k==='ice'||k==='hidden')&&W<=3600)boxes.push({v,x:x1,y,d})}}
 boxes.sort((p,q)=>(q.v.kind==='ice')-(p.v.kind==='ice')||q.v.e[4]-p.v.e[4]);const put=[];for(const o of boxes.slice(0,14)){const s=`${o.v.far?'NQ iceberg':NOTE[o.v.kind]} ${n0(o.v.e[4])}`;g.font=`600 12px ${FONT}`;const tw=g.measureText(s).width+10,below=o.v.far||o.d>0;let x=Math.max(L+2,Math.min(L+pw-tw-2,o.v.far?o.x+9:o.x-tw/2)),y=o.v.far?o.y-8:o.y+(below?9:-25);y=Math.max(T+2,Math.min(T+PH-18,y));if(put.some(z=>x<z[0]+z[2]&&z[0]<x+tw&&y<z[1]+17&&z[1]<y+17))continue;put.push([x,y,tw]);g.fillStyle='rgba(18,24,27,.86)';g.fillRect(x,y,tw,16);txt(g,s,x+5,y+12,C.ink,12,'left',600)}
 // the clock line and the last price
 const last=i1?D.P[i1-1]:null;g.strokeStyle='rgba(238,243,239,.5)';g.lineWidth=1;if(t<=b){g.beginPath();g.moveTo(X(t),T);g.lineTo(X(t),T+PH);g.stroke()}
 if(last!=null&&Y(last)>T&&Y(last)<T+PH){g.setLineDash([2,3]);g.beginPath();g.moveTo(L,Y(last));g.lineTo(L+pw,Y(last));g.stroke();g.setLineDash([])}
 g.restore();const tag=(p,bg,ink)=>{const y=Math.max(T+9,Math.min(T+PH-9,Y(p)));g.fillStyle=bg;g.fillRect(L+pw+2,y-10,AX-4,20);txt(g,U(p),L+pw+8,y+4,ink,12,'left',650)};{const ly=last==null?-99:Math.max(T+9,Math.min(T+PH-9,Y(last))),used=[ly];for(const[n,p]of tags){const y0=Y(p),out=y0<T?'↑ ':y0>T+PH?'↓ ':'';let y=Math.max(T+8,Math.min(T+PH-8,y0));for(let k=0;k<4&&used.some(u=>Math.abs(u-y)<17);k++)y=used.reduce((z,u)=>Math.abs(u-z)<17?(out==='↓ '||(y0<u&&u-18>T+7)?u-18:u+18):z,y);if(y<T+4||y>T+PH-4||used.some(u=>Math.abs(u-y)<15))continue;used.push(y);g.fillStyle='#2b363b';g.fillRect(L+pw+2,y-8,AX-4,16);txt(g,nar?out+n:`${out}${n} ${U(p)}`,L+pw+8,y+4,C.ink,12)}for(const[y,s]of axis)if(!used.some(u=>Math.abs(u-y)<16))txt(g,s,L+pw+8,y+4,C.sub,12)}
 if(last!=null)tag(last,C.ink,'#141b1e');
 // shares traded over time: bought, sold, hidden
 const vb=step||STEPS.concat([.25,.5]).sort((x,y)=>x-y).find(s=>s/W*pw>=5),B=[];let mx=1;for(let s=Math.floor(a/vb)*vb;s<cut;s+=vb){const k=vb<1?bit(s,s+vb,cut):agg(s,s+vb,t);if(k){B.push([s,k]);mx=Math.max(mx,k.vb+k.vs+k.vh)}}
 g.save();g.beginPath();g.rect(L,VY,pw,VH);g.clip();for(const[s,k]of B){let y=VY+VH;const x=X(s),bw=Math.max(1,vb/W*pw-1);for(const[z,col]of[[k.vb,C.buy],[k.vs,C.sell],[k.vh,'#c3ccd0']]){const q=z/mx*(VH-4);g.fillStyle=col;g.globalAlpha=.8;g.fillRect(x,y-q,bw,q);y-=q}}g.globalAlpha=1;g.restore();
 txt(g,n0(mx),L+pw+8,VY+11,C.sub,12);if(!nar)txt(g,M.unit,L+pw+8,VY+25,C.sub,12);
 // the spread: the line is its average, the faint part its widest, and the dashes its usual width over the last five minutes
 if(SH&&q1>q0){g.fillStyle=C.bg;g.fillRect(L,SY,pw,SH);const u=wide(cut),z=Math.max(W/pw*2,.05),B2=[];let i=q0,cur=D.QA[q0]-D.QB[q0],mw=2*u;for(let s=a;s<cut;s+=z){const e=Math.min(cut,s+z);let l=s,sum=0,m=cur;while(i<q1&&D.QT[i]<=e){if(D.QT[i]>l){sum+=cur*(D.QT[i]-l);l=D.QT[i]}cur=D.QA[i]-D.QB[i];if(cur>m)m=cur;i++}sum+=cur*(e-l);const v=sum/Math.max(1e-9,e-s);B2.push([s,v,m]);if(W<=600?m>mw:v*1.6>mw)mw=W<=600?m:v*1.6}
  const S=v=>SY+SH-(SH-5)*Math.min(1,v/mw);g.save();g.beginPath();g.rect(L,SY,pw,SH);g.clip();g.fillStyle='rgba(251,146,60,.25)';for(const[s,,m]of B2)g.fillRect(X(s),S(m),z/W*pw+.5,SY+SH-S(m));g.strokeStyle='#fb923c';g.lineWidth=1.6;g.beginPath();B2.forEach(([s,v],k)=>{if(!k)g.moveTo(X(s),S(v));g.lineTo(X(s),S(v));g.lineTo(X(Math.min(cut,s+z)),S(v))});g.stroke();g.strokeStyle='rgba(238,243,239,.7)';g.lineWidth=1;g.setLineDash([5,4]);g.beginPath();g.moveTo(L,S(u));g.lineTo(L+pw,S(u));g.stroke();g.restore();
  const f=v=>sym==='QQQ'?'$'+(v*D.u).toFixed(2):(v*D.u).toFixed(2)+' pts',cw=B2.length?D.QA[q1-1]-D.QB[q1-1]:0;txt(g,(nar?'':'Spread ')+f(cw),L+pw+8,SY+12,C.ink,12,'left',600);if(!nar){txt(g,(cw/u).toFixed(1)+'× usual',L+pw+8,SY+27,C.sub,12);txt(g,'usual '+f(u),L+pw+8,SY+42,C.sub,12)}}
 // volume by price for the time on screen
 if(prof){const bin=nice((hi-lo)*6/PH,M.tick),k=[sym,W,bin,end==null?'':Math.round(a*4)].join(),z=performance.now();if(!PF||PF.k!==k||z-PF.z>400&&PF.t!==t||z-PF.z>400&&PF.a!==a)PF={k,z,t,a,m:profile(a,cut,bin)};
  let m=1;for(const v of PF.m.values())m=Math.max(m,v[0]+v[1]+v[2]);const x0=L+pw+AX+4,bw=PW-10,bh=Math.max(2,Math.min(16,bin/(hi-lo)*PH-1));g.save();g.beginPath();g.rect(x0,T,PW,PH);g.clip();for(const[i,v]of PF.m){let x=x0;const y=Y((i+.5)*bin-M.tick/2)-bh/2;for(const[q,col]of[[v[0],C.buy],[v[1],C.sell],[v[2],'#c3ccd0']]){const s=q/m*bw;g.fillStyle=col;g.globalAlpha=.75;g.fillRect(x,y,s,bh);x+=s}}g.globalAlpha=1;g.restore();txt(g,'by price',x0,VY+11,C.sub,12);txt(g,'most '+n0(m),x0,VY+25,C.sub,12);V=Object.assign(V||{},{bin,x0})}
 V=Object.assign(V||{},{a,b,t,L,pw,T,PH,VY,VH,w,h,lo,hi,step,X,Y,U,i0,i1,last,cut,least:step?0:(V||{}).least||0});
 // crosshair; on candles it snaps to the nearest open, high, low or close
 if(hov&&step&&hov.x<=L+pw&&hov.y<T+PH&&hov.y>T){const s=Math.floor((a+(hov.x-L)/pw*W)/step)*step,k=agg(s,s+step,t);if(k){const p=[k.o,k.h,k.l,k.c].reduce((x,z)=>Math.abs(Y(z)-hov.y)<Math.abs(Y(x)-hov.y)?z:x);if(Math.abs(Y(p)-hov.y)<14)hov={...hov,sx:X(s+step/2),sy:Y(p)}}}
 if(hov&&hov.x<=L+pw&&hov.y<h-20){g.strokeStyle='rgba(238,243,239,.45)';g.setLineDash([3,3]);g.lineWidth=1;g.beginPath();const hx=hov.sx??hov.x,hy=hov.sy??hov.y;g.moveTo(hx,T);g.lineTo(hx,SH?SY+SH:VY+VH);if(hov.y<T+PH){g.moveTo(L,hy);g.lineTo(L+pw,hy)}g.stroke();g.setLineDash([]);if(hov.y<T+PH&&hov.y>T)tag(lo+(1-(hy-T)/PH)*(hi-lo),'#33424a',C.ink);const s=a+(hov.x-L)/pw*W,x=Math.max(34,Math.min(L+pw-34,hov.x));g.fillStyle='#33424a';g.fillRect(x-34,h-18,68,17);txt(g,clk(s),x,h-5,C.ink,12,'center')}
 tell(tot,few)}
let WD=null;                                                                                                              // usual spread: the middle value of the five minutes before t, looked at every 50 ms
function wide(t){const k=Math.floor(t/2);if(WD&&WD.d===D&&WD.k===k)return WD.v;const m=new Map();let i=Math.max(0,upto(D.QT,Math.max(0,t-300))-1),n=0;const e=upto(D.QT,t);for(;i<e;i++){const w=D.QA[i]-D.QB[i],z=(i+1<e?D.QT[i+1]:t)-Math.max(D.QT[i],t-300);m.set(w,(m.get(w)||0)+z);n+=z}let c=0,v=MK[sym].tick;for(const[w,z]of[...m].sort((x,y)=>x[0]-y[0])){c+=z;if(c>=n/2){v=w;break}}WD={d:D,k,v};return v}
function bit(a,b,t){b=Math.min(b,t);let vb=0,vs=0,vh=0,i=D.st[Math.max(0,Math.floor(a))];for(;i<D.n&&D.T[i]<=b;i++){if(D.T[i]<a||D.T[i]>=a+(b-a)&&b<t)continue;const z=D.Z[i];if(D.K[i]===0)vb+=z;else if(D.K[i]===1)vs+=z;else vh+=z}return vb+vs+vh?{vb,vs,vh}:null}
function dia(g,x,y,r,col){g.beginPath();g.moveTo(x,y-r);g.lineTo(x+r,y);g.lineTo(x,y+r);g.lineTo(x-r,y);g.closePath();g.fillStyle=col;g.strokeStyle=DARK;g.lineWidth=2;g.stroke();g.fill()}
function tri(g,x,y,r,d,col){const s=d>0?-1:1;g.beginPath();g.moveTo(x,y+s*r);g.lineTo(x+r,y-s*r*.8);g.lineTo(x-r,y-s*r*.8);g.closePath();g.fillStyle=col;g.strokeStyle=DARK;g.lineWidth=2;g.stroke();g.fill()}
// ---- the line above the chart
const WHO=['a buyer took the ask','a seller hit the bid','against a hidden order','side not given'];
function near(){if(!hov||!V)return null;let best=null,bd=13;for(const m of marks){const dx=hov.x<m.x0?m.x0-hov.x:hov.x>m.x1?hov.x-m.x1:0,d=Math.hypot(dx,hov.y-m.y);if(d<bd){bd=d;best=m}}return best}
function tell(tot,few){let s='';const M=MK[sym],u=V.U;if(hov&&hov.x<=V.L+V.pw){const m=near(),sec=V.a+(hov.x-V.L)/V.pw*W;
  if(m){const n=next(m.v.e);s=`${clk(m.v.k,W<=120)} · ${words(m.v.e)}${n?' '+n:''}`}
  else if(sec>V.t)s='The clock has not reached this time yet.';
  else if(V.step){const q=Math.floor(sec/V.step)*V.step,k=agg(q,q+V.step,V.t);s=k?`${clk(q)} · Open ${u(k.o)} · High ${u(k.h)} · Low ${u(k.l)} · Close ${u(k.c)} · ${n0(k.vb+k.vs+k.vh)} ${M.unit}, ${Math.round(100*k.vb/Math.max(1,k.vb+k.vs))}% bought at the ask`:`${clk(q)} · no trades`}
  else{let j=-1,bd=1e9;const c=upto(D.T,sec);for(let i=Math.max(V.i0,c-1500);i<Math.min(V.i1,c+1500);i++){if(D.Z[i]<V.least)continue;const d=Math.hypot(V.X(D.T[i])-hov.x,(V.Y(D.P[i])-hov.y)*.7);if(d<bd){bd=d;j=i}}s=j>=0&&bd<40?`${clk(D.T[j],true)} · ${n0(D.Z[j])} ${D.Z[j]===1?M.unit.slice(0,-1):M.unit} at ${u2(D.P[j])}: ${WHO[D.K[j]]}`:clk(sec)}}
 else{const k=agg(V.a,V.b,V.t);if(k){const mv=1e4*(k.c/k.o-1);s=`${clk(V.cut)} · Last ${u(k.c)} · ${sgn(mv,1)} bp on this chart · High ${u(k.h)} · Low ${u(k.l)} · ${n0(k.vb+k.vs+k.vh)} ${M.unit}, ${Math.round(100*k.vb/Math.max(1,k.vb+k.vs))}% bought at the ask`}}
 const p=$('ctip');if(p.textContent!==s)p.textContent=s;
 for(const[k]of LAY){const c=$('cn-'+k);if(c){const v=sym==='NQ'&&k!=='ice'&&k!=='sweep'?'–':tot[k]?n0(tot[k]):'0';if(c.textContent!==v)c.textContent=v}}
 const f=[V.step?`Each candle is ${V.step<60?V.step+' second'+(V.step>1?'s':''):V.step/60+' minute'+(V.step>60?'s':'')}.`:V.least?`The line is every trade. Dots show only trades of ${n0(V.least)} ${M.unit} or more, because there are too many to draw.`:'Each dot is a trade; a bigger dot is a bigger trade.',V.step?'':'Green: a buyer took the ask. Red: a seller hit the bid. Pale diamond: a hidden order.',sym==='QQQ'&&hasNQ?'Marks along the top are icebergs in NQ futures.':'',few?'Only the largest patterns are drawn.':'',(W>600||V.step)&&on.has('ba')?'Bid and ask show with every trade, at 10 minutes or closer.':''].filter(Boolean).join(' ');if($('cfoot').textContent!==f)$('cfoot').textContent=f;
 const live=$('clive'),off=end==null&&yz===1,l=end==null?'Reset zoom':'Back to now';if(live.hidden!==off)live.hidden=off;if(live.textContent!==l)live.textContent=l}
const u2=p=>{const s=(p*D.u).toFixed(4);return s.endsWith('00')?s.slice(0,-2):s.replace(/0$/,'')};
// ---- controls
function zoom(n,x){const f=x==null||!V?null:V.a+(x-V.L)/V.pw*W;const o=W;W=Math.max(10,Math.min(SECS,n));if(end!=null&&f!=null&&V)end=f+W*(1-(f-V.a)/o);if(W>=SECS)end=null;press()}
function theatre(v){big=v==null?!big:v;$('ochartbox').classList.toggle('theatre',big);document.documentElement.style.overflow=big?'hidden':'';$('cth').textContent=big?'Exit':'Theatre';$('cth').setAttribute('aria-pressed',big);dirty=true}
function full(){const b=$('ochartbox');if(document.fullscreenElement){document.exitFullscreen();return}theatre(true);if(b.requestFullscreen)b.requestFullscreen().catch(()=>{})}
function press(){for(const b of $('cwin').children)b.classList.toggle('on',+b.value===W);for(const b of $('cmode').children)b.classList.toggle('on',b.value===mode);for(const b of $('csym').children){b.classList.toggle('on',b.value===sym);b.setAttribute('aria-pressed',b.value===sym)}for(const id of['cwin','cmode'])for(const b of $(id).children)b.setAttribute('aria-pressed',b.classList.contains('on'));for(const k of['hidden','ghost','absorb']){const c=$('cn-'+k);if(c){const l=c.parentNode,no=sym==='NQ';l.classList.toggle('off',no);l.firstChild.disabled=no;l.title=no?'We look for this in QQQ only':''}}dirty=true}
function build(){const mk=(id,l,f)=>{for(const[v,n]of l){const b=document.createElement('button');b.value=v;b.textContent=n;b.onclick=()=>{f(v);press()};$(id).append(b)}};
 mk('csym',[['QQQ','QQQ'],['NQ','NQ futures']],v=>{if(v!==sym){sym=v;end=null;open()}});mk('cmode',[['ticks','Every trade'],['candles','Candles']],v=>mode=v);mk('cwin',WINS,v=>zoom(+v));
 for(const[k,n,col]of LAY){const l=document.createElement('label'),i=document.createElement('input'),s=document.createElement('i');i.type='checkbox';i.checked=on.has(k);i.onchange=()=>{on[i.checked?'add':'delete'](k);dirty=true};s.style.background=col;l.append(i,s,n);if(NOTE[k]){const c=document.createElement('span');c.id='cn-'+k;l.append(c)}$('clay').append(l)}
 $('cth').onclick=()=>theatre();$('cfs').onclick=full;document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&big)theatre(false)});
 addEventListener('keydown',e=>{if(tab!=='one'||e.metaKey||e.ctrlKey||e.altKey||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)&&e.target.type!=='checkbox')return;const k=e.key.toLowerCase();if(k==='t')theatre();else if(k==='f')full();else if(k==='escape'&&big&&!document.fullscreenElement)theatre(false)});
 $('clive').onclick=()=>{end=null;yz=1;dirty=true};
 const c=$('ochart'),pos=e=>{const r=c.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
 c.onpointerdown=e=>{if(!V)return;kin=0;const p=pos(e);if(p.x>V.L+V.pw+(V.w<720?66:104))return;drag={x:p.x,y:p.y,b:V.b,z:yz,axis:p.x>V.L+V.pw,moved:false,v:0,lt:performance.now(),lx:p.x};c.setPointerCapture(e.pointerId)};
 c.onpointermove=e=>{hov=pos(e);dirty=true;if(!drag||!V)return;if(drag.axis){yz=Math.max(.2,Math.min(8,drag.z*Math.exp((drag.y-hov.y)/140)));return}const n=performance.now();drag.v=.7*drag.v+.3*(hov.x-drag.lx)/Math.max(1,n-drag.lt);drag.lx=hov.x;drag.lt=n;const dx=hov.x-drag.x;if(Math.abs(dx)>4)drag.moved=true;if(drag.moved&&W<SECS){end=Math.max(W,drag.b-dx/V.pw*W);if(end>=V.t+W*.1-1e-6)end=null}};
 c.onpointerup=e=>{const d=drag;drag=null;if(d&&d.moved&&end!=null&&Math.abs(d.v)>.25&&performance.now()-d.lt<80&&!calm.matches)kin=d.v;if(d&&!d.moved&&!d.axis&&V){const m=near(),s=m?m.v.a:V.a+(d.x-V.L)/V.pw*W;if(s<V.t){end=null;jump(Math.max(0,s-(m?2:0)))}}dirty=true};c.onpointercancel=()=>drag=null;c.ondblclick=e=>{if(V&&pos(e).x>V.L+V.pw){yz=1;dirty=true}};c.onpointerleave=()=>{hov=null;dirty=true};
 c.addEventListener('wheel',e=>{if(!V)return;if(e.ctrlKey||e.metaKey){e.preventDefault();zoom(W*Math.exp(Math.max(-60,Math.min(60,e.deltaY))*.008),pos(e).x)}else if(Math.abs(e.deltaX)>Math.abs(e.deltaY)&&W<SECS){e.preventDefault();end=Math.max(W,(end??V.b)+e.deltaX/V.pw*W);if(end>=V.t+W*.1)end=null;dirty=true}},{passive:false});
 addEventListener('resize',()=>dirty=true);if(window.IntersectionObserver)new IntersectionObserver(l=>{seen=l.at(-1).isIntersecting;dirty=true}).observe(c);
 let skip=false;const loop=()=>{requestAnimationFrame(loop);if(tab!=='one'||!seen||$('ochartbox').hidden)return;if(kin&&V){end=Math.max(W,(end??V.b)-kin*16/V.pw*W);kin*=.93;if(Math.abs(kin)<.02)kin=0;if(end>=V.t+W*.1){end=null;kin=0}dirty=true}if(!dirty){skip=!skip;if(!playing||skip)return}dirty=false;draw()};requestAnimationFrame(loop);press()}
return{init(o){({where,words,next,jump}=o);build()},
 set(d,nq){day=d;hasNQ=nq;for(const b of $('csym').children)if(b.value==='NQ'){b.disabled=!nq;b.title=nq?'':'No futures file for this day'}if(!nq&&sym==='NQ')sym='QQQ';end=null;yz=1;I=0;shown=0;playing=false;press();open()},
 clock(i,p,s){if(i!==I||p!==playing){if(Math.abs(i-I)>Math.max(3,s*1.5))shown=0;if(i!==I||!playing)at=performance.now();I=i;playing=p;dirty=true}speed=s||1},
 hide(h){$('ochartbox').hidden=h;dirty=true},view:()=>V&&!$('ochartbox').hidden?[V.a,Math.min(V.b,V.t)]:null,
 state:()=>({day,sym,mode,W,end,t:shown,trades:D&&D.n,events:D&&D.ev.length,marks:marks.length,last:V&&V.last!=null?V.U(V.last):null,msg}),
 pick(k,v){if(k==='sym'&&v!==sym&&!(v==='NQ'&&!hasNQ)){sym=v;end=null;open()}else if(k==='mode')mode=v;else if(k==='win')zoom(v);press()}}})();
