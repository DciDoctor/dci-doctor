
'use strict';
let connectedVehicle=null,preflightPrefs=null;
const vinTypeHints={
 VF1:{'r-ma3':'MA MB VA VB','r-tr2':'FL JL','r-tr3':'FL JL 1FL 2FL 3FL 1JL 2JL 3JL','r-es4':'JK','r-es5':'RFC','r-ko1':'VY','r-ko2':'RZG','r-cl5':'RJA','r-ca2':'RJB','r-me4':'RFB','r-me4s':'RFF','r-kad':'RFE','r-sc4':'RFA','r-sc3':'JZ','r-sc2':'JM','r-tal':'RFD','r-fl':'LZ','r-lat':'L4','r-kn3':'RFK','r-me3':'BZ DZ KZ EZ','r-me2':'BM CM KM LM EM','r-cl2':'BB CB','r-cl3':'BR CR KR','r-cl4':'BH KH','r-ca1':'J5','r-tw2':'CN','r-kn1':'FC KC','r-kn2':'FW KW','r-la3':'BT KT','r-mod':'JP'},
 UU1:{'d-du1':'HS','d-du2':'HM','d-lo1':'LS KS','d-lov':'FS','d-lop':'US','d-sa1':'BS','d-sa2':'5S','d-lo2':'4S 7S','d-do':'0S 8S','d-lod':'JS'}
};
// Type prefixes only narrow the search. They never supply a decoder.
// Specific body/engine combinations only. These vehicles have no Renault
// network route. Never turn a shared motor into a Renault chassis identity.
const partnerBodies=[
 [/^VF1[ABK]G/, 'r-la2', false],
 [/^VF1[ABDEKL]A/, 'r-me1', false],
 [/^VF1JA/, 'r-sc1', false],
 [/^VF1JE/, 'r-es3', false],
 // Nissan Qashqai GI, Identification Information / VIN arrangement.
 // The engine letter has different meanings across generations.
 [/^SJN[FJ]C[AN]J10U/, 'n-qa1', 'K9K'],
 [/^SJN[FJ]E[AN]J10/, 'n-qa1', 'R9M'],
 [/^SJNFA[AN]J11[UAZ]/, 'n-qa2', 'K9K'],
 [/^SJNFD[AN]J11[UAZ]/, 'n-qa2', 'R9M'],
 [/^JN1[JT]C[AN]T32U/, 'n-xt3', true],
 [/^VNV[FJ]40/, 'n-nv3', false],
 [/^ZFAF[FJ]L/, 'f-ta', false]
];
function partnerBody(vin){
 return /^[A-HJ-NPR-Z0-9]{17}$/.test(vin||'')?partnerBodies.find(([pattern])=>pattern.test(vin)):undefined;
}
// European series codes narrow down the body only. Do not select firmware,
// an engine variant or a specific W420 name from those three digits.
const mbSeries={
 '176':['m-a1'],'246':['m-b1'],'117':['m-cl1'],'156':['m-gl'],
 '177':['m-a2'],'247':['m-b2'],'118':['m-cl2'],'205':['m-cd'],
 '447':['m-vi'],'470':['m-xd'],'415':['m-ci1'],'420':['m-ci2','m-t']
};
function qashqaiMatch(r){
 const body=partnerBody(r?.vin);
 if(!body||!['n-qa1','n-qa2'].includes(body[1])||r.demo||r.vinConflict||r.profileWarning||r.interrupted)return false;
 const seen=Object.values(r.vinSources||{});
 return (!r.model||r.model===body[1])&&!r.project&&seen.length>0&&seen.every(v=>v===r.vin)&&
  (r.vinSources['0902']===r.vin||r.vinSources['22F190']===r.vin);
}
function mbVIN(vin){
 return /^(?:WD[BCDF]|W1[KNVWT]|VSA|4JG|55S)[A-HJ-NPR-Z0-9]{14}$/.test(vin||'');
}
function mbHints(vin){
 if(!mbVIN(vin)||!/^\d{6}/.test(vin.slice(3)))return [];
 return (mbSeries[vin.slice(3,6)]||[]).map(vehicleById).filter(Boolean);
}
function mbProfile(vin,engine,archives){
 const hints=mbHints(vin);
 if(!hints.length)return null;
 const prior=archives.filter(r=>!r.demo&&!r.interrupted&&!r.profileWarning&&!r.vinConflict&&r.vin===vin&&r.model&&r.vinVerified);
 if(prior.some(r=>!vinModelFits(vin,r.model,r.project)))return {conflict:true};
 const picked=new Set(prior.filter(r=>hints.some(m=>m.id===r.model)).map(r=>r.model));
 if(picked.size>1)return {conflict:true};
 const m=hints.length===1?hints[0]:vehicleById([...picked][0]||'m-w420');
 const project=m.projects[0]||'';
 const label=engine?.uniqueRead||engine?.label;
 const unit=label?ddtUnits[unitId(label)]:null;
 if(unit&&project&&!unit.projects.includes(project))return {conflict:true};
 const now=vinEngineIdentity(engine);
 if(prior.some(r=>now&&vinEngineIdentity(r.autoInfo)&&now!==vinEngineIdentity(r.autoInfo)))return {conflict:true};
 return {model:m.id,project,via:'type'};
}

