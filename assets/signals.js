
'use strict';
let sigRun=null;
const sigErrors={
 VIN:'Ασυμφωνία VIN',UNKNOWN:'Άγνωστη έκδοση λογισμικού',IDENTITY:'Λείπει πλήρης ταυτότητα ECU',AMBIGUOUS:'Πολλαπλές εκδόσεις χωρίς ασφαλή αντιστοίχιση',
 PROTOCOL:'Μη διαθέσιμο πρωτόκολλο',KLINE:'Αποτυχία αρχικοποίησης K-Line',FILTER:'Αποτυχία φίλτρου CAN',HEADER:'Λανθασμένη διεύθυνση',SOURCE:'Απάντηση από άλλη μονάδα',ECHO:'Ασυμφωνία αναγνωριστικού',CHANGED:'Άλλαξε η μονάδα',
 LENGTH:'Λανθασμένο μήκος',FRAME:'Μη έγκυρο πλαίσιο',SEQUENCE:'Λάθος σειρά πλαισίων',CHECKSUM:'Σφάλμα ακεραιότητας',EMPTY:'Καμία απάντηση',BUFFER:'Γεμάτη μνήμη ELM327',CATALOG:'Μη αναγνώσιμος ορισμός',PAUSE:'Διακοπή',INPUT:'Μη έγκυρη επιλογή',MISSING:'Δεν αποκωδικοποιήθηκε',NOTEST:'Χωρίς δείγμα επίδειξης',OFFLINE:'Μόνο κατάλογος',LIMIT:'Μερική ανάγνωση',NOLIVE:'Χωρίς αναγνωρισμένα πεδία μέτρησης'
};
function sigReason(code){
 return sigErrors[code]||(/^NRC[A-F0-9]{2}$/.test(code)?'Άρνηση ECU · '+code:'Δεν επιβεβαιώθηκε η ανάγνωση');
}
function sigProject(){return reading?.network?.key||prefs.project||(demo?'X95':'')}
function sigTitle(i){
 const r=signalRoutes[i];
 return sigUnit(i)?.title||(['7A','15'].includes(r[3])?'Κινητήρας · '+(r[3]==='15'?'CAN 29 bit':r[5]==='CAN'?'CAN 11 bit':'K-Line'):moduleTitles[r[3]]||r[4]);
}
function sigUnit(i){
 const r=signalRoutes[i];
 return reading?.modules?.find(m=>m.address===r[3]&&m.tx===r[1]&&m.rx===r[2]&&m.protocol===r[5]);
}
function sigEligible(){
 const r=reading;
 if(!online||!r||!r.network||r.interrupted||r.network.error||r.demo!==demo)return false;
 if(demo)return !!r.project;
 return native&&r.vin&&(typeof vinModelFits!=='function'||vinModelFits(r.vin,r.model,r.project))&&/^[A-HJ-NPR-Z0-9]{17}$/.test(r.vin)&&!r.profileWarning&&!r.vinConflict&&r.vin===sessionVIN&&connectedVehicle?.vin===r.vin&&r.network.key===r.project&&prefs.project===r.project&&r.model===prefs.model&&!!vehicleById(r.model)?.projects.includes(r.project);
}
function signalProjectFits(i){
 const r=signalRoutes[i];
 if(!r)return false;
 const key=sigProject();
 if(r[0]!==key&&!verifiedOptions[key]?.some(([peer,a])=>peer===r[0]&&a===r[3])&&
   !(key==='X95'&&r[0]==='X95PH2'||key==='X95PH2'&&r[0]==='X95'))return false;
 const u=sigUnit(i);
 if(u?.readPhase)return !!u.vinMatch&&!!u.readIdentity&&u.readPhase===r[0];
 if(r[0]===key)return true;
 return u?.sourceProject===r[0]&&verifiedOptions[sigProject()]?.some(([peer,a])=>peer===r[0]&&a===r[3]);
}
function sigIndices(){
 const out=[];
 signalRoutes.forEach((s,i)=>{if(signalProjectFits(i))out.push(i)});
 const weight=i=>{const s=signalRoutes[i],k=s[3];return k==='7A'?-10:k==='15'?-8:k==='26'?-6:k==='01'?-5:k==='51'?-4:0};
 return out.sort((i,j)=>weight(i)-weight(j));
}
function sigStats(item){
 return item?`${item.good} / ${item.items?.length||item.total} πεδία`+(item.error?' · '+sigReason(item.error):''):'';
}
function signalReport(r){
 return Object.values(r.signalLog||{}).map(x=>['\nΠαράμετροι · '+x.title+' · '+shortDate(x.time),x.file||'',sigStats(x),...(x.items||[]).map(([cmd,label,v,u,t])=>[plotTime(t),cmd,greek.label(label),greek.state(v),u].join(' · '))].join('\n'));
}
function sigGuard(j){
 if((j.stream?!j.stream():j!==sigRun)||j.stopped||epoch!==j.epoch||reading!==j.scan||document.hidden||!online)throw Error('PAUSE');
}
async function sigBook(uid,length=0){
 if(demo){
  if(!signalDemo[uid])throw Error('NOTEST');
  return signalDemo[uid];
 }
 if(!native)throw Error('OFFLINE');
 let json='';
 do{
  const page=await bridge('signalBook',uid+'|'+json.length);
  if(!page){if(!length&&json.length)break;throw Error('CATALOG')}
  json+=page;
  if(json.length>16000000)throw Error('CATALOG');
  if(!length&&page.length<59999)break;
 }while(!length||json.length<length);
 if(length&&json.length!==length)throw Error('CATALOG');
 const data=JSON.parse(json);
 if(!Array.isArray(data[1])||!data[1].length)throw Error('CATALOG');
 return data;
}
function sigKey(i){
 return [i,reading.vin,sigUnit(i)?.valid?1:0].join('|');
}
function sigProblem(s){return Object.prototype.hasOwnProperty.call(sigErrors,s)||/^NRC[A-F0-9]{2}$/.test(s)?s:'CATALOG'}

