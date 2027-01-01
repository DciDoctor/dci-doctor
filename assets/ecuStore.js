'use strict';
// A source is the response address on one session's transport, never a DID,
// the requested TX address, a catalogue UID or the user's selected module.
function ecuSource(rx){
 if(typeof rx!=='string')return '';
 if(/^[0-9A-F]{2}$/.test(rx))return 'KWP2000:'+rx;
 if(/^(?:[0-7][A-F0-9]{2}|18DA[0-9A-F]{4})$/.test(rx))return 'CAN:'+rx;
 return '';
}
function createEcuStore(now=()=>performance.now()){
 const stores=new Map();
 function bucket(source,create=false){
  if(typeof source!=='string'||!source||ecuSource(source.split(':')[1])!==source)return;
  if(create&&!stores.has(source))stores.set(source,{sensors:new Map(),definitions:new Map(),packets:new Map()});
  return stores.get(source);
 }
 const missing=/^(?:n[./\s]*a\.?|nan|[-–—]+|null|undefined|infinity|not (?:available|supported|applicable)|unsupported|unavailable|timeout|stale|invalid|μη διαθέσιμ[οη]|μη υποστηριζόμεν[οη]|indisponible|non disponible)$/iu;
 function expired(s,t){
  return !Number.isFinite(t)||!Number.isFinite(s.at)||t<s.at||!Number.isFinite(s.stale_ms)||s.stale_ms<=0||t-s.at>s.stale_ms;
 }
 function deactivate(s){s.is_active=false;s.value=null;s.text='';return s}
 function register(item){
  const b=bucket(item?.source_ecu_id,true);
  if(!b||typeof item.id!=='string'||!item.id)return false;
  b.definitions.set(item.id,{id:item.id,source_ecu_id:item.source_ecu_id,cmd:item.cmd,label:item.f?.[0]??item.label});
  return true;
 }
 function ingest(s){
  const b=bucket(s?.source_ecu_id,true);
  if(!b||typeof s.id!=='string'||!s.id)return null;
  const t=now(),at=s.at===undefined?t:s.at;
  const key=s.scope+'/'+s.id,old=b.sensors.get(key);
  if(old&&Number.isFinite(at)&&old.at>at&&old.at<=t)return null;
  const row={...s,at};
  const valid=Number.isFinite(row.value)||row.enum===true&&typeof row.value==='string'&&row.value.trim()&&!missing.test(row.value.trim());
  if(!valid||row.is_active!==true||row.supported!==true||row.valid!==true||
    row.timeout||row.stale||row.error||expired(row,t))deactivate(row);
  b.sensors.set(key,row);
  return row;
 }
 function get(source,scope,id,t=now()){
  const s=bucket(source)?.sensors.get(scope+'/'+id);
  if(!s||s.source_ecu_id!==source||s.is_active!==true)return null;
  if(expired(s,t)){if(t<=now())deactivate(s);return null}
  return s;
 }
 function active(source,scope){
  const rows=[],b=bucket(source),t=now();
  if(b)for(const s of b.sensors.values())if(s.scope===scope&&get(source,scope,s.id,t))rows.push(s);
  return rows;
 }
 function packet(source,cmd,data){
  const b=bucket(source,true);
  if(!b||!data||data.startsWith('!'))return;
  // Diagnostic evidence only. Never replay a packet against a later definition.
  if(b.packets.size>=96)b.packets.delete(b.packets.keys().next().value);
  b.packets.set(cmd,{source_ecu_id:source,data,at:now()});
 }
 function pause(){for(const b of stores.values()){b.sensors.clear();b.packets.clear()}}
 return {register,definition:(src,id)=>bucket(src)?.definitions.get(id),ingest,ingestList:list=>list.map(ingest),active,get,packet,pause,reset:()=>stores.clear(),
  lastPacket:(src,cmd)=>bucket(src)?.packets.get(cmd)};
}
// A malformed or ambiguous sender can never supply another module's value.
function routedPackets(raw,cmd,rx){
 const grouped=new Map();
 if(!ecuSource(rx))return grouped;
 const {packets,bad}=modulePackets(raw,cmd,rx);
 if(bad)return grouped;
 const head=hex(parseInt(cmd.slice(0,2),16)+64)+cmd.slice(2);
 for(const {src,data} of packets){
  if(!ecuSource(src)||src.length!==rx.length)continue;
  const h=pack(data);
  if(h==='7F'+cmd.slice(0,2)+'78')continue;
  grouped.set(src,!grouped.has(src)&&h.startsWith(head)&&h.length>head.length?h:'!FRAME');
 }
 return grouped;
}
