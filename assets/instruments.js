
'use strict';
// The fixed groups remain intact. Each vehicle stores a common list and
// separate signal selections per ECU definition.
const extraPanel=4;
const originalExtras=[...panels[extraPanel].list];
const baseIds=[...new Set([...panels.flatMap(p=>p.list),...Object.keys(sensors)])];
const groupTitles=Object.fromEntries(panels.flatMap(p=>p.list.map(id=>[id,p.label])));
const ddReads=new Set(meterDefs.map(r=>r[0]));
for(const c of ddReads)if(!accepted.includes(c))accepted.push(c);
const meterTitles={
 '222001':'Θερμοκρασία ψυκτικού','222002':'Στροφές κινητήρα','222003':'Ταχύτητα οχήματος','222004':'Εκτιμώμενη ροπή','222005':'Τάση μπαταρίας','222006':'Συνολική απόσταση','222007':'Θερμοκρασία λαδιού','222008':'Θερμοκρασία καυσίμου','222009':'Ατμοσφαιρική πίεση',
 '22200A':'Τάση αισθητήρα ψυκτικού','22200B':'Πεντάλ γκαζιού · τάση 1','22200C':'Πεντάλ γκαζιού · τάση 2','22200D':'Τάση αισθητήρα A/C','222011':'Πίεση ψυκτικού A/C','222012':'Τάση αισθητήρα ατμοσφαιρικής πίεσης','222013':'Τάση αισθητήρα θερμοκρασίας καυσίμου',
 '222021':'Τροφοδοσία αισθητήρων 1','222022':'Τροφοδοσία αισθητήρων 2','222023':'Τροφοδοσία αισθητήρων 3','222024':'Στόχος στροφών ρελαντί','22202B':'Τάση αισθητήρα λαδιού','222035':'Ταχύτητα ρυθμιστή ταχύτητας','222050':'Ταχύτητα από δίκτυο CAN','222052':'Προθερμαντήρες PWM','222057':'Ισχύς δυναμό','22205E':'Θερμοκρασία ECU',
 '222401':'Πίεση υπερπλήρωσης','222402':'Στόχος πίεσης υπερπλήρωσης','222407':'Θέση EGR','222408':'Εντολή EGR','22240B':'Πίεση πολλαπλής','222412':'Μάζα αέρα','222413':'Στόχος μάζας αέρα','22242C':'Αιθάλη DPF','222441':'Έξοδος DPF','222442':'Είσοδος DPF','222489':'Αραίωση λαδιού','222542':'Διαφορική πίεση DPF',
 '222801':'Πίεση ράγας','222802':'Στόχος πίεσης ράγας','222809':'Κύριος ψεκασμός','22280C':'Μετέγχυση','22280D':'Μεταψεκασμός','22280E':'Καθυστερημένος μεταψεκασμός','222818':'Εντολή ρυθμιστή πίεσης ράγας','22281A':'Ρεύμα ρυθμιστή πίεσης ράγας','22FD2E':'Στροφές κινητήρα'
};
const meterTerms=[
 [/τούρμπο|turbo|boost|υπερπλήρωσ/i,'τούρμπο turbo boost υπερπλήρωση υπερπλήρωσης'], [/θερμοκρασ/i,'temperature temp'], [/στροφές/i,'rpm'],
 [/rail/i,'ράγα rail'],[/inject/i,'μπεκ ψεκασμός'],[/oil/i,'λάδι λάδια λαδιού'],[/pedal/i,'πεντάλ γκάζι'],[/exhaust/i,'εξάτμιση καυσαέρια'],[/boost|turb/i,'turbo πίεση τουρμπίνα'],[/supply|voltage/i,'τάση ρεύμα τροφοδοσία'],[/pressure/i,'πίεση'],[/coolant/i,'ψυκτικό νερό'],[/speed|rpm/i,'στροφές ταχύτητα'],[/soot|csf|particul|regenerat|dpf/i,'dpf φίλτρο αιθάλη αναγέννηση'],[/fuel|diesel/i,'πετρέλαιο καύσιμο'],[/air/i,'αέρας'],[/temp|°C/i,'θερμοκρασία'],[/torque/i,'ροπή'],[/battery/i,'μπαταρία'],[/alternator/i,'δυναμό'],[/cylinder/i,'κύλινδρος'],[/urea|reductant|scr /i,'adblue ουρία'],[/glow/i,'προθερμαντήρας'],[/oxygen/i,'οξυγόνο λάμδα'],[/distance|mileage/i,'χιλιόμετρα απόσταση'],[/throttle/i,'πεταλούδα']
];
let meterKey='',meterIndex=-1,extraFields={},allMeters=[],meterDraft=null,meterCache=null;
function legacyGaugeKey(){
 return 'gauges_v1_'+JSON.stringify([prefs.model||prefs.manual||prefs.vehicle||'general',prefs.project||'']);
}

