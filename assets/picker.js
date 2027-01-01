
'use strict';
const roman={I:'1',II:'2',III:'3',IV:'4',V:'5'};
const phasesOf=m=>generation[m.id].phases.map((year,i)=>({year,phase:i+2,code:m.projects.find(p=>p.endsWith('PH'+(i+2)))})).filter(a=>a.code);
function projectKeys(m,project){
 return project&&m.projects.includes(project)&&/PH\d$/.test(project)?[project]:m.projects;
}
function periodOf(m,project=''){
 const a=generation[m.id],phase=phasesOf(m).find(p=>p.code===project);
 const first=phase?.year||a.first;
 const end=phase?phasesOf(m).find(p=>p.phase===phase.phase+1)?.year||a.last:a.last;
 return {first,end,text:end?first+'–'+end:'από '+first};
}
function projectTitle(m,key=''){
 const phase=phasesOf(m).find(p=>p.code===key);
 const name=m.name.replace(/ · (?:[A-Z]\w*(?: \/ [A-Z]\w*)?)$/,'').replace(/\b(IV|III|II|I|V)\b/g,k=>roman[k]).normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const code=phase?phase.code:generation[m.id].code;
 return name+(phase?' Ph '+phase.phase:'')+(code?' ('+code+')':'');
}
function modelTokens(s){
 return normalize(s).replace(/[ΚK]9[ΚK]/g,'K9K').replace(/Χ(?=\d|[A-Z])/g,'X')
 .replace(/QASHQAI\s*(?:\+|PLUS)\s*2/g,'JJ10').replace(/1[.,]5/g,'1461').replace(/1[.,]6/g,'1598').replace(/1[.,]9/g,'1870').replace(/F\s*9\s*Q/g,'F9Q').replace(/R\s*9\s*[MΜ]/g,'R9M')
 .replace(/K9K\s*([0-9]{3})/g,'K9K $1').replace(/OM\s+(60[78])/g,'OM$1')
 .replace(/(?:PHASE|PH|ΦΑΣΗ)\s*([234])/g,'PH$1').replace(/\b([A-ZΑ-Ω]{3,})([1-5])\b/g,'$1 $2')
 .replace(/[^A-ZΑ-Ω0-9]+/g,' ').trim().split(/\s+/).map(w=>roman[w]||w);
}
function getFilters(s){
 const tokens=modelTokens(s.replace(/(\d{2,3})\s*(hp|ps|bhp|cv|ίπποι|ιπποι)/gi,'$1'));
 const year=tokens.find(x=>/^(?:19[89]\d|20\d{2})$/.test(x))||'';
 const power=tokens.find((x,i)=>/^(?:[56789]\d|1[012]\d)$/.test(x)&&tokens[i-1]!=='K9K'&&tokens[i-1]!=='A'&&tokens[i-1]!=='B'&&tokens[i-1]!=='CLA'&&tokens[i-1]!=='T')||'';
 return {tokens:tokens.filter(x=>x!==year&&x!==power),year,power};
}
function findCars(b,s){
 const {tokens:query,year,power}=getFilters(s);
 return vehicles.filter(m=>{
  if(b&&m.brand!==b)return false;
  const g=generation[m.id];
  if(year&&(+year<g.first||g.last&&+year>g.last))return false;
  const families=ddtUnits.filter(x=>x.projects.some(p=>m.projects.includes(p))).map(x=>x.family).join(' ');
  const tokens=modelTokens([families,carLabel(m),m.aliases,m.terms,m.projects.join(' '),m.samples,variant(m),g.code,projectTitle(m),dciOnly(m)?'':'1461',m.brand==='Mercedes-Benz'?'':'dCi'].join(' '));
  if(power&&!tokens.includes(power)&&!(applications[m.id]||[]).some(a=>a.hp.includes(+power))&&!query.length)return false;
  if(query.includes('F9Q')&&!f9qModels.has(m.id))return false;
  if(query.includes('R9M')&&!r9mModels.has(m.id)&&!r9mDerived[m.id])return false;
  return query.every(t=>/^[1-5]$/.test(t)?modelTokens(m.name).includes(t):/^[0-9]{3}$/.test(t)?tokens.includes(t):tokens.some(u=>u.includes(t)));
 }).sort((a,b)=>(b.brand==='Renault')-(a.brand==='Renault')||a.brand.localeCompare(b.brand)||a.name.replace(' · Ινδία',' III').localeCompare(b.name.replace(' · Ινδία',' III'),'en',{numeric:true}));
}
let carDraft={},pickerBrand='',pickerSearch='',pickerScroll=0;
function settings(){
 if(!online)return;
 if(busy||playing){alertNote('Άνοιξε το προφίλ από την καρτέλα Όχημα.');return}
 pickerBrand='';pickerSearch='';pickerScroll=0;
 if(prefs.vehicle||prefs.model||prefs.id!=='generic'||prefs.ddt){
  pickerBrand=vehicleById(prefs.model)?.brand||'';
  pickCar(prefs.model||'',prefs.project||'',true);
 }else chooseOther();
}
function chooseOther(){
 const brands=['Renault',...makes.filter(b=>b!=='Renault')];
 show('Επιλογή μοντέλου',`<div id="picker">
  <div class="pickerTop"><select aria-label="Μάρκα" id="brand" onchange="pickerBrand=this.value;listCars()"><option value="">Όλες οι μάρκες</option>${brands.map(b=>`<option value="${esc(b)}"${b===pickerBrand?' selected':''}>${esc(b)}</option>`).join('')}</select>
  <div class="find mt">${icon('find')}<input id="modelSearch" type="search" autocapitalize="off" autocomplete="off" aria-label="Αναζήτηση μοντέλου" maxlength="70" placeholder="Megane 3, X95 ή Clio 2016" value="${esc(pickerSearch)}" oninput="pickerSearch=this.value;listCars()" onkeydown="if(event.key==='Enter'){event.preventDefault();this.blur();if($('modelRows').childElementCount===1)$('modelRows').querySelector('button')?.click()}"></div>
  <div class="spread pickerRow"><small id="modelCount" aria-live="polite"></small><button type="button" class="text" onclick="pickCar('')">Χειροκίνητα</button></div></div>
  <div id="modelRows" class="card"></div>
  <small class="legend">Τα έτη αφορούν τη γενιά και διαφέρουν ανά αγορά. Το Ph δηλώνει ανανέωση του μοντέλου.</small>
 </div>`);
 listCars();$('modelRows').scrollTop=pickerScroll;
}
function listCars(){
 const q=$('modelSearch').value,{year,tokens}=getFilters(q),results=findCars($('brand').value,q),items=[];
 const ph=tokens.find(t=>/PH[23]$/.test(t));
 for(const m of results){
  const baseKey=m.projects[0]||'';
  if(!ph||baseKey.endsWith(ph))items.push({m,key:baseKey});
  for(const a of phasesOf(m)){
   const r=periodOf(m,a.code);
   if(ph&&!a.code.endsWith(ph))continue;
   if(year&&(+year<r.first||r.end&&+year>r.end))continue;
   items.push({m,key:a.code});
  }
 }
 if(tokens.some(t=>/^X[A-Z0-9]+$/.test(t)))items.sort((a,b)=>Number(tokens.includes(generation[b.m.id].code))-Number(tokens.includes(generation[a.m.id].code)));
 $('modelCount').textContent=uiLang.text(items.length+' επιλογές μοντέλου');
 $('modelRows').innerHTML=uiLang.html(items.map(({m,key})=>`<button type="button" class="item modelItem" data-id="${m.id}" data-key="${key}" onclick="pickCar('${m.id}','${key}')"><span class="grow"><strong>${esc(projectTitle(m,key))}</strong><small>${esc(m.brand)} · ${esc(variant(m))}</small></span><span class="yearBadge">${periodOf(m,key).text}</span>${icon('right')}</button>`).join('')||'<div class="pad"><b>Δεν βρέθηκε μοντέλο</b><p>Δοκίμασε άλλη γραφή ή πάτησε «Χειροκίνητα».</p></div>');
 $('modelRows').scrollTop=0;
}
function pickCar(id,key='',restore=false){
 if($('modelRows'))pickerScroll=$('modelRows').scrollTop;
 const m=vehicleById(id),old=restore?prefs:{},u=unitId(old.ddt);
 const filters=getFilters(pickerSearch);
 const suffix=filters.tokens.find(t=>m?.samples.split(' ').includes(t));
 carDraft={model:m?.id||'',project:m?.projects.includes(key)?key:m?.projects[0]||'',
  manual:old.manual??(m?'':old.vehicle||''),year:old.year||(!restore&&m?filters.year:''),
  motor:old.motor||(!restore&&filters.tokens.includes('F9Q')&&f9qModels.has(m?.id)?'F9Q':!restore&&filters.tokens.includes('R9M')&&r9mModels.has(m?.id)?'R9M':!restore&&suffix?'K9K '+suffix:''),power:old.power||(!restore&&m?filters.power:''),
  ecu:u>=0?'ddt-'+u:'generic',method:old.method||'auto',protocol:old.protocol||'0'};
 showEngine();
}
function ecuLabel(r){
 const i=unitId(r.ddt);
 if(i>=0)return familyName(ddtUnits[i].family);
 if(r.autoInfo)return familyName(r.autoInfo.family)||'Αυτόματη αναγνώριση ECU';
 return 'Αυτόματη αναγνώριση ECU';
}
function lastRecognition(v){
 const r=historyList[0];
 return r&&v.model&&v.model===r.model&&v.vehicle===r.vehicle&&!r.demo&&r.autoInfo?.via==='exact'?r:null;
}
function profileSub(v){
 const m=vehicleById(v.model);
 const recent=lastRecognition(v);
 return [m&&!v.year?periodOf(m,v.project).text:'',recent?'Τελευταία ανάγνωση · '+ecuLabel(recent):ecuLabel(v)].filter(Boolean).join(' · ');
}
function availableFor(d){
 const m=vehicleById(d.model);
 if(!m)return ddtUnits.map((_,i)=>i);
 const keys=projectKeys(m,d.project);
 return ddtUnits.map((_,i)=>i).filter(i=>ddtUnits[i].projects.some(k=>keys.includes(k)));
}
function suggested(d){
 const m=vehicleById(d.model);
 if(!m)return [];
 const yr=+d.year,hp=+d.power,period=periodOf(m,d.project);
 if(yr&&(yr<period.first||period.end&&yr>period.end))return [];
 return (applications[m.id]||[]).filter(a=>(!yr||!a.from||yr>=a.from&&yr<=a.to)&&(!hp||a.hp.includes(hp))&&(!a.to||a.to>=period.first)&&(!period.end||!a.from||a.from<=period.end));
}
function refreshHint(){
 const d=carDraft,m=vehicleById(d.model),hint=$('suggestions');
 if(!m||!hint)return;
 const list=suggested(d),r=periodOf(m,d.project),recent=lastRecognition(prefs);
 const prior=recent&&m.id===prefs.model&&d.project===prefs.project&&d.power===(prefs.power||'')&&d.year===(prefs.year||'')&&d.motor===(prefs.motor||'')&&d.ecu==='generic';
 if(prior){
  hint.innerHTML=uiLang.html(notice('<b>Τελευταία ανάγνωση · '+esc(ecuLabel(recent))+'</b><br>'+esc(shortDate(recent.ts))+'<br>Νέα ταυτοποίηση σε κάθε σύνδεση.'));
  return;
 }
 const families=[...new Set(list.map(a=>a.family))];
 const via=availableFor(d).map(i=>ddtUnits[i].family);
 const set=families.length?families:!d.year&&!d.power?[...new Set(via)]:[];
 if(d.year.length===4&&(+d.year<r.first||r.end&&+d.year>r.end)){
   hint.innerHTML=uiLang.html(notice('Το έτος είναι έξω από την ενδεικτική περίοδο αυτής της γενιάς. Έλεγξε το μοντέλο.','warn'));return;
 }
 if(!set.length){
  hint.innerHTML=uiLang.html(`<small>Δεν υπάρχει τεκμηριωμένος συνδυασμός για αυτά τα στοιχεία. Η αναγνώριση θα γίνει με το ELM327.</small>`);return;
 }
 hint.innerHTML=uiLang.html(`<div class="caption">${families.length?'Ενδεικτικές ECU ανά έκδοση':'Πιθανές ECU του έργου'}</div>
 <div class="hints">${set.map(f=>`<span>${esc(familyName(f))}</span>`).join('')}</div>`+
 (families.length?`<details class="engineExamples"><summary>Έτη και ισχύς</summary>${list.map(a=>kv([a.from?a.from+'–'+a.to:'',a.hp.join(' / ')+' ίπποι'].filter(Boolean).join(' · '),familyName(a.family))).join('')}</details>`:'')+
 '<small>Η έκδοση επιβεβαιώνεται από τα αναγνωριστικά της ECU.</small>');
}
function showEngine(){
 const d=carDraft,m=vehicleById(d.model),v=unitForValue(d.ecu),auto=d.ecu==='generic';
 const period=m?periodOf(m,d.project):null;
 const main=m?`<div class="carTitle"><div class="spread"><span class="caption">${esc(m.brand)} · ${esc(variant(m))}</span><button type="button" class="text" onclick="chooseOther()">${icon('find')}Αλλαγή</button></div>
 <h2>${esc(projectTitle(m,d.project))}</h2><p>Περίοδος γενιάς · <b>${period.text}</b></p></div>`:
 `<div class="spread"><strong>Χειροκίνητη εισαγωγή</strong><button type="button" class="text" onclick="chooseOther()">${icon('find')}Μοντέλα</button></div><input id="car" maxlength="55" placeholder="Όνομα οχήματος" value="${esc(d.manual)}" oninput="carDraft.manual=this.value">`;
 show('Εγκέφαλος κινητήρα',`<form id="picked" onsubmit="saveSettings(event,false)">
 ${main}
 <div class="fields yearPower"><div><label for="year">Έτος</label><input id="year" type="text" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="${period?.text||'Έτος'}" value="${esc(d.year)}" oninput="carDraft.year=this.value;refreshHint()"></div>
 <div><label for="power">Ίπποι</label><input id="power" type="text" inputmode="numeric" pattern="[0-9]{2,3}" maxlength="3" placeholder="προαιρετικά" value="${esc(d.power)}" oninput="carDraft.power=this.value;refreshHint()"></div></div>
 <div class="card mt"><button type="button" class="item" id="engineChoice" onclick="familyPicker()"><span class="iconbox">${icon('chip')}</span><span class="grow"><strong>${auto?'Αυτόματη αναγνώριση':esc(v?familyName(v.family):'Αυτόματη αναγνώριση ECU')}</strong><small>${auto?'Μονάδα ψεκασμού · ELM327':esc(v?versionName(+d.ecu.slice(4)):'ELM327')}</small></span>${icon('right')}</button>
 ${auto?`<div class="methods" aria-label="Μέθοδος αναγνώρισης">${[['auto','Αυτόματα'],['old','Παλαιό · 2180'],['new','Νέο · UDS']].map(([k,name])=>`<button type="button" aria-pressed="${d.method===k}" data-method="${k}" onclick="setMethod('${k}')">${name}</button>`).join('')}</div>`:''}
 ${m?'<div class="suggestions" id="suggestions"></div>':''}</div>
 <details class="card pad mt" id="moreSettings"><summary>Κινητήρας και πρωτόκολλο</summary>
 <label for="motor">Κωδικός κινητήρα</label><input id="motor" maxlength="18" placeholder="${r9mDerived[m?.id]|| (r9mModels.has(m?.id)?'R9M':f9qModels.has(m?.id)?'F9Q':m?.brand==='Mercedes-Benz'?'π.χ. OM607':dciOnly(m)?'Κωδικός dCi':'π.χ. K9K 766')}" value="${esc(d.motor)}" oninput="carDraft.motor=this.value;refreshHint()">
 ${m?.samples?`<small class="legend">Ενδεικτικά K9K · ${esc(m.samples.split(' ').join(', '))}</small>`:''}
 <label for="protocol">Πρωτόκολλο ELM327</label><select id="protocol" onchange="carDraft.protocol=this.value">${['0','3','4','5','6','8'].map(k=>`<option value="${k}" ${d.protocol===k?'selected':''}>${protocols[k]||'Αυτόματη ανίχνευση'}</option>`).join('')}</select></details>
 <div class="profileActions"><button type="submit" class="action line">Αποθήκευση</button>
 <button type="button" class="action" id="identifyNow" onclick="saveSettings(event,true)">${icon('scan')}${auto?'Αναγνώριση και μετρήσεις':'Μετρήσεις'}</button></div>
 </form>`,chooseOther);
 refreshHint();
}
function setMethod(method){
 carDraft.method=method;
 for(const el of document.querySelectorAll('[data-method]'))el.setAttribute('aria-pressed',String(el.dataset.method===method));
}
function setECU(choice){carDraft.ecu=choice;showEngine()}
function familyPicker(){
 const m=vehicleById(carDraft.model),indexes=availableFor(carDraft);
 const families=[...new Set(indexes.map(i=>ddtUnits[i].family))];
 const preferred=suggested(carDraft).map(a=>a.family);
 families.sort((a,b)=>Number(preferred.includes(b))-Number(preferred.includes(a))||a.localeCompare(b));
 show('Μονάδα ψεκασμού',`<div class="stack">
 ${txt('arrow',esc(m?projectTitle(m,carDraft.project):'Προφίλ οχήματος'),'showEngine()')}
 <div class="card">${box('scan','Αυτόματη αναγνώριση','Ανάγνωση από τον εγκέφαλο με ELM327',"setECU('generic')")}</div>
 ${families.length?`<h3>Επιλογή ανά οικογένεια</h3><div class="card">${families.map(f=>box('chip',familyName(f),indexes.filter(i=>ddtUnits[i].family===f).length+' ορισμοί λογισμικού',`softwarePicker('${f}')`)).join('')}</div>`:notice('Δεν βρέθηκαν ορισμοί DDT4All για το έργο του μοντέλου.')}
 <small>Κάθε έργο μπορεί να περιλαμβάνει πολλούς κινητήρες. Διάλεξε λογισμικό μόνο με επιβεβαιωμένα στοιχεία.</small></div>`,showEngine);
}
function softwarePicker(family){
 const indexes=availableFor(carDraft).filter(i=>ddtUnits[i].family===family);
 show(familyName(family),`<div class="stack">${txt('arrow','Μονάδα ψεκασμού','familyPicker()')}
 <h3>Έκδοση λογισμικού</h3><div class="card">${indexes.map(i=>box('chip',versionName(i),ddtUnits[i].projects.join(' · '),`setECU('ddt-${i}')`)).join('')}</div>
 ${notice('Διάλεξε μόνο τον επιβεβαιωμένο ορισμό της ECU.','warn')}</div>`,familyPicker);
}
function saveSettings(event,start){
 event.preventDefault();
 if(!online||busy||playing||!$('picked').reportValidity())return;
 const d=carDraft,m=vehicleById(d.model),unit=unitForValue(d.ecu),auto=d.ecu==='generic';
 let motor=d.motor.trim().toUpperCase();
 if(!r9mModels.has(m?.id)&&!f9qModels.has(m?.id)&&!dciOnly(m)&&/^\d{3}$/.test(motor)&&m?.brand!=='Mercedes-Benz')motor='K9K '+motor;
 const vehicle=[m?m.brand+' '+projectTitle(m,d.project):d.manual.trim(),d.year,d.power?d.power+' hp':'',motor||(m?.brand==='Mercedes-Benz'&&!m.note.includes('/')?m.note:'')].filter(Boolean).join(' · ');
 const previous=prefs;
 prefs={model:d.model,project:d.project,manual:d.manual,year:d.year,power:d.power,motor,vehicle,auto,method:d.method,ddt:unit?.label||'',id:unit?'generic':d.ecu,protocol:d.protocol};
 
 if(!demo&&!persist('prefs',prefs))alertNote('Το προφίλ θα ισχύει μόνο σε αυτή τη συνεδρία.');
 const changed=['model','project','vehicle','id','ddt','method','protocol','motor','year','power'].some(k=>(previous[k]||'')!==(prefs[k]||''));
 if(changed){
  if(connectedVehicle)connectedVehicle={...connectedVehicle,model:prefs.model,project:prefs.project,vehicle:prefs.vehicle,ddt:'',autoInfo:null,via:'manual'};
 }
 hide();
 if(start||changed){
  clearMeasurements();
  navigate(1);
  if(!liveRequested)watch();
 }else{render();topPage()}
}
