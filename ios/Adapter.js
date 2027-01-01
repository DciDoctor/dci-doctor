// Dci Doctor iOS. Only the local, bundled document has the bridge.
(()=>{
'use strict';
const handler=window.webkit?.messageHandlers?.dci;
if(!handler)return;
const {direct,plans,audit,blocked}=__IOS_RULES__;
const dashboard=new Set(direct);
const call=(action,data='')=>handler.postMessage({action,data});
const sync=(action,...args)=>window.prompt('DciDoctor.local',JSON.stringify([action,...args]));
const issue=s=>{throw Object.assign(new Error(s),{protocol:true})};
const need=(ok,s)=>{if(!ok)issue(s)};
const compact=s=>s.toUpperCase().replace(/\s/g,'');
let generation=0,stopped=0,chain=Promise.resolve(),connected=false,auditTx='',current;
let cachedBook=null;
const check=()=>{if(current!==generation)throw Error('Η σύνδεση διακόπηκε.')};
async function exchange(cmd){
 check();
 const answer=await call('exchange',cmd);
 check();
 return answer;
}
async function at(c){
 const v=compact(await exchange(c));
 return v==='OK'||v===c+'OK'||v==='BUSINIT:OK';
}
async function atAll(cmds){
 for(const cmd of cmds)if(!await at(cmd))return false;
 return true;
}
async function restoreEngine(protocol,changed,flow,filtered,relaxed,end){
 check();
 if(end)await exchange(end);
 let ok=!flow||await at('ATFCSM0');
 if(filtered)ok=(await at('ATCRA')||await at('ATAR'))&&ok;
 if(relaxed)ok=await at('ATST00')&&ok;
 if(changed||!ok||!['6','8'].includes(protocol))
  ok=await atAll(['ATD','ATE0','ATL0','ATS1','ATSP'+protocol,'ATH1']);
 if(['6','8'].includes(protocol))ok=await at('ATSH7E0')&&ok;
 if(!ok)throw Error('Δεν επιβεβαιώθηκε η επαναφορά στον κινητήρα.');
}
function packets(raw,cmd,rx){
 const {packets,bad}=modulePackets(raw,cmd,rx);
 need(!bad,'FRAME');
 const valid=packets.filter(p=>pack(p.data)!=='7F'+cmd.slice(0,2)+'78');
 need(valid.length>0,'EMPTY');
 need(valid.length===1&&packets.every(p=>p.src===rx),'SOURCE');
 const h=pack(valid[0].data);
 if(h.startsWith('7F'+cmd.slice(0,2))&&h.length===6)issue('NRC'+h.slice(4));
 const prefix=hex(parseInt(cmd.slice(0,2),16)+64)+cmd.slice(2);
 need(h.startsWith(prefix),'FRAME');
 return h.slice(prefix.length);
}
async function transaction(route,ticket,body){
 const [tx,rx,plan]=route;
 const trace=[];
 let end='',changed=false,flow=false,filtered=false,relaxed=false;
 const live=()=>need(ticket===stopped,'PAUSE');
 const read=async cmd=>{
  live();
  const raw=(await exchange(cmd)).replace(/\t/g,' ');
  live();trace.push(cmd,raw);
  return raw;
 };
 const begin=async(c,finish)=>{
  const raw=await read(c);
  try{packets(raw,c,rx);end=finish;return true}catch(e){if(!e.protocol)throw e;return false}
 };
 live();
 const protocol=compact(await exchange('ATDPN')).replace(/^A/,'');
 need(/^[3-9]$/.test(protocol),'PROTOCOL');
 try{
  if(tx.length===2){
   changed=true;
   need(await atAll(['ATSP5','ATSH81'+tx+'F1','ATH1','ATAL','ATFI']),'KLINE');
  }else{
   const ext=tx.length===8,slow=protocol==='8'||protocol==='9';
   const next=ext?(slow?'9':'7'):(slow?'8':'6');
   if(protocol!==next){changed=true;need(await at('ATSP'+next),'PROTOCOL')}
   need(await at('ATH1'),'HEADER');
   if(ext)need(await at('ATCP'+tx.slice(0,2)),'HEADER');
   need(await at('ATSH'+(ext?tx.slice(2):tx)),'HEADER');
   filtered=true;
   if(!await at('ATCRA'+rx))need(await atAll(['ATCM'+(ext?'1FFFFFFF':'7FF'),'ATCF'+rx]),'FILTER');
   flow=await atAll(['ATFCSH'+tx,'ATFCSD300000','ATFCSM1']);
   relaxed=await at('ATST64');
  }
  const opened=plan.includes('U')&&await begin('1003',plan.includes('D')?'1001':'');
  if(!opened&&plan.includes('K'))await begin('10C0',plan.includes('E')?'1081':'');
  live();
  return await body(read,trace,flow||tx.length===2);
 }finally{await restoreEngine(protocol,changed,flow,filtered,relaxed,end)}
}
async function identifyModule(key,ticket){
 const flags=plans[key];
 if(!Object.prototype.hasOwnProperty.call(plans,key)||!flags)return 'BLOCK';
 const route=key.split('/');
 return transaction(route,ticket,async(read,trace,flow)=>{
  const positive=async c=>{
   const raw=await read(c);
   try{return packets(raw,c,route[1]).length>0}catch(e){if(!e.protocol)throw e;return false}
  };
  if(!(flags.includes('V')&&await positive('22F190'))&&flags.includes('K'))await read('2181');
  const ok=flags.includes('U')&&await positive('22F1A0')&&await positive('22F18A')&&await positive('22F194')&&await positive('22F195');
  if(!ok&&flags.includes('L'))await read('2180');
  return [flow?'READ':'AUTOFC',...trace].join('\t');
 });
}
async function readAudit(key){
 const m=/^([A-F0-9]{3})\/([A-F0-9]{2,12})$/.exec(key);
 if(!m)return '!BLOCK';
 const [,tx,cmd]=m,rule=audit[tx];
 if(!rule||!(rule[1].includes(cmd)||rule[2]&&/^1904[A-F0-9]{6}FF$/.test(cmd)))return '!BLOCK';
 if(tx==='7DF'){
  if(auditTx)return '!BLOCK';
  if(!/^A?[68]$/.test(compact(await exchange('ATDPN'))))return '!PROTOCOL';
  auditTx='init';
  if(!await atAll(['ATH1','ATCAF1','ATCFC1','ATFCSM0'])||!(await at('ATCRA')||await at('ATAR'))||!await at('ATSH7DF'))return '!CONFIG';
  auditTx=tx;
 }else if(!auditTx)return '!BLOCK';
 else if(auditTx!==tx){
  auditTx='init';
  if(!await atAll(['ATSH'+tx,'ATCRA'+rule[0],'ATFCSH'+tx,'ATFCSD300005','ATFCSM1']))return '!CONFIG';
  auditTx=tx;
 }
 return exchange(cmd);
}
async function endAudit(){
 if(!auditTx)return '';
 auditTx='';
 const flow=await at('ATFCSM0'),clear=await at('ATCRA')||await at('ATAR'),header=await at('ATSH7E0');
 if(!flow||!clear||!header)throw Error('Απέτυχε η επαναφορά της ECU.');
 return 'OK';
}
async function loadBook(id){
 need(Number.isInteger(id)&&id>=0&&id<10000,'CATALOG');
 if(cachedBook?.id===id)return cachedBook;
 const block=await call('block',String(id));check();
 const cut=block.indexOf('\n'),cmds=block.slice(0,cut).split(','),json=block.slice(cut+1);
 need(cut>0&&cmds.every(v=>/^(21[0-9A-F]{2}|22[0-9A-F]{4})$/.test(v)),'CATALOG');
 const [file,rows]=JSON.parse(json);
 need(rows.length===cmds.length&&rows.every((r,i)=>r[0]===cmds[i]),'CATALOG');
 return cachedBook={id,cmds,json,file,rows,excluded:new Set(blocked[id]||[])};
}
async function page(key,selection){
 const parts=key.split('|');
 need(parts.length===(selection?3:2)&&/^\d{1,4}$/.test(parts[0])&&/^\d{1,8}$/.test(parts.at(-1)),'INPUT');
 const b=await loadBook(+parts[0]),at=+parts.at(-1);
 let s=b.json;
 if(selection){
  const codes=parts[1].split(',');
  need(codes.length<=16&&new Set(codes).size===codes.length,'INPUT');
  s=JSON.stringify([b.file,codes.map(c=>{
   const j=b.cmds.indexOf(c);
   need(j>=0&&!b.excluded.has(j)&&j===b.cmds.lastIndexOf(c),'INPUT');
   return [j,b.rows[j]];
  })]);
 }
 let end=Math.min(s.length,at+60000);
 if(end<s.length&&/[\uD800-\uDBFF]/.test(s[end-1]))end--;
 return s.slice(at,end);
}
async function signals(key,ticket){
 need(/^\d{1,4}\|[A-HJ-NPR-Z0-9]{17}\|[01]\|(-1\||\d{1,4}\|\d{1,5}(,\d{1,5}){0,15})$/.test(key),'INPUT');
 const [idx,vin,valid,expected,list]=key.split('|'),r=signalRoutes[+idx];
 need(r&&sigEligible()&&signalProjectFits(+idx)&&reading.vin===vin&&new Set(vin).size>1&&sigKey(+idx)===key.split('|').slice(0,3).join('|'),'VIN');
 const unit=sigUnit(+idx);
 need(!unit?.idConflict&&!unit?.badIdentity,'VIN');
 const raw=await call('block',String(10000+Number(idx)));check();
 const lines=raw.trimEnd().split('\n'),route=lines.shift().split('/'),[tx,rx,,flags,common]=route;
 need(route.length===5&&tx===r[1]&&rx===r[2]&&/^[UKDE]*$/.test(route[2])&&/^[LUKV]*$/.test(flags),'CATALOG');
 const ids=new Map(lines.map(row=>{const [key,id]=row.split('\t');return [key,Number(id)]}));
 return transaction(route,ticket,async read=>{
  const get=async c=>{
   const response=await read(c);
   try{return bytes(packets(response,c,rx))}catch(e){
    if(e.protocol&&/^(EMPTY|NRC(11|12|31|7E|7F))$/.test(e.message))return null;
    throw e;
   }
  };
  let car=flags.includes('V')?await get('22F190'):null;
  if(!car&&flags.includes('K')){car=await get('2181');if(car?.length===19)car=car.slice(0,17)}
  if(car)need(car.length===17&&String.fromCharCode(...car)===vin,'VIN');
  let id=null,match;
  const diag=flags.includes('U')?await get('22F1A0'):null;
  if(diag){
   id=udsID(diag,await get('22F18A'),await get('22F194'),await get('22F195'),true);
   need(id,'IDENTITY');
   match=ids.get('U:'+id.join(':'));
   if(match===undefined&&flags.includes('L')&&ids.has('L:'+id.join(':'))){
    const legacy=legacyID(await get('2180'));
    need(legacy&&legacy.join(':')===id.join(':'),'IDENTITY');
    match=ids.get('L:'+id.join(':'));
   }
   need(match!==undefined,'UNKNOWN');
  }else if(flags.includes('L')){
   const old=await get('2180');
   if(old){id=legacyID(old);need(id,'IDENTITY');match=ids.get('L:'+id.join(':'));need(match!==undefined,'UNKNOWN')}
  }
  if(id){
   const sig=id.join(':'),engine=reading.verified||reading.autoInfo;
   if(unit?.readIdentity)need(unit.readIdentity===[r[5],r[3],sig].join(':'),'CHANGED');
   if(engine?.fingerprint&&r[3]===(engine.address||'7A'))need(sig===engine.fingerprint,'CHANGED');
  }
  let uid=match;
  if(uid==null||uid<0){
   const door=(idx==='488'&&tx==='716'&&rx==='736'&&common==='5488'||idx==='489'&&tx==='717'&&rx==='737'&&common==='5489')&&valid==='1'&&car&&!ids.size;
   need(door||+common>=5000&&(valid==='1'||car)&&(match!==undefined||!/[UL]/.test(flags)),id?'AMBIGUOUS':'IDENTITY');
   uid=+common;
  }
  if(expected!=='-1')need(uid===+expected,'CHANGED');
  const b=await loadBook(uid);
  if(expected==='-1')return 'OK|'+uid+'|'+b.json.length;
  const rows=list.split(',').map(Number);
  need(new Set(rows).size===rows.length&&rows.every(n=>n<b.cmds.length&&!b.excluded.has(n)),'INPUT');
  const reply=['DATA|'+idx+'|'+uid+'|'+rx],start=performance.now();
  for(const n of rows){
   const c=b.cmds[n];
   need(!([5488,5489].includes(uid)&&!['2146','2147'].includes(c)||uid===4379&&['2194','21A2'].includes(c)),'INPUT');
   const map=routedPackets(await read(c),c,rx);
   reply.push(n,map.size?[...map].map(([src,h])=>src+'='+h).join(';'):rx+'=!EMPTY');
   if(performance.now()-start>4500)break;
  }
  return reply.join('\t');
 });
}
async function dispatch(action,data,ticket){
 if(action==='open'){
  const result=await call('open',data);check();connected=true;return result;
 }
 if(!connected)throw Error('Χωρίς σύνδεση ELM327.');
 if(auditTx&&!['auditRead','auditEnd'].includes(action))return 'PAUSE';
 try{
  switch(action){
   case 'send': if(dashboard.has(data))return await exchange(data);break;
   case 'auditRead':return await readAudit(data);
   case 'auditEnd':return await endAudit();
   case 'identifyModule':return await identifyModule(data,ticket);
   case 'signals':return await signals(data,ticket);
   case 'signalBook':return await page(data,false);
   case 'signalSelection':return await page(data,true);
  }
 }catch(e){if(e.protocol&&['identifyModule','signals','signalBook','signalSelection'].includes(action))return e.message;throw e}
 throw Error('Μη επιτρεπτή εντολή.');
}
function reset(){generation++;stopped++;connected=false;cachedBook=null;auditTx=''}
window.iosDisconnected=()=>{
 if(!connected)return;
 reset();
 if(!demo&&(online||busy))failedRead({linkLost:true,message:'Η σύνδεση με τον ELM327 διακόπηκε.'},epoch);
};
window.K9K=Object.freeze({
 ios:true,
 socketOpen:()=>connected,
 request(id,action,data){
  let pending;
  if(action==='close'){reset();pending=call('close')}
  else if(action==='stopSignals'){stopped++;pending=Promise.resolve('OK')}
  else if(['devices','settings','exportAudit','exportCsv'].includes(action))pending=call(action,data);
  else{
   const g=generation,ticket=stopped;
   pending=chain.then(async()=>{
    current=g;check();
    try{const value=await dispatch(action,data,ticket);check();return value}
    catch(e){if(g===generation){reset();await call('close').catch(()=>{})}throw e}
   });
   chain=pending.catch(()=>{});
  }
  pending.then(v=>receive(id,true,v??''),e=>receive(id,false,e?.message||String(e)));
 },
 keepAwake:on=>call('awake',on?'1':'0').catch(()=>{}),
 appearance:(color,night)=>call('theme',color+'|'+(night?'1':'0')).catch(()=>{}),
 exit(){},
 archiveList:()=>sync('list')||'[]',
 archiveGet:key=>sync('get',key),
 archivePut:(key,entry,summary)=>sync('put',key,entry,summary)==='OK',
 archiveDelete:key=>sync('delete',key)==='OK'
});
})();
