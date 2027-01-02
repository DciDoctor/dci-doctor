'use strict';
// The five-second timer belongs to the dashboard, never to an individual
// sample. Revealing the controls must not restart polling or a recording.
const dashboardFocus=(()=>{
 const delay=5000;
 let timer=null,expanded=false;
 function eligible(root){
  return root&&!root.hidden&&online&&playing&&tab===1&&!busy&&!lastError&&
    !document.hidden&&!linkSuspended&&$('overlay').hidden&&
    !$('linkPanel')?.querySelector('.state.no');
 }
 const visibleIds=root=>[...root.children].filter(e=>!e.hidden).map(e=>e.id).join(' ');
 function apply(on,root){
  expanded=on;
  $('wrap').classList.toggle('dialFocus',on);
  if(!root)return;
  if(on){
   root.setAttribute('role','button');
   root.tabIndex=0;
   root.setAttribute('aria-controls','head measurementHeader');
   root.setAttribute('aria-label',uiLang.text('Εμφάνιση στοιχείων σύνδεσης και τίτλου'));
   root.setAttribute('aria-describedby',visibleIds(root));
  }else{
   root.removeAttribute('role');
   root.removeAttribute('tabindex');
   root.removeAttribute('aria-controls');
   root.removeAttribute('aria-describedby');
   root.setAttribute('aria-label',uiLang.text('Όργανα κινητήρα'));
  }
 }
 function reset(){
  if(timer!==null)clearTimeout(timer);
  timer=null;
  if(expanded)apply(false,$('topMeters'));
 }
 function sync(root){
  if(!eligible(root)){reset();return}
  if(expanded){
   if(root.getAttribute('role')!=='button'||visibleIds(root)!==root.getAttribute('aria-describedby'))apply(true,root);
   return;
  }
  if(timer!==null)return;
  timer=setTimeout(()=>{
   timer=null;
   const current=$('topMeters');
   if(eligible(current)&&!$('head').contains(document.activeElement))apply(true,current);
  },delay);
 }
 function reveal(){
  reset();
  sync($('topMeters'));
 }
 function toggleFromMeter(event){
  if(!expanded||!event.target.closest?.('#topMeters'))return;
  if(event.type==='keydown'){
   if(event.key!=='Enter'&&event.key!==' ')return;
   event.preventDefault();
  }
  reveal();
  if(event.type==='keydown')$('sessionStatus')?.focus({preventScroll:true});
 }
 document.addEventListener('click',toggleFromMeter);
 document.addEventListener('keydown',toggleFromMeter);
 return {sync,reset,reveal};
})();
// A single foreground reader supplies the three instruments and the selected
// cards. No independent polling timer or second ELM session.
const cluster=(()=>{
 const instruments=[
  {id:'rpm',label:'Στροφές',unit:'rpm',min:0,max:6000,ticks:6,divisor:1000,precision:0},
  {id:'boost',label:'Τούρμπο',unit:'bar',min:-1,max:2,ticks:3,precision:2},
  {id:'volt',label:'Μπαταρία',unit:'V',min:6,max:18,ticks:6,precision:2}
 ];
 const fast=250,slow=1500;
 const period={'010C':fast,'010B':fast,'0133':slow,'0142':slow,'222005':slow,'222439':slow};
 let jobs=[],next={},refresh=0;
 function clear(){
  dashboardFocus.reset();
  jobs=[];next={};
  if(refresh)clearInterval(refresh);
  refresh=0;
  paint();
 }
 function verified(cmd,unit){
  const s=gaugeDef(cmd);
  return (demo||!!(reading?.vin&&!reading.vinConflict&&!reading.profileWarning&&s?.signal))&&
   s?.unit===unit&&allowedMeter(cmd);
 }
 function start(){
  clear();
  carProjection.start();
  trip.start();
  jobs=['010C','010B','0133'];
  if(verified('222005','V'))jobs.push('222005');
  else if(qashqaiMatch(reading)&&reading.vin===sessionVIN)jobs.push('0142');
  if(verified('222439','°C'))jobs.push('222439');
  // Expire the display even if an ELM request stalls. This issues no commands.
  refresh=setInterval(()=>{paint();ecuLive.update();trip.paint()},250);
 }
 function fresh(cmd,now){
  return ecuLive.hud(cmd,now);
 }
 function relative(map,baro){
  if(!(Number.isFinite(map)&&map>0&&Number.isFinite(baro)&&baro>0))return null;
  return (map-baro)/100;
 }
 function readings(now=performance.now()){
  const get=cmd=>fresh(cmd,now),ecu=jobs.includes('0142');
  return {heat:get('222439'),rpm:get('010C'),boost:relative(get('010B'),get('0133')),
    volt:get(ecu?'0142':'222005'),source:ecu?'Τάση ECU':'Μπαταρία'};
 }
 function due(c,now){
  return !next[c]||now>=next[c];
 }
 // Merge identical requests and prefer the three instruments at the start
 // of a sweep. On long panels insert at most one due request per two cards.
 function* requests(groups){
  const wire=new Map(jobs.map(id=>[id,gaugeDef(id).c]));
  for(const [id,c] of wire){
   if(groups.has(c)||due(id,performance.now()))yield [c,groups.get(c)||[]];
  }
  let count=0;
  for(const [cmd,ids] of groups){
   if([...wire.values()].includes(cmd))continue;
   yield [cmd,ids];
   if(++count%2)continue;
   const now=performance.now();
   const job=jobs.filter(c=>due(c,now)).sort((a,b)=>(next[a]||0)-(next[b]||0))[0];
   if(job)yield [wire.get(job),groups.get(wire.get(job))||[]];
  }
 }
 function receiveValue(cmd,bytes,at=performance.now()){
  const id=jobs.find(k=>gaugeDef(k).c===cmd);
  if(!id)return false;
  return routedValue(id,meterNumber(id,bytes),at);
 }
 function routedValue(cmd,v,at){
  if(!Number.isFinite(v)||(cmd==='222439'&&v<=-273)||(['010B','0133'].includes(cmd)&&v<=0))v=null;
  const time=performance.now();
  v=ecuLive.sample('hud',cmd,v,cmd,at);
  // The EGT plot is available from every live group. A selected card is
  // already recorded by the normal measurement loop, exactly once.
  if(v!==null&&cmd==='222439'&&!panels[panel].list.includes(cmd)){
   rememberPoint(cmd,v);
   if(plot?.id===cmd&&!plot.held)paintPlot();
  }
  next[cmd]=time+(v===null?3000:period[cmd]);
  paint();
  return v!==null;
 }
 function available(){
  const r=readings();
  return [r.rpm,r.boost,r.volt,r.heat].some(Number.isFinite);
 }
 const sweep=268;
 function xy(radius,degrees){
  const a=degrees*Math.PI/180;
  return [(90+Math.sin(a)*radius).toFixed(2),(90-Math.cos(a)*radius).toFixed(2)];
 }
 function clock(s){
  const arc=`M${xy(82,-sweep/2)} A82 82 0 1 1 ${xy(82,sweep/2)}`;
  let major='',minor='',labels='';
  const small=s.ticks===3?10:5;
  for(let i=0;i<=30;i++){
   const angle=sweep*(i/30-.5);
   const path=`M${xy(76,angle)} L${xy(i%small?71:66,angle)}`;
   if(i%small){minor+=path;continue}
   major+=path;
   const [x,y]=xy(55,angle);
   const label=Math.round((s.min+(s.max-s.min)*i/30)/(s.divisor||1));
   labels+=`<text x="${x}" y="${y}" dy=".35em">${label}</text>`;
  }
  return `<div class="topMeter" id="clock-${s.id}" data-clock="${s.id}" data-mode="empty">
   <div class="clockBezel">
    <svg viewBox="0 0 180 180" aria-hidden="true">
     <path class="clockTrack" d="${arc}"/><path class="clockSweep" d="${arc}" pathLength="100" stroke-dasharray="100 100"/>
     <path d="${minor}" class="clockMinor"/><path d="${major}" class="clockMajor"/>
     <g class="clockPointer"><path d="M84 55 88.4 9 Q90 4 91.6 9 L96 55Z"/></g>
     <g class="clockLabels">${labels}</g>
     <circle cx="90" cy="90" r="44" class="clockHub"/>
     <text class="clockValue" x="90" y="96">—</text>
     <text class="clockUnit" x="90" y="119">${s.unit}</text>
     <text class="clockFactor" x="90" y="154">${s.divisor?'×1000':''}</text>
    </svg>
   </div><span class="clockTitle">${s.label}</span></div>`;
 }
 function row(){
  return `<section id="topMeters" aria-label="Όργανα κινητήρα">${instruments.map(clock).join('')}</section>`;
 }
 function paint(){
  const root=document.getElementById('topMeters');
  if(!root){dashboardFocus.reset();return}
  const r=readings();
  const count=instruments.filter(s=>Number.isFinite(r[s.id])).length;
  root.hidden=!count;
  root.style.setProperty('--clocks',count||1);
  turboHeat.paint(r.heat);
  if($('heatCard'))$('heatCard').hidden=!Number.isFinite(r.heat);
  instruments.forEach((s,i)=>{
   const el=root.children[i],v=r[s.id],valid=Number.isFinite(v);
   el.hidden=!valid;
   const label=s.id==='volt'?r.source:s.label;
   const text=valid?v.toFixed(s.precision).replace('.',uiLang.decimal):'—';
   const mode=!valid?'empty':v<s.min||v>s.max?'outside':'valid';
   const key=label+'|'+text+'|'+mode;
   if(el.dataset.reading===key)return;
   el.dataset.reading=key;
   el.dataset.mode=mode;
   el.querySelector('.clockTitle').textContent=uiLang.text(label);
   const readout=el.querySelector('.clockValue');
   readout.textContent=uiLang.text(text);
   readout.style.fontSize=Math.min(36,143/text.length)+'px';
   el.querySelector('.clockFactor').textContent=uiLang.text(mode==='outside'?'Εκτός κλίμακας':s.divisor?'×1000':'');
   el.setAttribute('role','img');
   el.setAttribute('aria-label',uiLang.text(label+' · '+(valid?text+' '+s.unit:'Χωρίς τιμή')));
   const part=mode==='valid'?(v-s.min)/(s.max-s.min):0;
   el.style.setProperty('--pos',(part-.5)*sweep+'deg');
   el.style.setProperty('--left',100*(1-part));
  });
  dashboardFocus.sync(root);
 }
 return {start,clear,requests,receiveValue,routedValue,available,relative,readings,row,paint};
})();
