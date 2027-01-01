
'use strict';
// Stateless wire validation, followed by session-scoped transition and limit rules.
// The pack describes extraction. It never supplies generic "normal" ranges.
function readAlertField(profile,cmd,payloadBytes){
 const row=alertFields[profile?.[cmd]];
 if(!row||!Array.isArray(payloadBytes)||payloadBytes.length!==row[0]-3||
    payloadBytes.some(x=>!Number.isInteger(x)||x<0||x>255)||payloadBytes.every(x=>x===255))return null;
 const f=row[1],v=decodeField([...bytes('62'+cmd.slice(2)),...payloadBytes],f);
 if(!v||v.unavailable)return null;
 const n=f[8]?parseInt(v.raw,16):v.v;
 return Number.isFinite(n)?n:null;
}
function makeAlertRules(emit,clock=()=>performance.now()){
 const ranges=new Map();
 const cooldown=60000, fresh=20000;
 let previous=null,cycle=null;
 function limit(key,title,value,min,max,unit='',confirmations=1){
  if(![value,min,max].every(Number.isFinite)||min>max)return;
  const now=clock(),side=value<min?-1:value>max?1:0;
  let r=ranges.get(key);
  if(!r){
   r={side:0,hits:0,armed:true,last:-Infinity,time:now};
   ranges.set(key,r);
  }
  r.hits=r.side===side&&now-r.time<=fresh?r.hits+1:1;
  r.side=side;r.time=now;
  if(!side){
   if(r.hits>=2)r.armed=true;
   return;
  }
  if(r.hits<confirmations||!r.armed||now-r.last<cooldown)return;
  r.armed=false;r.last=now;
  const format=n=>String(Number(n.toFixed(5))).replace('.',',');
  const message=unit?`${format(value)} ${unit} · ${side<0?'Ελάχιστο':'Μέγιστο'} ${format(side<0?min:max)} ${unit}`:'Ένδειξη από την ECU';
  emit('limit',title,message);
 }
 function flag(cmd,value){
  const title={
   '222114':'Αραίωση λαδιού · 1ο όριο',
   '222115':'Αραίωση λαδιού · 2ο όριο',
   '22FDB5':'Χαμηλή πίεση λαδιού',
   '222B56':'Προειδοποίηση θερμοκρασίας ECU',
   '223221':'Θερμική προειδοποίηση BMS'
  }[cmd];
  // BMS status 1 means suspended, only 2 is a confirmed thermal alert.
  if(cmd==='223221'){
   if(value===0||value===2)limit(cmd,title,value,0,0);
  }else if(title&&(value===0||value===1))limit(cmd,title,value,0,0);
 }
 function torque(value,minimum,maximum){
  // The ECU envelope changes with load. Require two fresh excursions on the
  // same side, using a complete new triplet on each pass.
  limit('torque','Ροπή εκτός ορίων ECU',value,minimum,maximum,'N·m',2);
 }
 function regeneration({mode,shop,state,count}){
  // 2056 is the combustion mode, 2434 the separate aftersales cycle.
  // Never infer success from idle, cooling, a request bit or a disconnect.
  const now=clock();
  const validMode=[1,2,3,4,5,6,7,8].includes(mode);
  const validShop=[0,1,2,3,4,5].includes(shop);
  if(!validMode&&!validShop)return;
  if(previous&&now-previous.time>fresh)previous=cycle=null;
  const running=mode===2||mode===3,service=shop===2;
  const counter=Number.isInteger(count)&&count>=0&&count<255?count:null;
  const phase=[0,8,16,24,32,56,64,80].includes(state)?state:null;
  // A stale success left over from an earlier service is not an edge.
  const goodCount=previous?.count!=null&&now-previous.countAt<=fresh&&counter===previous.count+1;
  const goodPhase=previous?.phase!=null&&now-previous.phaseAt<=fresh&&previous.phase!==64&&phase===64;
  const started=service||running;
  if(cycle&&now-cycle.seen>fresh)cycle=null;
  if(cycle?.exit!=null&&(now-cycle.exit>15000||started))cycle=null;
  const entering=started&&!cycle;
  if(entering){
   const transition=(running&&previous?.auto===false&&now-previous.autoAt<=fresh)||
                    (service&&previous?.service===false&&now-previous.serviceAt<=fresh);
   cycle={shop:service,seen:now,success:false,exit:null};
   // The first observation on connection establishes a baseline.
   if(transition)emit('start','Αναγέννηση DPF σε εξέλιξη','Ξεκίνησε η αναγέννηση του φίλτρου.');
  }
  if(cycle){
   if(service)cycle.shop=true;
   if(cycle.shop){
    if(service||shop===3)cycle.seen=now;
    if(shop===4){
     emit('end','Η αναγέννηση DPF ολοκληρώθηκε','Η ECU επιβεβαίωσε την επιτυχία.');
     cycle=null;
    }else if(shop===0||shop===1||shop===5)cycle=null;
   }else{
    if(running)cycle.seen=now;
    if(!entering&&(goodCount||goodPhase))cycle.success=true;
    const failed=phase===80&&previous?.phase!==80;
    const reset=counter!=null&&previous?.count!=null&&(counter<previous.count||counter>previous.count+1);
    if(failed||reset||mode===7)cycle=null;
    else if(validMode&&!running){
     if(cycle.exit===null)cycle.exit=now;
     if(cycle.success){
      emit('end','Η αναγέννηση DPF ολοκληρώθηκε','Η ECU επιβεβαίωσε την επιτυχία.');
      cycle=null;
     }
    }
   }
  }
  // Keep the last valid baseline of each channel independently. One
  // unavailable DID must not erase a fresh observation of the other.
  previous={
   auto:validMode?running:previous?.auto,autoAt:validMode?now:previous?.autoAt,
   service:validShop?service:previous?.service,serviceAt:validShop?now:previous?.serviceAt,
   count:counter??(now-previous?.countAt<=fresh?previous.count:null),countAt:counter!=null?now:previous?.countAt,
   phase:phase??(now-previous?.phaseAt<=fresh?previous.phase:null),phaseAt:phase!=null?now:previous?.phaseAt,
   time:now
  };
 }
 return {limit,flag,torque,regeneration,breakContinuity(){
  previous=cycle=null;
  for(const entry of ranges.values())entry.hits=0;
 }};
}

