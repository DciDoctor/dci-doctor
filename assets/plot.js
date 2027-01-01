
'use strict';
// Time and value come from the same existing read as the number on each card.
const traces=new Map();
let plot=null;
function rememberPoint(id,value,t=Date.now()){
 const series=traces.get(id)||[];
 if(series.length&&t<series[series.length-1].t)series.length=0;
 series.push({t,v:Number.isFinite(value)?value:null,cycle:liveCycle});
 while(series.length>1800||series[0].t<t-300000)series.shift();
 traces.set(id,series);
}
function plotReset(){plot=null;traces.clear()}
function gaugeCard(id){
 const def=gaugeDef(id),spec=dials.scale(def),on=!!spec&&dials.active(id);
 return `<div class="card gauge${spec?' convertible':''}${on?' analog':''}">
 ${spec?dials.button(id,def,spec,on):''}
 <button type="button" class="openPlot" data-signal="${esc(id)}" aria-label="Γράφημα · ${esc(def.label)}" onclick="openPlot(this.dataset.signal)">${icon('plot')}</button>
 <div class="gaugeBody" id="g${esc(id)}">${gaugeInner(id,spec,on)}</div></div>`;
}
function plotTime(t){
 const d=new Date(t);
 return [d.getHours(),d.getMinutes(),d.getSeconds()].map(x=>String(x).padStart(2,'0')).join(':');
}
function openPlot(id){
 const field=ecuLive.plotDef(id);
 if(!online||!field&&(ecuLive.selected()||tab!==1||!(id==='222439'||panels[panel].list.includes(id))))return;
 const s=field||gaugeDef(id);if(!s)return;
 show(s.label,`<div id="plotView" class="stack">
 <div class="spread"><small class="mono">${esc(field?field.src+' · '+field.c:meterSource(id)+' · '+meterCode(id))}</small><span id="plotState" class="tag"></span></div>
 <div class="card plotCard">
 <div id="plotValue"></div>
 <div id="plotSurface" tabindex="0" role="slider" aria-label="Χρόνος δείγματος" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0"></div>
 <div id="plotStats"></div></div>
 <div class="plotTabs" aria-label="Χρονικό διάστημα">${[30,60,300].map((n,i)=>`<button data-range="${n}" onclick="setPlotRange(${n})">${['30 δευτ.','1 λεπτό','5 λεπτά'][i]}</button>`).join('')}</div>
 <button class="action" id="freezePlot" onclick="togglePlot()"></button>
 <small id="plotNote"></small>
 ${demo?demoBanner():''}</div>`);
 plot={id,s,seconds:60,held:null,focus:null};
 const el=$('plotSurface');
 const select=ev=>{
  if(!plot||!plot.points?.length)return;
  if(!plot.held)plot.held=[...(traces.get(id)||[])];
  const box=el.getBoundingClientRect();
  const rel=Math.max(0,Math.min(1,((ev.clientX-box.left)*340/box.width-plot.left)/(328-plot.left)));
  const target=plot.start+rel*(plot.end-plot.start);
  const pts=plot.points;
  plot.focus=pts.reduce((a,b)=>Math.abs(a.t-target)<=Math.abs(b.t-target)?a:b).t;
  paintPlot();
 };
 el.onpointerdown=e=>{if(!plot?.points?.length)return;el.setPointerCapture(e.pointerId);select(e)};
 el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))select(e)};
 el.onkeydown=e=>{
  if(!plot?.points?.length||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();
  if(!plot.held)plot.held=[...(traces.get(id)||[])];
  const pts=plot.points,last=pts.length-1,idx=plot.focus==null?last:pts.findIndex(x=>x.t===plot.focus);
  plot.focus=pts[e.key==='Home'?0:e.key==='End'?last:Math.max(0,Math.min(last,idx+(e.key==='ArrowRight'?1:-1)))].t;
  paintPlot();
 };
 paintPlot();
}
function setPlotRange(n){
 if(!plot)return;
 plot.seconds=n;plot.focus=null;paintPlot();
}
function togglePlot(){
 if(!plot)return;
 plot.held=plot.held?null:[...(traces.get(plot.id)||[])];
 plot.focus=null;paintPlot();
}
function paintPlot(){
 if(!plot||!$('plotView'))return;
 const {s,id,held,seconds}=plot;
 const all=held||traces.get(id)||[],last=all[all.length-1];
 const end=last?.t||Date.now(),first=end-seconds*1000;
 const data=all.filter(x=>x.t>=first),points=data.filter(x=>x.v!=null);
 plot.points=points;
 const fmt=v=>Number.isFinite(v)?v.toFixed(s.d).replace('.',uiLang.decimal):'—';
 const focus=data.find(x=>x.t===plot.focus)||last;
 const surface=$('plotSurface');
 const running=(playing&&liveRequested)&&!held;
 $('plotState').className='tag '+(running?'on':'');
 $('plotState').textContent=uiLang.text(held?'Παγωμένο':running?(demo?'Ζωντανή δοκιμή':'Ζωντανή τιμή'):busy?'Αναμονή':'Χωρίς ανάγνωση');
 $('plotValue').innerHTML=uiLang.html(`<div class="spread wrap"><div><strong>${fmt(focus?.v)}</strong> <b>${esc(s.unit)}</b></div><small class="mono">${focus?plotTime(focus.t):'—'}</small></div>
 <small>${focus?.v==null?esc(meterIssues[id]||(!playing&&!points.length?'Χωρίς ζωντανή μέτρηση':'Αναμονή τιμής')):plot.focus!=null?'Επιλεγμένο δείγμα':points.length===1?'1 δείγμα':points.length+' δείγματα'}</small>`);
 document.querySelectorAll('#plotView [data-range]').forEach(x=>x.setAttribute('aria-pressed',String(+x.dataset.range===seconds)));
 $('freezePlot').disabled=!held&&!points.length;
 $('freezePlot').innerHTML=uiLang.html(held?icon('play')+(playing?'Επιστροφή στη ζωντανή τιμή':'Τελευταίο δείγμα'):icon('pause')+'Πάγωμα γραφήματος');
 $('plotNote').textContent=uiLang.text(held?'Σύρε στο γράφημα για την τιμή κάθε στιγμής. '+(playing?'Οι μετρήσεις συνεχίζονται στο παρασκήνιο της προβολής.':'Δεν λαμβάνονται νέες τιμές.'):points.length?'Πάτησε ή σύρε πάνω στην καμπύλη για να δεις μια παλιότερη τιμή. Η κλίμακα προσαρμόζεται στα διαθέσιμα δείγματα.':'Η καμπύλη σχεδιάζεται μόνο με έγκυρες τιμές από τον αισθητήρα.');
 if(!points.length){
  surface.innerHTML=uiLang.html(`<div class="plotEmpty">${icon('plot')}<p>${esc(meterIssues[id]||(!playing&&!busy?'Δεν λήφθηκε έγκυρη μέτρηση.':'Αναμονή πρώτης μέτρησης…'))}</p></div>`);
  surface.setAttribute('aria-valuemax','0');surface.setAttribute('aria-valuenow','0');
  surface.setAttribute('aria-valuetext',uiLang.text('Χωρίς τιμή'));
  $('plotStats').innerHTML='';return;
 }
 const vs=points.map(x=>x.v),lo=Math.min(...vs),hi=Math.max(...vs),avg=vs.reduce((a,b)=>a+b,0)/vs.length;
 const step=10**(-s.d),pad=Math.max(step,(hi-lo)*.12);
 const low=lo-pad,high=hi+pad;
 const left=Math.max(50,Math.min(108,20+Math.max(fmt(low).length,fmt(high).length)*6.5));
 const start=Math.min(end-1000,data[0].t);
 Object.assign(plot,{start,end,left});
 const x=t=>+(left+(t-start)/(end-start)*(328-left)).toFixed(2);
 const y=v=>+(14+(high-v)/(high-low)*166).toFixed(2);
 let line='',area='',segment='',origin=0,prev;
 function finish(){
  if(!segment)return;
  line+=segment;area+=segment+`L${x(prev.t)} 180L${origin} 180Z`;segment='';
 }
 for(const p of data){
  if(p.v==null||prev?.cycle!==p.cycle)finish();
  if(p.v==null)continue;
  if(!segment)origin=x(p.t);
  segment+=(segment?'L':'M')+x(p.t)+' '+y(p.v);prev=p;
 }
 finish();
 const dot=focus?.v!=null?focus:points[points.length-1];
 const ticks=[0,.25,.5,.75,1];
 const decimals=Math.min(6,s.d+(hi-lo<step*4?1:0));
 const guides=ticks.map(t=>`<line x1="${left}" x2="328" y1="${14+t*166}" y2="${14+t*166}"/><text x="${left-7}" y="${18+t*166}" text-anchor="end">${(high-(high-low)*t).toFixed(decimals).replace('.',uiLang.decimal)}</text>`).join('');
 const times=[0,.5,1].map((t,j)=>`<text x="${x(start+t*(end-start))}" y="202" text-anchor="${['start','middle','end'][j]}">${plotTime(start+t*(end-start))}</text>`).join('');
 surface.setAttribute('aria-valuemax',String(points.length-1));
 surface.setAttribute('aria-valuenow',String(points.indexOf(dot)));
 surface.setAttribute('aria-valuetext',uiLang.text(plotTime(dot.t)+' · '+fmt(dot.v)+' '+s.unit));
 surface.innerHTML=uiLang.html(`<svg viewBox="0 0 340 212" aria-hidden="true"><defs><linearGradient id="traceFill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--green)" stop-opacity=".25"/><stop offset="1" stop-color="var(--green)" stop-opacity=".015"/></linearGradient></defs>
 <g class="plotGrid">${guides}${times}</g>
 <path d="${area}" fill="url(#traceFill)"/><path d="${line}" fill="none" stroke="var(--green)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
 ${points.length<100?points.map(p=>`<circle cx="${x(p.t)}" cy="${y(p.v)}" r="1.7" fill="var(--green)"/>`).join(''):''}
 <path d="M${x(dot.t)} 14V180" stroke="var(--green)" stroke-dasharray="3 4" opacity=".65"/>
 <circle r="5" cx="${x(dot.t)}" cy="${y(dot.v)}" fill="var(--green)" stroke="var(--surface)" stroke-width="2"/></svg>`);
 $('plotStats').innerHTML=uiLang.html([['Ελάχιστη',lo],['Μέση',avg],['Μέγιστη',hi]].map(([k,v])=>`<div><small>${k}</small><b>${fmt(v)}</b></div>`).join(''));
}