function vinModels(vin){
 if(mbVIN(vin))return mbHints(vin);
 const partner=partnerBody(vin);
 if(partner)return [vehicleById(partner[1])];
 return Object.entries(vinTypeHints[vin.slice(0,3)]||{})
  .filter(([,t])=>t.split(' ').some(k=>vin.startsWith(k,3))).map(([id])=>vehicleById(id)).filter(Boolean);
}
// A known VIN family must agree with the selected model even when two
// vehicles share a project (e.g. Scénic and Mégane) or an engine book.
// Grand Scénic is a valid saved choice, never inferred from body length.
function vinModelFits(vin,model,project){
 if(!vin||!model)return true;
 const hints=vinModels(vin);
 if(mbVIN(vin)){
  if(model==='m-w420')return hints.length===2&&project==='VS11';
  return hints.some(m=>m.id===model&&(!project||m.projects.includes(project)));
 }
 if(vehicleById(model)?.brand==='Mercedes-Benz')return false;
 return !hints.length||hints.some(m=>m.id===model||
   /^r-gs[234]$/.test(model)&&m.id===model.replace('r-gs','r-sc')&&m.projects.includes(project));
}
function engineCandidates(engine){
 if(!engine?.fingerprint)return [];
 const table=engine.address==='15'?dciSecondary:ddtIndex;
 const ids=table[engine.transport+':'+engine.fingerprint]||[];
 return ids.includes(-1)?[]:ids.map(i=>ddtUnits[i]).filter(Boolean);
}
async function secondaryEngine(r,g){
 if(demo||!native||!canMode||r.autoInfo?.fingerprint||!r.vin||r.vinConflict)return;
 const keys=[...new Set(vinModels(r.vin).flatMap(v=>v.projects))];
 const memo=vinMemo(r.vin);
 if(!keys.length&&!mbVIN(r.vin)&&memo?.verified&&vehicleById(memo.model)?.projects.includes(memo.project))keys.push(memo.project);
 const routes=keys.flatMap(k=>(carNetworks[k]?.[0]||[]).filter(a=>a[0]==='18DA15F1'&&a[1]==='18DAF115'&&a[2]==='15'&&a[6]==='CAN'&&/^[DU]+$/.test(a[4])).map(a=>[k,a]));
 if(!routes.length)return;
 const [project,[tx,rx,address,,plan]]=routes[0];
 const wire=await bridge('identifyModule',[tx,rx,plan,project].join('/'));
 if(g!==epoch)throw Error('Διακοπή');
 const [state,...pairs]=wire.split('\t');
 if(!['READ','AUTOFC'].includes(state)||pairs.length%2)return;
 const m={tx,rx,address,protocol:'CAN',logs:[]};
 for(let i=0;i<pairs.length;i+=2)m.logs.push({cmd:pairs[i],raw:pairs[i+1]});
 moduleIdentity(m,project,r.vin);
 if(m.idConflict){r.vinConflict=true;return}
 if(!m.vinMatch||m.badIdentity||!m.readIdentity?.startsWith('CAN:15:'))return;
 const info={address,method:'CAN 29 bit',transport:'CAN',via:'family',fingerprint:m.readIdentity.slice(7),label:'',family:''};
 const hits=engineCandidates(info);
 if(!hits.length)return;
 if(new Set(hits.map(u=>u.family)).size===1)info.family=hits[0].family;
 info.matches=hits.length;r.autoInfo=info;
}
function vinEngineIdentity(engine){
 return engine?.transport&&engine.fingerprint?[engine.transport,engine.address||'7A',engine.fingerprint].join(':'):'';
}
function profileForVIN(vin,engine,archives=[]){
 if(!vin||new Set(vin).size<2||!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)||engine?.via==='mismatch')return null;
 const partner=partnerBody(vin);
 if(partner)return {model:partner[1],project:'',via:'type'};
 if(mbVIN(vin))return mbProfile(vin,engine,archives);
 const matches=archives.filter(r=>r.kind!=='sensorAudit'&&!r.demo&&!r.interrupted&&!r.vinConflict&&!r.profileWarning&&r.vin===vin&&vehicleById(r.model)?.projects.includes(r.project));
 const known=[...new Set(matches.map(r=>r.model+'/'+r.project))];
 const currentId=vinEngineIdentity(engine);
 const label=engine?.uniqueRead||engine?.label;
 const unit=ddtUnits[unitId(label)];
 const candidates=engineCandidates(engine);
 const models=vinModels(vin);
 const agrees=(model,project)=>vinModelFits(vin,model,project)&&
   (!unit||unit.projects.includes(project))&&(!candidates.length||candidates.some(u=>u.projects.includes(project)));
 const prior=matches[0];
 if(known.length>1)return {conflict:true};
 if(prior){
  const priorId=vinEngineIdentity(prior.autoInfo);
  if(currentId&&priorId&&priorId!==currentId)return {conflict:true};
  if(matches.some(x=>x.autoInfo?.via==='exact'&&label&&x.autoInfo.label!==label))return {conflict:true};
  if(!agrees(prior.model,prior.project))return {conflict:true};
  // 1.9 kept the VIN sources in the full scan, outside its summary.
  const legacy=prior.brief&&prior.vinVerified===undefined?historyEntry(prior):prior;
  if(!legacy||legacy.model!==prior.model||legacy.project!==prior.project||legacy.interrupted||legacy.profileWarning||legacy.vinConflict||legacy.vin!==vin)return null;
  const dual=legacy.vinSources?.['0902']===vin&&legacy.vinSources?.['22F190']===vin;
  if(prior.autoInfo?.via==='exact'||legacy.verified?.via==='exact'||unit||prior.vinVerified||dual){
   return {model:prior.model,project:prior.project,via:'history'};
  }
 }
 // A compact plan is separate from the user's scan reports. Recover only
 // a previously verified model. ECU identity is always read anew.
 const m=vinMemo(vin);
 if(m?.verified&&vehicleById(m.model)?.projects.includes(m.project)){
  if(currentId&&m.engineIdentity&&m.engineIdentity!==currentId)return {conflict:true};
  if((m.label&&label&&m.label!==label)||!agrees(m.model,m.project))return {conflict:true};
  return {model:m.model,project:m.project,via:'memory'};
 }
 if(!candidates.length&&!unit)return null;
 const possible=unit?[unit]:candidates;
 const manufacturer=({VF1:'Renault',UU1:'Dacia'})[vin.slice(0,3)];
 const pool=models.length?models:vehicles.filter(m=>m.brand===manufacturer);
 const fits=[];
 for(const m of pool){
  const projects=m.projects.filter(p=>possible.some(u=>u.projects.includes(p)));
  if(!projects.length)continue;
  // A generation-wide project can be used to discover responders. Never
  // infer a phase or pick the first of multiple software versions.
  const key=projects[0];
  const base=key===m.projects[0]&&projects.every(p=>p.replace(/PH\d+$/,'')===key);
  if(projects.length>1&&!base)return null;
  if(!possible.some(u=>u.projects.includes(key)))return null;
  fits.push({model:m.id,project:key,via:'type'});
 }
 if(!fits.length&&models.length)return {conflict:true};
 if(fits.length!==1)return null;
 if(!models.length&&!possible.every(u=>u.projects.every(p=>vehicleById(fits[0].model).projects.includes(p))))return null;
 return fits[0];
}
// A shared engine firmware does not identify a facelift. Resolve the
// generation using a corroborating VIN and software identity on a common
// endpoint. Only an unambiguous in-model result can refine the project.
async function confirmGeneration(pair,r,g){
 if(demo||!native||!canMode||!pair?.model)return pair;
 // The old coarse cache could not distinguish these facelifts.
 const extra={HFE:['D3','62'],X98:['04','0E']}[pair.project];
 const retry=extra&&!vinMemo(r.vin)?.generationChecked;
 if(pair.via!=='type'&&!retry)return pair;
 const m=vehicleById(pair.model);
 if(!m)return pair;
 const units=engineCandidates(r.autoInfo);
 const choices=m.projects.filter(p=>units.some(u=>u.projects.includes(p)));
 if(choices.length<2)return pair;
 const evidence=[];
 // The Kadjar cluster and UCH have no phase-2-exclusive signatures.
 // Additional evidence is valid only on a common endpoint with a matching VIN.
 const probes=['51','26',...(extra||[])];
 for(const a of probes){
  const rows=choices.map(k=>carNetworks[k]?.[0].find(x=>x[2]===a&&x[6]==='CAN'));
  if(rows.some(x=>!x||x[0]!==rows[0][0]||x[1]!==rows[0][1]))continue;
  const seen=new Set();
  for(let i=0;i<rows.length;i++){
   const [tx,rx,address,,plan]=rows[i];
   if(seen.has(plan)||!plan)continue;
   seen.add(plan);
   const wire=await bridge('identifyModule',[tx,rx,plan,choices[i]].join('/'));
   if(g!==epoch)throw Error('Διακοπή');
   const [state,...pairs]=wire.split('\t');
   if(!['READ','AUTOFC'].includes(state)||pairs.length%2)continue;
   const o={tx,rx,address,protocol:'CAN',logs:[]};
   for(let j=0;j<pairs.length;j+=2)o.logs.push({cmd:pairs[j],raw:pairs[j+1]});
   moduleIdentity(o,choices[i],r.vin);
   if(o.idConflict)return {conflict:true};
   if(o.badIdentity||!o.vinMatch||!o.readIdentity)continue;
   const hits=identityIndex[o.readIdentity]||[];
   if(!hits.length||hits.includes(-1))continue;
   const fit=choices.filter(k=>hits.some(u=>unitFits(u,k,'CAN')));
   if(fit.length===1)evidence.push(fit[0]);
   // Some cameras use different identity protocols across the two phases.
   if(!extra||fit.length===1)break;
  }
 }
 if(new Set(evidence).size>1)return {conflict:true};
 if(extra)r.generationChecked=evidence.length>0;
 return evidence.length?{...pair,project:evidence[0],via:'type'}:pair;
}
function autoProfile(pair){
 const m=vehicleById(pair.model);
 return {model:m.id,project:pair.project,vehicle:m.brand+' '+projectTitle(m,pair.project),id:'generic',method:'auto',auto:true,protocol:'0',ddt:''};
}
async function recognizeVehicle(g){
 const r={logs:[],identity:[],demo,vin:'',model:'',project:''};
 const ask=async c=>{const raw=scoped(await send(c,g));r.logs.push({cmd:c,raw});return raw};
 await ensureProtocol(g,'0');
 progress('Αυτόματη ανάγνωση VIN…');
 Object.assign(r,await autoVIN(ask));
 if(g!==epoch)throw Error('Διακοπή');
 if(!r.vin||r.vinConflict){
  connectedVehicle=r;
  if(!demo)prefs={vehicle:'',id:'generic',protocol:'0',auto:true};
  return;
 }
 progress('Αναγνώριση οχήματος και ECU…');
 await autoReadEngine(r,ask,{method:'auto'});
 if(g!==epoch)throw Error('Διακοπή');
 await secondaryEngine(r,g);
 if(r.vinConflict){
  r.profileWarning='Οι αναγνώσεις VIN των μονάδων διαφωνούν.';
  r.vin='';prefs={vehicle:'',id:'generic',protocol:'0',auto:true};connectedVehicle=r;return;
 }
 if(g!==epoch)throw Error('Διακοπή');
 let chosen=demo?(prefs.model?{model:prefs.model,project:prefs.project,via:'demo'}:{model:'r-me3',project:'X95',via:'demo'}):profileForVIN(r.vin,r.autoInfo,historyList);
 chosen=await confirmGeneration(chosen,r,g);
 if(g!==epoch)throw Error('Διακοπή');
 if(chosen?.model){
  if(['r-kad','r-cl4'].includes(chosen.model)&&r.generationChecked===undefined)
   r.generationChecked=!!vinMemo(r.vin)?.generationChecked;
  prefs=autoProfile(chosen);
  if(!demo&&preflightPrefs?.model===chosen.model&&preflightPrefs.project===chosen.project&&chosen.via==='history'){
   const old=historyList.find(v=>v.vin===r.vin&&v.model===chosen.model&&v.project===chosen.project&&!v.profileWarning);
   if(old?.vehicle)prefs.vehicle=old.vehicle;
  }
  r.model=prefs.model;r.project=prefs.project;r.vehicle=prefs.vehicle;r.via=chosen.via;
  if(r.project&&r.autoInfo.uniqueRead){
   r.ddt=r.autoInfo.uniqueRead;
   r.autoInfo={...r.autoInfo,via:'exact',label:r.ddt};
  }
 }else{
  prefs={vehicle:'',id:'generic',protocol:'0',auto:true};
  // Even for markets without a chassis map, a uniquely identified ECM
  // can expose its own measurements. No vehicle or cabin route is inferred.
  if(!mbVIN(r.vin)&&!chosen?.conflict&&physical&&r.autoInfo?.uniqueRead&&r.vinSources['0902']===r.vin&&
     r.vinSources['22F190']===r.vin&&!vinModels(r.vin).length&&engineCandidates(r.autoInfo).length===1){
   r.ddt=r.autoInfo.uniqueRead;
   r.autoInfo={...r.autoInfo,via:'exact',label:r.ddt};
  }
  if(chosen?.conflict)r.profileWarning='Ασυμφωνία VIN, μοντέλου ή έκδοσης μονάδας.';
 }
 if(!demo)sessionVIN=r.vin;
 connectedVehicle=r;
 
}
function liveVehicle(){
 const r=reading||connectedVehicle;
 return r&&r.demo===demo?r:null;
}
function recognitionSummary(){
 const r=liveVehicle();
 const conflict=r?.vinConflict||r?.profileWarning;
 const model=r?.vehicle||prefs.vehicle;
 const vin=r?.vin&&!conflict?'VIN · •••'+r.vin.slice(-6):'';
 const info=r?.autoInfo||r?.verified;
 const ecu=info?.family&&!conflict?familyName(info.family):'';
 const label=conflict?'Χρειάζεται έλεγχος στοιχείων':!vin?'Χωρίς επιβεβαιωμένο VIN':demo?'Εικονικό όχημα':!model?'VIN διαθέσιμο · Άγνωστο μοντέλο':r?.via==='history'?'Αναγνώριση από ιστορικό VIN':qashqaiMatch(r)?(uiLang.code==='en'?'Model and engine from VIN':'Μοντέλο και κινητήρας από VIN'):r?.via==='type'?'Αναγνώριση από VIN και ECU':'Αυτόματη αναγνώριση';
 return `<div class="vinAuto"><span class="iconbox">${icon(conflict?'warning':'chip')}</span><span class="grow"><small>${esc(label)}</small><b>${esc(!conflict&&model||'Γενική αναζήτηση')}</b><small class="mono">${esc([vin,motorLabel(r),ecu].filter(Boolean).join(' · '))}</small></span></div>`;
}
function moduleIdentity(m,key,vin){
 const get=cmd=>{
  const log=m.logs.find(x=>x.cmd===cmd);
  if(!log)return null;
  const {bad,packets}=modulePackets(log.raw,cmd,m.rx);
  const ok=packets.filter(p=>p.src===m.rx&&pack(p.data).startsWith(hex(parseInt(cmd.slice(0,2),16)+64)+cmd.slice(2)));
  if(bad||ok.length!==1||packets.some(p=>p.src!==m.rx||p!==ok[0]&&pack(p.data)!=='7F'+cmd.slice(0,2)+'78')){
   if(bad||ok.length||packets.some(p=>p.src!==m.rx))m.badIdentity=true;
   return null;
  }
  return ok[0].data.slice(cmd.length/2);
 };
 const vinFields=['22F190','2181'].map(get);
 const vins=vinFields.filter((v,i)=>v?.length===17||i===1&&v?.length===19).map(v=>String.fromCharCode(...v.slice(0,17))).filter(s=>/^[A-HJ-NPR-Z0-9]{17}$/.test(s)&&!/^([A-Z0-9])\1{16}$/.test(s));
 m.logs=m.logs.filter(x=>x.cmd!=='22F190'&&x.cmd!=='2181');
 if(vinFields.filter(Boolean).length!==vins.length||new Set(vins).size>1)m.badIdentity=true;
 if(vin&&vins.length){
  if(vins.some(v=>v!==vin)){m.idConflict=true;m.partial=true;m.identText='Διαφορετικό VIN μονάδας';return}
  m.vinMatch=true;
 }
 const diagData=get('22F1A0'),legacyData=get('2180');
 const newer=udsID(diagData,get('22F18A'),get('22F194'),get('22F195'),true),older=legacyID(legacyData);
 if(m.badIdentity||diagData&&diagData.length!==1||legacyData&&!older||newer&&older&&newer.join(':')!==older.join(':')){
  m.badIdentity=true;m.partial=true;m.unresolved=true;m.identText='Ασυνεπή στοιχεία ταυτότητας μονάδας';return;
 }
 const data=newer||older;
 if(!data)return;
 const token=[m.protocol,m.address,...data].join(':');
 m.readIdentity=token;
 // Exact software ID and matching module VIN are both mandatory when a
 // replacement belongs to the opposite X95 phase. No coding is inherited.
 const cross=m.vinMatch&&!m.sourceProject&&m.protocol==='CAN'&&x95Identities[[key,m.address,(newer?'U:':'L:')+data.join(':')].join('|')];
 if(cross&&carNetworks[cross][0].some(row=>row[2]===m.address&&row[0]===m.tx&&row[1]===m.rx)){
  m.readPhase=cross;key=cross;
 }
 const ids=identityIndex[token]||[];
 const fit=ids.filter(i=>i>=0&&unitFits(i,key,m.protocol));
 if(fit.length===1&&!ids.includes(-1)){
  m.ecuIndex=fit[0];m.ecuName=vehicleUnits[m.ecuIndex][0];
  m.identText='Ταυτοποίηση ECU · '+m.ecuName;
 }else{
  m.unresolved=true;
  m.identText=ids.length&&!fit.length?'Ασυμφωνία έκδοσης ECU':'Δεν ταυτοποιήθηκε μοναδική έκδοση ECU';
 }
}

