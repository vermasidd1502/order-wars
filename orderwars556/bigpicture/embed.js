/* Used only when this page sits inside the One screen (?embed=1): shows just the two arenas, reports the clock, and takes orders from the parent page. */
(()=>{'use strict';
if(new URLSearchParams(location.search).get('embed')!=='1'||window.parent===window)return;
const TO=location.protocol==='file:'?'*':location.origin,st=document.createElement('style');
st.textContent=`html,body{overflow:hidden;background:#12181b}.wrap{max-width:none;padding:0;display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:0 14px;align-items:start}.wrap>*:not(#stagebox):not(#a2){display:none!important}
#stagebox>.ahead,#a2>.ahead{margin-top:0}#stagebox #dom{display:none}#battle,#battle #army{margin:0}#armybigbox:not(.on){width:100%;margin-left:0}#battle #army canvas{width:100%!important;height:auto!important;margin:0!important}#army,#arena2{box-sizing:border-box}#arena2{height:448px}#srone{font-size:13px}#a2say{margin-bottom:0}@media(max-width:820px){.wrap{grid-template-columns:minmax(0,1fr);gap:14px}}`;
document.head.append(st);
const say=()=>{const T=typeof TAPE!=='undefined'&&TAPE;if(!T||!T.rows)return;const i=Math.max(0,T.i-1),r=T.rows[i],F=(window.FRONT||{})[T.day],A=window.arena2State?arena2State():{},j=A.j;
 window.parent.postMessage({ow556:'state',day:T.day,i,n:T.rows.length,playing:!!T.playing,speed:T.speed,time:T.time,ltp:r[1],bids:r[3],asks:r[4],front:F&&F.b&&A.day===T.day&&j!=null?[F.b[j],F.gap[j],F.bs[j],F.az[j]]:null,h:Math.ceil(Math.max($('stagebox').offsetHeight,$('a2').offsetHeight,innerWidth<=820?$('stagebox').offsetHeight+$('a2').offsetHeight+14:0))},TO)};
addEventListener('message',async e=>{if(e.source!==window.parent)return;const m=e.data||{};if(!m.ow556do)return;const T=typeof TAPE!=='undefined'&&TAPE;
 if(m.ow556do==='day'){await __owHub.replay(BIGINFO.key,m.day);if(TAPE){if(m.i)seekTape(m.i);TAPE.speed=m.speed||1;TAPE.playing=!!m.playing;tapeBar()}}
 else if(!T)return;
 else if(m.ow556do==='seek'){const p=T.playing;seekTape(Math.max(0,Math.min(T.rows.length-1,m.i)));T.playing=p}
 else if(m.ow556do==='play'){if(m.on&&T.i>=T.rows.length)seekTape(0);T.playing=!!m.on;tapeBar()}
 else if(m.ow556do==='speed'){T.speed=m.x;tapeBar()}
 say()});
setInterval(say,200);let w=0,fd='';setInterval(()=>{const T=typeof TAPE!=='undefined'&&TAPE;if(T&&T.day!==fd){fd=T.day;bigFront(fd).catch(()=>{})}const x=$('army').clientWidth;if(x!==w){w=x;dispatchEvent(new Event('resize'))}},700)})();
