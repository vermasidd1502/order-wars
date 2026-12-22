/* Arena 2: the front line. Nasdaq's best bid against its best ask, four updates a second, on the same clock as the big battlefield above it.
   The spread always stands in the middle. The start line is where the price was when this minute began: the further the price moves from it, the smaller everything gets.
   Under it, the day strip keeps the day's first price in the middle and shows how far the price has gone from there.
   Data: front_<day>.js, made by picture.py. */
(()=>{'use strict';
const G='#4ade80',R='#f87171',GOLD='#facc15',INK='#f1f5f9',MUT='#a3b1c6',BLUE='#6db7ff',PALE='#d6dde6',FONT='system-ui,-apple-system,sans-serif',art=new Image(),n0=v=>Math.round(v).toLocaleString('en-US');
art.src='../art/tiny.png';
const C=$('arena2'),BIG=new URLSearchParams(location.search).get('embed')==='1',DS=48,H=(BIG?400:306)+DS;let D=null,dayOf='',A=null;
function prep(d){if(d.b)return d;const n=d.n,b=d.b=new Int32Array(n),z=[];let c=0;for(let i=0;i<n;i++)b[i]=c+=d.bid[i];for(let i=0;i<n;i+=97)z.push(d.bs[i],d.az[i]);const lo=d.lo=new Int32Array(n),hi=d.hi=new Int32Array(n);for(let i=0,l=1e9,h=0;i<n;i++){l=lo[i]=Math.min(l,b[i]);h=hi[i]=Math.max(h,b[i]+d.gap[i])}z.sort((x,y)=>x-y);const m=z[z.length>>1]||100;d.unit=[1,2,5,10,20,50,100,200,500,1000].find(u=>m/u<=9)||2000;return d}
function txt(g,s,x,y,c,z,a,w){g.font=(w||500)+' '+z+'px '+FONT;g.textAlign=a||'left';g.fillStyle=c;g.fillText(s,x,y)}
function spr(g,n,x,y,s,flip){if(!art.complete||!art.naturalWidth)return;const sx=n%18*16,sy=Math.floor(n/18)*16;x=Math.round(x);y=Math.round(y);if(flip){g.save();g.translate(x+s,y);g.scale(-1,1);g.drawImage(art,sx,sy,16,16,0,0,s,s);g.restore()}else g.drawImage(art,sx,sy,16,16,x,y,s,s)}
const at=()=>Math.max(0,Math.min(D.n-1,Math.floor((TAPE.ts-D.t0)/D.step)-1));
// what changed since the last picture: price moves, and shares bought, sold or traded against hidden orders
function news(j,b,a,now){const o=A.j;A.j=j;if(j<=o||j-o>40)return;const db=b-D.b[o],da=a-D.b[o]-D.gap[o];
 for(const [d,t] of [[1,db],[-1,da]])if(t)A.pop.push({d,s:(d>0?'Bid ':'Ask ')+(t>0?'up':'down')+' $'+(Math.abs(t)/100).toFixed(2),t0:now});
 let u=0,v=0,h=0;for(let i=o+1;i<=j;i++){u+=D.buy[i];v+=D.sell[i];h+=D.hid[i]}
 if(u)A.shot.push({k:1,n:u,t0:now});if(v)A.shot.push({k:-1,n:v,t0:now});if(h)A.shot.push({k:2,n:h,t0:now+120});A.shot=A.shot.slice(-18);A.pop=A.pop.slice(-8)}
function ground(g,w,gy,xb,xa,bs,as){const sh=bs/Math.max(1,bs+as),bw=w-250;
 g.fillStyle='#1d1826';g.fillRect(0,0,w,54);txt(g,'BUYERS',14,22,G,15,'left',700);txt(g,'SELLERS',w-14,22,R,15,'right',700);g.fillStyle=R;g.fillRect(125,12,bw,10);g.fillStyle=G;g.fillRect(125,12,bw*sh,10);
 txt(g,Math.round(100*sh)+'%',14,42,MUT,12);txt(g,Math.round(100-100*sh)+'%',w-14,42,MUT,12,'right');if(w>480)txt(g,'1 soldier = '+n0(D.unit)+' shares',w/2,42,MUT,12,'center');
 g.fillStyle='#4b3f33';g.fillRect(0,54,w,32);
 for(let i=0;i*34<w;i++){const x=i*34+10;g.fillStyle='#241d1a';g.beginPath();g.arc(x+8,86,9,Math.PI,0);g.fill();g.fillStyle=(i*7)%5<2?'#8d7a62':'#6b5b49';for(let k=0;k<4;k++)g.fillRect(x+k*8-4,60+((i+k)%3)*4,3,3);
  if(i%4===1){g.fillStyle=x<w/2?'#3f9d52':'#b9473f';g.beginPath();g.moveTo(x-4,56);g.lineTo(x+12,56);g.lineTo(x+12,74);g.lineTo(x+4,80);g.lineTo(x-4,74);g.fill()}}
 g.fillStyle='#5d4d37';g.fillRect(0,86,w,gy-86);g.fillStyle='rgba(58,140,70,.34)';g.fillRect(0,86,xb,gy-86);g.fillStyle='rgba(170,60,50,.34)';g.fillRect(xa,86,w-xa,gy-86);g.fillStyle='rgba(250,204,21,.13)';g.fillRect(xb,86,xa-xb,gy-86);g.fillStyle='#0b1020';g.fillRect(0,gy,w,30)}
function troops(g,w,d,x0,z,price,top,s,now,dt,ring,other){const rows=5,m=A.m[d];m.x=x0;const cap=rows*Math.max(2,Math.floor((w/2-30)/s-2)),n=Math.min(cap,Math.max(1,Math.round(z/D.unit))),hit=A.shot.some(f=>f.k===-d&&now-f.t0<450),L=m.l.filter(o=>!o.gone);
 for(let i=L.length;i<n;i++)m.l.push({i,t0:now});for(let i=L.length-1;i>=n;i--){L[i].gone=now;L[i].hit=hit}m.l=m.l.filter(o=>!o.gone||now-o.gone<520);
 for(const o of m.l){const c=Math.floor(o.i/rows),r=o.i%rows,u=Math.min(1,(now-o.t0)/350);let x=m.x-d*(10+c*s)-(d>0?s:0)-d*(1-u)*90,y=top+r*(s+1),al=1;if(o.gone){const t=(now-o.gone)/520;al=1-t;if(o.hit)y+=10*t;else x-=d*70*t}
  g.globalAlpha=Math.max(0,al*Math.min(1,.2+u));spr(g,d>0?124:160,x,y,s,o.gone&&!o.hit?d>0:d<0);if(o.gone&&o.hit){g.fillStyle='#fff';g.fillRect(x+s*.2,y+s*.45,s*.6,3)}}
 g.globalAlpha=1;const cols=Math.ceil(n/rows);if(ring){g.strokeStyle=BLUE;g.lineWidth=3;g.beginPath();g.roundRect(d>0?m.x-14-cols*s:m.x+4,top-4,cols*s+12,rows*(s+1)+8,10);g.stroke()}
 const al=d>0?'right':'left',lab=(d>0?'Bid ':'Ask ')+(price/100).toFixed(2);let tx=d>0?Math.min(m.x-8,other-8):Math.max(m.x+8,other+8);g.font='700 17px '+FONT;const all=g.measureText(lab).width+n0(z).length*9+20;tx=d>0?Math.max(tx,all):Math.min(tx,w-all);txt(g,lab,tx,108,d>0?G:R,17,al,700);const tw=g.measureText(lab).width;txt(g,n0(z),tx-d*(tw+12),108,INK,14,al,650)}
function shots(g,w,xb,xa,top,now){const gm=(xa+xb)/2;for(const f of A.shot){const t=(now-f.t0)/700;if(t<0||t>1)continue;const r=Math.min(17,4+1.5*Math.sqrt(f.n/100)),y=f.k===2?top+108:f.k>0?top+46:top+82;
  if(f.k===2){g.globalAlpha=1-t*.8;g.fillStyle=PALE;g.beginPath();g.moveTo(gm,y-r-3);g.lineTo(gm+r+3,y);g.lineTo(gm,y+r+3);g.lineTo(gm-r-3,y);g.fill();txt(g,'hidden '+n0(f.n),gm+r+9,y+5,INK,13,'left',700)}
  else{const p=f.k>0?xb:xa,q=f.k>0?xa+16:xb-16,x=p+(q-p)*Math.min(1,t*2.2);g.globalAlpha=t<.45?1:1.8*(1-t);g.fillStyle=f.k>0?G:R;g.beginPath();g.arc(x,y,t<.45?r:r*(1+t),0,7);g.fill();g.strokeStyle='#fff';g.lineWidth=1.5;g.stroke();if(t>.35)txt(g,n0(f.n),x,y-r-6,'#fff',13,'center',700)}
  g.globalAlpha=1}A.shot=A.shot.filter(f=>now-f.t0<850);
 for(const d of [1,-1]){const f=A.pop.filter(p=>p.d===d).pop();if(!f||now-f.t0>1000)continue;g.globalAlpha=Math.min(1,2*(1-(now-f.t0)/1000));txt(g,f.s,d>0?58:w-58,42,GOLD,13,d>0?'left':'right',700);g.globalAlpha=1}}
function words(j,ev,now){if(now-(A.say||0)<450)return;A.say=now;const o=Math.max(1,j-240),c=[0,0,0,0];let hv=0,tv=0,gs=0;for(let i=o;i<=j;i++){const x=D.b[i]-D.b[i-1],y=x+D.gap[i]-D.gap[i-1];if(x)c[x>0?0:1]++;if(y)c[y>0?2:3]++;hv+=D.hid[i];tv+=D.buy[i]+D.sell[i]+D.hid[i];gs+=D.gap[i]}
 const t='Last minute: bid up '+c[0]+', down '+c[1]+'. Ask up '+c[2]+', down '+c[3]+'. Average gap $'+(gs/Math.max(1,j-o+1)/100).toFixed(2)+'.'+(tv?' '+Math.round(100*hv/tv)+'% of shares traded against hidden orders.':''),e=ev&&ev.note?ev.note:'';
 if($('a2say').textContent!==t)$('a2say').textContent=t;if($('a2note').textContent!==e)$('a2note').textContent=e}
// the usual spread: the middle value of the last five minutes
function usual(j){const k=j>>2;if(A.uk===k)return A.us;A.uk=k;const z=[];for(let i=Math.max(0,j-1200);i<=j;i++)z.push(D.gap[i]);z.sort((x,y)=>x-y);return A.us=Math.max(1,z[z.length>>1])}
// a spring between the two armies: always eight coils, so a wide spread pulls it open
function spring(g,xb,xa,y,str){const n=8,w=xa-xb,h=11;g.strokeStyle=str>=2?'#fb923c':str>=1.4?GOLD:'#cbd5e1';g.lineWidth=2.5;g.lineJoin='round';g.beginPath();g.moveTo(xb,y);g.lineTo(xb+w*.08,y);for(let i=0;i<n;i++)g.lineTo(xb+w*(.08+.84*(i+.5)/n),y+(i%2?h:-h));g.lineTo(xb+w*.92,y);g.lineTo(xa,y);g.stroke();g.fillStyle=g.strokeStyle;for(const x of[xb,xa])g.fillRect(x-2,y-h,4,2*h)}
// where the price was when the minute began
function startLine(g,w,gy,X,mid){const x=X(A.S),d=(mid-A.S)/100,s='This minute began at '+(A.S/100).toFixed(2),far=x<8||x>w-8;if(!far){g.strokeStyle='rgba(241,245,249,.85)';g.lineWidth=2;g.setLineDash([7,5]);g.beginPath();g.moveTo(x,118);g.lineTo(x,gy);g.stroke();g.setLineDash([])}
 const t=Math.abs(d)<.005?s:s+', now '+(d>0?'+':'−')+'$'+Math.abs(d).toFixed(2),l=far?(x<8?'◀ '+t:t+' ▶'):t;g.font='600 12px '+FONT;const tw=g.measureText(l).width+12,q=Math.max(4,Math.min(w-tw-4,x-tw/2)),y=gy-50;g.fillStyle='rgba(11,16,32,.85)';g.fillRect(q,y,tw,18);txt(g,l,q+6,y+13,INK,12,'left',600)}
// the whole day: its first price stays in the middle, and the scale only ever zooms out
function dayStrip(g,w,y,mid,j,T,dt){const O=Math.round(T.rows[0][1]*100),far=Math.max(O*.001,Math.abs(D.lo[j]-O),Math.abs(D.hi[j]-O))*1.12;A.Z=A.Z&&A.Zd===T.day?A.Z+(far-A.Z)*(1-Math.exp(-dt*4)):far;A.Zd=T.day;const hw=w/2-10,X=p=>w/2+Math.max(-1,Math.min(1,(p-O)/A.Z))*hw,x=X(mid),d=(mid-O)/100,up=d>=0;
 g.fillStyle='#141b2e';g.fillRect(0,y,w,DS);g.fillStyle='#2a3550';g.fillRect(X(D.lo[j]),y+29,X(D.hi[j])-X(D.lo[j]),8);g.fillStyle=up?G:R;g.globalAlpha=.75;g.fillRect(Math.min(x,w/2),y+29,Math.abs(x-w/2),8);g.globalAlpha=1;
 g.fillStyle=INK;g.fillRect(w/2-1,y+20,2,24);g.fillStyle=GOLD;g.fillRect(x-2.5,y+24,5,18);
 txt(g,'Day began at '+(O/100).toFixed(2),w/2,y+14,INK,12,'center',600);const s=(up?'+':'−')+'$'+Math.abs(d).toFixed(2)+' ('+(up?'+':'−')+Math.abs(100*(mid-O)/O).toFixed(2)+'%)',l=(g.font='650 12px '+FONT,g.measureText(s).width),out=up?x+8+l<w-4:x-8-l>4,q=out?(up?x+8:x-8-l):up?w-l-6:6;txt(g,s,q,out?y+38:y+14,INK,12,'left',650)}
function paint(){const T=TAPE,w=C.clientWidth;if(!T||mode!=='live'||!w)return;
 if(T.day!==dayOf){dayOf=T.day;D=null;A=null;bigFront(T.day).then(d=>{if(TAPE&&TAPE.day===dayOf&&d)D=prep(d)}).catch(()=>{$('a2note').textContent='No bid and ask file for this day.'})}
 if(!D)return;const dpr=devicePixelRatio||1;if(C.width!==Math.round(w*dpr)){C.width=Math.round(w*dpr);C.height=Math.round(H*dpr)}const g=C.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.imageSmoothingEnabled=false;
 const now=performance.now(),j=at(),b=D.b[j],gap=D.gap[j],a=b+gap,mid=(a+b)/2,least=w<600?9:12,mk=Math.floor(T.ts/60);
 if(!A||j<A.j-8||j-A.j>400)A={j,b,a,S:mid,mk,R:Math.max(least,gap*2.4),last:now,m:{'1':{x:null,l:[]},'-1':{x:null,l:[]}},pop:[],shot:[]};
 if(j!==A.j)news(j,b,a,now);const dt=Math.min(.1,(now-A.last)/1000);A.last=now;if(mk!==A.mk){A.mk=mk;A.S=mid}const e=1-Math.exp(-dt*10);A.b+=(b-A.b)*e;A.a+=(a-A.a)*e;A.cam=(A.a+A.b)/2;
 const wide=A.a-A.b,want=Math.max(least,wide*2.4,Math.min(2.5*Math.abs(A.cam-A.S),Math.max(wide,usual(j))*w/(BIG?70:46)));A.R+=(want-A.R)*(1-Math.exp(-dt*(want>A.R?5:1.6)));if(A.R<wide*1.5)A.R=wide*1.5;
 const X=p=>w/2+(p-A.cam)/A.R*w,xb=X(A.b),xa=X(A.a),str=gap/usual(j),top=116,gy=H-30-DS,s0=BIG?w>480?42:26:w>760?34:w>500?30:24,s=Math.max(16,s0*Math.min(1,Math.pow(least/A.R,.38)));ground(g,w,gy,xb,xa,D.bs[j],D.az[j]);dayStrip(g,w,gy+30,mid,j,T,dt);
 const st=[1,2,5,10,20,50,100,200,500,1000].find(n=>w/A.R*n>=62)||2000;for(let k=Math.ceil((A.cam-A.R/2)/st)*st;k<=A.cam+A.R/2;k+=st){const x=X(k);g.fillStyle='#64748b';g.fillRect(x,gy,1,6);if(x>26&&x<w-26)txt(g,(k/100).toFixed(2),x,gy+21,MUT,12,'center')}
 const ev=T.events.filter(e=>e.ts<=T.ts&&e.ts>T.ts-4*Math.max(1,T.speed)).pop(),ice=ev&&ev.type==='refill'?ev.side:'';
 troops(g,w,1,xb,D.bs[j],b,top,s,now,dt,ice==='bid',xa);troops(g,w,-1,xa,D.az[j],a,top,s,now,dt,ice==='ask',xb);
 const gm=(xa+xb)/2,gl='$'+(gap/100).toFixed(2)+' gap'+(str>=1.4?', '+str.toFixed(1)+'× usual':'');startLine(g,w,gy,X,mid);spring(g,xb,xa,gy-78,str);g.font='700 13px '+FONT;const gw=g.measureText(gl).width+14;g.fillStyle='#0b1020';g.fillRect(gm-gw/2,gy-24,gw,20);txt(g,gl,gm,gy-9,GOLD,13,'center',700);
 shots(g,w,xb,xa,top,now);words(j,ev,now)}
window.arena2State=()=>({ready:!!D,day:dayOf,j:D?at():null,n:D?D.n:null});
(function draw(){try{paint()}catch(e){window.arena2Error=String(e&&e.stack||e)}requestAnimationFrame(draw)})();setInterval(()=>{if(document.hidden)paint()},500);
})();
