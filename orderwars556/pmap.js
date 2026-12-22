'use strict';
// Pattern Map screen: heatmaps of icebergs, hidden orders, sweeps, vanishing walls and absorption across every day.
// Data: results/patterns.js (heat.py), counts and averages only. Uses helpers from game.js, hft.js and corr.js (fit, txt, mixc, dv, sq, dname).
const PNAME={'NQ ice':'NQ iceberg-like refill','Nasdaq ice':'Nasdaq iceberg-like refill','Nasdaq hidden':'Nasdaq large hidden order','IEX ghost':'IEX vanishing wall',
 'Nasdaq absorb':'Nasdaq absorption','NQ sweep':'NQ sweep','Nasdaq sweep':'Nasdaq sweep'};
const PSIDE={ice:'the side that kept refilling',absorb:'the side that held',sweep:'the side that swept',ghost:'the side the wall was on'};
let PM=null,pmCell=null;
const pn=k=>PNAME[k]||k, pkind=k=>k.split(' ')[1], psum=a=>a.reduce((x,y)=>x+y,0), pclk=b=>{const m=570+5*b;return`${Math.floor(m/60)}:${String(m%60).padStart(2,'0')}`};

async function pmInit(){
 if(!window.PATTERNS)try{await load('results/patterns.js')}catch(e){}
 if(!window.BIGDAYS)try{await load('data/bigdays.js')}catch(e){}
 PM=window.PATTERNS;
 if(!PM){$('pnote').textContent='No pattern file yet. Run: python3 heat.py';return}
 const s=$('pkind');
 if(!s.options.length){for(const k of PM.keys)s.append(new Option(pn(k),k));if(PM.hid)s.append(new Option('Share of Nasdaq volume traded against hidden orders','HID'));s.value=PM.keys.includes('NQ ice')?'NQ ice':PM.keys[0]}
 $('pnote').textContent=`${PM.days.length} days, 9:30 to 4:00, five-minute boxes.`;pmDraw()}

function pmDraw(){if(tab!=='pmap'||!PM)return;calendar();response();follow();sizes()}

// 1. Day by time of day: when does this pattern happen?
function calendar(){
 const c=$('pcal'),k=$('pkind').value,D=PM.days,L=64,T=40,R=8,rh=Math.max(7,Math.min(13,560/D.length)),[g,w]=fit(c,T+rh*(D.length+2)+30),cw=(w-L-R)/PM.bins,H=k==='HID',rows=D.map(d=>H?PM.hid[d].map((h,b)=>PM.vol[d][b]?h/PM.vol[d][b]:0):PM.tod[k][d]);
 const fl=rows.flat().slice().sort((a,b)=>a-b),mx=H?Math.max(.01,fl[Math.floor(fl.length*.98)]):Math.max(1,fl[Math.floor(fl.length*.99)]);
 const tot=Array.from({length:PM.bins},(_,b)=>H?psum(D.map(d=>PM.hid[d][b]))/Math.max(1,psum(D.map(d=>PM.vol[d][b]))):psum(rows.map(r=>r[b]))),tmx=H?mx:Math.max(1,...tot);
 for(let b=0;b<PM.bins;b+=6)txt(g,pclk(b),L+b*cw,T-8,C.sub,11);
 txt(g,'All days',L-6,T+rh-2,C.gold,11,'right');tot.forEach((v,b)=>{g.fillStyle=sq(v/tmx);g.fillRect(L+b*cw,T,Math.max(1,cw-.5),rh-1)});
 D.forEach((d,i)=>{const y=T+(i+2)*rh;if(i===0||d.slice(4,6)!==D[i-1].slice(4,6)||i%5===0)txt(g,dname(d),L-6,y+rh-2,C.sub,10,'right');
  rows[i].forEach((v,b)=>{g.fillStyle=sq(H?v/mx:Math.sqrt(v/mx));g.fillRect(L+b*cw,y,Math.max(1,cw-.5),rh-1)})});
 if(pmCell&&pmCell.k==='cal'){g.strokeStyle=C.ink;g.lineWidth=1.5;g.strokeRect(L+pmCell.b*cw,T+(pmCell.i+2)*rh,cw,rh)}
 txt(g,H?'Brighter = a larger share of the volume in that five-minute box traded against hidden orders. Top row: all days.':'Brighter = more of this pattern in that five-minute box. Top row: all days added up.',L,T+rh*(D.length+2)+20,C.sub,12);c._g={L,T,rh,cw}}

