'use strict';
const sensorAudit=(()=>{
 const modes={KOEO:['Ανάφλεξη','Κλειδί στο ON, κινητήρας σβηστός και όχημα ακίνητο.'],
  IDLE:['Ρελαντί','Κινητήρας στο ρελαντί, όχημα ακίνητο.'],
  ROAD_LOAD:['Πορεία','Πορεία με φορτίο. Ο χειρισμός γίνεται μόνο από συνοδηγό ή τεχνικό.']};
 const names={PASS:'Εντός ορίων',WARN:'Προσοχή',FAIL:'Απόκλιση',UNSUPPORTED:'Χωρίς έλεγχο'};
 const labels={ecm:'Κινητήρας',abs:'Πέδηση και ευστάθεια',uch:'Καμπίνα',upc:'Τροφοδοσία και φώτα',bms:'Μπαταρία',cluster:'Πίνακας οργάνων',hvac:'Κλιματισμός',srs:'Αερόσακοι'};
 const options={cold:'Πολύωρη ακινησία πριν τον έλεγχο',steady:'Σταθερές συνθήκες λειτουργίας',straight:'Κίνηση σε ευθεία'};
 const scenarios={healthy:'Κανονικό',faults:'Αποκλίσεις',partial:'Ελλείψεις'};
 const fmt=(n,unit='')=>Number.isFinite(n)?Number(n.toFixed(3)).toString().replace('.',uiLang.decimal)+(unit?' '+esc(unit):''):'—';
 const badge=k=>`<span class="haBadge ha${k}">${names[k]}</span>`;
 let job=null,last=null,error='',onlyIssues=false,mode='IDLE',flags={},scenario='healthy',seconds=6;
 const active=()=>!!job;
 const key=()=>demo?'MOCK':sigProject()||'OBD';
 function standardReady(r){
  return native&&online&&r===reading&&!r?.interrupted&&!r?.network?.error&&
    !r?.demo&&!r?.vinConflict&&!r?.profileWarning&&!!r?.vin&&r.vin===sessionVIN&&
    r.vin===connectedVehicle?.vin&&(r.vinSources?.['0902']===r.vin||qashqaiMatch(r))&&
    r.autoInfo?.address!=='15'&&vinModelFits(r.vin,r.model,r.project);
 }
 function unavailable(){
  if(demo)return '';
  const r=liveVehicle();
  if(!native||!canMode&&!['4','5'].includes(proto))return 'Χρειάζεται συμβατή σύνδεση ELM327.';
  if(!r?.vin||r.vin!==sessionVIN||r.vinConflict||r.profileWarning)return 'Απαιτείται έγκυρο VIN χωρίς ασυμφωνία στοιχείων.';
  if(key()==='OBD'&&standardReady(r))return '';
  if(!sigEligible()||!auditProfiles[key()]||auditProfiles[key()].mock)return 'Δεν υπάρχει συμβατό προφίλ ελέγχου για το όχημα. Έλεγξε το μοντέλο στην καρτέλα Όχημα.';
  if(!vehicleById(r.model)?.projects.includes(key()))return 'Ανεπιβεβαίωτο μοντέλο οχήματος.';
  return '';
 }
 function refresh(){if(online&&tab===8)render()}
 function cancel(){
  if(!job)return;
  job.cancelled=true;
  if($('haStage'))$('haStage').textContent=uiLang.text('Ολοκλήρωση τρέχοντος αιτήματος…');
 }
 function reset(){
  if(job)job.discard=true;
  cancel();last=null;flags={};scenario='healthy';mode='IDLE';seconds=6;error='';onlyIssues=false;
 }
 function choose(k,v){
  if(job)return;
  if(k==='mode'&&modes[v]){mode=v;flags={}}
  else if(k==='scenario'&&scenarios[v])scenario=v;
  else if(k==='seconds'&&[6,15,30].includes(+v))seconds=+v;
  else if(options[k])flags[k]=!!v;
  error='';refresh();
 }
 function sessions(){
  return (demo?demoRecords:historyList).filter(x=>x.kind==='sensorAudit'&&x.vin===currentVIN()&&x.project===key());
 }
 function remember(r){
  const ts=Date.now(),vin=currentVIN(),savedKey=(vin||'NO_VIN')+'/'+archiveDate(ts)+'_'+ts;
  r.savedAt=ts;
  const summary={ts,vin,savedKey,kind:'sensorAudit',project:key(),status:r.status,mode:r.conditions.mode,demo};
  if(demo){demoRecords.unshift({...summary,audit:r});return}
  const text=['Dci Doctor',r.started_utc,r.conditions.mode,r.status,...Object.values(r.modules).map(m=>m.label+' · '+m.status)].join('\n');
  if(hasFolders&&K9K.archivePut(savedKey,JSON.stringify({...summary,audit:r}),JSON.stringify({...summary,brief:true}),text))historyList.unshift({...summary,brief:true});
  else alertNote('Η αναφορά είναι διαθέσιμη για εξαγωγή, αλλά δεν αποθηκεύτηκε στο ιστορικό.');
 }
 function list(){
  show('Ιστορικό ελέγχων',`<div class="stack">${demo?demoBanner():''}<div class="menuList">${sessions().map(s=>menuRow('file',shortDate(s.ts)+' · '+modes[s.mode][0],names[s.status],`sensorAudit.open(${s.ts})`)).join('')||'<p class="pad">Δεν υπάρχουν έλεγχοι για αυτό το όχημα.</p>'}</div>
  <small>${demo?'Οι εικονικές αναφορές παραμένουν μέχρι την αποσύνδεση.':'Αναφορές του τρέχοντος οχήματος.'}</small></div>`);
 }
 function open(ts){
  const ref=sessions().find(x=>x.ts===ts);
  const rec=ref&&historyEntry(ref);
  if(!rec?.audit||rec.savedKey!==ref.savedKey||rec.vin!==currentVIN()||rec.project!==key())return alertNote('Η αναφορά δεν είναι διαθέσιμη.');
  hide();last=rec.audit;onlyIssues=false;error='';refresh();topPage();
 }
 function remove(ts,confirmed=false){
  const ref=sessions().find(x=>x.ts===ts);
  if(!ref)return;
  if(!confirmed)return show('Διαγραφή αναφοράς',`<div class="stack"><p>Να διαγραφεί ο αποθηκευμένος έλεγχος στις ${shortDate(ts)} από τη συσκευή;</p>${act('trash','Διαγραφή αρχείου',`sensorAudit.remove(${ts},true)`,'line danger')}${act('back','Ακύρωση','hide()','alt')}</div>`);
  if(!demo&&!K9K.archiveDelete(ref.savedKey))return alertNote('Δεν έγινε διαγραφή.');
  const all=demo?demoRecords:historyList;
  all.splice(all.indexOf(ref),1);hide();last=null;refresh();topPage();
 }
 async function start(){
  if(job||ecuLive.selected()||!online||tab!==8||document.hidden||linkSuspended||busy||unavailable())return;
  const j=job={epoch,project:key(),demo,cancelled:false,scan:reading};
  const guard=()=>{
   if(j.cancelled||j!==job||epoch!==j.epoch||!online||tab!==8||linkSuspended||document.hidden||j.project!==key()||reading!==j.scan)throw Error('Διακοπή ελέγχου.');
  };
  const opts={mode,cold:!!flags.cold,straight:!!flags.straight,steady:!!flags.steady,calibrated:false};
  const demoTable=demo&&auditDemoPackets[mode+'-'+scenario];
  let virtual=0,steps=0,used=false,out=null,failed=null;
  error='';last=null;onlyIssues=false;topPage();refresh();
  const io={demo,guard,transport:elmLabel(),vin:demo?'VF1BZ000001234567':currentVIN(),engine:demo?'':liveVehicle()?.autoInfo?.fingerprint,
   catalogOnly:!j.demo&&(!physical||!['6','8'].includes(proto)),secondary:!j.demo&&j.scan.autoInfo?.address==='15',
   observed:j.demo?[]:j.scan.modules,
   now:()=>j.demo?virtual:performance.now(),
   wait:async ms=>{if(j.demo)virtual+=ms;else await sleep(Math.min(ms,120))},
   update:(title,n)=>{
    if(!$('haStage')||j.cancelled)return;
    if(!j.demo&&!j.networkPass)n*=0.8;
    $('haStage').textContent=uiLang.text(title);
    $('haBar').style.width=Math.round(n)+'%';$('haPercent').textContent=uiLang.text(Math.round(n)+'%');
   },
   onReply:()=>ecuReply(),
   exchange:async route=>{
    guard();
    if(j.demo){
     virtual+=8;
     if(++steps%6===0)await sleep(20);
     return demoTable[route]||'NO DATA';
    }
    used=true;
    let raw;
    try{raw=await bridge('auditRead',route)}catch(e){e.linkLost=true;throw e}
    guard();
    if(raw.startsWith('!'))throw Error(({'!PROTOCOL':'Απαιτείται CAN 11 bit.','!PAUSE':'Ο έλεγχος διακόπηκε.','!BLOCK':'Απορρίφθηκε μη επιτρεπόμενο αίτημα.'})[raw]||'Ο ELM327 δεν επιβεβαίωσε τις απαιτούμενες ρυθμίσεις CAN.');
    return raw;
   }};
  try{
   // Wait for the previous gauge exchange and the automatic module reader to release the ELM channel.
   while(liveWorker||sigRun){guard();await sleep(25)}
   guard();
   if(!j.demo)await readMotorName(j.scan,j.epoch,()=>{guard();return true});
   guard();
   let profile=auditProfiles[j.project];
   const local=!j.demo&&j.project!=='OBD'&&await legacyEngineAudit.profile(j,io);
   if(local)profile=local;
   else if(j.project==='OBD'){
    if(!canMode)await ecuLive.headers(j.epoch,()=>{guard();return true});
    const rx=canMode?source():ecuLive.engine()?.split(':')[1];
    guard();
    profile=auditCore.obdProfile(auditProfiles.X95,rx);
    const q=physical&&rx==='7E8'&&qashqaiMatch(j.scan);
    io.vinCommand=q&&!j.scan.vinSources['0902']?'22F190':'0902';
    let pollingFunctional=false;
    // Keep a single header for a complete Mode 01 polling interval.
    if(q&&j.scan.obdFunctional)io.withPoll=poll=>functionalOBD(j.epoch,async()=>{
     pollingFunctional=true;
     try{guard();return await poll()}finally{pollingFunctional=false}
    });
    io.functional=cmd=>!!(physical&&rx==='7E8'&&(cmd==='0902'?j.scan.vinFunctional:q&&j.scan.obdFunctional&&cmd.startsWith('01')));
    io.exchange=async route=>{
     guard();
     const cmd=route.split('/')[1];
     if(!standardReady(j.scan)||!(cmd===io.vinCommand||/^01(?:05|0B|0C|0D|0F|10|23|33|42|5C)$/.test(cmd)))
      throw Error('Αδυναμία επαλήθευσης VIN κινητήρα.');
     if(pollingFunctional){
      if(!cmd.startsWith('01')||!io.functional(cmd))throw Error('Διακοπή ελέγχου.');
      return send(cmd,j.epoch);
     }
     if(io.functional(cmd))return functionalOBD(j.epoch,()=>{guard();return send(cmd,j.epoch)});
     return send(cmd,j.epoch);
    };
   }
   out=await auditCore.run(profile,opts,io,seconds*1000);
   if(!j.demo){
    if(used){
     used=false;
     try{await bridge('auditEnd')}catch(e){e.linkLost=true;throw e}
    }
    guard();j.networkPass=true;
    out.vehicle={model:j.scan.model,project:j.scan.project,label:j.scan.vehicle||(j.project==='OBD'?'OBD':vehicleName()),
      vin_suffix:j.scan.vin.slice(-6),engine_family:j.scan.autoInfo?.family||'',
      engine_address:profile.single?profile.modules.ecm.rx:j.scan.autoInfo?.address||'7A',engine_version:j.scan.autoInfo?.fingerprint||''};
    if(motorLabel(j.scan)){
     out.vehicle.engine_code=motorLabel(j.scan).split(' ')[0];
     out.vehicle.engine_code_source=partnerBody(j.scan.vin)?.[2]?'VIN':local?'7E8/2180':'7E8/22F80A';
    }
    if(j.project!=='OBD')await dciNetwork.run(j,io,out);
    guard();
   }
  }catch(e){failed=e;if(e.lost)e.linkLost=true}
  finally{
   if(used&&epoch===j.epoch&&online&&!failed?.linkLost){
    try{await bridge('auditEnd')}catch(e){failed=e;failed.linkLost=true}
   }
   if(job===j)job=null;
   if(epoch===j.epoch&&online){
    if(failed?.linkLost){failedRead(failed,j.epoch);return}
    if(!j.discard){
     if(j.cancelled)error='Ο έλεγχος διακόπηκε. Δεν αποθηκεύτηκαν ημιτελή αποτελέσματα.';
     else if(failed)error=failed.message;
     else if(out){
      last=out;
      try{remember(out)}catch(e){alertNote('Δεν αποθηκεύτηκε η αναφορά. Χρησιμοποίησε την εξαγωγή.')}
     }
    }
    refresh();if(tab===1)pumpGauges();
   }
   syncReadingScreen();
  }
 }
 function selector(k,items,current){
  return `<div class="haChoice">${Object.entries(items).map(([v,label])=>`<button aria-pressed="${current===v}" onclick="sensorAudit.choose('${k}','${v}')">${esc(label)}</button>`).join('')}</div>`;
 }
 function form(){
  const issue=unavailable();
  const fields=mode==='KOEO'?['cold']:mode==='IDLE'?['steady']:['straight','steady'];
  return `<div class="haForm">
    <div class="haIdentity">${ring('chip')}<div><b>${esc(demo?'Renault Mégane 3 (X95)':key()==='OBD'&&!liveVehicle()?.vehicle?'OBD':vehicleName())}</b><small>${demo?'Εικονικό όχημα · SID305':esc([vinSuffix(),motorLabel(liveVehicle()),liveVehicle()?.autoInfo?.family].filter(Boolean).join(' · '))}</small></div></div>
    ${issue?notice(esc(issue),'warn')+act('car','Προφίλ οχήματος','navigate(7)','alt')+ecuLive.entry():`<div class="card haPad">
     <h3>Κατάσταση οχήματος</h3>
     ${key()==='OBD'?hint('Μόνο αισθητήρες κινητήρα OBD · Ενδεικτικά όρια'):''}
     ${selector('mode',{KOEO:'Ανάφλεξη',IDLE:'Ρελαντί',ROAD_LOAD:'Πορεία'},mode)}
     <p class="haExplain"><b>${mode}</b> · ${modes[mode][1]}</p>
     ${fields.map(k=>`<label class="haCheck"><input type="checkbox" ${flags[k]?'checked':''} onchange="sensorAudit.choose('${k}',this.checked)"><span>${options[k]}</span></label>`).join('')}
     <div class="haDuration"><span>Δειγματοληψία</span><select aria-label="Διάρκεια δειγματοληψίας" onchange="sensorAudit.choose('seconds',this.value)">${[6,15,30].map(v=>`<option value="${v}" ${v===seconds?'selected':''}>${v} δευτ.</option>`).join('')}</select></div>
    </div>
    ${demo?`<div class="card haPad"><h3>Σενάριο επίδειξης</h3>${selector('scenario',scenarios,scenario)}</div>`:''}
    ${act('scan','Έναρξη ελέγχου','sensorAudit.start()')}
    ${ecuLive.entry()}
    <div class="haLegend"><b>Γρήγορα · 200 ms</b><span>Στροφές, πίεση ράγας και τροχοί</span><b>Αργά · 1.500 ms</b><span>Θερμοκρασίες, μπαταρία και λοιπά σήματα</span></div>
    ${hint('Μόνο ανάγνωση. Η αναγνώριση των μονάδων προηγείται της δειγματοληψίας. Ο ρυθμός εξαρτάται από τον αντάπτορα και το όχημα.')}`}
   </div>`;
 }
 function item(label,value,status,why){
  return `<div class="haItem"><div><b>${esc(label)}</b><strong>${value}</strong></div><div>${badge(status)}<small>${esc(why)}</small></div></div>`;
 }
 function result(r,print=false){
  const modules=Object.entries(r.modules),all=modules.flatMap(([,m])=>Object.values(m.sensors));
  const declared=Object.keys(options).filter(k=>r.conditions[k]).map(k=>options[k]);
  const physical=modules.filter(([,m])=>!m.via),lists=physical.filter(([,m])=>m.dtc_read==='PASS').length;
  const codeCount=modules.reduce((n,[,m])=>n+m.dtcs.length,0);
  const ok=r.mode_confirmed,counts=Object.keys(names).map(k=>[k,all.filter(x=>x.status===k).length]);
  const filter=!print&&onlyIssues;
  const checks=r.checks.filter(c=>!filter||c.status!=='PASS');
  let html=`<div class="card haScore">
   <div class="spread"><b>${modes[r.conditions.mode][0]} · ${r.conditions.mode}</b>${badge(r.status)}</div>
   <small>${esc(shortDate(Date.parse(r.started_utc)))} · ${esc(r.profile)}</small>
   ${r.vehicle?`<small>${esc([r.vehicle.label,r.vehicle.engine_code,r.vehicle.engine_family,'VIN · •••'+r.vehicle.vin_suffix].filter(Boolean).join(' · '))}</small>`:''}
   ${declared.length?'<small>'+esc(declared.join(' · '))+'</small>':''}
   <div class="haCounts">${counts.map(([k,n])=>`<div class="ha${k}"><strong>${n}</strong><span>${names[k]}</span></div>`).join('')}</div>
   <small>${all.filter(s=>s.value!==null).length} μετρήσεις${r.modules.srs?' · SRS · '+(r.modules.srs.dtc_read==='PASS'?'3 πεδία από κωδικούς':'χωρίς λίστα κωδικών'):''}</small>
   <small>Κωδικοί · ${lists||codeCount?codeCount:'—'} · Λίστες μονάδων ${lists}/${physical.length} · ${r.trace.length} αιτήματα</small>
   </div>
   ${!ok?notice('Οι στροφές ή η ταχύτητα δεν επιβεβαίωσαν την κατάσταση. Οι αντίστοιχες συγκρίσεις παραλείφθηκαν.','warn'):''}
   ${r.partial?notice('Μερική κάλυψη. Δες ποια δεδομένα έλειπαν ανά μονάδα.','warn'):''}
   ${print?'':`<div class="haActions">${act('scan','Νέος έλεγχος','sensorAudit.again()','alt')}${act('share','Εξαγωγή','sensorAudit.share()','line')}</div>
   ${ecuLive.entry()}
   <label class="haCheck"><input type="checkbox" ${filter?'checked':''} onchange="sensorAudit.filter(this.checked)">Απόκρυψη επιτυχών ελέγχων</label>`}
   <h3>Συγκρίσεις αισθητήρων</h3>
   <div class="card haTable">${checks.map(c=>item(c.label,c.delta==null?'—':'Δ '+fmt(c.delta,c.unit),c.status,c.note||'Προσοχή πάνω από '+c.warn+' · Απόκλιση πάνω από '+c.fail+' '+c.unit)).join('')||'<p class="pad">Δεν υπάρχουν άλλες συγκρίσεις.</p>'}</div>`;
  if(r.trends.length)html+=`<div class="card haPad"><h3>Συσχέτιση στην πορεία</h3>${r.trends.map(t=>kv(t.label,t.note||'r = '+t.pearson+' · '+t.pairs+' ζεύγη')).join('')}<small>Περιγραφική συσχέτιση σημάτων, χωρίς βαθμολόγηση.</small></div>`;
  html+=`<h3>Αποτελέσματα ανά μονάδα</h3>`;
  for(const [role,m] of modules){
   const bms=role==='bms'&&m.via?Object.entries(r.modules[m.via]?.sensors||{}).filter(([k,s])=>k.startsWith('bms.')&&s.source===m.via):[];
   const owner=bms.length?r.modules[m.via]:null;
   const displayed=bms.length?{...m.sensors,...Object.fromEntries(bms)}:m.sensors;
   const visible=Object.entries(displayed).filter(([k,s])=>!(role==='upc'&&k.startsWith('bms.')&&r.modules.bms?.via==='upc'&&s.source==='upc'));
   const total=visible.filter(([,s])=>s.value!==null).length;
   const grade=owner?['FAIL','WARN','PASS'].find(q=>visible.some(([,s])=>s.status===q))||'UNSUPPORTED':m.status;
   const rows=visible.filter(([,s])=>!filter||s.status!=='PASS');
   if(filter&&!rows.length&&grade==='PASS'&&m.dtc_read==='PASS')continue;
   html+=`<details class="card haModule" ${print?'open':''}><summary><div><b>${esc(labels[role]||m.label)}</b><small>${esc(role.toUpperCase())} · ${role==='srs'?'Μόνο κωδικοί':total+' τιμές'}${m.dtcs.length?' · '+m.dtcs.length+' κωδ.':''}</small></div>${badge(grade)}${icon('right')}</summary>
   <div class="haDetail">${esc([m.via?'Μέσω '+m.via.toUpperCase()+(owner?' · '+owner.rx:''):m.tx?m.tx+' → '+m.rx:'',m.variant,m.note,m.dtc_note].filter(Boolean).join(' · '))}</div>
   ${m.dtcs.map(d=>`<div class="haDtc"><b>${esc(d.code)} · ${esc(m.sensors[d.sensor]?.label||'Χωρίς αντιστοίχιση')}</b><small>${esc(d.flags.join(' · '))}</small>${d.freeze_note?`<small>${esc(d.freeze_note)}</small>`:''}</div>`).join('')}
   ${m.freeze_frames.map(f=>`<div class="haDetail"><b>Στιγμιότυπο ${esc(f.code+' · '+f.source)}</b>${Object.entries(f.values).map(([k,v])=>`<small>${esc(m.sensors[k].label)} · ${fmt(v,m.sensors[k].unit)}</small>`).join('')}</div>`).join('')}
   ${rows.map(([,s])=>{
    const notes=[s.limits?'Όρια '+s.limits.join(' – ')+' '+s.unit:'',s.age_ms!=null?'Ηλικία '+Math.round(s.age_ms)+' ms':'',s.note,...s.reasons].filter(Boolean);
    return item(s.label,fmt(s.value,s.unit),s.status,notes.join(' · '));
   }).join('')}</details>`;
  }
  html+=`<div class="card haPad"><h3>Ρυθμός μετρήσεων</h3>${['fast','slow'].map(g=>{
    const intervals=r.timing.filter(t=>t.group===g&&t.mean_ms!=null);
    const mean=intervals.length?Math.round(intervals.reduce((sum,t)=>sum+t.mean_ms,0)/intervals.length)+' ms':'—';
    const max=intervals.length?Math.round(Math.max(...intervals.map(t=>t.max_ms)))+' ms':'—';
    return kv((g==='fast'?'Γρήγορα':'Αργά')+' · στόχος '+r.periods[g]+' ms','Μέσος χρόνος '+mean+' · Μέγιστος '+max);
   }).join('')}<small>${r.simulated?'Εικονικός χρόνος. ':''}Οι παλιές τιμές εξαιρούνται από τις συγκρίσεις.</small></div>
   ${hint('Τα όρια του προφίλ είναι ενδεικτικά. Μια απόκλιση χρειάζεται επαλήθευση. Στους αερόσακους ελέγχονται μόνο οι αναφερόμενοι κωδικοί.') }`;
  if(r.network_modules?.length){
   const network=r.network_modules.filter(m=>!filter||m.status!=='PASS'||m.values.some(s=>!s.limits));
   html+=`<h3>Πρόσθετες μονάδες και μετρήσεις</h3>
    <p class="haExplain">Οι τιμές είναι στιγμιότυπα ανά μονάδα. Βαθμολογούνται μόνο όσα πεδία έχουν όρια.</p>`;
   for(const m of network){
    html+=`<details class="card haModule" ${print?'open':''}><summary><div><b>${esc(m.label)}</b><small>${esc(m.source_ecu_id)} · ${m.values.length} τιμές</small></div>${badge(m.status)}${icon('right')}</summary>
     <div class="haDetail">${esc([m.project,m.variant,m.note].filter(Boolean).join(' · '))}</div>
     ${m.values.filter(s=>!filter||s.status!=='PASS').map(s=>item(s.label,typeof s.value==='number'?fmt(s.value,s.unit):esc(s.value),s.status,s.request+(s.limits?' · Όρια '+s.limits.join(' – '):'')+' · '+plotTime(s.at))).join('')}</details>`;
   }
  }
  return html;
 }

 function page(){
  const title=titleStrip('Έλεγχος αισθητήρων',job?'':`<button class="iconKey" aria-label="Ιστορικό ελέγχων" onclick="sensorAudit.list()">${icon('history')}</button>`);
  if(job)return title+`<div class="card haRunning" role="status">${ring('scan')}
   <h2 id="haPercent">0%</h2><div class="haProgress"><div id="haBar"></div></div>
   <b id="haStage">Προετοιμασία ελέγχου…</b><small>${modes[mode][0]} · ${demo?'Εικονικές τιμές':elmLabel()}</small>
   ${act('close','Διακοπή ελέγχου','sensorAudit.cancel()','line mt')}</div>`;
  const ts=sessions().find(x=>x.ts===last?.savedAt)?.ts;
  return title+`<div class="haPage">${error?notice(esc(error),'warn'):''}${last?result(last):form()}
   ${last&&ts?txt('trash','Διαγραφή αναφοράς',`sensorAudit.remove(${ts})`):''}
   </div>`;
 }
 function share(){
  if(!last)return;
  show('Εξαγωγή αναφοράς',`<div class="stack"><div class="menuList">
   ${menuRow('file','Αναφορά HTML','Ελληνική αναφορά για ανάγνωση και εκτύπωση',"sensorAudit.save('html')")}
   ${menuRow('chip','Δεδομένα JSON','Τιμές, κωδικοί και χρόνοι απαντήσεων',"sensorAudit.save('json')")}</div>
   ${hint('Το πλήρες VIN αποκρύπτεται. Τα δεδομένα μπορεί να περιλαμβάνουν αναγνωριστικά μονάδων.')}</div>`);
 }
 function reportHtml(r){
  const style=document.querySelector('style').textContent;
  return `<!doctype html><html lang="${uiLang.code}"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Dci Doctor · Έλεγχος αισθητήρων</title>
   <style>${style.replace(/url\(data:image\/png;base64,[^)]+\)/g,'none')}
   body{padding:18px;max-width:860px;margin:auto;background:white;color:#102334}h1{margin:8px 0 16px}
   details, .haItem{break-inside:avoid}summary svg{display:none}.haModule>summary{cursor:default}
   </style><body><b>Dci Doctor · ${r.simulated?'Εικονικά δεδομένα':'Ανάγνωση οχήματος'}</b><h1>Έλεγχος αισθητήρων</h1>
   <div class="haPage">${result(r,true)}</div></body></html>`;
 }
 async function save(kind){
  if(!last||!['html','json'].includes(kind))return;
  const body=kind==='html'?uiLang.html(reportHtml(last)):JSON.stringify(last,(_key,value)=>uiLang.text(value),2);
  hide();
  try{
   if(native){
    if(await bridge('exportAudit',body)==='OK')alertNote('Αποθηκεύτηκε η αναφορά.');
   }else{
    const url=URL.createObjectURL(new Blob([body],{type:kind==='html'?'text/html':'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='Dci-Doctor-Audit-'+Date.now()+'.'+kind;
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
   }
  }catch(e){alertNote(e.message)}
 }
 return {page,start,cancel,reset,running:active,choose,list,open,remove,share,save,
  again(){last=null;error='';flags={};refresh();topPage()},
  filter(on){onlyIssues=on;refresh()}};
})();