// Rehydrate just the indexed packets from the local APK, never cached scalings
// or raw values. No complete signalBook transfer or per-field ranking is needed.
async function savedSignalBook(j,i,p){
 const {uid,cmds}=p;
 const list=[];
 let file='';
 for(let start=0;start<cmds.length;start+=16){
 const chunkCodes=cmds.slice(start,start+16);
 let text='';
 for(;;){
  sigGuard(j);
  const chunk=await bridge('signalSelection',uid+'|'+chunkCodes.join(',')+'|'+text.length);
  if(!chunk)break;
  text+=chunk;
  if(text.length>16000000)throw Error('CATALOG');
  if(chunk.length<59999)break;
 }
 sigGuard(j);
 let pair;
 try{pair=JSON.parse(text)}catch(e){throw Error('CATALOG')}
 if(!Array.isArray(pair)||typeof pair[0]!=='string'||!Array.isArray(pair[1])||pair[1].length!==chunkCodes.length)throw Error('CATALOG');
 if(start&&pair[0]!==file)throw Error('CATALOG');
 file=pair[0];list.push(...pair[1]);
 }
 const requests=[],groups=[],rows=[],quick=[];
 for(let k=0;k<list.length;k++){
  const [n,def]=list[k]||[];
  if(!Number.isInteger(n)||n<0||n>99999||requests[n]||def?.[0]!==cmds[k]||!Array.isArray(def?.[2])||!def[2].length)throw Error('CATALOG');
  if(def[2].every(f=>eventField(f[0])))throw Error('CATALOG');
  requests[n]=def;quick.push(n);
  groups[n]=def[2].map((f,t)=>{
   const item={cmd:def[0],n,k:t,f,idx:rows.length,id:'SIG'+i+'_'+uid+'_'+n+'_'+t};
   rows.push(item);return item;
  });
 }
 return {index:i,uid,file,requests,groups,rows,scan:j.scan,reused:true,plan:{quick,live:quick}};
}


