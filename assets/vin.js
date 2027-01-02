
'use strict';
function readVinPacket(raw,c,src){
 const {packets,bad}=frames(raw,c);
 if(bad||!packets.length||packets.some(p=>p.src!==(src||'')))return '';
 if(!['0902','22F190'].includes(c)||/NO\s*DATA/i.test(raw))return '';
 const list=packets.map(p=>p.data);
 // A pending indication may precede, never replace, the final reply.
 if(src)while(list.length&&pack(list[0])==='7F'+c.slice(0,2)+'78')list.shift();
 let a=[];
 if(c==='0902'&&list.length===5&&!src){
  if(!list.every((v,i)=>v.length===7&&v[0]===0x49&&v[1]===2&&v[2]===i+1))return '';
  const joined=list.flatMap(v=>v.slice(3));
  if(joined.slice(0,3).some(Boolean))return '';
  a=joined.slice(3);
 }else{
  if(list.length!==1)return '';
  const b=list[0],prefix=c==='0902'?'490201':'62F190';
  if(pack(b.slice(0,3))!==prefix||b.length!==20)return '';
  a=b.slice(3);
 }
 const vin=String.fromCharCode(...a);
 return /^[A-HJ-NPR-Z0-9]{17}$/.test(vin)&&!/^([A-Z0-9])\1{16}$/.test(vin)?vin:'';
}
async function autoVIN(ask){
 const sources={};
 for(const c of physical?['0902','22F190']:['0902']){
  const v=readVinPacket(await ask(c),c,source());
  if(v)sources[c]=v;
 }
 let vinFunctional=false,obdFunctional=false;
 const g=epoch;
 const uds=sources['22F190'];
 if(physical&&!demo&&!sources['0902']&&(!uds||qashqaiMatch({vin:uds,vinSources:sources}))){
  // Mode 09 can be available only at the OBD functional address.
  // Never send a UDS service there. Keep only the ECM's physical RX.
  const v=readVinPacket(await functionalOBD(g,()=>ask('0902'),true),'0902','7E8');
  if(v){sources['0902']=v;vinFunctional=true}
 }
 const list=[...new Set(Object.values(sources))];
 const result={vin:list.length===1?list[0]:'',vinConflict:list.length>1,vinSources:sources,vinFunctional};
 if(physical&&!demo&&qashqaiMatch(result)){
  const validRPM=raw=>/^410C[0-9A-F]{4}$/.test(routedPackets(raw,'010C','7E8').get('7E8')||'');
  if(!validRPM(await ask('010C')))obdFunctional=validRPM(await functionalOBD(g,()=>ask('010C'),true));
 }
 return {...result,obdFunctional};
}
let sessionVIN='';
function protectProfile(r){
 let reason='';
 const prior=!r.demo&&r.vin?historyList.find(e=>e.vin===r.vin&&!e.profileWarning&&e.autoInfo?.via==='exact'):null;
 if(r.vinConflict)reason='Οι δύο αναγνώσεις VIN διαφωνούν.';
 else if(!r.demo&&sessionVIN&&r.vin&&sessionVIN!==r.vin)reason='Άλλαξε το VIN στην ίδια σύνδεση. Έλεγξε το όχημα και συνδέσου ξανά.';
 else if(!r.demo&&typeof vinModelFits==='function'&&!vinModelFits(r.vin,r.model,r.project))reason='Το VIN δεν συμφωνεί με το μοντέλο οχήματος.';
 else if(r.autoInfo?.via==='mismatch')reason='Η ταυτότητα του εγκεφάλου διαφέρει από το επιλεγμένο μοντέλο.';
 else if(prior?.model&&r.model&&prior.model!==r.model&&!(typeof mbHints==='function'&&mbHints(r.vin).length===2&&[r.model,prior.model].includes('m-w420')&&[r.model,prior.model].every(m=>['m-ci2','m-t','m-w420'].includes(m))))reason='Στο ιστορικό αυτό το VIN έχει ταυτοποιηθεί με άλλο μοντέλο.';
 else if(prior?.ddt&&r.ddt&&prior.ddt!==r.ddt)reason='Το ίδιο VIN είχε άλλη έκδοση ECU στο ιστορικό.';
 else if(r.verified?.via==='mismatch'||(r.verified?.label&&r.ddt&&r.verified.label!==r.ddt))reason='Η χειροκίνητη επιλογή διαφέρει από την αναγνωρισμένη ECU.';
 if(!r.demo&&!sessionVIN&&r.vin)sessionVIN=r.vin;
 if(reason){
  r.profileWarning=reason+' Διατίθενται μόνο γενικές μετρήσεις OBD. Έλεγξε το προφίλ.';
  r.id='generic';r.ddt='';
  if(r.autoInfo){r.autoInfo.via='mismatch';r.autoInfo.label=''}
 }
}
function vinPanel(r){
 const labels=Object.keys(r.vinSources||{}).map(c=>c==='0902'?'OBD':'UDS');
 const msg=r.vin?(labels.length>1?'Συμφωνία OBD και UDS':labels.join('')):r.vinConflict?'Ασυμφωνία VIN':'Δεν επιστράφηκε έγκυρο VIN';
 return `<div class="vinBox"><small>${r.demo?'Εικονικό VIN':'VIN'} · ${esc(msg)}</small>${r.vin?`<strong class="mono">${esc(r.vin)}</strong>`:''}</div>${r.profileWarning?notice(esc(r.profileWarning),'warn'):''}`;
}
