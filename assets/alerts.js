
'use strict';
// Web Audio runs locally in both the Android WebView and the offline HTML.
// One audio bus can be silenced synchronously, including scheduled pulses.
function makeBuzzer(allowed){
 const patterns={
  limit:[680,3,.145,.09,'square'],
  start:[1240,2,.085,.075,'sine'],
  end:[880,1,.39,0,'sine']
 };
 let context=null,bus=null,until=0,ticket=0;
 const nodes=new Set();
 function unlock(){
  if(!allowed())return;
  try{
   if(!context||context.state==='closed'){
    const Context=window.AudioContext||window.webkitAudioContext;
    context=new Context();
   }
   if(context.state!=='running')context.resume().catch(()=>{});
  }catch(e){context=null}
 }
 function stop(){
  ++ticket;until=0;
  if(bus){bus.disconnect();bus=null}
  for(const node of nodes){
   try{node.stop();node.disconnect()}catch(e){}
  }
  nodes.clear();
 }
 async function play(kind){
  if(!allowed()||!patterns[kind])return;
  const t=ticket,when=performance.now();
  try{
   if(!context)unlock();
   if(context&&context.state!=='running')await context.resume();
   if(!allowed()||t!==ticket||performance.now()-when>1000)return;
   if(!context||context.state!=='running')throw Error('audio');
   if(!bus){
    bus=context.createGain();
    bus.connect(context.destination);
   }
   const [hz,pulses,duration,gap,shape]=patterns[kind];
   const volume=shape==='square'?0.085:0.19;
   let at=Math.max(context.currentTime+.012,until);
   for(let i=0;i<pulses;i++){
    const source=context.createOscillator(),gain=context.createGain();
    source.type=shape;source.frequency.value=hz;
    gain.gain.setValueAtTime(0,at);
    gain.gain.linearRampToValueAtTime(volume,at+.008);
    gain.gain.setValueAtTime(volume,at+duration-.018);
    gain.gain.linearRampToValueAtTime(0,at+duration);
    source.connect(gain);gain.connect(bus);
    nodes.add(source);
    source.onended=()=>{nodes.delete(source);source.disconnect();gain.disconnect()};
    source.start(at);source.stop(at+duration);
    at+=duration+gap;
   }
   until=at+.08;
  }catch(e){
   if(t===ticket&&allowed())alertNote('Δεν είναι διαθέσιμη η αναπαραγωγή ήχου.');
  }
 }
 return {unlock,stop,play};
}