// 2. What does the price do next?
function response(){
 const c=$('presp'),K=PM.keys,H=PM.horizons,L=210,T=34,rh=28,R=10,signed=$('pmode').value==='signed',rows=signed?K.filter(k=>PM.resp[k].some(r=>r[1])):K,[g,w]=fit(c,T+rh*rows.length+36),cw=(w-L-R)/H.length;
 H.forEach((h,j)=>txt(g,h,L+j*cw+cw/2,T-10,C.sub,12,'center'));
 const val=(k,j)=>{const r=PM.resp[k][j];if(signed)return r[1]?r[0]/r[1]:null;const b=PM.base[j];return r[3]&&b[3]?(r[2]/r[3])/(b[2]/b[3]):null};
 const mx=Math.max(.05,...rows.flatMap(k=>H.map((_,j)=>Math.abs(val(k,j)||0))));
 rows.forEach((k,i)=>{const y=T+i*rh;txt(g,pn(k),L-8,y+rh/2+4,C.ink,12,'right');
  H.forEach((_,j)=>{const v=val(k,j);g.fillStyle=v==null?C.bg:signed?dv(v/mx):dv(Math.log(v)/Math.log(Math.max(1.5,mx)));g.fillRect(L+j*cw+1,y+1,cw-2,rh-2);
   if(v!=null)txt(g,signed?(v>=0?'+':'−')+Math.abs(v).toFixed(2):'×'+v.toFixed(1),L+j*cw+cw/2,y+rh/2+4,'#10191d',12,'center',600)})});
 txt(g,signed?'QQQ price move in basis points, toward the pattern’s side (orange) or against it (blue). Average over every case.':'How big the QQQ move is after the pattern, compared with random moments (×1 = no different).',L-200,T+rows.length*rh+22,C.sub,12);
 c._g={L,T,rh,cw,rows,val,signed}}

// 3. Which pattern tends to follow which, within one second?
function follow(){
 const c=$('pfol'),K=PM.keys,L=210,T=118,s=Math.min(70,(c.clientWidth-L-90)/K.length),[g,w]=fit(c,T+s*K.length+34),lift=(a,b)=>{const[o,e]=PM.co[a][b];return e>=5?o/e:null};
 K.forEach((b,j)=>{g.save();g.translate(L+j*s+s/2,T-8);g.rotate(-.6);txt(g,pn(b),0,0,C.sub,11);g.restore()});
 K.forEach((a,i)=>{txt(g,pn(a),L-8,T+i*s+s/2+4,C.ink,12,'right');K.forEach((b,j)=>{const v=lift(a,b);g.fillStyle=v==null?C.bg:dv(Math.log(Math.max(v,.01))/Math.log(30));g.fillRect(L+j*s+1,T+i*s+1,s-2,s-2);
  if(v!=null&&s>=34)txt(g,v>=10?Math.round(v)+'×':v.toFixed(1)+'×',L+j*s+s/2,T+i*s+s/2+4,'#10191d',11,'center',600)})});
 txt(g,'Row pattern, then column pattern within 1 s: times more often than chance in the same five minutes. Empty = too few cases.',L-200,T+s*K.length+22,C.sub,12);c._g={L,T,s,lift}}

