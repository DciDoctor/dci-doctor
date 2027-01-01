
'use strict';
// The VIN narrows the project; the actual responders and their live software IDs
// determine which read definitions can be used. No measurement is restored as live.
function vinRoutes(){
 if(!sigEligible())return [];
 const mode=physical?'CAN':!canMode&&['4','5'].includes(proto)?'KWP2000':'';
 return sigIndices().filter(i=>{
  const r=signalRoutes[i],u=sigUnit(i);
  if(demo)return r[0]===reading.project&&r[9]>=0&&!!signalDemo[r[9]];
  if(r[3]==='2C')return false;
  if(!(r[7]||r[8]||r[10]))return false;
  const identity=reading.verified||reading.autoInfo;
  if(r[3]==='7A'&&identity?.address==='15')return false;
  if(r[3]==='15'&&identity?.address!=='15')return false;
  if(u){
   if(u.idConflict||u.badIdentity)return false;
   if(u.readIdentity&&!u.readIdentity.startsWith(r[5]+':'+r[3]+':'))return false;
   const active=reading.verified||reading.autoInfo;
   if(u.readIdentity&&active?.fingerprint&&r[3]===(active.address||'7A')&&u.readIdentity!==[r[5],r[3],active.fingerprint].join(':'))return false;
   if([488,489].includes(i)&&!(u.valid&&u.vinMatch))return false;
   if(u.sourceProject&&!u.vinMatch&&u.ecuIndex==null)return false;
   return u.valid||u.vinMatch||u.ecuIndex!=null||!!u.readIdentity;
  }
  if(!(reading.autoInfo||reading.verified)?.fingerprint)return false;
  if(r[3]==='7A')return r[5]===mode;
  if(r[3]==='15'&&typeof fleet!=='undefined')return fleet.resolve(reading)?.index===i;
  // Do not assume the standard 29-bit OBD target is the secondary OEM target.
  return false;
 });
}