function createLiveAlerts(){
 let enabled=recall('buzzer',{}).enabled===true,foreground=true;
 let session=null,timer=0,queue=[];
 const visible=()=>foreground&&!document.hidden&&!linkSuspended;
 const sound=makeBuzzer(()=>enabled&&visible());
 // Android may require a deliberate user gesture to unlock audio after launch.
 document.addEventListener('click',sound.unlock,true);
 function advance(){
  const el=$('liveNotice'),event=queue.shift();
  if(!event){el.hidden=true;el.replaceChildren();timer=0;return}
  const {kind,title,detail}=event;
  el.dataset.kind=kind;
  el.innerHTML=uiLang.html(icon(kind==='limit'?'warning':kind==='start'?'engine':'check')+
   `<div><b>${esc(title)}</b><small>${esc(detail)}</small></div>`);
  el.hidden=false;
  timer=setTimeout(advance,4200);
 }
 function dismiss(){
  queue=[];clearTimeout(timer);timer=0;advance();
 }
 function notify(kind,title,detail){
  if(!online||!visible())return;
  queue.push({kind,title,detail});
  if(!timer)advance();
  if(enabled)sound.play(kind);
 }
 function reset(){
  session=null;dismiss();sound.stop();
 }
 function foregroundChanged(value){
  foreground=value;
  if(value)return;
  dismiss();sound.stop();
  if(session){
   session.rules.breakContinuity();
   session.pending={};session.step=0;session.generation++;
  }
 }
 function toggle(){
  enabled=!enabled;
  if(enabled)sound.unlock();else sound.stop();
  const saved=persist('buzzer',{enabled});
  for(const button of document.querySelectorAll('.buzzerSwitch')){
   button.setAttribute('aria-checked',String(enabled));
   button.querySelector('small').textContent=uiLang.text(summary());
  }
  if($('demoSoundHelp'))$('demoSoundHelp').textContent=uiLang.text(demoHelp());
  if(!saved)alertNote('Η επιλογή ισχύει μόνο μέχρι να κλείσει η εφαρμογή.');
 }
 const summary=()=>enabled?'Ήχος για όρια και αναγέννηση DPF':'Μόνο οπτικές ειδοποιήσεις';
 const demoHelp=()=>enabled?'Η ένταση ακολουθεί την ένταση πολυμέσων.':'Ο βομβητής είναι κλειστός. Θα δεις μόνο τις ειδοποιήσεις.';
 function row(withExamples=true){
  return `<button type="button" class="menuRow buzzerSwitch" role="switch" aria-label="Ηχητική ειδοποίηση / Βομβητής" aria-checked="${enabled}" onclick="liveAlerts.toggle()">
    ${ring('bell')}<span class="grow"><b>Ηχητική ειδοποίηση&nbsp;/ Βομβητής</b><small>${summary()}</small></span><span class="screenSwitch" aria-hidden="true"></span></button>`+
    (demo&&withExamples?menuRow('play','Δοκιμή ειδοποιήσεων','Τρία παραδείγματα σε επίδειξη','liveAlerts.examples()'):'');
 }
 function examples(){
  if(!demo||!online)return;
  show('Δοκιμή ειδοποιήσεων',`<div class="stack"><div class="menuList">${row(false)}</div>
  <small id="demoSoundHelp">${demoHelp()}</small>
  <div class="menuList">
   ${menuRow('warning','Υπέρβαση ορίου','Τρεις παλμοί',"liveAlerts.preview('limit')")}
   ${menuRow('engine','Έναρξη αναγέννησης DPF','Δύο σύντομοι παλμοί',"liveAlerts.preview('start')")}
   ${menuRow('check','Ολοκλήρωση αναγέννησης DPF','Ένας παρατεταμένος τόνος',"liveAlerts.preview('end')")}
  </div></div>`);
 }
 function preview(kind){
  if(!demo||!online)return;
  dismiss();sound.stop();
  const test=makeAlertRules((k,title,detail)=>{
   if(k===kind)notify(k,'Δοκιμή · '+title,detail);
  });
  if(kind==='limit'){test.torque(211,-30,200);test.torque(212,-30,200);return}
  test.regeneration({mode:1,count:7});
  test.regeneration({mode:2,count:7});
  test.regeneration({mode:1,count:8});
 }
 function activeProfile(){
  if(demo||!physical||!online||!reading||reading.demo||!/^[A-HJ-NPR-Z0-9]{17}$/.test(reading.vin)||reading.vin!==sessionVIN)return null;
  const index=matchedEngineIndex(reading);
  const identity=reading.verified||reading.autoInfo;
  if(index<0||identity?.transport!=='CAN'||!identity.fingerprint)return null;
  return alertProfiles[ddtUnits[index].label]||null;
 }
 function newSession(profile){
  const has=c=>Number.isInteger(profile[c]);
  const dpf=['222056','222434','22254F','222481'].filter(has);
  const bits=['22FDB5','222114','222115','222B56','223221'].filter(has);
  const jobs=[...dpf,...bits];
  if(has('222004'))jobs.push('torque');
  return {profile,vin:sessionVIN,jobs,step:0,generation:0,next:0,pending:{},retry:{},dpf,rules:makeAlertRules(notify)};
 }
 // Runs between dashboard samples on the existing serialized reader. No second
 // connection or diagnostic session. Never replay a cached measurement.
 async function poll(g,current){
  if(!visible()||!current())return;
  const profile=activeProfile();
  if(!profile){if(session)reset();return}
  if(!session||session.profile!==profile||session.vin!==sessionVIN){
   reset();session=newSession(profile);
  }
  const s=session,token=s.generation;
  if(performance.now()<s.next||!s.jobs.length)return;
  const valid=()=>current()&&visible()&&session===s&&token===s.generation&&activeProfile()===profile;
  async function read(cmd){
   if(!valid()||s.retry[cmd]>performance.now())return null;
   const at=performance.now(),reply=await send(cmd,g);
   if(!valid())return null;
   const n=readAlertField(profile,cmd,ecuLive.response(reply,cmd,at));
   if(n===null&&/NO DATA|7F\s*22\s*(31|11|12)/i.test(reply))s.retry[cmd]=performance.now()+30000;
   return n;
  }
  const cmd=s.jobs[s.step],now=performance.now();
  if(cmd==='torque'){
   // Keep the dynamic bounds close to their sample, without waiting on
   // another reader or pairing data across dashboard/vehicle changes.
   const low=await read('222063');
   const value=low===null?null:await read('222004');
   const high=value===null?null:await read('222064');
   if(valid()&&performance.now()-now<=1500)s.rules.torque(value,low,high);
  }else{
   const n=await read(cmd);
   if(!valid())return;
   if(s.dpf.includes(cmd)){
    if(cmd===s.dpf[0])s.pending={time:now};
    s.pending[cmd]=n;
    if(cmd===s.dpf[s.dpf.length-1]){
     const p=s.pending;
     if(performance.now()-p.time<=7000)s.rules.regeneration({mode:p['222056'],shop:p['222434'],state:p['22254F'],count:p['222481']});
     s.pending={};
    }
   }else s.rules.flag(cmd,n);
  }
  if(!valid())return;
  s.step=(s.step+1)%s.jobs.length;
  s.next=performance.now()+320;
 }
 return {row,toggle,examples,preview,poll,reset,foregroundChanged};
}