function vehicleMeterKey(){
 const vin=demo?'DEMO':sessionVIN;
 return vin?legacyGaugeKey()+'_'+vin:legacyGaugeKey();
}
function savedGaugeSettings(key=vehicleMeterKey()){
 return recall(key,recall(legacyGaugeKey(),{}));
}

// Read only VIN and software identifiers to resolve the current sensor map.
let meterIdentity=null;
async function identifyMeters(g,current){
 const ask=async c=>{
  if(!current())throw Error('Διακοπή');
  return scoped(await send(c,g));
 };
 const r={demo,...await autoVIN(ask),logs:[],identity:[],model:prefs.model,project:prefs.project};
 await autoReadEngine(r,ask,prefs);
 if(!current())return;
 if(prefs.ddt){r.verified=r.autoInfo;r.ddt=prefs.ddt}
 protectProfile(r);
 meterIdentity=r;
}

function selectedUnit(){
 const current=reading||meterIdentity||connectedVehicle;
 if(!demo)return matchedEngineIndex(current);
 if(current?.profileWarning||current?.autoInfo?.via==='mismatch')return -1;
 const id=unitId(current?.ddt||current?.autoInfo?.uniqueRead||prefs.ddt||'');
 if(id>=0)return id;
 // An unconfigured demonstration uses the same SID305 as the Megane III example.
 return demo&&!prefs.model&&!prefs.vehicle?50:-1;
}
function gaugeDef(id){
 const match=typeof fleet!=='undefined'&&fleet.definition(id);
 if(match)return match;
 if(injectorIds.includes(id))return injectorGauge(id);
 if(!demo&&sensors[id]&&id.startsWith('22'))return engineField(id,selectedUnit())||{...sensors[id],unit:'',unavailable:true};
 return sensors[id]||extraFields[id];
}
function meterSource(id){if(typeof fleet!=='undefined'&&(fleet.current()||fleet.definition(id)?.multiplier))return 'ECU';return id[0]==='D'?'ECU':id.startsWith('01')?'OBD':'K9K'}
function meterCode(id){
 const s=gaugeDef(id);
 if(s.routed)return s.c;
 if(s.unavailable)return 'Χωρίς αντιστοίχιση';
 return s.row?s.c+' · '+(s.row[4]+1):id;
}
function prepareMeters(){
 const routed=typeof fleet!=='undefined'&&fleet.current();
 const index=routed?30000+routed.uid:selectedUnit(),key=vehicleMeterKey();
 if(key===meterKey&&meterIndex===index&&meterCache)return;
 meterKey=key;meterIndex=index;extraFields={};
 if(routed){
  for(const [id,d] of Object.entries(routed.defs))if(id.startsWith('D'))extraFields[id]=d;
 }else if(index>=0){
  for(const row of meterDefs){
   const [c,title,unit,len,pos,n,step,offset,div,flags,ids]=row;
   if(!ids.includes(index))continue;
   const id='D'+c+'_'+pos;
   const fixed=pos===0&&n===len?meterTitles[c]:null;
   const precision=Math.max(0,Math.min(5,Math.ceil(-Math.log10(Math.abs(step/div)))+1));
   extraFields[id]={row,c,label:injectorTitle(row)||greek.template(title)||fixed||greek.label(title),unit,n,d:Number.isInteger(step/div)&&Number.isInteger(offset/div)?0:precision};
  }
 }
 const saved=savedGaugeSettings(key);
 const stored=Array.isArray(saved.base)?saved.base:originalExtras;
 const fields=saved?.extra?.[index];
 const choices=[...stored.filter(id=>baseIds.includes(id)),...(Array.isArray(fields)?fields.filter(id=>Object.prototype.hasOwnProperty.call(extraFields,id)):[])];
 const order=Array.isArray(saved.order?.[index])?saved.order[index]:[];
 const allowed=new Set(choices);
 panels[extraPanel].list=[...new Set([...order.filter(id=>allowed.has(id)),...choices])];
 allMeters=[...baseIds.filter(id=>!routed||routed.defs[id]),...Object.keys(extraFields)];
 meterCache=new Map();
}
function storeMeters(list){
 const current=savedGaugeSettings(meterKey);
 const extra={...current.extra},order={...current.order};
 if(meterIndex>=0)extra[meterIndex]=list.filter(id=>id.startsWith('D'));
 order[meterIndex]=list;
 if(!persist(meterKey,{base:list.filter(id=>!id.startsWith('D')),extra,order})){
  alertNote('Δεν έγινε αποθήκευση. Έλεγξε τον χώρο του κινητού.');return false;
 }
 panels[extraPanel].list=[...list];
 for(const c of Object.keys(values))if(!list.includes(c)){delete values[c];delete graph[c];traces.delete(c)}
 lastError='';
 return true;
}
function meterNumber(id,a){
 const s=gaugeDef(id);
 if(s.signal)return verifiedEngineValue(s,a);
 if(!s.row)return s.unavailable?null:value(id,a);
 return scaledNumber(s,a);
}
function scaledNumber(s,a){
 const [, ,,len,pos,n,step,offset,div,flags]=s.row;
 if(!a||a.length!==len||!Number.isFinite(div)||div===0||!Number.isFinite(step)||!Number.isFinite(offset)||pos<0||n<1||n>6)return null;
 const part=a.slice(pos,pos+n);
 if(part.length!==n||(part.every(b=>b===255)&&!(flags&2&&injectorTitle(s.row))))return null;
 if(flags&1)part.reverse();
 let raw=num(part);
 if((flags&2)&&raw>=2**(8*n-1))raw-=2**(8*n);
 const v=(raw*step+offset)/div*(s.multiplier??1);
 return Number.isFinite(v)?Number(v.toFixed(s.d)):null;
}
function allowedMeter(id){
 const s=gaugeDef(id);
 if(!s||s.unavailable||s.routed)return false;
 if(s.c.startsWith('01'))return true;
 if(!s.row)return physical;
 if(demo)return true;
 return meterTransport[meterIndex]==='CAN'?physical:!canMode&&['4','5'].includes(proto);
}
function meterSamples(c){
 const defs=panels[panel].list.map(gaugeDef).filter(s=>s?.row&&s.c===c);
 if(!defs.length)return null;
 const data=Array(defs[0].row[3]).fill(0);
 for(const s of defs){
  const [cmd,,unit,,pos,n,step,shift,div,flags]=s.row;
  const target=({'222439':245,'222002':820,'222003':0,'222005':14.1,'222006':134811,'222009':1010,'222801':262,'222802':270,'222542':5}[cmd]??({'rpm':830,'°C':72,'%':32,'V':4.8,'mV':1200,'bar':1.2,'km/h':0,'Nm':80,'mbar':1012}[unit]??12))*(1+.012*Math.sin(++sampleStep));
  let raw=Math.round((target*div-shift)/step);
  if(flags&2)raw=Math.max(-(2**(8*n-1)),Math.min(2**(8*n-1)-1,raw));
  else raw=Math.max(0,Math.min(2**(8*n)-2,raw));
  if(raw<0)raw+=2**(8*n);
  const a=bytes(raw.toString(16).padStart(n*2,'0'));
  if(flags&1)a.reverse();
  data.splice(pos,n,...a);
 }
 return (c.startsWith('21')?'61':'62')+c.slice(2)+pack(data);
}


