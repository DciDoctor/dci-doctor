'use strict';
// Slot IDs are persistent UI keys. Only the book returned by the native
// reader supplies a wire command, position, unit and decoder.
const fleet=(()=>{
 for(const [index,extra] of Object.entries(fleetIndex.primary)){
  const fields=fixedSignals[index]||(fixedSignals[index]={});
  for(const row of extra)fields[row[0]]=row;
 }
 for(const row of fleetIndex.injectors){
  meterDefs.push(row);
  if(!accepted.includes(row[0]))accepted.push(row[0]);
 }
 let session=null,direct=null;
 const confirmed=new Set(),misses=new Map();
 function confirm(cmd){
  if(cmd.startsWith('01')){confirmed.add(cmd);misses.delete(cmd)}
 }
 // Retry a missing standard measurement with its exact OEM equivalent on
 // the same 7E8 ECU only. Never substitute a target for a measured value.
 function alternative(id){
  if(!direct||demo||!physical||direct.scan!==reading||sessionVIN!==direct.vin||
     !direct.map[id]||matchedEngineIndex(reading)!==direct.index)return null;
  return direct.map[id];
 }
 function noteMissing(cmd){
  if(direct&&cmd.startsWith('22')){
   for(const [id,s] of Object.entries(direct.map))if(s.c===cmd){
    delete direct.map[id];confirmed.add(id);
   }
   return;
  }
  if(demo||current()||!physical||!cmd.startsWith('01')||confirmed.has(cmd)||!reading?.vin||
     reading.vin!==sessionVIN||connectedVehicle?.vin!==sessionVIN)return;
  const index=matchedEngineIndex(reading);
  if(index<0||!reading.autoInfo?.fingerprint||reading.autoInfo.transport!=='CAN'||source()!=='7E8')return;
  if(!direct||direct.scan!==reading)direct={index,scan:reading,vin:sessionVIN,map:{}};
  if(index!==direct.index||direct.map[cmd])return;
  misses.set(cmd,(misses.get(cmd)||0)+1);
  if(misses.get(cmd)!==2)return;
  for(const [c,[id,expected,u,scale=1]] of Object.entries(variants)){
   if(id!==cmd)continue;
   const rows=meterDefs.filter(r=>r[0]===c&&r[10].includes(index));
   if(rows.length!==1)continue;
   const row=rows[0],[,name,unit,len,pos,n,step,offset,div]=row;
   const label=canonical(name);
   if(unit!==u||len!==n||pos!==0||!step||!div||n>4||!accepted.includes(c)||
      !(expected instanceof RegExp?expected.test(label):expected===label))continue;
   const sensor=sensors[id];
   direct.map[id]={...sensor,row,c,n,multiplier:scale,d:Math.max(sensor.d,signalPrecision([name,u,24,n*8,4,step*scale,offset*scale,div]))};
  }
 }

 const canonical=s=>s.toLowerCase().replace(/\.$/,'').replace(/_/g,' ');
 const variants={
  '222002':['010C','engine speed','rpm'],'222003':['010D','vehicle speed','km/h'],
  '222009':['0133','atmospheric pressure','mbar',.1],'22240B':['010B','intake manifold pressure','mbar',.1],
  '222001':['0105','engine coolant temperature','°C'],'222007':['015C','oil temperature - engine','°C'],
  '22240D':['010F','intake air temperature','°C'],'222801':['0123','rail pressure','bar'],
  '22F404':['0104',/^(?:\$01 - )?calculated load value(?: \(obd \$f404\))?$/,'%'],
  '22F442':['0142',/^(?:\$01 - )?control module voltage$/,'V'],
  '22F446':['0146',/^(?:\$01 - )?ambient air temperature$/,'°C'],
  '22F42C':['012C','$01 - commanded egr','%'],
  '22F42F':['012F','$01 - fuel level input','%'],
  '22F45E':['015E',/^\$01 - engine fuel rate(?: \(global\))?$/,'L/h'],
  '22F410':['0110',/^(?:\$01 - )?air flow rate from mass air flow sensor( \(obd\$f410\))?$/,'g/s']
 };
 const legacy=[
  ['21AA','010C','engine speed','tr/min'],
  ['21AA','010D','vehicle speed','km/h'],['21A3','222407','egr feedback','%'],
  ['21A3','222408','egr valve position setpoint','%'],
  ['21A3','222402','boost pressure setpoint','hPa',.001,'bar'],
  ['21A9','0110','fresh air flow','kg/h',1/3.6,'g/s'],
  ...['21A1','21A9'].flatMap(cmd=>[
   [cmd,'0105','engine coolant temperature','°C'],[cmd,'010F','intake air temperature','°C'],
   [cmd,'015C','oil temperature - engine','°C'],[cmd,'222008','fuel temperature','°C'],
   [cmd,'222005','battery voltage','V'],[cmd,'0123','rail pressure','hPa',.001,'bar'],
   [cmd,'222801','rail pressure','hPa',.001,'bar']
  ]),
  ['21A9','0133','atmospheric pressure','hPa',.1],['21A9','222401','boost pressure','hPa',1,'hPa'],
  ['21A0','010C','engine speed','tr/min'],['21A0','010D','vehicle speed','km/h'],
  ['21A0','010F','air temperature inlet','°C'],['21A0','222008','fuel temperature','°C'],
  ['21A0','0133','atmospheric pressure','mbar',.1],['21A1','0133','atmospheric pressure','hPa',.1],
  ['21A0','222401','engine boost pressure','mbar',1,'mbar'],['21A1','222401','boost pressure','hPa',1,'hPa'],
  ['21A0','222801','rail pressure feedback','bar'],['21A1','222801','actual common rail pressure','MPa',10,'bar'],
  ['21A0','222407','egr feedback','%'],['21A2','222005','battery voltage','V'],
  ['2171','222439','temperature before turbine','°C'],['2121','0105','engine coolant temperature for 2121','°C']
 ];
 function resolve(scan){
  const a=scan?.verified||scan?.autoInfo;
  if(!a?.fingerprint||!scan.vin||scan.vinConflict||scan.profileWarning||scan.interrupted||scan.demo||
     a.via==='mismatch'||a.via==='unknown'||!vinModelFits(scan.vin,scan.model,scan.project)||!vehicleById(scan.model)?.projects.includes(scan.project))return null;
  const address=a.address||'7A',token=fleetIndex.tokens.indexOf(a.transport+':'+a.fingerprint);
  const routes=signalRoutes.flatMap((r,i)=>{
   if(r[0]!==scan.project||r[3]!==address||r[5]!==a.transport)return [];
   const uid=fleetIndex.byRoute[i]?.[token];
   return Number.isInteger(uid)?[{index:i,uid,rx:r[2],address,token}]:[];
  });
  return routes.length===1?routes[0]:null;
 }
 function slots(book){
  const result={},invalid=new Set(),cylinders=[];
  function add(id,item,scale=1,unit=item.f[1],label=sensors[id]?.label){
   if(!sensors[id])return;
   const decimals=scale<1?Math.ceil(-Math.log10(scale)):0;
   if(result[id]){invalid.add(id);return}
   result[id]={routed:true,item,c:item.cmd,label,scale,unit,d:Math.max(sensors[id].d||0,signalPrecision(item.f)+decimals),n:book.requests[item.n][1]-item.cmd.length/2};
  }
  for(const n of book.plan.quick)for(const item of book.groups[n]){
   const {cmd:c,f}=item,[raw,u,pos,bits,flags,m,,div,labels]=f;
   if(!liveSensorField(item)||!(flags&4)||flags&8||labels||!m||!div||bits>32||bits<8||
      pos<c.length*4||pos+bits>book.requests[n][1]*8)continue;
   const name=canonical(raw);
   const id='D'+c+'_F'+n+'_'+item.k;
   result[id]={routed:true,item,c,label:greek.label(raw),unit:u==='-'?'':u,scale:1,d:signalPrecision(f),n:book.requests[n][1]-c.length/2};
   if(c==='222408'&&name==='egr valve position setpoint.value'&&u==='%')
    add(c,item,1,u,signalGaugeLabels[c]);
   if(c==='222554'&&name==='csf - distance since last regeneration succes partial or total to allow regeneration'&&u==='km')
    add(c,item,1,u,signalGaugeLabels[c]);
   if(['222485','2225A3'].includes(c)&&!u&&fleetIndex.roles[c]?.some(([t,unit])=>canonical(t)===name&&unit==='-'))
    add(c,item,1,'',signalGaugeLabels[c]);
   if(fleetIndex.roles[c]?.some(([t,unit])=>canonical(t)===name&&u===unit))
    add(c,item,1,u==='-'?'':u,c==='222487'?(/current/i.test(raw)?'Τρέχουσα διάρκεια':'Διάρκεια τελευταίας αναγέννησης'):signalGaugeLabels[c]||sensors[c]?.label);
   if(variants[c]){
    const [id,expected,unit,scale]=variants[c];
    if((u===unit||c==='22F45E'&&u==='l/h')&&(expected instanceof RegExp?expected.test(name):expected===name))add(id,item,scale,sensors[id].unit);
   }
   if(c.startsWith('21'))for(const [cmd,id,expected,unit,scale,out] of legacy){
    if(c===cmd&&name===expected&&u===unit&&sensors[id])add(id,item,scale,out||sensors[id].unit);
   }
   const cyl=injectorCylinder([c,raw]);
   if(cyl&&['mg/hub','mg/strk','mg','µs',''].includes(u)&&bits===16&&pos===24&&book.requests[n][1]===5){
    const base=Number.parseInt(c.slice(2),16)-cyl+1;
    if((u||base===0xFD07&&m===1&&!f[6]&&div>=32768&&div<=32800)&&[0xFD07,0xFD38,0x2831].includes(base)&&c.startsWith('22'))cylinders.push({cyl,item,base,u});
   }
  }
  if(cylinders.length===4&&new Set(cylinders.map(c=>c.cyl)).size===4&&new Set(cylinders.map(c=>c.base+'/'+c.u)).size===1){
   for(const {cyl,item,u} of cylinders)add(injectorIds[cyl-1],item,1,u||'συντ.','Μπεκ '+cyl+(u?' · Διόρθωση':' · Συντελεστής'));
  }
  for(const id of invalid)delete result[id];
  if(result['222801']&&!result['0123']&&result['222801'].unit==='bar')result['0123']=result['222801'];
  return result;
 }
 const current=()=>session&&session.scan===reading&&!demo?session:null;
 function clear(){session=null;direct=null;misses.clear();confirmed.clear()}
 function valid(s){
  if(!s||!sigEligible()||s.scan!==reading||s.vin!==sessionVIN)return false;
  const u=sigUnit(s.index),r=signalRoutes[s.index];
  return !u?.badIdentity&&!u?.idConflict&&(!u?.readIdentity||u.readIdentity===r[5]+':'+r[3]+':'+(reading.verified||reading.autoInfo).fingerprint)&&
   resolve(reading)?.uid===s.uid&&resolve(reading)?.index===s.index;
 }
 async function prepare(g,running){
  if(demo||!native||!reading)return;
  if(session&&!valid(session)){clear();throw Error('Χρειάζεται νέα αναγνώριση κινητήρα.')}
  const a=reading.verified||reading.autoInfo;
  await readMotorName(reading,g,running);
  if(!running())return;
  const idx=matchedEngineIndex(reading);
  if(a?.address!=='15'&&idx>=0&&fixedSignals[idx]&&physical)return;
  const route=resolve(reading);
  if(!route||!sigEligible())return;
  if(current()&&valid(session))return;
  const j={stream:running,scan:reading,epoch:g,previous:{}};
  const s={...route,scan:reading,vin:sessionVIN};
  if(!valid(s))return;
  try{
   const book=await sigIdentify(j,s.index,false);
   sigGuard(j);
   if(book.uid!==s.uid||!valid(s))throw Error('CHANGED');
   const defs=slots(book);
   if(!Object.keys(defs).length)return;
   session={...s,book,defs};meterCache=null;
  }catch(e){
   if(e.message==='PAUSE'||e.lost||['VIN','CHANGED','SOURCE'].includes(e.message)){
    if(e.lost)e.linkLost=true;
    if(e.message==='VIN'||e.message==='CHANGED')reading.profileWarning='Ασυμφωνία στοιχείων κινητήρα.';
    throw e;
   }
   // No OEM layout is inferred when the module does not respond.
  }
 }
 function definition(id){
  const s=current();
  if(!s)return alternative(id);
  return s.defs[id]||(sensors[id]?{...sensors[id],unavailable:true}:null);
 }
 async function read(g,tag,run){
  const s=current(),j={stream:run,scan:reading,epoch:g},deadlines=new Map();
  const hud=['010C','010B','0133','222005','222439'];
  const ids=[...new Set([...hud,...trip.ids,...panels[panel].list])].filter(id=>s.defs[id]);
  const groups=new Map();
  for(const id of ids){
   const n=s.defs[id].item.n;
   if(!groups.has(n))groups.set(n,[]);
   groups.get(n).push(id);
  }
  cluster.start();playing=true;lastError='';render();
  while(run()){
   if(!valid(s))throw Error('Χρειάζεται νέα αναγνώριση κινητήρα.');
   // Standard OBD may only supplement the very same physical engine.
   await trip.supplement(s,g,run);
   if(!run())return;
   if(!valid(s))throw Error('Χρειάζεται νέα αναγνώριση κινητήρα.');
   const due=[...groups.keys()].filter(n=>(deadlines.get(n)||0)<=performance.now()).sort((a,b)=>(deadlines.get(a)||0)-(deadlines.get(b)||0)).slice(0,4);
   if(!due.length){nextSensorTurn();startVehicleRead();await sleep(70);continue}
   let done=0;
   try{done=await sigBatch(j,s.book,due)}
   catch(e){
    if(!run())return;
    if(e.lost)e.linkLost=true;
    if(['VIN','CHANGED','SOURCE'].includes(e.message)){reading.profileWarning='Χρειάζεται νέα αναγνώριση κινητήρα.';clear()}
    if(!['EMPTY','NRC78','FRAME','BUFFER','TIMEOUT','SEQUENCE'].includes(e.message))throw e;
   }
   if(!run())return;
   if(!valid(s))throw Error('Χρειάζεται νέα αναγνώριση κινητήρα.');
   for(const n of due.slice(0,done||due.length)){
    const row=groups.get(n);let good=false;
    for(const id of row){
     const {item,scale,d}=s.defs[id];
     const live=done&&ecuLive.store.get(ecuSource(s.rx),'fields/'+s.index+'/'+s.uid,item.id);
     const v=live&&item.time&&!item.error&&Number.isFinite(live.value)?Number((live.value*scale).toFixed(d)):null;
     const at=live?.at??performance.now();
     if(trip.ids.includes(id))trip.routed(id,v,at,ecuSource(s.rx));
     if(hud.includes(id))cluster.routedValue(id,v,at);
     if(v!==null)good=true;
     if(!panels[panel].list.includes(id))continue;
     const x=ecuLive.sample('card',id,v,item.cmd,at);
     values[id]=x;
     if(x===null)continue;
     rememberPoint(id,x);addLogPoint(id,x);rememberSample(id,x);
     graph[id]=[...(graph[id]||[]),x].slice(-28);
    }
    const fast=row.some(id=>['010C','010B','0123','222801','010D'].includes(id));
    deadlines.set(n,performance.now()+(good?(fast?220:row.length===1&&row[0]==='012F'&&!panels[panel].list.includes('012F')?12000:1500):3000));
   }
   ecuLive.update();
   for(const id of panels[panel].list)if(Number.isFinite(values[id]))updateGauge(id);
   nextSensorTurn();startVehicleRead();await sleep(60);
  }
 }
 return {resolve,slots,prepare,current,clear,definition,read,noteMissing,confirm};
})();