// Persist only the read plan. Decoder rows always come from the packaged catalog.
// The schema names the exact pack. Change the tag when regenerating that file.
const vinPlanVersion=3,vinPackId='K9KP0001-108966373-06512bf1';
// All previous route and field blocks retain their identifiers and bytes.
const compatibleVinPack=id=>[vinPackId,'K9KP0001-93292647-11b1209e'].includes(id);
function vinMemoKey(vin){return 'vin_read_plan_'+vin}
function vinMemo(vin){
 if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)||/^(.)\1{16}$/.test(vin))return null;
 const x=recall(vinMemoKey(vin),null);
 return x&&x.vin===vin&&[2,vinPlanVersion].includes(x.version)&&compatibleVinPack(x.pack)&&x.routes&&typeof x.routes==='object'&&!Array.isArray(x.routes)?x:null;
}
function previousVinPlan(scan){
 if(!scan.vin||scan.demo||scan.vinConflict||scan.profileWarning)return {};
 const memo=vinMemo(scan.vin);
 if(memo&&memo.version===vinPlanVersion&&memo.project===scan.project&&memo.model===scan.model)return memo.routes;
 // Older profiles identify the vehicle, but truncated lists must be rebuilt. Recover the most recent good result
 // per module even when the most recent scan had a transient communication error.
 const routes={};
 for(const r of historyList){
  if(r===scan||r.vin!==scan.vin||r.ts>=scan.ts||r.project!==scan.project||r.model!==scan.model||
    r.demo||r.interrupted||r.vinInterrupted||r.profileWarning||r.vinConflict)continue;
  const plan=r.vinPlan;
  if(!plan||!(plan.version===vinPlanVersion&&compatibleVinPack(plan.pack)))continue;
  for(const [i,p] of Object.entries(plan.routes||{})){
   if(/^\d{1,4}$/.test(i)&&!routes[i]&&Array.isArray(p?.cmds)&&p.cmds.length)routes[i]=p;
  }
 }
 return routes;
}
function vinMotor(i){return ['7A','15'].includes(signalRoutes[i][3])}
function vinSettingsTag(i){
 if(!vinMotor(i))return '';
 const v=savedGaugeSettings(),idx=demo?unitId(reading.ddt):matchedEngineIndex(reading);
 return JSON.stringify([idx,v.base||[],v.extra?.[idx]||[]]);
}
function vinSignature(i){
 const u=sigUnit(i);
 if(u)return u.readIdentity||'';
 return (reading?.verified||reading?.autoInfo)?.fingerprint||'';
}
// Multi-field data records may also contain historical event flags. The
// active channel must not expose these in the per-vehicle readings.
function eventField(name){
 const field=name.replace(/_/g,' ');
 if(/\bsince\b.*\bclear/i.test(field))return false;
 return /\b(?:DTCs?|DEFECT|FAULTS?|ERROR CODES?|FAILURE RECORD|FREEZE[ -]?(?:FRAME|VALUE)|BEFORE ECU RESET|LAST VEHICLE MILEAGE WHEN THE DEFAULT|D[EÉ]FAUTS?)\b/i.test(field);
}
function vinPreferences(j,i){
 const p=j.scan.vinPlan?.routes?.[i]||j.previous[i];
 if(!p||!Array.isArray(p.cmds)||p.cmds.length>65536||
    p.cmds.some(x=>typeof x!=='string'||!/^(?:21[0-9A-F]{2}|22[0-9A-F]{4})$/.test(x))||
    new Set(p.cmds).size!==p.cmds.length)return null;
 if(p.uid===4379&&p.cmds.some(c=>['2194','21A2'].includes(c)))return null;
 if(p.settings!=null&&p.settings!==vinSettingsTag(i))return null;
 if(p.identity&&vinSignature(i)&&p.identity!==vinSignature(i))return null;
 if(p.skip)return p.identity&&p.identity===vinSignature(i)&&['UNKNOWN','AMBIGUOUS','NOLIVE'].includes(p.skip)?p:null;
 if(!p.cmds.length||!Number.isInteger(p.uid)||p.uid<0||p.uid>=10000)return null;
 return p;
}
function saveRoute(j,i,entry){
 if(j.scan.demo||!j.scan.vin||j.stopped)return;
 const table=j.scan.vinPlan||(j.scan.vinPlan={version:vinPlanVersion,pack:vinPackId,routes:{}});
 table.routes[i]={...entry,identity:vinSignature(i),settings:vinSettingsTag(i)};
}
function rememberVinFields(j,b){
 if(!b.requests||!j.scan.vin||j.stopped||j.scan.demo)return;
 const good=new Set();
 // Keep groups that need another attempt, even if the first sample was lost.
 for(const n of b.plan.quick){
  const group=b.groups[n],first=group[0];
  if(first?.time&&group.some(s=>!['NRC11','NRC12','NRC31'].includes(s.error)))good.add(first.cmd);
 }
 const prior=vinPreferences(j,b.index);
 if(b.reused&&prior?.uid===b.uid){
  for(const cmd of prior.cmds)good.add(cmd);
 }
 if(good.size)saveRoute(j,b.index,{uid:b.uid,cmds:[...good]});
}
function finishVinPlan(j){
 const r=j.scan;
 if(r.demo||r.interrupted||r.vinInterrupted||!sigEligible()||r!==reading||r.vin!==sessionVIN)return;
 const routes={...j.previous,...r.vinPlan?.routes};
 if(!Object.keys(routes).length)return;
 const id=r.verified||r.autoInfo;
 const profile={version:vinPlanVersion,pack:vinPackId,vin:r.vin,model:r.model,project:r.project,generationChecked:!!r.generationChecked,
    verified:!!r.vinVerified||id?.via==='exact',label:id?.via==='exact'?id.label:'',engineIdentity:typeof vinEngineIdentity==='function'?vinEngineIdentity(id):'',routes};
 // Persist independently of the reports so deleting a report does not break
 // vehicle recognition. The existing archive is also a fallback on quota failure.
 persist(vinMemoKey(r.vin),profile);
}