function meterSummary(){
 const n=panels[extraPanel].list.length;
 return `<div class="myMeters mb"><div class="grow"><h3>Οι μετρήσεις μου</h3><small>${n} επιλογές · ${allMeters.length} στον κατάλογο</small></div>
 <div class="meterActions">
  <button id="manageMeters" ${busy?'disabled':''} onclick="editMeters()">${icon('tune')}Αισθητήρες</button>
  <button id="logAction" ${busy?'disabled':''} onclick="logMenu()" aria-pressed="${!!liveLog}">${icon('record')}<span>${liveLog?'REC · '+liveLog.data.length:'Καταγραφή'}</span></button>
 </div></div>`;
}
function editMeters(){
 if(busy||!online||panel!==extraPanel||tab!==1)return;
 const resume=liveRequested||!panels[panel].list.length;
 if(liveRequested){pause();render()}
 prepareMeters();
 meterDraft={resume,ids:new Set(panels[extraPanel].list),group:'all',limit:45};
 const unit=ddtUnits[meterIndex];
 const note=typeof fleet!=='undefined'&&fleet.current()?'Αναγνωρισμένη ECU · '+Object.keys(extraFields).length+' πεδία':unit?(demo?'Εικονική ECU · ':(reading||meterIdentity)?.autoInfo?.via==='exact'?'Αναγνωρισμένη ECU · ':'Επιλεγμένη ECU · ')+familyName(unit.family)+' · '+Object.keys(extraFields).length+' πεδία':'Για πρόσθετα πεδία ECU επίλεξε το μοντέλο από την καρτέλα Όχημα.';
 show('Επιλογή αισθητήρων',`<div class="meterPicker">
 <div class="meterControls">
 <div class="find">${icon('find')}<input type="search" id="sensorSearch" placeholder="π.χ. πίεση, DPF, rpm, 010C" autocomplete="off" aria-label="Αναζήτηση αισθητήρα" oninput="refreshMeters()"></div>
 <div class="meterTabs">${[['all','Όλα'],['chosen','Επιλογές'],['OBD','OBD'],['K9K','dCi'],['ECU','ECU']].map(([key,title])=>`<button data-group="${key}" onclick="meterDraft.group='${key}';refreshMeters()">${title}</button>`).join('')}</div>
 <div id="meterSummary" class="spread"></div></div>
 <div id="meterScroll"><div class="meterNote">${esc(note)}${unit?`<small>${esc(unit.label)}</small>`:''}</div><div id="meterResults" class="card"></div><div id="meterMore"></div></div>
 <div class="meterFooter"><button class="text" onclick="resetMeters()">${icon('history')}Αρχικά 8</button><button class="action" id="saveMeters" onclick="saveMeters()"></button></div></div>`);
 refreshMeters();
}
function meterSearchText(id){
 if(meterCache.has(id))return meterCache.get(id);
 const s=gaugeDef(id),name=[s.label,s.unit,s.row?.[1]||s.item?.f[0],s.c,groupTitles[id],meterSource(id)].join(' ');
 const terms=meterTerms.filter(([re])=>re.test(name)).map(a=>a[1]).join(' ');
 const t=normalize(name+' '+terms+' '+uiLang.english(s.label));
 meterCache.set(id,t);
 return t;
}
function refreshMeters(more=false){
 if(!$('meterResults'))return;
 const d=meterDraft,selected=d.ids;
 if(!more){d.limit=45;$('meterScroll').scrollTop=0}
 const q=normalize($('sensorSearch').value).split(/\s+/).filter(Boolean);
 const list=(d.group==='chosen'?[...selected]:allMeters).filter(id=>
  (['all','chosen'].includes(d.group)||meterSource(id)===d.group)&&q.every(t=>meterSearchText(id).includes(t)));
 for(const b of document.querySelectorAll('.meterTabs button'))b.setAttribute('aria-pressed',String(b.dataset.group===d.group));
 $('meterSummary').innerHTML=uiLang.html(`<small>${list.length} αποτελέσματα</small><button class="text" onclick="clearMeterDraft()" ${selected.size?'':'disabled'}>Αφαίρεση όλων</button>`);
 $('saveMeters').textContent=uiLang.text('Αποθήκευση ('+selected.size+')');
 $('meterResults').innerHTML=uiLang.html(list.slice(0,d.limit).map(id=>{
  const s=gaugeDef(id),chosen=selected.has(id),source=meterSource(id);
  const title=s.row&&s.row[1]!==s.label?` title="${esc(s.row[1])}"`:'';
  return `<button class="item meterRow" data-meter="${id}" aria-pressed="${chosen}" onclick="toggleMeter('${id}')">
   <span class="meterCheck">${icon(chosen?'check':'plus')}</span>
   <span class="grow"><strong${title}>${esc(s.label)}</strong><small>${source} · ${esc(meterCode(id))}${groupTitles[id]?' · '+esc(groupTitles[id]):''}</small></span><b>${esc(s.unit)}</b></button>`;
 }).join('')||`<div class="pad"><p>${d.group==='ECU'&&meterIndex<0?'Χρειάζεται αναγνώριση ECU ή επιλογή της επιβεβαιωμένης έκδοσης στο προφίλ.':d.group==='chosen'&&!selected.size?'Δεν έχεις επιλέξει μετρήσεις. Διάλεξε από την καρτέλα «Όλα».':'Δεν βρέθηκαν μετρήσεις με αυτά τα κριτήρια.'}</p></div>`);
 $('meterMore').innerHTML=uiLang.html(list.length>d.limit?act('plus','Περισσότερες μετρήσεις','meterDraft.limit+=45;refreshMeters(true)','line mt'):'');
}
function toggleMeter(id){
 if(!allMeters.includes(id))return;
 const ids=meterDraft.ids;
 if(ids.has(id))ids.delete(id);else ids.add(id);
 refreshMeters(true);
}
function clearMeterDraft(){meterDraft.ids.clear();refreshMeters()}
function resetMeters(){
 meterDraft.ids=new Set(originalExtras);meterDraft.group='chosen';$('sensorSearch').value='';refreshMeters();
}
function saveMeters(){
 if(!meterDraft||!$('saveMeters')||busy||playing)return;
 if(storeMeters([...meterDraft.ids])){meterDraft.resume=meterDraft.ids.size>0;hide();render();topPage()}
}
function removeMeter(id){
 if(panel!==extraPanel||busy||playing||!online)return;
 if(storeMeters(panels[extraPanel].list.filter(x=>x!==id)))render();
}
function measureGroups(){
 const groups=new Map();
 for(const id of panels[panel].list){
  const s=gaugeDef(id);
  if(!allowedMeter(id)){values[id]=null;if(typeof meterIssues!=='undefined')meterIssues[id]=s?.unavailable?'Άγνωστη ECU':'Μη συμβατό πρωτόκολλο';continue}
  if(!groups.has(s.c))groups.set(s.c,[]);
  groups.get(s.c).push(id);
 }
 return groups;
}

