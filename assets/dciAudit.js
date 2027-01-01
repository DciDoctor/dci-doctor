'use strict';
// A template provides the report vocabulary only. Keep an empty set of
// identifiers, commands and DTC maps for every unrepresented module.
function installDciProfiles(){
 const base=auditProfiles.X95;
 for(const key of Object.keys(carNetworks)){
  const roles=dciAudit.projects[key]||{};
  if(!auditProfiles[key]){
   const modules={};
   for(const [role,m] of Object.entries(base.modules)){
    modules[role]={label:m.label,tx:m.tx,rx:m.rx,variants:[],unavailable:true};
    if(role==='bms')modules[role]={label:m.label,via:'upc'};
   }
   auditProfiles[key]={...base,name:key,modules};
  }
  const p=auditProfiles[key];
  if(roles.abs?.some(([, ,ix])=>dciAudit.fields[ix]['abs.brake']?.cmd==='224B11')){
   p.catalog={...p.catalog,'abs.brake':{...p.catalog['abs.brake'],label:'Θέση πεντάλ φρένου'}};
  }
  for(const [role,rows] of Object.entries(roles)){
   const m=p.modules[role];
   if(!signalRoutes.some(r=>r[0]===key&&r[1]===m.tx&&r[2]===m.rx&&r[5]==='CAN'))continue;
   if(role==='ecm')m.label='Κινητήρας · dCi';
   const existing=new Set(m.variants.flatMap(v=>v.ids));
   for(const [name,ids,ix,method] of rows){
    const keep=ids.filter(id=>!existing.has(id));
    if(!keep.length)continue;
    keep.forEach(id=>existing.add(id));
    m.variants.push({name,ids:keep,method,signals:dciAudit.fields[ix],dtcs:{},snapshot:false,readOnly:true});
    m.unavailable=false;
   }
  }
 }
}
installDciProfiles();