async function sigIdentify(j,i,cached=false){
 const r=signalRoutes[i];
 if(!signalProjectFits(i)||!sigEligible()||sigUnit(i)?.idConflict||sigUnit(i)?.badIdentity)throw Error('VIN');
 if(!demo&&!(r[7]||r[8]||r[10]))throw Error('OFFLINE');
 let uid=r[9],length=0;
 if(demo){
  if(uid<0)throw Error('NOTEST');
  await sleep(15);
 }else if(cached){
  const plan=vinPreferences(j,i);
  if(!plan||plan.skip)throw Error('CATALOG');
  return savedSignalBook(j,i,plan);
 }else{
  await sensorTurn(j);
  let ans;try{ans=await bridge('signals',sigKey(i)+'|-1|')}catch(e){e.lost=true;throw e}
  sigGuard(j);
  if(!/^OK\|\d{1,4}\|\d{1,8}$/.test(ans))throw Error(sigProblem(ans));
  [,uid,length]=ans.split('|');uid=+uid;length=+length;
  ecuReply();
 }
 sigGuard(j);
 const [file,requests]=await sigBook(uid,length);
 sigGuard(j);
 const rows=[],groups=requests.map(([cmd,len,fields],n)=>fields.map((f,k)=>{
  const item={cmd,n,k,f,idx:rows.length,id:'SIG'+i+'_'+uid+'_'+n+'_'+k};
  rows.push(item);return item;
 }));
 const book={index:i,uid,file,requests,groups,rows,scan:j.scan};
 book.plan=vinProfile(book,vinPreferences(j,i));return book;
}
function simulatedSignal(req,n){
 const [cmd,len,fields]=req,prefix=(cmd[1]==='1'?'61':'62')+cmd.slice(2);
 const a=Array(len).fill(0);a.splice(0,cmd.length/2,...bytes(prefix));
 const d=fields[0];
 if(fields.length===1&&d[2]===cmd.length*4&&d[3]%8===0&&d[3]<=32&&(d[4]&4)){
  const [name,unit,bit,bits,flags,m,z,div]=d;
  const target=({'222005':14.1,'222002':823,'22242C':11.34,'222542':5,'2224A9':134597,'222554':214,'222006':134811,'222442':192,'222001':84})[cmd]??(/volt|tension/i.test(name)?12.6:/temp/i.test(name)?36:0);
  const v=target+(target>0?Math.sin(Date.now()/900+n)*target*0.012:0);
  const raw=Math.round((v*div-z)/m);
  if(raw>=0&&raw<2**bits){
   const b=bytes(raw.toString(16).padStart(bits/4,'0'));
   if(flags&1)b.reverse();a.splice(bit/8,b.length,...b);
  }
 }else if(d[4]&8)for(let k=d[2]/8;k<(d[2]+d[3])/8;k++)a[k]=68;
 else if(d[8]&&d[3]===1)a[Math.floor(d[2]/8)]=(Math.floor(Date.now()/1800)%2)*2**(7-d[2]%8);
 return pack(a);
}
function sigApply(book,n,val,t,at,source_ecu_id){
 if(!source_ecu_id||source_ecu_id!==book.source_ecu_id||source_ecu_id!==ecuSource(signalRoutes[book.index][2]))throw Error('SOURCE');
 const list=book.groups[n],a=val.startsWith('!')?null:signalBytes(book.requests[n],val);
 if(!list)throw Error('CATALOG');
 let ok=0;
 for(const item of list){
  if(item.source_ecu_id!==source_ecu_id){item.data=null;item.time=null;item.error='SOURCE';continue}
  const decoded=typeof dciNetwork!=='undefined'&&!dciNetwork.usable(book,item,a)?null:decodeField(a,item.f);
  item.time=t;item.data=decoded;
  item.error=!a?(val.startsWith('!')?val.slice(1):'LENGTH'):!decoded||decoded.unavailable?'MISSING':'';
  if(!eventField(item.f[0])&&!ecuLive.field(book,item,decoded,at)){
   item.error=item.error||'MISSING';item.data=null;
  }
  if(!item.error)ok++;
 }
 return ok;
}
async function sigBatch(j,book,batch,onCurrentPacket){
 sigGuard(j);
 const rx=signalRoutes[book.index][2];
 let at=performance.now();
 if(!ecuSource(rx)||book.scan!==j.scan||!batch.length||batch.some(n=>!book.plan.quick.includes(n)))throw Error('SOURCE');
 let pairs=[];
 if(demo){
  await sleep(2);
  pairs=batch.map(n=>[n,rx+"="+simulatedSignal(book.requests[n],n)]);
 }else{
  let ans;
  await sensorTurn(j);
  at=performance.now();
  try{ans=await bridge('signals',sigKey(book.index)+'|'+book.uid+'|'+batch.join(','))}
  catch(e){e.lost=true;throw e}
  if(!ans.startsWith('DATA|'+book.index+'|'+book.uid+'|'+rx+'\t'))throw Error(sigProblem(ans));
  const parts=ans.split('\t').slice(1);
  if(!parts.length||parts.length%2||parts.length>batch.length*2)throw Error('FRAME');
  for(let k=0;k<parts.length;k+=2){
   if(String(batch[k/2])!==parts[k])throw Error('SEQUENCE');
   pairs.push([batch[k/2],parts[k+1]]);
  }
 }
 sigGuard(j);
 let count=0;
 const packets=pairs.map(([n,p])=>{
  const map=new Map();
  for(const entry of p.split(';')){
   const m=/^([A-F0-9]+)=(![A-Z0-9]+|(?:[A-F0-9]{2})+)$/.exec(entry);
   if(!m||m[1].length!==rx.length||!ecuSource(m[1])||map.has(m[1]))throw Error('FRAME');
   map.set(m[1],m[2]);
  }
  return [n,map];
 });
 ecuLive.bind(book);
 for(const [n,map] of packets){
  const cmd=book.requests[n][0];
  for(const [src,h] of map){
   if(src!==rx)ecuLive.foreign(src,cmd,h,at);
   else ecuLive.store.packet(ecuSource(src),cmd,h);
  }
  if(onCurrentPacket&&map.has(rx))onCurrentPacket(n,rx,map.get(rx));
  count+=sigApply(book,n,map.get(rx)||'!SOURCE',Date.now(),at,ecuSource(rx));
 }
 if(!demo&&count)ecuReply();
 return pairs.length;
}
async function sigReadRows(j,book,items){
 const ids=Array.from(new Set(items.map(item=>item.n)));
 for(const n of ids)for(const item of book.groups[n]){item.data=null;item.error='';item.time=null}
 let done=0;
 while(done<ids.length){
  sigGuard(j);
  const batch=ids.slice(done,done+(demo?16:4));
  done+=await sigBatch(j,book,batch);
  if(done<ids.length)await sleep(1);
 }
}
function sigRecord(j,book,error=''){
 const log=j.scan.signalLog||(j.scan.signalLog={});
 const rows=(book.rows||[]).filter(s=>s.time&&s.source_ecu_id===book.source_ecu_id&&liveSensorField(s));
 if(!error&&rows.length){
  rememberVinFields(j,book);

 }
 const items=rows.map(s=>[s.cmd,s.f[0],s.data?.text||sigReason(s.error),s.data?.unit||'',s.time,s.idx,!s.error]);
 const good=items.filter(s=>s[6]).length;
 log[book.index]={index:book.index,source_ecu_id:ecuSource(signalRoutes[book.index][2]),uid:book.uid,time:Date.now(),title:sigTitle(book.index),file:book.file||'',total:book.rows?.length||0,good,items,error};
 j.checked++;j.good+=good;j.replied+=good>0?1:0;
}