// 4. How big are they?
function sizes(){
 const c=$('psize'),K=PM.keys,L=210,T=30,rh=24,R=10,n=16,[g,w]=fit(c,T+rh*K.length+34),cw=(w-L-R)/n;
 for(let j=0;j<n;j+=2)txt(g,(2**j).toLocaleString('en-US'),L+j*cw+cw/2,T-8,C.sub,11,'center');
 K.forEach((k,i)=>{const r=PM.size[k],m=Math.max(1,...r);txt(g,pn(k),L-8,T+i*rh+rh/2+4,C.ink,12,'right');r.forEach((v,j)=>{g.fillStyle=sq(v/m);g.fillRect(L+j*cw+.5,T+i*rh+1,cw-1,rh-2)})});
 txt(g,'Size in shares or contracts (each box doubles). Brighter = more cases of that size, scaled within each row.',L-200,T+rh*K.length+22,C.sub,12)}

$('pcal').onpointermove=$('pcal').onpointerdown=e=>{if(!PM)return;const r=$('pcal').getBoundingClientRect(),G=$('pcal')._g,b=Math.floor((e.clientX-r.left-G.L)/G.cw),i=Math.floor((e.clientY-r.top-G.T)/G.rh)-2,D=PM.days;
 if(b<0||b>=PM.bins||i<0||i>=D.length)return;pmCell={k:'cal',i,b};const d=D[i],k=$('pkind').value;if(k==='HID'){const v=PM.vol[d][b],h=PM.hid[d][b];$('ptip').textContent=`${dname(d)}, ${pclk(b)} to ${pclk(b+1)}: ${v?(100*h/v).toFixed(1):0}% of ${v.toLocaleString('en-US')} Nasdaq shares traded against hidden orders.`;calendar();return}const v=PM.tod[k][d][b],iso=`${d.slice(0,4)}-${d.slice(4,6)}-${d.slice(6)}`,real=(window.BIGDAYS||[]).some(x=>x[0]===iso);
 $('ptip').innerHTML=`${dname(d)}, ${pclk(b)} to ${pclk(b+1)}: <b>${v}</b> ${pn(k)}${v===1?'':'s'} (that day: ${PM.n[k][d]}).`+(real&&e.type==='pointerdown'?` <a href="bigpicture/index.html?day=${d}&at=${pclk(b)}:00">Watch this moment</a>`:real?' Click to watch this moment.':'');calendar()};
$('presp').onpointermove=e=>{if(!PM)return;const r=$('presp').getBoundingClientRect(),G=$('presp')._g,j=Math.floor((e.clientX-r.left-G.L)/G.cw),i=Math.floor((e.clientY-r.top-G.T)/G.rh);if(i<0||j<0||i>=G.rows.length||j>=PM.horizons.length)return;
 const k=G.rows[i],x=PM.resp[k][j],v=G.val(k,j);$('prtip').textContent=G.signed?`${PM.horizons[j]} after a ${pn(k)}: QQQ moved ${v>=0?'+':'−'}${Math.abs(v).toFixed(3)} bps toward ${PSIDE[pkind(k)]||'its side'} on average, over ${x[1].toLocaleString('en-US')} cases.`:`${PM.horizons[j]} after a ${pn(k)}: the QQQ move was ${v.toFixed(2)} times its usual size at random moments (${x[3].toLocaleString('en-US')} cases).`};
$('pfol').onpointermove=e=>{if(!PM)return;const r=$('pfol').getBoundingClientRect(),G=$('pfol')._g,K=PM.keys,j=Math.floor((e.clientX-r.left-G.L)/G.s),i=Math.floor((e.clientY-r.top-G.T)/G.s);if(i<0||j<0||i>=K.length||j>=K.length)return;
 const[o,x]=PM.co[K[i]][K[j]];$('pftip').textContent=`After a ${pn(K[i])}, a ${pn(K[j])} came within one second ${o.toLocaleString('en-US')} times; chance in the same five minutes would give about ${Math.round(x).toLocaleString('en-US')}.`};
$('pkind').onchange=()=>{pmCell=null;calendar()};$('pmode').onchange=response;addEventListener('resize',pmDraw);
{const show2=show;show=t=>{show2(t);if(t==='pmap')pmInit()}}