// Supplement the timed checks with a separate, non-concurrent pass. Every
// physical decoder is obtained again through the native VIN/identity guard.
// A successful transport exchange is not evidence that the sensor is healthy.
const dciNetwork=(()=>{
 const byRole={'01':'abs','26':'uch','27':'upc','29':'hvac','51':'cluster','7A':'ecm','15':'ecm','0B':'bms','2C':'srs'};
 const power=/^(?:BAT_VOLTAGE|D_BatVoltage|BatteryVoltage_USM|BATT_VOLTAGE|I_BATT_VOLTAGE_mes|BatteryVoltage(?:Measurement)?|Tension Batterie|Tension batterie vue localement|Supply voltage|Battery voltage|Battery level|Wire Input_Battery|Tension d alimentation|D_ILW_VBatt)$/i;
 const battery=/^(?:SOCBattery14V|Ubattsensor|IBattSensor|TBattSensor|LastBattSleep|SOHBattery14V)$/i;
 const focus=/door|porte|locked|verrou|wiper|essuie|light|feux|temp[eé]rature|apc|relay|relais|lamp|clignot|wheel ?speed|vitesse.*roue|brake pressure|pression.*frein|brake pedal|angle volant|pressure|pression|ventil|fan|compress|voltage|batter|courant|current|position|speed|vitesse|angle|fuel|carbur/i;
 const skip=/^(?:C_|E_[A-Z]+_|CF_|[A-Z]+_CF\b)|_CF\b|_TP\b|target|consigne|setpoint|threshold|seuil|learned|offset|stored|error|invalid|limit|maximum|minimum|command|parameter|param.tre/i;
 // Only apply the reference range or validity bits to matching layouts.
 const layouts=new Map();
 for(const [role,m] of Object.entries(auditProfiles.X95.modules)){
  for(const variant of m.variants||[])for(const [key,f] of Object.entries(variant.signals||{})){
   const spec=auditProfiles.X95.catalog[key];
   if(!spec||!f.field||!spec.unit||f.labels)continue;
   const lookup=[role,f.cmd,f.field,spec.unit].join('|');
   if(!layouts.has(lookup))layouts.set(lookup,[]);
   layouts.get(lookup).push({key,f});
  }
 }
 function layout(book,item){
  const role=byRole[signalRoutes[book.index]?.[3]];
  const [name,u,pos,bits,flags,m,z,d,labels]=item.f;
  if(!role||flags!==4||labels||!book.requests?.[item.n])return null;
  const prefix=item.cmd.length/2;
  const possible=layouts.get([role,item.cmd,name,u].join('|'))||[];
  const valid=possible.filter(({f})=>f.length+prefix===book.requests[item.n][1]&&f.bit+8*prefix===pos&&
   f.bits===bits&&m/d===(f.scale??1)/(f.divisor??1)&&z/d===(f.offset??0)/(f.divisor??1));
  return valid.length&&valid.every(x=>x.key===valid[0].key)?valid[0]:null;
 }
 function usable(book,item,a){
  if(!a)return false;
  if(item.cmd!=='2123'||signalRoutes[book.index][3]!=='27'||!battery.test(item.f[0]))return true;
  const check=layout(book,item)?.f;
  return !!check?.reject_bits?.length&&!check.reject_bits.some(i=>a[2+(i>>3)]&(128>>(i%8)));
 }
 // Rank reviewed rows within this book only. A matching number alone
 // never enables a field, decides a unit, or changes the decoder.
 function priority(book,indices){
  const route=signalRoutes[book.index];
  if(!route||!book.requests)return [];
  const [project,tx,rx,address]=route,role=byRole[address];
  const m=auditProfiles[project]?.modules[role];
  if(!m||m.tx!==tx||m.rx!==rx||role==='ecm'||role==='srs')return [];
  const wanted=new Map();
  for(const v of m.variants||[])if(v.readOnly)for(const field of Object.values(v.signals||{})){
   if(!wanted.has(field.cmd))wanted.set(field.cmd,new Set());
   wanted.get(field.cmd).add(field.field);
  }
  return indices.filter(n=>book.groups[n].some(s=>wanted.get(s.cmd)?.has(s.f[0])&&liveSensorField(s)));
 }
 function selectedRows(book){
  const priorityRows=priority(book,book.plan.quick);
  const wanted=[],preferred=[],other=[];
  for(const n of book.plan.quick){
   const fields=book.groups[n].filter(s=>liveSensorField(s)&&!skip.test(s.f[0])&&(s.f[4]&4||s.f[8]));
   if(!fields.length)continue;
   if(fields.some(s=>power.test(s.f[0])||battery.test(s.f[0])))wanted.push(n);
   else if(fields.some(s=>focus.test(s.f[0])))preferred.push(n);
   else other.push(n);
  }
  const kinds=[/wheel ?speed|vitesse.*roue/i,/rail pressure/i,/engine speed/i,/mass air|air flow/i,/boost|manifold pressure/i,/temp/i,/current|courant/i,/speed|vitesse/i,/brake|frein/i,/door|porte/i,/relay|relais/i,/steer|angle/i,/lamp|light|feux/i,/pressure|pression/i];
  const sample=kinds.flatMap((p,k)=>preferred.filter(n=>book.groups[n].some(s=>p.test(s.f[0]))).slice(0,k===0?4:1));
  return [...new Set([...priorityRows,...wanted.slice(0,5),...sample,...wanted,...preferred,...other])].slice(0,24);
 }
 function allowed(j,i){
  const s=signalRoutes[i],u=sigUnit(i);
  if(!sigEligible()||!s||reading!==j.scan||!signalProjectFits(i)||u?.idConflict||u?.badIdentity)return false;
  if(u?.readIdentity&&!u.readIdentity.startsWith(s[5]+':'+s[3]+':'))return false;
  if(u?.readIdentity&&s[3]===(j.scan.autoInfo?.address||'7A')&&j.scan.autoInfo?.fingerprint&&
     u.readIdentity!==s[5]+':'+s[3]+':'+j.scan.autoInfo.fingerprint)return false;
  return true;
 }
 function snapshot(book,indices,entry){
  if(book.source_ecu_id!==entry.source_ecu_id||book.scan!==reading||book.index!==entry.route)return;
  for(const n of indices){
   for(const item of book.groups[n]){
    const [label,unit]=item.f,value=item.data;
    if(item.source_ecu_id!==entry.source_ecu_id||!item.time||item.error||!value||value.unavailable||!liveSensorField(item)||skip.test(label))continue;
    const numeric=Number.isFinite(value.v);
    if(!numeric&&!item.f[8])continue;
    // Sensor integrity flags for the 2123 battery record are handled by
    // auditCore, never reinterpreted here as unconditionally valid data.
    if(entry.address==='27'&&item.cmd==='2123')continue;
    const volts=power.test(label)&&['V','Volt'].includes(unit);
    const soc=entry.address==='27'&&label==='SOCBattery14V'&&unit==='%';
    const profile=auditProfiles[entry.project];
    const role=byRole[entry.address];
    const key=layout(book,item)?.key||(soc?'bms.soc':volts&&role?role+'.voltage':'');
    const bounds=numeric&&profile&&key?profile.catalog[key]:null;
    const row={key:item.id,label:greek.label(label),request:item.cmd,source_ecu_id:entry.source_ecu_id,
     value:numeric?value.v:greek.state(value.text),unit:value.unit,at:item.time,status:'UNSUPPORTED'};
    if(bounds&&(!bounds.by_mode||entry.mode)&&(!bounds.modes||bounds.modes.includes(entry.mode))&&Number.isFinite(bounds.minimum)&&Number.isFinite(bounds.maximum)){
     row.limits=bounds.by_mode?.[entry.mode]||[bounds.minimum,bounds.maximum];
     row.status=value.v>=row.limits[0]&&value.v<=row.limits[1]?'PASS':'WARN';
    }
    entry.values.push(row);
   }
  }
 }
 async function run(j,io,out){
  if(io.demo||!sigEligible())return;
  j.stream=()=>{io.guard();return true};
  j.previous=previousVinPlan(j.scan);
  io.update('Αναγνώριση πρόσθετων μονάδων',80);
  await identifyModules(j);
  io.guard();
  const ready=new Set(vinRoutes()),all=sigIndices();
  out.network_modules=[];
  for(const [pos,i] of all.entries()){
   io.guard();
   const [project,tx,rx,address,,protocol]=signalRoutes[i],source=ecuSource(rx),m=sigUnit(i);
   const name=sigTitle(i),role=byRole[address];
   io.update('Έλεγχος δικτύου · '+name,81+18*(pos+1)/all.length);
   const checked=out.modules[role];
   const same=checked?.rx===rx&&checked?.tx===tx&&protocol==='CAN';
   const e={project,mode:out.mode_confirmed?out.conditions?.mode:null,route:i,tx,rx,address,protocol,source_ecu_id:source,label:name,status:'UNSUPPORTED',values:[],note:''};
   out.network_modules.push(e);
   if(!allowed(j,i)||same&&checked.identity_changed||same&&checked.fingerprint&&m?.readIdentity&&m.readIdentity!==protocol+':'+address+':'+checked.fingerprint){
    e.note='Ασυμφωνία ταυτότητας μονάδας.';continue;
   }
   if(address==='2C'){e.note='Μόνο ανάγνωση κωδικών με επιβεβαιωμένο προφίλ SRS.';continue}
   if(!source||!ready.has(i)){e.note='Χωρίς επιβεβαιωμένη απόκριση.';continue}
   try{
    const b=await sigIdentify(j,i,false);
    if(!allowed(j,i)||b.scan!==reading||b.index!==i)throw Error('SOURCE');
    const indices=selectedRows(b);
    if(!indices.length)throw Error('NOLIVE');
    e.uid=b.uid;e.variant=b.file;
    await sigReadRows(j,b,indices.map(n=>b.groups[n][0]));
    io.guard();
    if(!allowed(j,i))throw Error('CHANGED');
    snapshot(b,indices,e);
    if(!e.values.length)e.note='Χωρίς έγκυρες τιμές.';
    else{
     const tested=e.values.filter(s=>s.limits);
     if(tested.length)e.status=tested.some(s=>s.status==='WARN')?'WARN':'PASS';
     e.note=tested.length?'Ενδεικτικά όρια μόνο στα πεδία που αναγράφονται.':'Ανάγνωση χωρίς τεκμηριωμένα όρια.';
    }
   }catch(err){
    if(err.lost||err.message==='PAUSE')throw err;
    e.values=[];e.note=sigReason(sigProblem(err.message));
   }
  }
  if(out.network_modules.some(e=>e.status==='WARN')&&out.status!=='FAIL')out.status='WARN';
  io.update('Ολοκλήρωση αναφοράς',100);
 }
 return {run,allowed,snapshot,selectedRows,usable,priority};
})();

