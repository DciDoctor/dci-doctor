'use strict';
const native=!!window.K9K;
let seq=0,waiting={},epoch=0,online=false,demo=false,proto='',physical=false,canMode=false,busy=false,playing=false,task='',lastError='',reading=null;
function receive(id,ok,text){
 const cb=waiting[id];if(!cb)return;
 delete waiting[id];if(ok)cb.resolve(text);else cb.reject(new Error(text));
}
function bridge(action,data=''){
 return new Promise((resolve,reject)=>{
  if(!native){reject(new Error('Η σύνδεση ELM327 είναι διαθέσιμη στο APK.'));return}
  let id=++seq;waiting[id]={resolve,reject};K9K.request(id,action,data);
 });
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let sampleStep=0;
function sample(c){
 const dictionary={
 '0902':'4902015646314B394B44454D3031323334353637','22F190':'62F1905646314B394B44454D3031323334353637',
 'ATZ':'ELM327 v1.5','ATDPN':'A6','0100':'4100BE3EA813'
 };
 if(demo&&typeof prefs!=='undefined'&&(!prefs.model||prefs.model==='r-me3')){
  Object.assign(dictionary,{'22F18A':'62F18A344245','22F1A0':'62F1A044','22F194':'62F19430304237','22F195':'62F19538353030','2180':'6180000000000044344245000000000000B78500'});
 }
 if(c.startsWith('AT'))return dictionary[c]||'OK';
 let data=dictionary[c];
 if(sensors[c]){
  const i=Object.keys(sensors).indexOf(c);
  const a={'010C':832,'0105':84,'010D':0,'0104':19,'010B':100,'010F':26,'0110':8.6,'0123':268,'012C':31,'0133':100,'0142':14.04,'015C':79,'0146':21,'015E':.6,'22242C':11.34,'222542':5,'222442':192,'222441':183,'2224A9':134597,'222554':214,'22246D':0,'222487':0,'222485':3,'2225A3':140,'2224A6':22,'2224A5':2.3,'22243B':207,'222439':239,'222401':1.01,'222402':1.02,'222407':21,'222408':31,'222412':314,'222413':305,'22240B':1010,'22FD80':66,'222801':269,'222008':29,'222806':5.4,'22280D':0,'222001':84,'222007':79,'222005':14.1,'222489':2.1,'222006':134811,'22228E':10600,'222168':7506,'222004':35};
  const extra={'010A':300,'010E':12,'011F':615,'0121':15,'0122':410,'012D':-2.4,'012F':65,'0130':8,'0131':540,'013C':330,'013D':354,'013E':306,'013F':318,'0143':28,'0144':1.12,'014D':46,'014E':355,'0159':311,'015D':3.5,'0161':12,'0162':14,'0163':250,'0149':18,'014A':9,'015A':17,'0111':22};
  let val=a[c]??extra[c]??1.1;
  // Only the virtual car varies intake pressure and battery voltage at idle.
  if(demo&&c==='222439')val=245+18*Math.sin(performance.now()/4000);
  if(demo&&c==='010B')val+=2*Math.sin(performance.now()/1250);
  if(demo&&c==='222005')val+=.12*Math.sin(performance.now()/1800);
  if(['010C','0110','0123','0142','222542','222801','222401','222407','222442'].includes(c)||c.startsWith('22FD3'))val*=1+.04*Math.sin(++sampleStep*2+i);
  if(demo&&typeof trip!=='undefined')val=trip.demoValue(c,val);
  const {n,m,b}=sensors[c];data=(c.startsWith('01')?'41':'62')+c.slice(2)+Math.round((val-b)/m).toString(16).padStart(n*2,'0');
 }
 if(demo&&[3,4].includes(panel)&&playing&&typeof meterSamples==='function'&&/^(21|22)/.test(c))data=meterSamples(c)||data;
 if(demo&&typeof injectorDemo==='function')data=injectorDemo(c)||data;
 if(!data)return 'NO DATA';
 let arr=bytes(data),n=arr.length;
 if(n<=7)return '7E8 '+pack([n,...arr]);
 let out='7E8 10'+hex(n)+pack(arr.splice(0,6)),i=1;
 while(arr.length)out+='\r7E8 '+hex(32+(i++%16))+pack(arr.splice(0,7));
 return out;
}
async function send(c,g){
 if(g!==epoch)throw Error('Διακοπή');
 if(!accepted.includes(c))throw Error('Μη επιτρεπτή εντολή');
 let res;
 if(demo){await sleep(playing?75:38);res=sample(c)}
 else{try{res=await bridge('send',c)}catch(e){e.linkLost=true;throw e}}
 if(g!==epoch)throw Error('Διακοπή');
 if(!demo&&!c.startsWith('AT')&&readPayload(res,c))ecuReply();
 return res;
}
const protocols={'3':'ISO 9141-2','4':'KWP 5 baud','5':'KWP fast','6':'CAN 11 / 500','7':'CAN 29 / 500','8':'CAN 11 / 250','9':'CAN 29 / 250'};

// The ELM session is opened only by the welcome screen. Selection of the
// vehicle protocol is deferred until the first identification or measurement.
let protocolSetting=null, engineHeader=false;
async function setup(g,address){
 if(!demo){
  await bridge('open',address);
  if(g!==epoch)throw Error('Διακοπή');
 }
 progress('Αναγνώριση ELM327…');
 await send('ATZ',g);
 for(const cmd of ['ATE0','ATL0','ATS1','ATH0']){
  const r=await send(cmd,g);
  if(!/OK/i.test(r)&&cmd!=='ATS1')throw Error('Ο αντάπτορας δεν υποστηρίζει την αρχικοποίηση '+cmd+'.');
 }
 if(g!==epoch)throw Error('Διακοπή');
 protocolSetting=null;
 online=true;
}
function resetProtocol(){
 protocolSetting=null;proto='';physical=canMode=false;
}
async function ensureProtocol(g,manual){
 if(!online||g!==epoch)throw Error('Η συνεδρία έχει λήξει.');
 if(protocolSetting===manual)return;
 progress('Αναζήτηση πρωτοκόλλου κινητήρα…');
 resetProtocol();
 if(engineHeader){
  if(!/OK/i.test(await send('ATSH7DF',g)))throw Error('Δεν επανήλθε η αυτόματη διεύθυνση CAN.');
  engineHeader=false;
 }
 if(!/OK/i.test(await send('ATH0',g))||!/OK/i.test(await send('ATSP'+manual,g)))throw Error('Δεν εφαρμόστηκε το πρωτόκολλο OBD. Έλεγξε τη ρύθμιση στο προφίλ.');
 let r=await send('0100',g);
 const initialOBD=!!payload(r,'0100');
 const dp=(await send('ATDPN',g)).toUpperCase().replace(/[\s>]|ATDPN/g,'').replace(/^A/,'');
 const retryCAN=manual==='0'&&!initialOBD&&['0','?',''].includes(dp);
 if(retryCAN&&!/OK/i.test(await send('ATSP6',g)))throw Error('Δεν εφαρμόστηκε το πρωτόκολλο OBD.');
 const detected=retryCAN?'6':manual==='0'?dp:manual;
 if(!protocols[detected])throw Error('Ο ELM327 παραμένει συνδεδεμένος. Δεν αναγνωρίστηκε πρωτόκολλο κινητήρα. Έλεγξε την ανάφλεξη ή το πρωτόκολλο στο προφίλ.');
 const useCan=Number(detected)>=6,usePhysical=['6','8'].includes(detected);
 if(useCan&&!/OK/i.test(await send('ATH1',g)))throw Error('Ο ELM δεν υποστηρίζει αναγνώριση της μονάδας CAN.');
 if(usePhysical){
  // If cancelled mid-command the next attempt also restores the broadcast header.
  engineHeader=true;
  if(!/OK/i.test(await send('ATSH7E0',g)))throw Error('Δεν ορίστηκε διεύθυνση κινητήρα 7E0.');
  r=await send('0100',g);
 }
 // A recognized protocol can still serve other modules if the engine does not support PID 00.
 const continueNetwork=prefs.project&&carNetworks[prefs.project]?.[0].length&&dp===detected;
 let confirmed=usePhysical?!!payload(r,'0100','7E8'):!!payload(r,'0100');
 // A missing physical PID bitmap must not block VIN or actual measurements.
 if(usePhysical&&!confirmed){
  confirmed=initialOBD||payload(await send('010C',g),'010C','7E8')?.length===2;
  // Only provisional until the VIN/engine query below. Never reuse
  // a previous vehicle's readings or identity as proof of communication.
  if(!confirmed&&manual==='0'){
   confirmed=!!readVinPacket(await send('22F190',g),'22F190','7E8')||
             !!readVinPacket(await send('0902',g),'0902','7E8');
   if(!confirmed)confirmed=await functionalOBD(g,async()=>{
    if(payload(await send('010C',g),'010C','7E8')?.length===2)return true;
    return !!readVinPacket(engineOnly(await send('0902',g),'7E8'),'0902','7E8');
   });
  }
 }
 if(!confirmed&&!continueNetwork&&!(manual!=='0'&&(usePhysical||['4','5'].includes(detected))))throw Error('Δεν απάντησε η ECU κινητήρα. Έλεγξε την ανάφλεξη και το πρωτόκολλο στο προφίλ. Η σύνδεση με τον ELM327 παραμένει ενεργή.');
 if(g!==epoch)throw Error('Διακοπή');
 proto=detected;canMode=useCan;physical=usePhysical;protocolSetting=manual;
}

// The current reader owns the ELM until the physical header is restored.
async function functionalOBD(g,run,optional=false){
 const ok=raw=>/^OK>?$/i.test(raw.replace(/\s/g,''));
 if(g!==epoch||!online||demo||!engineHeader)throw Error('Διακοπή');
 try{
  if(!ok(await send('ATSH7DF',g))){
   if(optional)return '';
   throw Error('Δεν επιβεβαιώθηκε η διεύθυνση OBD.');
  }
  return await run();
 }finally{
  if(g===epoch&&online&&!ok(await send('ATSH7E0',g))){
   resetProtocol();
   const err=Error('Απέτυχε η επαναφορά της διεύθυνσης κινητήρα. Συνδέσου ξανά.');
   err.linkLost=true;throw err;
  }
 }
}
function source(){return physical?'7E8':canMode?'18DAF110':undefined}
function readPayload(raw,cmd){return payload(raw,cmd,source())}
function scoped(raw){
 if(!canMode)return raw;
 return engineOnly(raw,source());
}
function engineOnly(raw,rx){
 const lines=raw.toUpperCase().split(/[\r\n]+/).filter(l=>{
  let s=l.replace(/SEARCHING\.*|\s/g,'');
  return !/^(7E[89A-F]|18DAF1[0-9A-F]{2})/.test(s)||s.startsWith(rx);
 });
 return lines.join('\r');
}
function clearMeasurements(){
 trip.end();
 ecuLive.reset();
 cluster.clear();
 sensorAudit.reset();
 liveAlerts.reset();
 stopSignals();
 finishLog();plotReset();meterIdentity=null;meterCache=null;
 values={};graph={};panel=0;reading=null;lastError='';meterIssues={};
}
function stopLink(){
 carProjection.clear();
 saveReadings();stopSignals();finishLog();simLogs=[];ecuSeen=0;
 const real=native&&!demo&&(online||busy);
 ++epoch;++liveCycle;liveRequested=resumeGauges=linkSuspended=false;
 connectedVehicle=null;preflightPrefs=null;prefs=recall('prefs',{vehicle:'',id:'generic',protocol:'0'});
 demoRecords=[];sessionVIN='';resetProtocol();engineHeader=false;clearMeasurements();
 busy=playing=online=demo=false;task='';elmAddress='';
 syncReadingScreen();
 if(real)bridge('close').catch(()=>{});

}
function suspendLink(){
 sensorAudit.cancel();
 liveAlerts.foregroundChanged(false);
 saveReadings();stopSignals();
 finishLog();
 if(linkSuspended)return;
 linkSuspended=true;syncReadingScreen();
 const resume=readerScreen()&&liveRequested;
 if(liveRequested||playing){pause();render()}
 resumeGauges=resume;
}
function resumeLink(){
 if(document.hidden)return;
 liveAlerts.foregroundChanged(true);
 linkSuspended=false;
 const restart=resumeGauges;
 resumeGauges=false;
 if(online&&!busy&&readerScreen()&&(restart||!liveRequested))watch();
 else pumpGauges();
 syncReadingScreen();
}
function failedRead(e,g){
 if(g!==epoch)return;
 if(e.linkLost){
  stopLink();tab=1;hide();topPage();
  lastError=e.message||'Η σύνδεση με τον ELM327 διακόπηκε.';
 }else{
  pause();busy=false;task='';lastError=e.message;
 }
 render();
}
async function startSession(address='',simulation=false){
 if(online||busy||(!native&&!simulation))return;
 const g=++epoch;
 elmAddress=simulation?'':address;demo=simulation;busy=true;tab=1;clearMeasurements();connectedVehicle=null;preflightPrefs={...prefs};
 if(!demo)prefs={vehicle:'',id:'generic',protocol:'0',auto:true};
 hide();topPage();progress(simulation?'Έναρξη δοκιμής…':'Σύνδεση με τον ELM327…');
 try{
  await setup(g,address);
  if(g!==epoch)return;
  if(!demo)rememberEndpoint();
  try{await recognizeVehicle(g)}catch(err){
   if(g!==epoch||err.linkLost)throw err;
   lastError='Δεν ολοκληρώθηκε η αναγνώριση VIN. '+err.message;
  }
  if(g!==epoch)return;
  busy=false;task='';
  // The session has already been identified. No hidden diagnostic pass.
  if(connectedVehicle)openReadSession(connectedVehicle);
  if(!document.hidden&&!linkSuspended)watch();
  render();topPage();
  if(!demo&&connectedVehicle?.vin&&!prefs.model)alertNote('Για μετρήσεις ανά έκδοση, διάλεξε μοντέλο από το Όχημα.');
 }catch(e){
  if(g!==epoch)return;
  stopLink();lastError=e.message;render();
 }
}
function openReadSession(identity){
 ecuLive.reset();
 const r={...identity,ts:Date.now(),kind:'meters',demo,model:prefs.model||'',project:prefs.project||'',
   vehicle:prefs.vehicle||'',modules:[],snapshot:[],signalLog:{},network:{key:prefs.project||''}};
 delete r.logs;delete r.identity;
 r.vinVerified=!!r.vin&&!r.vinConflict&&Object.keys(r.vinSources||{}).length>1;
 protectProfile(r);
 if(!demo&&r.vin&&r.vin===sessionVIN&&!r.vinConflict&&!r.profileWarning&&r.model&&r.project){
  const id=r.verified||r.autoInfo;
  if(r.vinVerified||id?.via==='exact'){
   const previous=previousVinPlan(r);
   persist(vinMemoKey(r.vin),{version:vinPlanVersion,pack:vinPackId,vin:r.vin,model:r.model,project:r.project,generationChecked:!!r.generationChecked,
    verified:true,label:id?.via==='exact'?id.label:'',engineIdentity:typeof vinEngineIdentity==='function'?vinEngineIdentity(id):'',routes:previous});
  }
 }
 reading=r;
 if(!demo)connectedVehicle=r;
 meterCache=null;
}
let panel=0,values={},graph={},liveCycle=0;
let liveRequested=false,liveWorker=false,linkSuspended=false,resumeGauges=false;
function pause(){
 trip.pause();
 if(!linkSuspended)carProjection.clear();
 ecuLive.pause();
 cluster.clear();
 stopSignals();
 playing=false;liveRequested=false;resumeGauges=false;++liveCycle;
 syncReadingScreen();

}
function needsMeterIdentity(){return !meterIdentity&&(!reading||panel>0&&!reading.autoInfo&&!reading.profileWarning)}
function readerScreen(){return tab===1||ecuLive.selected()}
function watch(){
 if(!online||!readerScreen()||meterDraft||linkSuspended||document.hidden)return;
 if(!ecuLive.selected()&&(panel===extraPanel||panel===3))prepareMeters();
 liveRequested=true;syncReadingScreen();
 if(liveWorker)render();
 pumpGauges();
}
function liveScreen(){
 return online&&readerScreen()&&liveRequested&&!linkSuspended&&!document.hidden&&!meterDraft;
}
// A change of group invalidates the old read. Only one reader owns the ELM at a time.
async function pumpGauges(){
 if(liveWorker||sensorAudit.running()||busy||!liveScreen())return;
 const tag=liveCycle,g=epoch;
 liveWorker=true;
 try{
  await readGauges(g,tag);
 }catch(e){
  if(e.linkLost||tag===liveCycle)failedRead(e,g);
 }finally{
  liveWorker=false;
  if(tag!==liveCycle&&liveScreen())pumpGauges();
 }
}
async function readGauges(g,tag){
 const current=()=>g===epoch&&tag===liveCycle&&liveScreen();
 if(ecuLive.selected())return ecuLive.run(g,current);
 const protocol=demo?'0':prefs.protocol||'0';
 const needsIdentity=needsMeterIdentity();
 if(protocolSetting!==protocol||needsIdentity){
  busy=true;lastError='';task='Προετοιμασία μετρήσεων…';render();
  try{
   await ensureProtocol(g,protocol);
   if(current()&&needsIdentity){
    progress('Αναγνώριση ECU για τις μετρήσεις…');
    if(!canMode)await send('ATH0',g);
    await identifyMeters(g,current);
    if(current()&&meterIdentity)openReadSession(meterIdentity);
   }
  }finally{
   if(g===epoch){busy=false;task='';render()}
  }
  if(!current())return;
 }
 await fleet.prepare(g,current);
 if(!current())return;
 if(panel===extraPanel||panel===3)prepareMeters();
 await ecuLive.headers(g,current);
 if(!current())return;
 values={};graph={};meterIssues={};
 if(fleet.current())return fleet.read(g,tag,current);
 if(!demo&&(reading?.verified||reading?.autoInfo)?.address==='15'){
  // The standard 29-bit OBD target is a different physical device.
  playing=true;lastError='Δεν επιβεβαιώθηκε συμβατή διάταξη μετρήσεων κινητήρα.';render();
  while(current()){startVehicleRead();nextSensorTurn();await sleep(250)}
  return;
 }
 if(physical&&!demo&&reading?.obdFunctional&&qashqaiMatch(reading))
  return functionalOBD(g,()=>readStandardGauges(g,current,true));
 return readStandardGauges(g,current,false);
}
async function readStandardGauges(g,current,functional){
 if(!current())return;
 cluster.start();
 playing=true;lastError='';render();
 while(current()){
  let ok=0;
  const list=measureGroups(),missing=new Set();
  for(const [cmd,ids] of trip.requests(list)){
   if(!current())return;
   if(functional&&!/^01[0-9A-F]{2}$/.test(cmd))continue;
   const at=performance.now(),raw=await send(cmd,g);
   if(!current())return;
   const a=ecuLive.response(raw,cmd,at);
   trip.fromEngine(cmd,a,at);
   if(cluster.receiveValue(cmd,a,at))ok++;
   for(const id of ids){
    const n=ecuLive.sample('card',id,meterNumber(id,a),cmd,at);
    values[id]=n;
    if(n===null)continue;
    rememberPoint(id,n);addLogPoint(id,n);rememberSample(id,n);
    ok++;graph[id]=[...(graph[id]||[]),n].slice(-28);
   }
   ecuLive.update();
   for(const id of ids)if(Number.isFinite(values[id]))updateGauge(id);
   if(a)fleet.confirm(cmd);
   if(!a&&/^\s*NO\s*DATA\s*>?\s*$/i.test(raw))missing.add(cmd);
   else missing.delete(cmd);
   if(current()&&!demo&&!functional)await liveAlerts.poll(g,current);
   if(current())nextSensorTurn();
   await sleep(60);
  }
  if(current()){
   for(const cmd of missing)fleet.noteMissing(cmd);
   startVehicleRead();
  }
  if(!ok&&current()&&!cluster.available())await sleep(600);
  await sleep(120);
 }
}

