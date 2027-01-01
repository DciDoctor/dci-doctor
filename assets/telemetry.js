
'use strict';
let liveLog=null,simLogs=[];
function logKey(){return 'logs_v2_'+currentVIN()}
function recordings(){
 const logs=demo?simLogs:recall(logKey(),[]);
 return Array.isArray(logs)?logs.filter(r=>r.vin===currentVIN()):[];
}
function openMeterGroup(i){
 if(busy||!online)return;
 hide();if(tab===1){switchPanel(i);return}
 panel=i;values={};graph={};meterIssues={};navigate(1);
}
function canRecord(){
 return online&&tab===1&&!ecuLive.selected()&&panel===extraPanel&&playing&&!!currentVIN()&&!liveVehicle()?.profileWarning;
}
function logMenu(){
 const saved=recordings();
 show('Καταγραφή δεδομένων',`<div class="stack">
 ${demo?demoBanner():''}
 ${liveLog?`<div class="card pad">${kv('Έναρξη',plotTime(liveLog.time))}${kv('Δείγματα',liveLog.data.length)}</div>${act('copy','Τέλος και αποθήκευση','endLog()')}`:
 `<p>Η καταγραφή αποθηκεύει τις έγκυρες τιμές των αισθητήρων που επέλεξες στα «Λοιπά», μαζί με την ώρα και τη μονάδα μέτρησης. Ολοκληρώνεται αυτόματα όταν φύγεις από τα «Λοιπά» ή στα 600 δείγματα.</p>
 ${canRecord()?act('record','Έναρξη καταγραφής','beginLog()'):notice(tab!==1||panel!==extraPanel?'Για νέα καταγραφή άνοιξε «Μετρήσεις → Λοιπά».':!panels[extraPanel].list.length?'Επίλεξε πρώτα αισθητήρες στα «Λοιπά».':'Χρειάζονται έγκυρο VIN και ενεργές μετρήσεις.')}`}
 ${sectionLabel('Αποθηκευμένες καταγραφές')}
 <div class="menuList">${saved.map((r,i)=>menuRow('file',shortDate(r.time),r.group+' · '+r.data.length+' δείγματα',`inspectLog(${i})`)).join('')||'<p class="pad">Καμία καταγραφή για αυτό το VIN.</p>'}</div></div>`);
}
function beginLog(){
 if(liveLog||!canRecord())return;
 liveLog={source_ecu_id:ecuLive.engine(),vin:currentVIN(),sim:demo,time:Date.now(),group:panels[panel].label,data:[]};hide();render();
}
function addLogPoint(id,n){
 if(!liveLog||!Number.isFinite(n)||liveLog.vin!==currentVIN()||liveLog.sim!==demo)return;
 const s=gaugeDef(id);
 liveLog.data.push([Date.now(),id,s.label,n,s.unit]);
 if($('logAction'))$('logAction').lastElementChild.textContent=uiLang.text('REC · '+liveLog.data.length);
 if(liveLog.data.length>=600){finishLog();render();if(!$('overlay').hidden&&$('sheet').querySelector('[onclick="endLog()"]'))logMenu()}
}
function finishLog(){
 if(!liveLog)return;
 const item=liveLog;liveLog=null;
 if(!item.data.length){alertNote('Δεν υπήρχαν έγκυρες τιμές.');return}
 if(item.sim){simLogs.unshift(item);return}
 const key='logs_v2_'+item.vin;
 if(!persist(key,[item,...recall(key,[])]))alertNote('Δεν αποθηκεύτηκε η καταγραφή. Έλεγξε τον χώρο στη συσκευή.');
}
function endLog(){finishLog();render();logMenu()}
function inspectLog(i){
 const item=recordings()[i];if(!item)return;
 show('Καταγραφή · '+item.group,`<div class="stack"><p>${shortDate(item.time)} · ${esc(vinSuffix())} · ${item.data.length} δείγματα</p>
 ${act('share','Εξαγωγή CSV',`exportLog(${i})`)}${act('trash','Διαγραφή καταγραφής',`deleteLog(${i},${item.time})`,'line danger')}
 <div class="card pad"><small>Τελευταίες 20 τιμές</small>${item.data.slice(-20).reverse().map(([t,id,label,n,u])=>kv(plotTime(t)+' · '+greek.label(label),n+' '+u)).join('')}</div>${act('back','Πίσω στις καταγραφές','logMenu()','alt')}</div>`,logMenu);
}
function exportLog(i){
 const item=recordings()[i];if(!item)return;
 const cell=s=>'"'+(typeof s==='string'&&/^[=+@-]/.test(s)?"'":"")+String(s??'').replace(/"/g,'""')+'"';
 const content='Time,Signal,Label,Value,Unit,Demo\r\n'+item.data.map(([t,id,label,n,u])=>[new Date(t).toISOString(),id,uiLang.text(greek.label(label)),n,u,item.sim].map(cell).join(',')).join('\r\n');
 if(native){bridge('exportCsv',content).then(ok=>{if(ok==='OK')alertNote('Το CSV αποθηκεύτηκε.')}).catch(e=>alertNote(e.message));return}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF',content],{type:'text/csv;charset=utf-8'}));a.download='Dci-Doctor-'+item.time+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 show('Εξαγωγή CSV',`<div class="stack"><p>Αν ο περιηγητής εμποδίσει τη λήψη, μπορείς να αντιγράψεις το περιεχόμενο του αρχείου.</p><textarea id="csvText" aria-label="Δεδομένα CSV" readonly rows="8" style="width:100%;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:12px;padding:12px;font-size:13px">${esc(content)}</textarea>${act('copy','Επιλογή κειμένου',"$('csvText').focus();$('csvText').select()",'line')}${act('back','Πίσω στις καταγραφές','logMenu()','alt')}</div>`,logMenu);
}
function deleteLog(i,t,approved=false){
 const list=recordings();if(list[i]?.time!==t)return;
 if(!approved){show('Διαγραφή καταγραφής',`<div class="stack"><p>${shortDate(t)} · ${list[i].data.length} δείγματα</p>${act('trash','Οριστική διαγραφή',`deleteLog(${i},${t},true)`,'line danger')}${act('back','Ακύρωση','logMenu()','alt')}</div>`,logMenu);return}
 list.splice(i,1);
 if(demo)simLogs=list;else if(!persist(logKey(),list)){alertNote('Αποτυχία διαγραφής');return}logMenu();
}
function rangeTiming(data,key,lo,hi){
 let previous=null,start=null;
 for(const [t,id,,n] of data){
  if(id!==key)continue;
  if(previous&&(t-previous.t>6000||t<=previous.t)){previous=null;start=null}
  if(previous&&n>previous.n){
   const time=target=>previous.t+(target-previous.n)*(t-previous.t)/(n-previous.n);
   if(previous.n<=lo&&n>lo)start=time(lo);
   if(start!=null&&previous.n<hi&&n>=hi)return ((time(hi)-start)/1000).toFixed(2).replace('.',uiLang.decimal)+' s';
  }
  if(n<=lo)start=null;previous={t,n};
 }
 return '—';
}
function performanceMenu(idx=0){
 const items=recordings();
 const item=items[idx];
 const numbers=id=>(item?.data||[]).filter(row=>row[1]===id).map(row=>row[3]);
 const speed=numbers('010D'),rpm=numbers('010C');
 show('Δοκιμές επιδόσεων',`<div class="stack">${demo?demoBanner():''}
 <p>Ανάλυση αποθηκευμένων μετρήσεων κινητήρα. Μη χειρίζεσαι το τηλέφωνο κατά την οδήγηση.</p>
 ${item?`<select aria-label="Επιλογή καταγραφής" onchange="performanceMenu(+this.value)">${items.map((r,i)=>`<option value="${i}" ${i===idx?'selected':''}>${esc(shortDate(r.time)+' · '+r.group)}</option>`).join('')}</select>
 <div class="card pad">${kv('Μέγιστη ταχύτητα',speed.length?Math.max(...speed)+' km/h':'—')}${kv('Μέγιστες στροφές',rpm.length?Math.max(...rpm)+' rpm':'—')}${kv('0–30 km/h',rangeTiming(item.data,'010D',0,30))}${kv('20–40 km/h',rangeTiming(item.data,'010D',20,40))}${kv('1.000–2.000 rpm',rangeTiming(item.data,'010C',1000,2000))}</div>
 <small>Εκτίμηση από την πρώτη πλήρη διέλευση κάθε διαστήματος με γραμμική παρεμβολή. Η παύλα σημαίνει ανεπαρκή δεδομένα.</small>`:notice('Στα «Λοιπά» επίλεξε ταχύτητα και στροφές κινητήρα και πάτησε «Καταγραφή».')}
 ${act('record','Καταγραφή δεδομένων','logMenu()','alt')}</div>`);
}