// Only the current vehicle may contribute a motor label. Text from the
// picker, history, cabin or ESC calibration never selects an engine map.
const motorEvidence=new WeakMap();
function motorLabel(r){
 if(!r||r.demo||r.vinConflict||r.profileWarning||r.interrupted||!r.vin||r.vin!==sessionVIN)return '';
 const id=r.verified||r.autoInfo;
 if(f9qModels.has(r.model)&&id?.transport==='CAN'&&id?.fingerprint&&
    ['X84','X84PH2'].includes(r.project)&&[1850,1851,1887,1895,1897].includes(fleet.resolve(r)?.uid))return 'F9Q 1.9 dCi';
 const partner=partnerBody(r.vin);
 if(partner&&['n-qa1','n-qa2'].includes(partner[1]))
  return r.model===partner[1]&&qashqaiMatch(r)?(partner[2]==='K9K'?'K9K 1.5 dCi':'R9M 1.6 dCi'):'';
 if(partner?.[2]&&r.model===partner[1]&&r.vinSources?.['0902']===r.vin)return 'R9M 1.6 dCi';
 const evidence=motorEvidence.get(r);
 return evidence?.r9m&&evidence.key===motorKey(r)?'R9M 1.6 dCi':'';
}
function motorKey(r){
 return [r.vin,r.project,r.model,vinEngineIdentity(r.verified||r.autoInfo)].join('/');
}
function reportsR9M(payloadHex){
 if(!/^62F80A(?:[A-F0-9]{2}){21}$/.test(payloadHex))return false;
 const a=bytes(payloadHex.slice(6));
 if(a[0]===1)a.shift();
 const text=identText(a);
 return /^(?:(?:ECM|ENGINE|DIESEL|RENAULT)[ _-]+)?R9M(?:[ _-]?\d{3})?(?:[ _-]+(?:1\.6|DCI|DIESEL))*$/.test(text);
}
async function readMotorName(r,g,current){
 if(!r||r.demo||demo||!native||!physical||r!==reading||!r9mModels.has(r.model)||
    !sigEligible()||!current()||r.vinSources?.['22F190']!==r.vin)return;
 const key=motorKey(r);
 if(motorEvidence.get(r)?.key===key)return;
 const route=fleet.resolve(r),n=dciAudit.engineNames?.[route?.uid];
 if(!Number.isInteger(n)||route.rx!=='7E8'||route.address!=='7A')return;
 const module=sigUnit(route.index);
 if(module?.badIdentity||module?.idConflict||module?.readIdentity&&module.readIdentity!==vinEngineIdentity(r.verified||r.autoInfo))return;
 let reply;
 try{reply=await bridge('signals',sigKey(route.index)+'|'+route.uid+'|'+n)}
 catch(e){e.linkLost=true;throw e}
 if(g!==epoch||!current()||r!==reading||!sigEligible()||motorKey(r)!==key)return;
 if(reply==='CHANGED'||reply==='VIN'){
  r.profileWarning='Ασυμφωνία στοιχείων κινητήρα.';
  throw Error(r.profileWarning);
 }
 const prefix='DATA|'+route.index+'|'+route.uid+'|7E8\t'+n+'\t7E8=';
 motorEvidence.set(r,{key,r9m:reply.startsWith(prefix)&&reportsR9M(reply.slice(prefix.length))});
}
