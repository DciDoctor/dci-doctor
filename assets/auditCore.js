'use strict';
// Same profiles, response lengths, units and plausibility rules as K9K Audit.
// IO is injected. Only the Android bridge can address a physical module.
const auditCore=(()=>{
 const specOBD={
  '05':['ecm.coolant',1,1,-40],'0B':['ecm.map',1,10,0],'0C':['ecm.rpm',2,.25,0],
  '0D':['ecm.speed',1,1,0],'0F':['ecm.iat',1,1,-40],'10':['ecm.maf',2,.01,0],
  '23':['ecm.rail',2,.1,0],'33':['ecm.baro',1,10,0],'42':['ecm.voltage',2,.001,0]
 };
 const levels=['UNSUPPORTED','PASS','WARN','FAIL'];
 const worst=list=>levels[list.reduce((n,k)=>Math.max(n,levels.indexOf(k)),0)];
 const grade=(n,c)=>n>c.fail?'FAIL':n>c.warn?'WARN':'PASS';
 const rounded=v=>Math.round(v*100)/100;
 function decode(f,a){
  if(!a||a.length!==f.length)throw Error('Μη αναμενόμενο μήκος.');
  if(f.reject_bits?.some(i=>a[i>>3]&(128>>(i%8))))throw Error('Ένδειξη ακυρότητας από τη μονάδα.');
  let value=0;
  // Bit-by-bit also supports wide and unaligned fields without 32-bit truncation.
  for(let i=0;i<f.bits;i++){
   const little=f.endian==='little',p=f.bit+(little?f.bits-i-1:i);
   value=2*value+((a[p>>3]>>(little?p%8:7-p%8))&1);
  }
  if(f.invalid?.includes(value))throw Error('Δεσμευμένη τιμή.');
  if(f.signed&&value>=2**(f.bits-1))value-=2**f.bits;
  const n=(value*(f.scale??1)+(f.offset??0))/(f.divisor??1);
  if(!Number.isFinite(n))throw Error('Μη έγκυρη τιμή.');
  return n;
 }
 function code(a){return 'PCBU'[a[0]>>6]+hex(a[0]&63)+hex(a[1])}
 function trouble(a,mapping={},srs=false){
  if(!a?.[0]||(a.length-1)%4)throw Error('Ατελής απάντηση κωδικών.');
  const faults=[];
  for(let i=1;i<a.length;i+=4){
   const b=a.slice(i,i+3),status=a[0]&a[i+3];
   if(!(status&175)||!num(b))continue;
   const base=code(b),full=base+'-'+hex(b[2]),sensor=mapping[full]||mapping[base]||null;
   const flags=[[1,'Ενεργό'],[2,'Στον τρέχοντα κύκλο'],[4,'Εκκρεμές'],[8,'Επιβεβαιωμένο'],[32,'Καταγεγραμμένο από την τελευταία διαγραφή'],[128,'Αίτημα λυχνίας']].filter(v=>v[0]&status).map(v=>v[1]);
   if(srs&&sensor==='srs.squib'&&[26,27].includes(b[2]))flags.push('Αντίσταση κυκλώματος '+(b[2]===26?'κάτω':'πάνω')+' από το όριο');
   faults.push({code:full,source:'UDS',raw:pack(b),status_byte:hex(status),level:status&1?'FAIL':'WARN',sensor,flags});
  }
  return faults;
 }
 function snapshot(a,d,fields){
  if(!a||a.length<6||pack(a.slice(0,3))!==d.raw)throw Error('Μη έγκυρο στιγμιότυπο.');
  const records=[];
  let i=4;
  while(i<a.length){
   const record=a[i++],count=a[i++],values={};
   if(!count)throw Error('Ελλιπής εγγραφή.');
   for(let j=0;j<count;j++){
    const cmd='22'+pack(a.slice(i,i+2));i+=2;
    const group=Object.entries(fields).filter(([,f])=>f.cmd===cmd);
    if(!group.length)throw Error('Άγνωστο αναγνωριστικό στιγμιοτύπου.');
    const n=group[0][1].length;
    for(const [k,f] of group){
     if(k in values)throw Error('Διπλό αναγνωριστικό.');
     values[k]=decode(f,a.slice(i,i+n));
    }
    i+=n;
   }
   records.push({source:'UDS',code:d.code,record,values});
  }
  return records;
 }
 function evaluate(p,r,signals,history){
  const opts=r.conditions,mode=opts.mode,modules=r.modules;
  const rpm=signals['ecm.rpm'],speed=signals['ecm.speed'];
  const idle=p.catalog['ecm.rpm'].by_mode?.IDLE;
  let ok=rpm.value!==null&&speed.value!==null&&
   (mode==='KOEO'?rpm.window_min===0&&rpm.window_max===0:rpm.window_min>0)&&
   (mode==='ROAD_LOAD'?speed.window_min>=3:speed.window_max<=2);
  if(mode==='IDLE'&&idle&&(rpm.window_min<idle[0]||rpm.window_max>idle[1]))ok=false;
  r.mode_confirmed=ok;
  for(const [k,s] of Object.entries(signals)){
   const spec=p.catalog[k],m=modules[s.source||k.split('.')[0]];
   m.sensors[k]=s;
   if(spec.dtc_only){
    if(m.dtc_read==='PASS'){
     s.status='PASS';s.note='Δεν αναφέρθηκε σχετικός κωδικός. Χωρίς φυσική μέτρηση.';
    }else s.note='Δεν υπάρχει έγκυρη λίστα κωδικών.';
    continue;
   }
   if(s.value===null){if(!m.present&&m.note&&!m.via)s.note=m.note;continue}
   if(m.via)m.present=true;
   if(spec.modes&&!spec.modes.includes(mode)||!ok&&(spec.by_mode?.[mode]||spec.modes)){
    s.note='Δεν επιβεβαιώθηκαν οι συνθήκες.';continue;
   }
   const [lo,hi]=s.limits=spec.by_mode?.[mode]||[spec.minimum,spec.maximum];
   s.status=s.value>=lo&&s.value<=hi?'PASS':'FAIL';
   if(s.status==='FAIL')s.reasons.push('Εκτός ορίων προφίλ.');
  }
  const unmet={cold:'Δεν επιβεβαιώθηκε πολύωρη ακινησία.',straight:'Δεν επιβεβαιώθηκε ευθεία.',steady:'Δεν επιβεβαιώθηκε σταθερό φορτίο.',calibrated:'Δεν επιβεβαιώθηκε βαθμονομημένο σημείο.'};
  for(const c of p.checks){
   if(!c.modes.includes(mode))continue;
   const list=c.keys.map(k=>signals[k]);
   const entry={...c,status:'UNSUPPORTED',unit:list[0].unit,note:''};
   r.checks.push(entry);
   if(!ok)entry.note='Οι στροφές ή η ταχύτητα δεν επιβεβαιώνουν την επιλεγμένη κατάσταση.';
   else if(c.condition!=='always'&&!opts[c.condition])entry.note=unmet[c.condition];
   else if(list.some(s=>s.status==='UNSUPPORTED'))entry.note='Λείπει έγκυρη πρόσφατη μέτρηση.';
   else{
    const ages=list.map(s=>s.age_ms);
    entry.skew_ms=rounded(Math.max(...ages)-Math.min(...ages));
    if(entry.skew_ms>c.max_skew_ms){entry.note='Μεγάλη χρονική διαφορά δειγμάτων.';continue}
    const vals=list.map(s=>s.value);
    const delta=c.test==='spread'?Math.max(...vals)-Math.min(...vals):Math.max(...vals.map(v=>Math.abs(v-c.expected)));
    entry.delta=+delta.toFixed(6);
    entry.status=grade(entry.delta,c);
    if(entry.status!=='PASS')for(const s of list){
     const rating=c.test==='spread'?'WARN':grade(Math.abs(s.value-c.expected),c);
     if(rating==='PASS')continue;
     s.status=worst([s.status,rating]);s.reasons.push(c.label+' · χρειάζεται επαλήθευση.');
    }
   }
  }
  for(const t of p.trends||[]){
   if(!t.modes.includes(mode))continue;
   const trend={...t,pairs:0,pearson:null,note:''};r.trends.push(trend);
   if(!ok||t.keys.some(k=>signals[k].value===null)){trend.note='Χωρίς πρόσφατες τιμές ή έγκυρες συνθήκες.';continue}
   const [x,y]=t.keys.map(k=>history[k]),pairs=[];
   let j=0;
   for(const [at,v] of x){
    while(j<y.length&&y[j][0]<at-t.max_skew_ms)j++;
    if(j<y.length&&Math.abs(at-y[j][0])<=t.max_skew_ms)pairs.push([v,y[j++][1]]);
   }
   trend.pairs=pairs.length;
   if(pairs.length<t.min_pairs){trend.note='Ανεπαρκή συγχρονισμένα ζεύγη.';continue}
   if([0,1].some(i=>new Set(pairs.map(v=>v[i])).size<2)){trend.note='Σταθερή τιμή σε ένα ή και στα δύο σήματα.';continue}
   const [mx,my]=[0,1].map(i=>pairs.reduce((a,b)=>a+b[i],0)/pairs.length);
   let xy=0,xx=0,yy=0;
   for(const [u,v] of pairs){xx+=(u-mx)**2;yy+=(v-my)**2;xy+=(u-mx)*(v-my)}
   trend.pearson=+Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))).toFixed(5);
  }
  for(const [role,m] of Object.entries(modules)){
   for(const d of m.dtcs){
    d.frames=m.freeze_frames.map((f,i)=>f.code===d.code||f.source==='OBD'&&d.code.split('-')[0]===f.code?i:-1).filter(i=>i>=0);
    const s=signals[d.sensor];
    if(!s||s.source&&s.source!==role)continue;
    s.dtcs.push(d.code);
    if(p.catalog[d.sensor].dtc_only)s.note='Ένδειξη από κωδικό της μονάδας.';
    if(s.status!=='UNSUPPORTED'||p.catalog[d.sensor].dtc_only)s.status=worst([s.status,d.level]);
    s.reasons.push('Σχετικό κύκλωμα · '+d.code);
    d.live_value=s.value;
    d.frozen_values=d.frames.map(i=>m.freeze_frames[i].values[d.sensor]).filter(Number.isFinite);
   }
   const rows=Object.values(m.sensors);
   m.measured=rows.filter(s=>s.value!==null).length;
   m.unsupported=rows.filter(s=>s.status==='UNSUPPORTED').length;
   const local=r.checks.filter(c=>c.keys.every(k=>k.startsWith(role+'.')));
   m.status=worst([...rows,...local].map(s=>s.status).concat(m.dtcs.map(d=>d.level)));
  }
  r.partial=Object.values(modules).some(m=>m.unsupported||!m.via&&m.dtc_read!=='PASS')||
    r.checks.some(c=>c.status==='UNSUPPORTED'&&(c.condition==='always'||opts[c.condition]));
  r.status=worst([...Object.values(modules),...r.checks].map(s=>s.status));
  if(r.status==='PASS'&&(!ok||r.partial))r.status='WARN';
 }
 async function collect(p,r,matched,ask,io,duration,registry){
  const signals={},jobs=new Map(),history={};
  for(const t of p.trends||[])if(t.modes.includes(r.conditions.mode))for(const k of t.keys)history[k]=[];
  for(const [k,s] of Object.entries(p.catalog)){
   signals[k]={is_active:false,source_ecu_id:null,label:s.label,unit:s.unit,value:null,samples:0,attempts:0,status:'UNSUPPORTED',reasons:[],dtcs:[],poll_group:s.poll_group||null,stale_ms:s.stale_ms||null,note:'Χωρίς αντιστοίχιση για την έκδοση ECU.'};
  }
  for(const [role,v] of Object.entries(matched)){
   for(const [k,f] of Object.entries(v.signals||{})){
    if(!signals[k]||signals[k].source||!ecuSource(p.modules[role].rx))throw Error('Αμφίβολη πηγή μέτρησης.');
    const id=role+'/'+f.cmd;
    if(!jobs.has(id))jobs.set(id,{role,cmd:f.cmd,group:'slow',next:0,fields:[],times:[],errors:0});
    const job=jobs.get(id);
    job.fields.push([k,f]);
    if(p.catalog[k].poll_group==='fast')job.group='fast';
    Object.assign(signals[k],{request:f.cmd,source:role,source_ecu_id:ecuSource(p.modules[role].rx),note:'Δεν πρόλαβε να διαβαστεί.'});
   }
  }
  const all=[...jobs.values()],nf=all.filter(j=>j.group==='fast').length,ns=all.length-nf;
  const rf=nf/p.periods.fast,rs=ns/p.periods.slow;
  const fair=rs?Math.max(1,Math.round(rf/rs)):Math.max(1,nf);
  const start=io.now(),stop=start+duration;
  let fast=0,cost=0;
  while(all.length&&io.now()<stop){
   io.guard();
   const now=io.now(),ready=all.filter(j=>j.next<=now);
   if(!ready.length){await io.wait(Math.min(stop-now,Math.min(...all.map(j=>j.next))-now));continue}
   const preferred=fast<(cost*(rf+rs)>.88?fair:Math.max(nf,1))?'fast':'slow';
   ready.sort((a,b)=>Number(b.group===preferred)-Number(a.group===preferred)||a.next-b.next);
   const job=ready[0],group=job.group;
   fast=group==='fast'?fast+1:0;
   job.times.push(now);
   io.update('Μετρήσεις · '+r.modules[job.role].label,35+64*(now-start)/duration);
   const result=await ask(job.role,job.cmd,group),t=io.now();
   cost=cost ? .85*cost+.15*(t-now):t-now;
   for(const [k,f] of job.fields){
    const s=signals[k];s.attempts++;
    try{
     if(!result.data||result.source_ecu_id!==s.source_ecu_id)throw Error(result.note||'Άγνωστη πηγή.');
     const value=decode(f,result.data);
     Object.assign(s,{value,ms:t,samples:s.samples+1,note:''});
     if(k==='ecm.rpm'||k==='ecm.speed'){
      s.window_min=Math.min(s.window_min??value,value);
      s.window_max=Math.max(s.window_max??value,value);
     }
     if(history[k])history[k].push([t-start,value]);
    }catch(e){s.value=null;s.note=e.message}
    const valid=Number.isFinite(s.value);
    registry.ingest({id:k,scope:'audit',source_ecu_id:s.source_ecu_id,value:s.value,
     valid,is_active:valid,supported:valid,at:t,stale_ms:s.stale_ms});
   }
   job.errors=result.data?0:job.errors+1;
   job.next=Math.max(now+Math.max(p.periods[group],1000*Math.min(4,job.errors)),t+1);
   await io.wait(2);
  }
  const end=io.now();r.sampling_ms=rounded(end-start);
  r.timing=all.map(j=>{
   const gaps=j.times.slice(1).map((t,i)=>t-j.times[i]);
   return {module:j.role,request:j.cmd,group:j.group,target_ms:p.periods[j.group],attempts:j.times.length,
    mean_ms:gaps.length?rounded(gaps.reduce((a,b)=>a+b,0)/gaps.length):null,max_ms:gaps.length?rounded(Math.max(...gaps)):null};
  });
  for(const s of Object.values(signals))if(s.ms!=null){
   const age=end-s.ms;s.age_ms=rounded(age);delete s.ms;
   if(age>s.stale_ms){s.value=null;s.note='Παλιά μέτρηση · υπέρβαση '+s.stale_ms+' ms.'}
  }
  for(const [key,s] of Object.entries(signals)){
   const active=registry.get(s.source_ecu_id,'audit',key,end);
   s.is_active=active?.is_active===true;
   s.value=active?.value??null;
  }
  evaluate(p,r,signals,history);
 }

 // A single, verified engine responder. The generic profile never
 // inherits Renault module addresses, DIDs, routines or fault lists.
 function singleEngine(base,rx,fields,book=null){
  if(!ecuSource(rx)||!fields['ecm.rpm']||!fields['ecm.speed'])throw Error('Αδυναμία επαλήθευσης VIN κινητήρα.');
  const fit=c=>c.keys.every(k=>fields[k]);
  const tx=rx==='7E8'?'7E0':rx==='18DAF110'?'18DB33F1':rx;
  return {name:book?.file||'OBD',mock:false,periods:base.periods,single:true,book,fields,
   catalog:Object.fromEntries(Object.keys(fields).map(k=>[k,base.catalog[k]])),
   modules:{ecm:{label:book?'Κινητήρας':'Κινητήρας · OBD',tx,rx}},
   checks:base.checks.filter(fit),trends:(base.trends||[]).filter(fit)};
 }
 function obdProfile(base,rx){
  const fields={};
  for(const [pid,[k,n,scale,offset]] of Object.entries({...specOBD,'5C':['ecm.oil',1,1,-40]})){
   fields[k]={cmd:'01'+pid,length:n,scale,offset,bits:n*8,bit:0,invalid:[2**(n*8)-1]};
  }
  return singleEngine(base,rx,fields);
 }
 async function run(p,conditions,io,duration=6000){
  if(p.mock!==io.demo||!['KOEO','IDLE','ROAD_LOAD'].includes(conditions.mode)||
     conditions.cold&&conditions.mode!=='KOEO'||conditions.straight&&conditions.mode!=='ROAD_LOAD'||
     conditions.steady&&conditions.mode==='KOEO'||duration<1000||duration>30000)throw Error('Μη έγκυρο προφίλ ή συνθήκες.');
  const r={version:1,profile:p.name,simulated:io.demo,transport:io.demo?'VirtualELM':(io.transport||'ELM327 Bluetooth Classic'),
   started_utc:new Date().toISOString(),conditions,mode_confirmed:false,partial:true,status:'UNSUPPORTED',responders:[],
   periods:p.periods,modules:{},checks:[],trends:[],trace:[]};
  const matched={},t0=io.now(),registry=createEcuStore(()=>io.now());
  async function ask(role,cmd,stage){
   io.guard();
   const broadcast=role==='broadcast',m=broadcast?{tx:'7DF'}:p.modules[role];
   const start=io.now(),raw=await io.exchange(m.tx+'/'+cmd);
   io.guard();
   const t={stage,module:role,tx:p.single&&io.functional?.(cmd)?'7DF':m.tx,request:cmd,at_ms:rounded(start-t0),elapsed_ms:rounded(io.now()-start),responses:[],result:'OK'};
   r.trace.push(t);
   const fail=note=>{t.result=note;return {data:null,note}};
   const parsed=p.book?raw:p.single?modulePackets(raw,cmd,m.rx):frames(raw,cmd),valid=[];
   for(const packet of parsed.packets){
    const h=pack(packet.data);
    t.responses.push({rx:packet.src,ms:t.elapsed_ms,hex:cmd==='0902'||cmd==='2181'||cmd==='22F190'?'[VIN]':h});
    if(!broadcast&&packet.src!==m.rx){
     if(!parsed.bad&&['fast','slow'].includes(stage)&&h.startsWith(hex(parseInt(cmd.slice(0,2),16)+64)+cmd.slice(2)))
      registry.packet(ecuSource(packet.src),cmd,h);
     continue;
    }
    if(h!=='7F'+cmd.slice(0,2)+'78')valid.push(packet);
   }
   if(parsed.bad)return fail('Ατελής απάντηση CAN.');
   if(broadcast){
    r.responders=[...new Set(valid.filter(x=>/^7E[89A-F]$/.test(x.src)&&x.data.length===6&&pack(x.data).startsWith('4100')).map(x=>x.src))];
    if(!r.responders.length)return fail('Δεν επιβεβαιώθηκε απόκριση στη 7DF.');
    return {data:null};
   }
   if(valid.length!==1)return fail(valid.length?'Πολλαπλές απαντήσεις.':'Δεν λήφθηκε πλήρης απάντηση.');
   const a=valid[0].data,sid=parseInt(cmd.slice(0,2),16);
   if(a.length===3&&a[0]===127&&a[1]===sid)return fail('Άρνηση ECU · NRC '+hex(a[2]));
   const prefix=hex(sid+64)+cmd.slice(2,sid===25?4:undefined);
   if(!pack(a).startsWith(prefix)||a.length<=prefix.length/2)return fail('Ασυμφωνία υπηρεσίας ή αναγνωριστικού.');
   if(!io.demo)io.onReply();
   return {data:a.slice(prefix.length/2),note:'',source_ecu_id:ecuSource(valid[0].src)};
  }
  if(p.single){
   const {label,tx,rx}=p.modules.ecm;
   r.modules.ecm={label,tx,rx,source_ecu_id:ecuSource(rx),present:true,identified:!!p.book,
    variant:p.name,dtcs:[],dtc_read:'UNSUPPORTED',freeze_frames:[],sensors:{},note:p.book?'':'Μόνο αισθητήρες κινητήρα OBD · Ενδεικτικά όρια'};
   r.responders=[rx];
   if(!p.book){
    const cmd=io.vinCommand==='22F190'?'22F190':'0902';
    const rawVin=(await ask('ecm',cmd,'discovery')).data;
    const vin=cmd==='0902'?(rawVin?.length===18&&rawVin[0]===1?rawVin.slice(1):null):rawVin;
    if(vin?.length!==17||String.fromCharCode(...vin)!==io.vin)
     throw Error('Αδυναμία επαλήθευσης VIN κινητήρα.');
   }
   const poll=()=>collect(p,r,{ecm:{signals:p.fields}},ask,io,duration,registry);
   if(io.withPoll)await io.withPoll(poll);else await poll();
   io.guard();return r;
  }
  io.update('Αναζήτηση μονάδων στο δίκτυο',2);
  if(!io.catalogOnly)await ask('broadcast','0100','discovery');
  const roles=Object.keys(p.modules);
  for(const [idx,role] of roles.entries()){
   const mod=p.modules[role];
   const m=r.modules[role]={label:mod.label,present:false,identified:false,dtcs:[],dtc_read:'UNSUPPORTED',freeze_frames:[],sensors:{},note:''};
   io.update('Ταυτοποίηση · '+m.label,3+17*idx/roles.length);
   if(io.catalogOnly||mod.unavailable||role==='ecm'&&io.secondary){
    m.note='Δεν υπάρχει επιβεβαιωμένη αντιστοίχιση για τον συγκεκριμένο έλεγχο.';continue
   }
   if(mod.via){m.via=mod.via;m.note='Ενδείξεις μέσω '+mod.via.toUpperCase()+'.';continue}
   m.tx=mod.tx;m.rx=mod.rx;m.source_ecu_id=ecuSource(mod.rx);
   const known=io.observed?.find(a=>a.tx===mod.tx&&a.rx===mod.rx&&a.protocol==='CAN');
   if(known?.badIdentity||known?.idConflict){m.note='Ασυμφωνία στοιχείων μονάδας.';continue}
   if(role==='srs'){
    m.note='Αποκλειστικά ανάγνωση κωδικών της μονάδας.';
    matched[role]={dtcs:mod.dtcs,mask:'FF'};continue;
   }
   const read=async cmd=>(await ask(role,cmd,'discovery')).data;
   const before=r.trace.length;
   let key=legacyID(await read('2180'));
   const identityMethod=key?'L':'U';
   if(!key){
    const diag=await read('22F1A0');
    if(diag?.length===1)key=udsID(diag,await read('22F18A'),await read('22F194'),await read('22F195'),role!=='ecm');
   }
   let vin='';
   if(key||role==='ecm')for(const c of role==='ecm'?['22F190','2181']:['2181','22F190']){
    const b=await read(c);
    if(!b)continue;
    vin=b.length===17||c==='2181'&&b.length===19?String.fromCharCode(...b.slice(0,17)):'invalid';
    if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)||new Set(vin).size<2)vin='invalid';
    break;
   }
   m.present=r.trace.slice(before).some(t=>t.responses.some(x=>x.rx===mod.rx));
   if(vin==='invalid'||vin&&io.vin&&vin!==io.vin){
    if(role==='ecm')throw Error('Ασυμφωνία VIN κινητήρα. Έλεγξε τη σύνδεση του οχήματος.');
    m.note='Ασυμφωνία VIN μονάδας.';m.identity_changed=true;continue;
   }
   if(!key){m.note=m.present?'Ελλιπής ταυτότητα μονάδας.':'Χωρίς απάντηση.';continue}
   m.fingerprint=key.join(':');
   if(known?.readIdentity&&known.readIdentity!==['CAN',known.address,m.fingerprint].join(':')){
    m.note='Άλλαξε η έκδοση της μονάδας.';m.identity_changed=true;continue;
   }
   if(role==='ecm'&&io.engine&&m.fingerprint!==io.engine)throw Error('Άλλαξε η ταυτότητα του κινητήρα. Χρειάζεται νέα αναγνώριση.');
   const variants=mod.variants.filter(v=>v.ids.includes(m.fingerprint)&&(!v.method||v.method.includes(identityMethod)));
   if(variants.length!==1){m.note='Μη υποστηριζόμενη έκδοση λογισμικού.';continue}
   m.identified=true;m.variant=variants[0].name;m.vin_match=!!vin&&vin===io.vin;
   if(!vin)m.note='Επιβεβαιώθηκε το λογισμικό, χωρίς VIN μονάδας.';
   if(role==='ecm'&&vin)m.vin_suffix='…'+vin.slice(-4);
   matched[role]=variants[0];
  }
  for(const [role,v] of Object.entries(matched)){
   const m=r.modules[role];
   io.update('Συσχέτιση ενδείξεων · '+m.label,20+15*roles.indexOf(role)/roles.length);
   if(v.mask){
    const reply=await ask(role,'1902'+v.mask,'dtc');
    if(role==='srs')m.present=r.trace[r.trace.length-1].responses.some(x=>x.rx===m.rx);
    try{m.dtcs=trouble(reply.data,v.dtcs,role==='srs');m.dtc_read='PASS'}
    catch(e){m.dtc_note=reply.note||e.message}
    if(v.snapshot&&role!=='srs'){
     if(m.dtcs.length>6)m.freeze_limit=6;
     for(const fault of m.dtcs.slice(0,6)){
      const answer=await ask(role,'1904'+fault.raw+'FF','freeze');
      try{m.freeze_frames.push(...snapshot(answer.data,fault,v.signals))}
      catch(e){fault.freeze_note=answer.note||e.message}
     }
    }
   }
   if(role!=='ecm'||v.readOnly)continue;
   const codes=(await ask(role,'03','dtc')).data;
   if(codes&&codes.length===1+2*codes[0]){
    m.obd_read='PASS';
    for(let i=1;i<codes.length;i+=2){
     const key=code(codes.slice(i,i+2));
     if(key==='P0000'||m.dtcs.some(d=>d.code.split('-')[0]===key))continue;
     m.dtcs.push({code:key,level:'WARN',sensor:v.dtcs?.[key]||null,source:'OBD',flags:['Αποθηκευμένο']});
    }
   }
   const cause=(await ask(role,'020200','freeze')).data;
   if(cause?.length===2&&num(cause)>0&&num(cause)!==65535){
    const values={};
    for(const [pid,[k,n,scale,offset]] of Object.entries(specOBD)){
     const b=(await ask(role,'02'+pid+'00','freeze')).data;
     if(b?.length===n&&b.some(x=>x!==255))values[k]=num(b)*scale+offset;
    }
    m.freeze_frames.push({source:'OBD',code:code(cause),record:0,values});
   }
  }
  await collect(p,r,matched,ask,io,duration,registry);
  io.guard();io.update('Ολοκλήρωση αναφοράς',100);
  return r;
 }
 return {run,decode,code,trouble,snapshot,singleEngine,obdProfile};
})();