// Multibyte Bosch records: request one complete row per sampling turn.
// The native reader checks VIN, identity and the expected book every time.
const legacyEngineAudit=(()=>{
 const sources=new Set([1850,1851,1887,1895,1897,1928,1930,1931]);
 const spec={
  'Engine speed':['rpm','tr/min'], 'Vehicle speed':['speed','km/h'],
  'Engine coolant temperature':['coolant','°C'],'Fuel temperature':['fuel','°C'],
  'Intake air temperature':['iat','°C'],'Oil temperature - engine':['oil','°C'],
  'Battery voltage':['voltage','V'],'Atmospheric pressure':['baro','hPa'],
  'Boost pressure':['boost','hPa'],'Rail pressure':['rail','hPa',1000],
  'Rail pressure setpoint':['rail_target','hPa',1000],
  'EGR feedback':['egr','%'],'EGR valve position setpoint':['egr_target','%'],
  'Fresh air flow':['maf','kg/h',3.6]
 };
 async function profile(j,io){
  const route=fleet.resolve(j.scan);
  if(!route||!sources.has(route.uid))return;
  j.stream=()=>{io.guard();return true};
  j.previous=previousVinPlan(j.scan);
  if(!dciNetwork.allowed(j,route.index))throw Error('Ασυμφωνία στοιχείων κινητήρα.');
  const book=await sigIdentify(j,route.index,false);
  if(book.uid!==route.uid)throw Error('Ασυμφωνία στοιχείων κινητήρα.');
  const fields={},byCmd=new Map();
  for(const n of book.plan.quick){
   const [cmd,size,items]=book.requests[n];
   if(byCmd.has(cmd))throw Error('Ασυμφωνία στοιχείων κινητήρα.');
   byCmd.set(cmd,n);
   for(const [name,unit,bit,bits,flags,scale,offset,divisor,labels] of items){
    const row=spec[name];
    if(!row||row[1]!==unit||labels||![4,6].includes(flags))continue;
    const k='ecm.'+row[0];
    if(fields[k])throw Error('Ασυμφωνία στοιχείων κινητήρα.');
    fields[k]={cmd,length:size-2,bit:bit-16,bits,signed:!!(flags&2),scale,offset,divisor:divisor*(row[2]||1),
      invalid:flags&2?[]:[2**bits-1]};
   }
  }
  io.exchange=async key=>{
   io.guard();
   const cmd=key.split('/')[1],n=byCmd.get(cmd);
   if(n==null||!dciNetwork.allowed(j,route.index)||fleet.resolve(j.scan)?.uid!==book.uid)
    throw Error('Ασυμφωνία στοιχείων κινητήρα.');
   let data=null;
   await sigBatch(j,book,[n],(row,rx,value)=>{
    if(row===n&&rx===route.rx)data=signalBytes(book.requests[n],value);
   });
   io.guard();
   return {bad:false,packets:data?[{src:route.rx,data}]:[]};
  };
  return auditCore.singleEngine(auditProfiles.X95,route.rx,fields,book);
 }
 return {profile};
})();
