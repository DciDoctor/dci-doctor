'use strict';
// Display-only instruments. Keep the decoded number and unit from gaugeDef:
// the same DID can be in bar on the simulator and in mbar on the vehicle.
const dials=(()=>{
 const unitsPerBar={bar:1,kpa:100,hpa:1000,mbar:1000,pa:100000};
 const batteryCodes=new Set(['0142','222005','2228E6','2228E7','2228EE','2228EF','2229FE','222A7C','22FD0C','22FD11']);
 const rpmCodes=new Set(['010C','222002','222C17','222C18','222C7D','22F40C','22FD2E','22FD7A']);
 const span=232;
 function scale(s){
  if(!s||s.unavailable)return null;
  const code=s.c,u=String(s.unit).trim().toLowerCase(),name=String(s.row?.[1]||s.label||'').replace(/_/g,' ');
  if(u==='rpm'&&(rpmCodes.has(code)||/^engine (speed|rpm)\b/i.test(name)))
   return {type:'rpm',label:'Στροφόμετρο',min:0,max:6000,count:6};
  if(['v','volts','mv'].includes(u)&&batteryCodes.has(code)){
   const k=u==='mv'?1000:1;
   return {type:'voltage',label:'Βολτόμετρο',min:6*k,max:18*k,count:6};
  }
  const k=unitsPerBar[u];
  if(!Number.isFinite(k))return null;
  // These spans are dial graduations, never fault thresholds or ECU limits.
  const range=(a,b,count)=>({type:'pressure',label:'Μανόμετρο',min:a*k,max:b*k,count});
  if(['0133','222009','22F433'].includes(code)||/atmospher|barometr/i.test(name))
   return {...range(.6,1.2,6),label:'Βαρόμετρο'};
  if(code==='0122')return range(0,60,6);
  if(['0123','0159','222801','222802','22F423','22F459'].includes(code)||/\brail\b/i.test(name))
   return range(0,2500,5);
  if(code==='222542'||/differential|csf|dpf/i.test(name))return range(-.05,.2,5);
  if(code==='010A')return range(0,10,5);
  if(['010B','222401','222402','22240B','22F40B'].includes(code)||/boost|manifold/i.test(name))
   return range(0,3,6);
  if(code==='222011'||/freon|air conditioning/i.test(name))return range(0,40,4);
  return null;
 }

 // The normal and configurable boards share a preference for the same PID.
 // Additional DDT fields are tied to the exact definition as well.
 let key='',enabled=new Set();
 function preference(id){
  const next='dial_v1_'+vehicleMeterKey();
  if(next!==key){
   key=next;
   const saved=recall(key,[]);
   enabled=new Set(Array.isArray(saved)?saved.filter(k=>typeof k==='string'):[]);
  }
  return id.startsWith('D')?meterIndex+'/'+id:id;
 }
 function active(id){const k=preference(id);return enabled.has(k)}
 function toggle(id){
  if(tab!==1||!online||!panels[panel].list.includes(id))return;
  const el=$('g'+id),s=gaugeDef(id),spec=scale(s);
  if(!el||!spec)return;
  const k=preference(id),on=!enabled.has(k);
  if(on)enabled.add(k);else enabled.delete(k);
  if(!persist(key,[...enabled]))alertNote('Η επιλογή προβολής δεν αποθηκεύτηκε.');
  const card=el.parentElement;
  card.classList.toggle('analog',on);
  const control=card.querySelector('.switchDial');
  control.setAttribute('aria-pressed',String(on));
  control.title=uiLang.text(action(s,spec,on));
  control.innerHTML=uiLang.html(icon(on?'digits':'gauge'));
  el.innerHTML=uiLang.html(gaugeInner(id,spec,on));
 }
 function action(s,spec,on){
  return (on?'Ψηφιακή ένδειξη':spec.label)+' · '+s.label;
 }
 function button(id,s,spec,on){
  return `<button type="button" class="switchDial" aria-label="${esc(action(s,spec,false))}" title="${esc(action(s,spec,on))}" aria-pressed="${on}"
   data-signal="${esc(id)}" onclick="dials.toggle(this.dataset.signal)">${icon(on?'digits':'gauge')}</button>`;
 }
 const xy=(r,angle)=>{
  const a=angle*Math.PI/180;
  return [(90+r*Math.sin(a)).toFixed(2),(87-r*Math.cos(a)).toFixed(2)];
 };
 function dialFace(spec){
  const {min,max,count}=spec;
  const arc=`M${xy(80,-span/2)} A80 80 0 1 1 ${xy(80,span/2)}`;
  let major='',minor='',labels='';
  for(let i=0;i<=count*5;i++){
   const angle=span*(i/(count*5)-.5);
   const from=xy(73,angle),to=xy(i%5?69:64,angle);
   const stroke=`M${from} L${to}`;
   if(i%5){minor+=stroke;continue}
   major+=stroke;
   const tick=Number(((min+(max-min)*i/(count*5))/(max>=5000?1000:1)).toFixed(4)).toString().replace('.',uiLang.decimal);
   const [x,y]=xy(tick.length>3?48:51,angle);
   labels+=`<text x="${x}" y="${y}" dy=".35em" font-size="${tick.length>3?11:13}">${tick}</text>`;
  }
  return `<path class="dialTrack" d="${arc}"/><path class="dialSweep" d="${arc}" pathLength="100" stroke-dasharray="100 100"/>
   <path class="dialMinor" d="${minor}"/><path class="dialMajor" d="${major}"/>
   <g class="dialNeedle"><path d="M88 98 87.6 84 89.2 15 Q90 12 90.8 15 L92.4 84 92 98Z"/></g>
   <g text-anchor="middle" class="dialLabels">${labels}</g>`;
 }
 function state(spec,v){
  if(!Number.isFinite(v))return {mode:'empty',sweep:0,angle:0};
  const portion=(v-spec.min)/(spec.max-spec.min);
  const bound=Math.min(1,Math.max(0,portion));
  return {mode:bound===portion?'valid':'outside',sweep:bound*100,angle:span*(bound-.5)};
 }
 function face(spec,v){
  const {mode,sweep,angle}=state(spec,v);
  return `<svg class="dialFace" data-mode="${mode}" viewBox="0 0 180 128" aria-hidden="true"
     style="--sweep:${100-sweep};--angle:${angle}deg">
   ${dialFace(spec)}
   <circle class="dialHub" cx="90" cy="87" r="7"/><circle class="dialPin" cx="90" cy="87" r="3"/>
   ${spec.max>=5000?'<text x="90" y="115" class="dialFactor" text-anchor="middle">×1000</text>':''}
   </svg>`;
 }
 function update(el,spec,v,text,samples){
  const dial=el.querySelector('.dialFace');
  if(!dial||!spec)return false;
  const {mode,sweep,angle}=state(spec,v);
  dial.dataset.mode=mode;
  dial.style.setProperty('--sweep',100-sweep);
  dial.style.setProperty('--angle',angle+'deg');
  el.querySelector('.number').textContent=uiLang.text(text);
  el.querySelector('.sampleCount').textContent=uiLang.text(samples);
  return true;
 }
 function tip(list){
  const any=list.some(id=>scale(gaugeDef(id)));
  return `<p class="plotTip mb">${any?`${icon('gauge')} Πάτησε τιμή για αλλαγή όψης <span>·</span> `:''}${icon('plot')} Γράφημα</p>`;
 }
 return {scale,active,button,face,toggle,update,tip,state};
})();
