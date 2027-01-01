
'use strict';
const hasFolders=native&&typeof K9K.archivePut==='function';
let demoRecords=[];
function archiveDate(ts){
 const d=new Date(ts),pad=n=>String(n).padStart(2,'0');
 return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}_${String(d.getMilliseconds()).padStart(3,'0')}`;
}
function loadArchives(){
 // Old reports remain on disk. They can still corroborate a vehicle identity.
 const legacy=recall('history',[]);
 const rows=Array.isArray(legacy)?legacy.slice():[];
 if(hasFolders){
  try{
   const files=JSON.parse(K9K.archiveList());
   const keys=new Set(files.map(r=>r.savedKey));
   return files.concat(rows.filter(r=>!keys.has(r.savedKey))).sort((a,b)=>b.ts-a.ts);
  }catch(e){alertNote('Δεν φορτώθηκε όλο το ιστορικό.')}
 }
 return rows;
}
function historyEntry(r){
 if(!r?.brief)return r;
 try{return JSON.parse(K9K.archiveGet(r.savedKey))}catch(e){return null}
}
function rememberSample(id,n){
 const r=reading;if(!r||!Number.isFinite(n)||r.deleted)return;
 const s=gaugeDef(id);
 const item={id,source_ecu_id:ecuLive.engine(),cmd:s.c,label:s.label,unit:s.unit,v:n,ts:Date.now()};
 const i=r.snapshot.findIndex(x=>x.id===id);
 if(i<0)r.snapshot.push(item);else r.snapshot[i]=item;
}
function saveReadings(){
 const r=reading;
 if(!r||r.deleted||!r.snapshot?.length)return;
 const all=r.demo?demoRecords:historyList;
 if(!r.savedKey){
  r.savedKey=(r.vin||'NO_VIN')+'/'+archiveDate(r.ts)+'_'+r.ts;
  all.unshift(r);
 }
 if(r.demo)return;
 const {ts,kind,vehicle,vin,model,project,ddt,autoInfo,verified,profileWarning,vinVerified,vinConflict,savedKey,vinPlan,vinInterrupted}=r;
 const summary={brief:true,ts,kind,vehicle,vin,model,project,ddt,autoInfo,verified,profileWarning,vinVerified,vinConflict,savedKey,vinPlan,vinInterrupted};
 let done=false;
 try{
  const report=['Dci Doctor',vehicle,vin,shortDate(ts),...r.snapshot.map(x=>[shortDate(x.ts),greek.label(x.label),x.v,x.unit].join(' ')),...signalReport(r)].join('\n');
  done=hasFolders?K9K.archivePut(savedKey,JSON.stringify(r),JSON.stringify(summary),uiLang.text(report)):persist('history',historyList);
 }catch(e){}
 if(!done)alertNote('Δεν αποθηκεύτηκαν οι τελευταίες μετρήσεις στη συσκευή.');
}
function meterSessions(){
 return (demo?demoRecords:historyList).filter(x=>x.kind==='meters'&&(currentVIN()?x.vin===currentVIN():x===reading));
}
function showSessions(){
 const rows=meterSessions();
 show('Ιστορικό μετρήσεων',`<div class="stack">${demo?demoBanner():''}
 <div class="menuList">${rows.map((r,i)=>menuRow('file',shortDate(r.ts),r.vehicle||vinSuffix(),`viewSession(${i},${r.ts})`)).join('')||'<p class="pad">Δεν υπάρχουν ακόμη αναγνώσεις γι’ αυτό το όχημα.</p>'}</div>
 <small>Κάθε εγγραφή περιέχει τις πιο πρόσφατες τιμές που διαβάστηκαν ανά αισθητήρα στη συγκεκριμένη σύνδεση.</small></div>`);
}
function viewSession(i,t){
 const ref=meterSessions()[i];if(ref?.ts!==t)return;
 const r=historyEntry(ref);if(!r||r.ts!==t||r.vin!==ref.vin||r.kind!=='meters')return alertNote('Η αποθηκευμένη ανάγνωση δεν είναι διαθέσιμη.');
 const sections=Object.values(r.signalLog||{}).filter(x=>x.good);
 show('Μετρήσεις οχήματος',`<div class="stack">
 ${txt('back','Ιστορικό μετρήσεων','showSessions()')}
 <div class="card pad"><h3>${esc(r.vehicle||'Όχημα')}</h3>${kv('Σύνδεση',shortDate(r.ts))}${kv('VIN',r.vin||'—')}</div>
 <div class="card pad"><h3>Όργανα</h3>${r.snapshot.map(s=>kv(greek.label(s.label)+' · '+plotTime(s.ts),String(s.v).replace('.',uiLang.decimal)+' '+s.unit)).join('')}</div>
 ${sections.map(x=>`<details class="card pad"><summary>${esc(x.title)} · ${x.good}</summary><div data-index="${x.index}"></div></details>`).join('')}
 ${act('trash','Διαγραφή αναφοράς',`deleteSession(${i},${t})`,'line danger')}</div>`,showSessions);
 for(const d of $('sheet').querySelectorAll('[data-index]')){
  d.parentElement.ontoggle=()=>{
   if(!d.parentElement.open||d.children.length)return;
   const rows=r.signalLog[d.dataset.index].items;
   d.innerHTML=uiLang.html(rows.filter(s=>s[6]).map(s=>kv(greek.label(s[1])+' · '+plotTime(s[4]),greek.state(s[2])+' '+s[3])).join(''));
  };
 }
}
function deleteSession(i,t,confirmed=false){
 const r=meterSessions()[i];if(r?.ts!==t)return;
 if(!confirmed)return show('Διαγραφή αναφοράς',`<div class="stack"><p>Να διαγραφούν οι αποθηκευμένες μετρήσεις της σύνδεσης στις ${esc(shortDate(t))};</p>${act('trash','Οριστική διαγραφή',`deleteSession(${i},${t},true)`,'danger')}${act('back','Ακύρωση',`viewSession(${i},${t})`,'line')}</div>`,()=>viewSession(i,t));
 const all=demo?demoRecords:historyList;
 if(!demo){
  let ok=false;
  try{ok=hasFolders?K9K.archiveDelete(r.savedKey):persist('history',all.filter(x=>x!==r))}catch(e){}
  if(!ok)return alertNote('Δεν διαγράφηκε η αναφορά.');
 }
 if(reading===r)r.deleted=true;
 all.splice(all.indexOf(r),1);render();showSessions();
}

