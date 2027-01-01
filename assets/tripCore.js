'use strict';
// Times are monotonic milliseconds. No clock from a previous connection is restored.
function tripTotals(saved){
 const t={km:0,litres:0,ms:0,moving:0,peak:0,fuelMs:0,pairedMs:0,pairedKm:0,pairedLitres:0,stoppedLitres:0};
 if(saved&&Object.keys(t).every(k=>Number.isFinite(saved[k])&&saved[k]>=0)&&
    saved.moving<=saved.ms&&saved.pairedMs<=Math.min(saved.ms,saved.fuelMs)+.01&&
    saved.pairedKm<=saved.km+.00001&&saved.pairedLitres<=saved.litres+.00001&&
    saved.stoppedLitres<=saved.pairedLitres+.00001&&saved.peak<=300)
  for(const k of Object.keys(t))t[k]=saved[k];
 return t;
}
function createTripMeter(saved){
 const speed='010D',flow='015E',tank='012F',gap=6000,hour=3600000;
 const limits={[speed]:300,[flow]:150,[tank]:100};
 const last={},segments={[speed]:[],[flow]:[]};
 const totals=[tripTotals(),tripTotals(saved)],cutoff=[-Infinity,-Infinity];
 const age=id=>id===tank?30000:gap;
 function clear(){
  for(const id of Object.keys(limits))delete last[id];
  segments[speed]=[];segments[flow]=[];
 }
 // Integrate only the intersection of real speed and flow intervals. A missing
 // fuel reply never turns a kilometre of unknown consumption into zero fuel.
 function integral(s,start,end){
  const at=t=>s.left+(s.right-s.left)*(t-s.start)/(s.end-s.start);
  return (at(start)+at(end))*.5*(end-start)/hour;
 }
 function ingest(id,n,at,now=at){
  if(!Object.prototype.hasOwnProperty.call(limits,id)||!Number.isFinite(at)||!Number.isFinite(now)||at>now||
      (last[id]&&at<=last[id].at))return false;
  const previous=last[id];
  const ok=Number.isFinite(n)&&n>=0&&n<=limits[id]&&now-at<=gap;
  last[id]={at,n:ok?n:null};
  if(!ok||id===tank)return ok;
  if(id===speed)totals.forEach((t,i)=>{if(at>=cutoff[i])t.peak=Math.max(t.peak,n)});
  if(!previous||previous.n===null||at-previous.at>gap)return true;
  const seg={start:previous.at,end:at,left:previous.n,right:n};
  for(let i=0;i<totals.length;i++){
   const t=totals[i],start=Math.max(seg.start,cutoff[i]);
   if(start>=at)continue;
   const ms=at-start,amount=integral(seg,start,at);
   if(id===speed){t.km+=amount;t.ms+=ms;if(n>0||previous.n>0)t.moving+=ms}
   else{t.litres+=amount;t.fuelMs+=ms}
  }
  const other=id===speed?flow:speed;
  for(const prev of segments[other]){
   const start=Math.max(seg.start,prev.start),end=Math.min(seg.end,prev.end);
   if(end<=start)continue;
   const v=id===speed?seg:prev,q=id===flow?seg:prev;
   for(let i=0;i<totals.length;i++){
    const t=totals[i],begin=Math.max(start,cutoff[i]);
    if(begin>=end)continue;
    const km=integral(v,begin,end),litres=integral(q,begin,end);
    t.pairedMs+=end-begin;t.pairedKm+=km;t.pairedLitres+=litres;
    if(v.left===0&&v.right===0)t.stoppedLitres+=litres;
   }
  }
  segments[id].push(seg);
  // An incoming segment may trail the other stream by up to one stale window.
  segments[id]=segments[id].filter(s=>s.end>at-2*gap).slice(-256);
  return true;
 }
 function view(i,now,config){
  const t=totals[i],fresh=id=>{
   const s=last[id];
   return s&&now>=s.at&&now-s.at<=age(id)?s.n:null;
  };
  const kph=fresh(speed),rate=fresh(flow),pct=fresh(tank);
  const fuel=pct!==null&&config.capacity>0?pct*config.capacity/100:null;
  const avg=t.pairedKm>=.01?100*t.pairedLitres/t.pairedKm:null;
  const coverage=t.ms?t.pairedMs/t.ms:0;
  const useMeasured=t.pairedKm>=1&&coverage>=.9&&avg>0;
  const basis=useMeasured?avg:config.usual>0?config.usual:null;
  const usable=fuel===null?null:Math.max(0,fuel-(config.reserve||0));
  const range=usable===0?0:usable!==null&&basis!==null?100*usable/basis:null;
  return {km:t.ms?t.km:null,ms:t.ms,moving:t.moving,stopped:t.ms-t.moving,
   peak:t.ms||kph!==null?t.peak:null,kph,rate,pct,fuel,avg,range,basis,useMeasured,coverage,
   mean:t.ms?t.km*hour/t.ms:null,instant:kph>0&&rate!==null?100*rate/kph:null,
   litres:t.fuelMs?t.litres:null,stoppedLitres:t.pairedMs?t.stoppedLitres:null,
   cost:t.fuelMs&&config.price>0?t.litres*config.price:null,
   per100:avg!==null&&config.price>0?avg*config.price:null};
 }
 function reset(i,at){
  // Clip pending intervals only for the selected trip. Current tank level
  // and samples for the other trip stay valid.
  if((i!==0&&i!==1)||!Number.isFinite(at))return;
  totals[i]=tripTotals();cutoff[i]=at;
 }
 return {ingest,view,clear,reset,saved:()=>({...totals[1]})};
}
