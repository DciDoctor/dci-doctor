'use strict';
// A separate functional OBD reader. Physical DDT books stay in ecuLive and
// cannot supply, replace or erase values from these responding addresses.
const mbLive=(()=>{
 const T=(el,en)=>uiLang.code==='en'?en:el;
 const groups=[
  ['Κίνηση','Driving','0C 0D 42 04 0B 23'],
  ['Θερμοκρασίες','Temperatures','05 0F 46 5C 3C 3D 3E 3F'],
  ['Αέρας και EGR','Air and EGR','10 33 2C 2D 11 45 47 48'],
  ['Καύσιμο','Fuel','2F 5E 0A 22 59 5D 44'],
  ['Πεντάλ και ροπή','Pedal and torque','49 4A 4B 4C 5A 61 62 63'],
  ['Χρόνοι και φορτίο','Timing and load','1F 21 30 31 4D 4E 43 0E']
 ].map(([el,en,pids])=>({el,en,commands:pids.split(' ').map(pid=>'01'+pid)}));
 const title=()=>qashqaiMatch(reading)?T('Μονάδες Nissan · OBD','Nissan modules · OBD'):T('Μονάδες Mercedes-Benz · OBD','Mercedes-Benz modules · OBD');
 let tick,owner=null;
 const idOf=(rx,c)=>'MB_'+rx+'_'+c;
 const stale=c=>['010C','010D','0123'].includes(c)?3000:6000;
 function available(){
  const r=reading;
  return !!(online&&native&&!demo&&canMode&&/^[6789]$/.test(proto)&&physical===/[68]/.test(proto)&&
   r&&!r.demo&&!r.interrupted&&!r.vinConflict&&!r.profileWarning&&(mbVIN(r.vin)||qashqaiMatch(r))&&r.vin===sessionVIN&&
   r.vin===connectedVehicle?.vin&&Object.values(r.vinSources||{}).includes(r.vin)&&
   (!r.model||vinModelFits(r.vin,r.model,r.project)));
 }
 function clear(){
  clearInterval(tick);owner=null;
  if($('mbResults'))$('mbResults').replaceChildren();
 }
 function view(page){
  return `<div class="spread wrap mb"><button class="text" id="closeActive" onclick="ecuLive.choose(-1)">‹ ${tab===8?T('Έλεγχος αισθητήρων','Sensors'):T('Λοιπά','Other')}</button><span class="tag" id="mbCount"></span></div>
   <h2>${title()}</h2><p>${T('Μόνο μονάδες που απαντούν μέσω OBD. Κάθε διεύθυνση CAN έχει ξεχωριστές μετρήσεις.','Only OBD responders are shown. Each CAN address has separate readings.')}</p>
   <div class="mbTabs">${groups.map((x,i)=>`<button class="chip" aria-pressed="${i===page}" onclick="ecuLive.choose(-2,${i})">${T(x.el,x.en)}</button>`).join('')}</div>
   <div id="mbResults" class="stack" aria-live="off"></div>`;
 }
 function plotDef(id){
  const m=/^MB_([A-F0-9]+)_(01[A-F0-9]{2})$/.exec(id);
  if(!m||!owner||!available()||!owner.current())return null;
  const src=ecuSource(m[1]),s=ecuLive.store.get(src,'mb',id);
  return s?{...sensors[m[2]],src}:null;
 }
 function paint(x){
  const root=$('mbResults');
  if(owner!==x||!root)return;
  if(!x.current()||!available()){root.replaceChildren();return}
  const out=[];
  for(const rx of [...x.seen].sort()){
   const src=ecuSource(rx),rows=[];
   for(const cmd of groups[x.page].commands){
    const id=idOf(rx,cmd),s=ecuLive.store.get(src,'mb',id);
    if(!s){
     if(traces.has(id))traces.delete(id);
     if(plot?.id===id)hide();
     continue;
    }
    const def=sensors[cmd],str=s.value.toFixed(def.d);
    rows.push(`<div class="card pad ecuField" data-ecu="${src}" data-key="${id}"><div><strong>${esc(def.label)}</strong><small class="mono">${cmd}</small></div>
     <b>${uiLang.code==='en'?str:str.replace('.',',')} ${esc(def.unit)}</b><button type="button" class="text" aria-label="${T('Γράφημα','Graph')} · ${esc(def.label)} · ${rx}" onclick="openPlot('${id}')">${icon('plot')}</button></div>`);
   }
   if(rows.length)out.push(`<section class="stack"><h3 class="mono">CAN · ${rx}</h3>${rows.join('')}</section>`);
  }
  $('mbCount').textContent=out.length+' ECU';
  const empty=x.complete?T('Δεν υπάρχουν ενεργές ενδείξεις σε αυτή την ομάδα.','No active readings in this group.'):T('Ανάγνωση μονάδων…','Reading modules…');
  const html=uiLang.html(out.join('')||`<p>${empty}</p>`);
  if(html!==x.last){root.innerHTML=html;x.last=html}
 }
 // No fallback to a headerless packet. Reject duplicates, negative responses,
 // missing replies and wrong lengths independently for each PID and source.
 function ingest(x,cmd,raw,at){
  const packets=routedPackets(raw,cmd,x.rx);
  const match=x.physical?/^7E[89A-F]$/:/^18DAF1(?!F1|FF)[A-F0-9]{2}$/;
  if(cmd==='0100'){
   x.support.clear();
   for(const [rx,h] of packets)if(match.test(rx)&&/^4100[A-F0-9]{8}$/.test(h)&&h!=='410000000000'){
    x.support.set(rx,parseInt(h.slice(4),16)>>>0);
    x.seen.add(rx);
   }
   return;
  }
  const pid=parseInt(cmd.slice(2),16);
  for(const rx of x.seen){
   const mask=x.support.get(rx),h=packets.get(rx);
   const ok=mask!==undefined&&!!(pid<=32?(mask>>>(32-pid))&1:mask&1)&&h?.startsWith('41'+cmd.slice(2));
   const v=ok?value(cmd,bytes(h.slice(4))):null;
   const valid=Number.isFinite(v);
   const id=idOf(rx,cmd),src=ecuSource(rx);
   const row=ecuLive.store.ingest({source_ecu_id:src,scope:'mb',cmd,id,value:v,at,valid,is_active:valid,supported:valid,stale_ms:stale(cmd)});
   if(row?.is_active){
    rememberPoint(id,v);
    if(plot?.id===id&&!plot.held)paintPlot();
   }
  }
 }
 async function run(g,current,page){
  if(!available())throw Error(T('Χρειάζεται επιβεβαίωση VIN.','VIN confirmation required.'));
  const x={page,current,session:reading,vin:sessionVIN,physical,rx:source(),seen:new Set(),support:new Map()};
  const live=()=>owner===x&&current()&&available()&&reading===x.session&&sessionVIN===x.vin&&x.physical===physical;
  owner=x;
  const setHeader=async c=>/^\s*OK\s*>?\s*$/i.test(await send(c,g));
  try{
   // In CAN 29-bit mode ELM is already on its functional header.
   if(x.physical&&!await setHeader('ATSH7DF'))throw Error(sigReason('HEADER'));
   if(!live())return;
   playing=true;lastError='';render();paint(x);
   tick=setInterval(()=>paint(x),250);
   const commands=groups[page].commands;
   let identifyAt=-Infinity;
   while(live()){
    if(performance.now()-identifyAt>=15000||!x.support.size){
     const at=performance.now(),raw=await send('0100',g);
     if(!live())return;
     ingest(x,'0100',raw,at);identifyAt=performance.now();
     if(!x.support.size)ecuLive.store.pause();
    }
    let count=0;
    for(const cmd of commands){
     if(!live())return;
     const pid=parseInt(cmd.slice(2),16);
     if(![...x.support.values()].some(mask=>pid<=32?(mask>>>(32-pid))&1:mask&1))continue;
     const at=performance.now(),raw=await send(cmd,g);
     if(!live())return;
     ingest(x,cmd,raw,at);count++;
     await sleep(Math.max(0,115-(performance.now()-at)));
    }
    if(!live())return;
    x.complete=true;paint(x);
    await sleep(count?100:1500);
   }
  }finally{
   if(owner===x){clear();ecuLive.store.pause()}
   // The next reader must never inherit a broadcast address.
   if(x.physical&&g===epoch&&online){
    if(!await setHeader('ATSH7E0')){
     const e=Error(T('Αποτυχία επαναφοράς της διεύθυνσης CAN.','Failed to restore CAN address.'));
     e.linkLost=true;throw e;
    }
   }
  }
 }
 return {available,view,run,clear,plotDef,title,count:groups.length};
})();