function liveSensorField({f:[name,,bit,width,flags,m,z,div,labels]}){
   if(flags&8||width>48||eventField(name))return false;
   return !/^(?:VIN$|CF_|VSC_|config|part.?number|DIDs supported)|calibration|configuration|traceability|tracabilit|apprentissage|memorised|memorized|m.moris|history|historique|apparition|d[eé]faut|failure record|freeze.?frame|first fault|last fault|at fault|date de|version logiciel|software version|fingerprint|diagnostic session|supported in range/i.test(name);
}
function vinProfile(book,prior){
 const r=signalRoutes[book.index],address=r[3],motor=address==='7A'||address==='15';
 const responded=new Set(prior?.uid===book.uid?prior.cmds:[]);
 const base=/batter|tension|volt|power supply|alimentation/i;
 const focus={
  '01':/wheel ?speed|vitesse.*roue|brake pressure|pression.*frein|brake pedal|angle volant/i,
  '04':/steer|volant|torque|couple|angle/i,
  '26':/door|porte|locked|ouvrant|verrou|wiper|essuie|light|feux|temp[eé]rature|apc/i,
  '27':/feux|light|relay|relais|lamp|aliment|clignot|projecteur/i,
  '29':/temperature|température|pressure|pression|ventil|fan|compress/i,
  '51':/temp[eé]rature|level|niveau|fuel|carbur|speed|vitesse/i,
  '2C':/belt|ceinture|occupant|passager|seat|si.ge|boucle/i,
  '07':/angle|height|hauteur|position|correct|beam|projecteur/i,
  '0D':/parking|serrage|brake|frein|pente/i,
  '6E':/gear|rapport|clutch|embray|speed|vitesse|huile|oil/i
 }[address]||/position|status|[eé]tat|switch|current|courant|speed|vitesse|temp[eé]rature|lamp|light/i;
 const categories={
  '01':[/wheel ?speed|vitesse.*roue/i,/brake|frein/i,/yaw|lacet|acceleration/i,/steering|volant/i],
  '0B':[/state.of.charge|soc/i,/state.of.health|soh/i,/current|courant/i,/temp/i],
  '26':[/door|porte|ouvrant/i,/lock|verrou/i,/temp|ambient/i,/wiper|essuie/i,/wake|sleep|veille/i],
  '27':[/socbattery|sohbattery/i,/batt.*sensor|battery.*temp/i,/relay|relais/i,/feux|lamp|light/i],
  '29':[/evap/i,/incar|cabin|habitacle/i,/sun|soleil/i,/pressure|pression/i,/fan|ventil/i],
  '51':[/fuel|carbur/i,/temp/i,/speed|vitesse/i],
  '04':[/angle/i,/torque|couple/i]
 };
 const family=motor?[/engine speed|r[eé]gime moteur/i,/coolant temp|temp.*eau/i,/rail pressure|pression rail/i,/inject.*(corr|balance|flow)|(balance|corr).*cyl/i,/soot mass|masse.*suie/i,/diff.*press|press.*diff/i,/boost pressure|pression.*suralim/i,/exhaust.*temp|temp.*[eé]chapp|csf upstream temp/i,/egr.*position|position.*egr/i,/mass air|air flow|d[eé]bit.*air/i,base]:demo?[base,focus]:[...(categories[address]||[]),base,focus];
 const hints=motor?[...(reading?.snapshot||[])].filter(x=>x.v!=null).map(x=>x.cmd):[];
 const measured=new Set(hints);
 const chosen=new Set();
 if(motor){
  const settings=savedGaugeSettings(),idx=demo?unitId(reading.ddt):matchedEngineIndex(reading);
  for(const id of [...(settings.base||[]),...(settings.extra?.[idx]||[])]){
   const cmd=String(id).match(/^D?((?:21[0-9A-F]{2}|22[0-9A-F]{4}))(?:_\d+)?$/)?.[1];
   if(cmd)chosen.add(cmd);
  }
 }
 const live=[],priority=[];
 for(const group of book.groups){
  const {cmd,n}=group[0];
  if([488,489].includes(book.index)&&['2146','2147'].includes(cmd)){live.push({n,kind:-1,score:1});continue}
  if(group.some(s=>/code (?:de )?(?:d.pannage|apv|antid.marrage|confidentiel)|security (?:code|key)|access code|password|pin code|private key|cryptographic|unlock code|identifiant personnel/i.test(s.f[0])))continue;
  if(book.uid===4379&&['2194','21A2'].includes(cmd))continue;
  const fields=group.filter(liveSensorField);
  const active=!/^218[01]$|^21F[0-9A-F]$|^22F1[89A][0-9A-F]$/.test(cmd)&&fields.length>0;
  if(!active)continue;
  const text=fields.map(v=>v.f[0]).join(' ');
  const kind=family.findIndex(p=>p.test(text));
  const score=(chosen.has(cmd)?200:0)+(kind>=0?100:0)+(responded.has(cmd)?30:0)+(measured.has(cmd)?12:0)+(fields.some(x=>x.f[4]&4&&x.f[1]&&x.f[1]!=='-')?9:0)+Math.min(fields.length,8)-(/threshold|limit|seuil|offset|target|consigne|setpoint|maximum|minimum|parameter|param.tre/i.test(text)?32:0);
  live.push({n,kind,score});
 }
 live.sort((a,b)=>b.score-a.score||a.n-b.n);
 const used=new Set();
 if(!demo&&address==='01')priority.push(...live.filter(x=>x.kind===0).slice(0,4).map(x=>x.n));
 for(const x of live)if(chosen.has(book.requests[x.n][0]))priority.push(x.n);
 for(const x of live)if(x.kind>=0&&!used.has(x.kind)){priority.push(x.n);used.add(x.kind)}
 const reviewed=demo||typeof dciNetwork==='undefined'?[]:dciNetwork.priority(book,live.map(v=>v.n));
 const sorted=[...new Set([...reviewed,...priority,...live.map(v=>v.n)])];
 const plan={live:sorted,quick:sorted};
 return plan;
}
