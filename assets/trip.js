'use strict';
// A single foreground worker owns all requests. Trip samples are never sourced
// from other modules, histories or the simulator in a physical session.
const trip=(()=>{
 const ids=['010D','015E','012F'],period=[950,1200,12000];
 const defaults={capacity:null,reserve:null,price:null,usual:null};
 const fields={
  capacity:['Χωρητικότητα ρεζερβουάρ','Tank capacity','L',1,500],
  reserve:['Απόθεμα ασφαλείας','Reserve excluded from range','L',0,499],
  price:['Τιμή πετρελαίου','Diesel price','€/L',.001,100],
  usual:['Συνήθης κατανάλωση','Typical consumption','L/100 km',.1,100]
 };
 const tr=(el,en)=>uiLang.code==='en'?en:el;
 const title=()=>tr('Υπολογιστής ταξιδιού','Trip computer');
 const format=(v,d=1)=>Number.isFinite(v)?v.toFixed(d).replace('.',uiLang.decimal):'—';
 const clock=ms=>[Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(n=>String(n).padStart(2,'0')).join(':');
 const mi=km=>km===null?null:km/1.609344;
 let state=null,selected=0,driveStart=null;
 function identity(){
  const src=ecuLive.engine(),r=reading;
  if(!src||!online||!r||r.demo!==demo||r.vinConflict||r.profileWarning||
     (!demo&&r.vin&&r.vin!==sessionVIN))return null;
  const vin=!demo&&/^[A-HJ-NPR-Z0-9]{17}$/.test(r.vin||'')?r.vin:'';
  return {src,key:vin?'trip_v1_'+vin+'_'+src:'',id:[epoch,src,vin,demo].join('/')};
 }
 function save(){
  if(!state?.key)return;
  state.lastSave=performance.now();
  const ok=persist(state.key,{config:state.config,total:state.meter.saved()});
  if(!ok&&!state.failed)alertNote(tr('Η διαδρομή δεν αποθηκεύτηκε στη συσκευή.','Could not save this trip on the device.'));
  state.failed=!ok;
 }
 function pause(){
  if(!state)return;
  save();state.running=false;state.meter.clear();paint();
 }
 function end(){pause();state=null;driveStart=null;selected=0}
 function start(){
  const identityNow=identity();
  if(!identityNow){end();return}
  if(state?.id!==identityNow.id){
   end();
   const saved=identityNow.key?recall(identityNow.key,{}):{};
   const config={...defaults};
   for(const [k,[,,,min,max]] of Object.entries(fields)){
    const v=saved?.config?.[k];
    if(Number.isFinite(v)&&v>=min&&v<=max)config[k]=v;
   }
   if(config.reserve>=config.capacity)config.reserve=null;
   if(demo)Object.assign(config,{capacity:55,reserve:0,price:1.65,usual:5.4});
   state={...identityNow,config,meter:createTripMeter(saved.total),lastSave:performance.now()};
  }
  state.meter.clear();state.next={};state.running=true;
 }
 function valid(){return state?.running&&state.id===identity()?.id&&liveScreen()&&!ecuLive.selected()}
 function routed(id,v,at,src){
  if(!ids.includes(id)||!valid()||src!==state.src)return;
  const now=performance.now();
  const good=state.meter.ingest(id,v,at,now);
  const interval=id==='012F'&&panels[panel]?.list.includes(id)?3000:period[ids.indexOf(id)];
  state.next[id]=now+(good?interval:id==='012F'?18000:9000);
  if(now-state.lastSave>10000)save();
 }
 function fromEngine(cmd,a,at){
  if(!state?.running)return;
  for(const id of ids){
   const def=gaugeDef(id);
   if(def?.c!==cmd||def.unavailable||def.routed)continue;
   const bad=!a||id!=='012F'&&a.every(b=>b===255);
   routed(id,bad?null:meterNumber(id,a),at,ecuSource(source())||ecuLive.engine());
  }
 }
 // The engine panel already displays speed and fuel rate. Keep these
 // two samples close together and reuse them for both the trip and cards.
 // Interleave slow panels without a second timer, connection or request queue.
 function* requests(groups){
  if(!valid()){yield* cluster.requests(groups);return}
  const rest=new Map(groups);
  const jobs=ids.filter(id=>allowedMeter(id)).map(id=>{
   const cmd=gaugeDef(id).c,items=groups.get(cmd)||[];
   rest.delete(cmd);
   return {id,cmd,items};
  });
  let count=0;
  function* due(){
   if(!valid())return;
   for(const {id,cmd,items} of jobs){
    if(!valid())return;
    if(performance.now()>=(state.next[id]||0))yield [cmd,items];
   }
  }
  for(const pair of cluster.requests(rest)){
   yield pair;
   if(++count%5===0)yield* due();
  }
  yield* due();
 }
 async function supplement(s,g,run){
  if(!valid()||s!==fleet.current()||!physical||s.rx!=='7E8'||source()!==s.rx||
    signalRoutes[s.index][1]!=='7E0'||s.address!=='7A'||s.vin!==sessionVIN)return;
  const at=performance.now();
  const id=ids.filter(i=>!s.defs[i]&&at>=(state.next[i]||0))
   .sort((a,b)=>(state.next[a]||0)-(state.next[b]||0))[0];
  if(!id)return;
  const raw=await send(id,g);
  if(!run()||s!==fleet.current()||!valid())return;
  const a=ecuLive.response(raw,id,at);
  const v=a&&(id==='012F'||!a.every(b=>b===255))?value(id,a):null;
  routed(id,v,at,ecuSource(s.rx));
 }
 function demoValue(c,original){
  if(!demo||driveStart===null)return original;
  const t=(performance.now()-driveStart)/1000;
  const speed=Math.round(68+12*Math.sin(t/5));
  return {'010D':speed,'010C':Math.round(1040+speed*14),'015E':speed*(5.2+.65*Math.sin(t/4))/100,'0104':43}[c]??original;
 }
 function button(){
  return `<button type="button" class="tripLaunch" id="tripLaunch" onclick="trip.open()">
    ${icon('tripRoute')}<b>${title()}</b><span id="tripMini"></span>${icon('right')}</button>`;
 }
 const name=i=>i?tr('Από μηδενισμό','Since reset'):tr('Τρέχουσα','This session');
 function open(i=selected){
  if(!state||!valid()){
   show(title(),notice(tr('Χρειάζεται ενεργή ανάγνωση από αναγνωρισμένη μονάδα κινητήρα.','Live readings from an identified engine ECU are required.')));return;
  }
  selected=i;
  if(demo&&driveStart===null){driveStart=performance.now();state.meter.clear();state.next={}}
  const cell=(key,el,en,unit)=>`<div class="tripCell"><small>${tr(el,en)}</small><b id="trip-${key}">—</b> <span>${unit}</span></div>`;
  show(title(),`<section class="tripView">
   <div class="tripToolbar">
    ${[0,1].map(n=>`<button type="button" class="chip" aria-pressed="${i===n}" onclick="trip.open(${n})">${name(n)}</button>`).join('')}
    <button id="tripSettings" type="button" aria-label="${tr('Ρυθμίσεις ταξιδιού','Trip settings')}" onclick="trip.settings()">${icon('tripSettings')}</button>
   </div>
   ${demo?`<small class="tripDemo">${tr('Επίδειξη · εικονική πορεία','Demo · simulated drive')}</small>`:''}
   <div class="tripRange">
    <div class="spread"><b>${tr('Εκτιμώμενη αυτονομία','Estimated range')}</b>${icon('tripPump')}</div>
    <div class="tripUnits"><strong id="trip-range">—</strong> km <span>·</span> <b id="trip-miles">—</b> mi</div>
    <div class="tripTrack"><div id="tripFill"></div></div>
    <div class="spread"><span>${tr('Στάθμη','Fuel level')} <b id="trip-pct">—</b>%</span><span id="tripTank"></span></div>
    <small id="tripBasis"></small>
    <button type="button" id="tripSetup" onclick="trip.settings()" hidden>${tr('Ρύθμιση ρεζερβουάρ','Set up fuel tank')} ${icon('right')}</button>
   </div>
   <div class="tripGrid">
    ${cell('km','Απόσταση','Distance','km')}
    ${cell('avg','Μέση κατανάλωση','Average consumption','L/100 km')}
    ${cell('litres','Καύσιμο που κάηκε','Fuel used','L')}
    ${cell('instant','Στιγμιαία κατανάλωση','Instant consumption','L/100 km')}
    ${cell('rate','Ροή καυσίμου','Fuel rate','L/h')}
    ${cell('cost','Κόστος διαδρομής','Trip cost','€')}
   </div>
   <div class="card tripRows">
    ${[['distanceMi','Απόσταση σε μίλια','Distance in miles'],['mean','Μέση ταχύτητα','Average speed'],['peak','Μέγιστη ταχύτητα','Top speed'],['ms','Χρόνος μέτρησης','Recorded time'],['moving','Χρόνος σε κίνηση','Time moving'],['stopped','Χρόνος σε στάση','Time stopped'],['stoppedLitres','Καύσιμο σε στάση','Fuel while stopped'],['per100','Κόστος ανά 100 km','Cost per 100 km']].map(([key,el,en])=>`<div class="kv"><span>${tr(el,en)}</span><b id="trip-${key}">—</b></div>`).join('')}
   </div>
   <small id="tripStatus"></small>
   <small>${tr('Η μέτρηση συνεχίζεται όσο διαβάζονται τα όργανα. Τα κενά σήματος παραλείπονται. Η αυτονομία είναι εκτίμηση.','Recording continues while the gauges are live. Signal gaps are excluded. Range is an estimate.')}</small>
   ${!state.key?`<small>${tr('Τα στοιχεία διατηρούνται μόνο σε αυτή τη σύνδεση.','Data is kept for this connection only.')}</small>`:''}
   ${act('history',tr('Μηδενισμός','Reset')+' · '+name(i),'trip.confirmReset()','line')}
  </section>`);
  paint();
 }
 function paint(){
  const mini=$('tripMini'),root=$('trip-range');
  const ready=valid();
  if(!ready){
   if(mini)mini.textContent='';
   if(root&&state?.running&&!document.hidden){show(title(),notice(tr('Η ανάγνωση διακόπηκε.','Readings interrupted.')));return}
   if(!root||!state)return;
  }
  const now=performance.now();
  if(mini&&ready){
   const km=state.meter.view(0,now,state.config).km;
   const value=km===null?'':format(km,km<10?2:1)+' km';
   if(mini.textContent!==value)mini.textContent=value;
  }
  if(!root)return;
  const cfg=state.config,r=state.meter.view(selected,now,cfg);
  const put=(key,v)=>{const el=$('trip-'+key);if(el&&el.textContent!==v)el.textContent=v};
  for(const [key,d] of Object.entries({range:0,pct:0,km:2,avg:1,litres:3,instant:1,rate:2,cost:2}))put(key,format(r[key],d));
  put('miles',format(mi(r.range),0));
  const unit=(v,d,u)=>v===null?'—':format(v,d)+' '+u;
  put('distanceMi',unit(mi(r.km),2,'mi'));
  for(const key of ['mean','peak'])put(key,unit(r[key],1,'km/h'));
  for(const key of ['ms','moving','stopped'])put(key,r.ms?clock(r[key]):'—');
  put('stoppedLitres',unit(r.stoppedLitres,3,'L'));
  put('per100',unit(r.per100,2,'€'));
  $('tripFill').style.width=(r.pct??0)+'%';
  $('tripFill').parentElement.classList.toggle('unknown',r.pct===null);
  $('tripTank').textContent=cfg.capacity?format(r.fuel,1)+' / '+format(cfg.capacity,1)+' L':'';
  $('tripSetup').hidden=!!cfg.capacity;
  let why=r.pct===null?tr('Δεν υπάρχει έγκυρη ένδειξη στάθμης.','No valid fuel level reading.'):
   !cfg.capacity?tr('Δήλωσε τη χωρητικότητα σε λίτρα.','Enter the tank capacity in litres.'):
   r.range===0?tr('Δεν απομένει καύσιμο πάνω από το απόθεμα.','No fuel above the configured reserve.'):
   !r.basis?tr('Χρειάζεται 1 km με μετρήσεις ή συνήθης κατανάλωση στις ρυθμίσεις.','Record 1 km with fuel data or set typical consumption.'):
   (r.useMeasured?tr('Με βάση τη μέση κατανάλωση','Based on measured average'):tr('Με βάση τη ρύθμιση','Based on your setting'))+' · '+format(r.basis,1)+' L/100 km';
  if(cfg.reserve>0)why+=' · '+tr('Απόθεμα ','Reserve ')+format(cfg.reserve,1)+' L';
  $('tripBasis').textContent=why;
  const notes=[];
  if(!ready)notes.push(tr('Αναμονή για νέα μέτρηση.','Waiting for fresh data.'));
  else{
   if(r.kph===null)notes.push(tr('Χωρίς ένδειξη ταχύτητας.','No speed signal.'));
   if(r.rate===null)notes.push(tr('Χωρίς ένδειξη ροής πετρελαίου.','No fuel rate signal.'));
   if(r.kph===0&&r.rate!==null)notes.push(tr('Σε στάση η κατανάλωση φαίνεται σε L/h.','While stopped, consumption is shown in L/h.'));
  }
  if(r.ms>10000&&r.coverage<.98)notes.push(tr('Μέση κατανάλωση μόνο για τα κοινά δείγματα','Average based on overlapping samples only')+' · '+format(100*r.coverage,0)+'%.');
  if(!cfg.price)notes.push(tr('Για το κόστος όρισε τιμή πετρελαίου στις ρυθμίσεις.','Set the diesel price in trip settings to see costs.'));
  $('tripStatus').textContent=notes.join(' ');$('tripStatus').hidden=!notes.length;
 }
 function settings(){
  if(!state)return;
  const form=Object.entries(fields).map(([k,[el,en,u]])=>{
   const v=state.config[k];
   return `<label class="tripLabel" for="tripInput-${k}">${tr(el,en)} <small>${u}</small>
    <input id="tripInput-${k}" inputmode="decimal" autocomplete="off" type="text" maxlength="9" value="${v===null?'':String(v).replace('.',uiLang.decimal)}" placeholder="—"></label>`;
  }).join('');
  show(tr('Ρυθμίσεις ταξιδιού','Trip settings'),`<form id="tripForm" class="tripView" onsubmit="trip.applySettings(event)">
   <small>${demo?tr('Επίδειξη · εικονικό ρεζερβουάρ','Demo · simulated tank'):state.key?tr('Αποθήκευση για το όχημα','Saved for vehicle')+' · '+esc(vinSuffix()):tr('Χωρίς VIN · μόνο για αυτή τη σύνδεση','No VIN · this session only')}</small>
   <div class="card tripFormFields">${form}</div>
   <small>${tr('Η χωρητικότητα είναι τα λίτρα του γεμάτου ρεζερβουάρ. Η στάθμη διαβάζεται από το αυτοκίνητο. Το απόθεμα αφαιρείται μόνο από την αυτονομία.','Capacity is the size of the full tank. The car supplies the fuel level. Reserve is subtracted only for the range estimate.')}</small>
   <small>${tr('Η συνήθης κατανάλωση χρησιμοποιείται μόνο για την αυτονομία, μέχρι να μετρηθεί τουλάχιστον 1 km με επαρκή στοιχεία. Άφησε κενό ό,τι δεν γνωρίζεις.','Typical consumption is only used for range until at least 1 km with sufficient data is recorded. Leave unknown values blank.')}</small>
   <div id="tripError" role="alert" hidden></div>
   <button id="tripSave" type="submit" class="action">${icon('check')}${tr('Αποθήκευση','Save')}</button>
   ${act('back',tr('Πίσω χωρίς αποθήκευση','Back without saving'),'trip.open()','alt').replace('<button ','<button type="button" ')}
   </form>`,()=>open());
 }
 function applySettings(event){
  event.preventDefault();
  if(!state||!valid())return;
  const config={};
  function warn(key,msg){
   $('tripError').hidden=false;$('tripError').textContent=msg;
   $('tripInput-'+key).focus();$('tripError').scrollIntoView({block:'nearest'});
  }
  for(const [key,[el,en,u,lo,hi]] of Object.entries(fields)){
   const raw=$('tripInput-'+key).value.trim().replace(',','.');
   if(!raw){config[key]=null;continue}
   const value=Number(raw);
   if(!/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(raw)||value<lo||value>hi)
    return warn(key,tr(el,en)+' · '+String(lo).replace('.',uiLang.decimal)+' – '+hi+' '+u);
   config[key]=value;
  }
  if(config.reserve>0&&(!config.capacity||config.reserve>=config.capacity))
   return warn('reserve',tr('Το απόθεμα πρέπει να είναι μικρότερο από τη χωρητικότητα.','Reserve must be less than tank capacity.'));
  state.config=config;save();open();
  if(state.failed)alertNote(tr('Οι ρυθμίσεις ισχύουν μόνο για αυτή τη σύνδεση.','Settings apply to this connection only.'));
 }
 function confirmReset(){
  if(!state)return;
  show(tr('Μηδενισμός διαδρομής','Reset trip'),`<div class="stack">
   <h3>${name(selected)}</h3>
   <p>${tr('Θα μηδενιστούν μόνο οι ενδείξεις αυτής της διαδρομής στην εφαρμογή. Οι ρυθμίσεις και ο χιλιομετρητής του αυτοκινήτου δεν αλλάζουν.','Only the selected trip in the app will be reset. Settings and the vehicle odometer are unaffected.')}</p>
   ${act('history',tr('Επιβεβαίωση μηδενισμού','Confirm reset'),'trip.reset()','line danger')}
   ${act('back',tr('Ακύρωση','Cancel'),'trip.open()','alt')}</div>`,()=>open());
 }
 function reset(){
  if(!state||!valid())return;
  state.meter.reset(selected,performance.now());save();open();
  if(state.failed)alertNote(tr('Δεν αποθηκεύτηκε ο μηδενισμός.','Reset could not be saved.'));
 }
 return {ids,start,pause,end,button,requests,fromEngine,routed,supplement,demoValue,paint,open,settings,applySettings,confirmReset,reset};
})();
