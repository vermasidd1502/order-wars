'use strict';
// Day memory and record book (inside Compare days). Data: results/memory.js from memory.py (day-level numbers only).
// Team notes are kept in this browser (localStorage); "Save notes to a file" downloads notes.js to commit to results/.
let MM=null;
const mmName=k=>(MM.names[k]||[k])[0],mmUnit=k=>(MM.names[k]||['',''])[1],
 mmFmt=(k,v)=>{if(v==null)return'–';const u=mmUnit(k);return u==='%'?v.toFixed(2)+'%':u==='bp'?v.toFixed(2)+' bp':u==='ms'?v.toFixed(2)+' ms':Math.round(v).toLocaleString('en-US')},
 mmEl=(t,txt,css)=>{const e=document.createElement(t);if(txt!=null)e.textContent=txt;if(css)e.style.cssText=css;return e},
 mmCard=(title)=>{const c=mmEl('div',null,`border:1px solid ${C.line};border-radius:8px;padding:10px 12px;min-width:0`);c.append(mmEl('div',title,`color:${C.gold};font-weight:600;margin-bottom:6px`));return c},
 mmDay=d=>{const b=mmEl('button',dname(d),'margin:0 4px 0 0;padding:1px 8px');b.onclick=()=>{$('memday').value=d;mmDraw()};return b},
 mmWatch=d=>{const a=mmEl('a','watch');a.href=`bigpicture/index.html?day=${d}&at=09:45:00`;a.style.marginLeft='6px';return a},
 mmNote=d=>{try{return localStorage.getItem('ow556note:'+d)||''}catch(e){return''}};

async function mmInit(){
 if(!window.MEMORY)try{await load('results/memory.js')}catch(e){}
 if(!window.NOTES)try{await load('results/notes.js')}catch(e){}
 MM=window.MEMORY;if(!MM){$('mnote').textContent='No memory file yet. Run: python3 memory.py';return}
 const s=$('memday');if(!s.options.length){for(const d of MM.days)s.append(new Option(dname(d)+(lab(d)?`: ${lab(d)[0]}`:''),d));const d1=window.oneState&&oneState().day;s.value=MM.days.includes(d1)?d1:MM.days.at(-1)}
 const sc=MM.score;$('mnote').textContent=sc.n?`Memory check: on ${sc.wins} of ${sc.n} days, tomorrow's volatility guessed from similar earlier days beat simply "same as today" (average miss ${sc.memory} vs ${sc.naive}). ${sc.wins*2>sc.n?'Memory is helping.':'Not better yet: shown so we stay honest.'}`:'';
 mmDraw();mmBook()}

function mmDraw(){
 const d=$('memday').value,o=MM.memory[d],i=MM.days.indexOf(d),box=$('mbox');box.replaceChildren();
 const a=mmCard(`What stood out on ${dname(d)}`);
 if(i<5)a.append(mmEl('div','Too early: the memory needs five earlier days.',`color:${C.sub}`));
 else if(!o.standout.length)a.append(mmEl('div','A normal day: nothing more than 1.5 spreads away from the earlier days.',`color:${C.sub}`));
 for(const s of o.standout)a.append(mmEl('div',`${mmName(s.k)}: ${mmFmt(s.k,MM.values[d][s.k])}, ${s.z>0?'higher':'lower'} than usual (${mmFmt(s.k,s.usual)}); rank ${s.rank} of ${s.of} days so far.`,'margin-bottom:4px'));
 const b=mmCard('Records broken');
 if(!o.records.length)b.append(mmEl('div',i<5?'The first five days set the starting marks.':'None today.',`color:${C.sub}`));
 for(const r of o.records){const e=mmEl('div',`${mmName(r.k)}: ${mmFmt(r.k,r.v)} (old mark ${mmFmt(r.k,r.old)}, `,'margin-bottom:4px');e.append(mmDay(r.oldday),')');b.append(e)}
 const c=mmCard('Most like these earlier days');
 if(!o.like.length)c.append(mmEl('div','Too early.',`color:${C.sub}`));
 for(const l of o.like){const e=mmEl('div',null,'margin-bottom:6px');e.append(mmDay(l.day),mmEl('span',`distance ${l.dist}`,`color:${C.sub}`),mmWatch(l.day));if(l.same.length)e.append(mmEl('div','Close on: '+l.same.map(mmName).join(', '),`color:${C.sub};font-size:12px`));c.append(e)}
 if(o.forecast){const f=o.forecast;c.append(mmEl('div',`Next day's volatility: memory guessed ${f.vol.toFixed(2)}%, "same as today" ${f.naive.toFixed(2)}%, actual ${f.actual.toFixed(2)}%.`,`margin-top:8px;color:${C.sub}`))}
 const n=mmCard('Team notes for this day'),t=document.createElement('textarea');t.rows=4;t.style.cssText=`width:100%;box-sizing:border-box;background:${C.bg};color:${C.ink};border:1px solid ${C.line};border-radius:6px;padding:6px`;t.placeholder='What happened, what we learned, what to check next.';t.value=mmNote(d);
 t.oninput=()=>{try{localStorage.setItem('ow556note:'+d,t.value)}catch(e){}};n.append(t);
 const shared=(window.NOTES||{})[d];if(shared)n.append(mmEl('div','Saved team note: '+shared,`color:${C.sub};margin-top:6px;white-space:pre-wrap`));
 const sv=mmEl('button','Save notes to a file','margin-top:6px');sv.onclick=mmSave;n.append(sv);
 box.append(a,b,c,n)}

function mmBook(){
 const t=$('mbook');t.replaceChildren();const h=t.insertRow();for(const x of['','Record','Day','Other end','Day'])h.append(mmEl('th',x));
 for(const k of Object.keys(MM.record)){const r=t.insertRow(),hi=MM.record[k],lo=MM.low[k];r.insertCell().textContent=mmName(k)+((MM.names[k]||[])[2]==='slow'?' (fastest)':'');r.insertCell().textContent=mmFmt(k,hi.v);r.insertCell().append(mmDay(hi.day));r.insertCell().textContent=lo?mmFmt(k,lo.v):'–';const c=r.insertCell();if(lo)c.append(mmDay(lo.day))}}

function mmSave(){
 const o=Object.assign({},window.NOTES||{});for(const d of MM.days){const v=mmNote(d);if(v)o[d]=v}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['window.NOTES='+JSON.stringify(o,null,1)+';\n'],{type:'text/javascript'}));a.download='notes.js';a.click();
 $('mnote').textContent='Downloaded notes.js. Put it in the results folder to share the notes with the team.'}

$('memday').onchange=mmDraw;
{const show3=show;show=t=>{show3(t);if(t==='days')mmInit()}}