// Supplementary reads yield to the next dashboard measurement. One Android
// worker owns the socket and restores the engine address before releasing it.
function nextSensorTurn(){
 const j=sigRun;
 if(j?.wake){const wake=j.wake;j.wake=null;wake()}
}
async function sensorTurn(j){
 sigGuard(j);
 if(!demo&&!j.stream)await new Promise(resolve=>{j.wake=resolve});
 sigGuard(j);
}
function stopSignals(){
 const j=sigRun;
 if(!j||j.stopped)return;
 j.stopped=true;nextSensorTurn();
 if(native&&!demo)bridge('stopSignals').catch(()=>{});
 syncReadingScreen();
}
function startVehicleRead(){
 if(!reading)return;
 if(!reading.savedKey)saveReadings();
 if(sigRun||reading.sweepDone||!playing||!sigEligible()||!liveScreen())return;
 const j=sigRun={epoch,scan:reading,previous:previousVinPlan(reading),stopped:false,checked:0,replied:0,good:0};
 syncReadingScreen();
 signalSweep(j).catch(e=>{if(j.epoch===epoch)alertNote('Δεν ολοκληρώθηκαν οι πρόσθετες μετρήσεις.')});
}
async function signalSweep(j){
 let lost=false,requests=0,reused=0;
 try{
  await identifyModules(j);
  sigGuard(j);
  // Give each confirmed module a first turn before continuing large books.
  const pending=[];
  for(const i of vinRoutes()){
   sigGuard(j);
   if(j.scan.signalLog[i]&&!j.scan.signalLog[i].error)continue;
   let b={index:i},err='';
   try{
    const prior=demo?null:vinPreferences(j,i);
    if(prior?.skip){
     sigRecord(j,b,prior.skip);reused++;continue;
    }
    let cached=!!prior;
    for(;;){
     try{
      b=await sigIdentify(j,i,cached);
      const items=b.plan.quick.map(n=>b.groups[n][0]);
      if(!items.length)throw Error('NOLIVE');
      await sigReadRows(j,b,demo?items:items.slice(0,4));
      if(!demo&&items.length>4)pending.push({book:b,items,cursor:4});
      if(b.reused)reused++;
      break;
     }catch(e){
      if(!cached||!['CHANGED','NOLIVE','CATALOG'].includes(e.message))throw e;
      b={index:i};cached=false;
     }
    }
   }catch(e){
    if(e.lost||e.message==='PAUSE')throw e;
    err=sigProblem(e.message);
   }
   if(pending.length&&pending[pending.length-1].book===b)continue;
   requests+=b.groups?.filter(x=>x[0].time).length||0;
   if(['UNKNOWN','AMBIGUOUS','NOLIVE'].includes(err)&&vinSignature(i))saveRoute(j,i,{skip:err,cmds:[]});
   sigRecord(j,b,err);
   if(err==='VIN')throw Error('VIN');
   await sleep(15);
  }
  while(pending.length){
   sigGuard(j);
   const job=pending.shift(),b=job.book;
   let err='';
   try{
    if(!sigEligible()||!signalProjectFits(b.index))throw Error('VIN');
    await sigReadRows(j,b,job.items.slice(job.cursor,job.cursor+4));
    job.cursor+=4;
    if(job.cursor<job.items.length){pending.push(job);continue}
   }catch(e){
    if(e.lost||e.message==='PAUSE')throw e;
    err=sigProblem(e.message);
   }
   requests+=b.groups.filter(x=>x[0].time).length;
   sigRecord(j,b,err);
   if(err==='VIN')throw Error('VIN');
  }
  j.scan.sweepDone=true;
 }catch(e){
  lost=!!e.lost;
  if(e.message!=='PAUSE'&&!lost&&j.epoch===epoch){
   j.scan.sweepDone=true;
   if(e.message==='VIN')alertNote('Ασυμφωνία VIN μονάδας. Οι πρόσθετες μετρήσεις σταμάτησαν.');
   else alertNote('Δεν ολοκληρώθηκαν οι πρόσθετες μετρήσεις.');
  }
  j.stopped=true;
 }finally{
  if(sigRun===j)sigRun=null;
  if(j.epoch===epoch&&reading===j.scan){
   j.scan.signalStats={requests,reused,checked:j.checked,replied:j.replied,good:j.good};
   j.scan.vinInterrupted=!!(j.stopped||lost);
   if(!j.stopped)finishVinPlan(j);
   saveReadings();
   if(lost){failedRead(Object.assign(Error('Η σύνδεση του ELM327 διακόπηκε.'),{linkLost:true}),j.epoch)}
  }
  syncReadingScreen();
 }
}
