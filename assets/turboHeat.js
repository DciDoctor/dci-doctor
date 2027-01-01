'use strict';
// Visual EGT scale only. Never feed an interpolated value to logs, alerts or plots.
const turboHeat=(()=>{
 const defaults={green:500,red:900};
 const colors=[[49,222,140],[255,217,72],[255,142,42],[255,68,72]];
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
 const animations=new WeakMap();
 let selected=null,key='',last=null;
 function valid(green,red){
  return Number.isInteger(green)&&Number.isInteger(red)&&green>0&&red>green&&red<=9999;
 }
 function scale(){
  const k='turbo_scale_v1_'+vehicleMeterKey();
  if(key!==k){
   key=k;
   const stored=recall(k,{});
   selected=valid(stored.green,stored.red)?{green:stored.green,red:stored.red}:null;
  }
  return selected||defaults;
 }
 function shade(t,{green,red}){
  if(!Number.isFinite(t))return '';
  const x=3*Math.max(0,Math.min(1,(t-green)/(red-green)));
  const i=Math.min(2,Math.floor(x));
  const rgb=colors[i].map((c,j)=>Math.round(c+(colors[i+1][j]-c)*(x-i)));
  return 'rgb('+rgb.join(',')+')';
 }
 function glowStart(cfg){
  return cfg.red-(cfg.red-cfg.green)/8;
 }
 const fmt=v=>Number.isFinite(v)?String(Number(v.toFixed(1))).replace('.',uiLang.decimal):'—';
 function instrument(preview=false){
  const prefix=preview?'preview':'heat';
  return `<span class="egtHead">
    <span class="egtName">${icon('heat')}<span><b>EGT</b><span>Πριν την τουρμπίνα</span></span></span>
    <strong class="egtReading">${icon('warning')}<span id="${prefix}Value" class="egtValue">— <span>°C</span></span></strong>
   </span>
   <span class="egtRail" aria-hidden="true"><span class="egtTrack"><span id="${prefix}Fill" class="egtFill" hidden></span></span><span class="egtMarker"></span></span>
   <span class="egtCaption"><span>0 °C</span>
    <span class="egtMode">${preview?'':icon('tune')}<span id="${prefix}Kind" class="egtKind"></span></span>
    <span id="${prefix}End" class="egtEnd"></span></span>`;
 }
 function card(){
  return `<button type="button" class="egtHud" id="heatCard" data-heat="empty" onclick="turboHeat.settings()">${instrument()}</button>`;
 }
 function display(el,target,cfg,label,identity){
  const ok=Number.isFinite(target);
  const stamp=identity+'|'+cfg.green+'|'+cfg.red+'|'+label;
  const previous=animations.get(el);
  if(previous?.stamp===stamp&&previous.target===target)return;
  if(previous?.frame)cancelAnimationFrame(previous.frame);
  const state={target,stamp,frame:0,shown:null};
  animations.set(el,state);
  // Warning activation follows the sample immediately, not the display tween.
  const hot=ok&&target>=glowStart(cfg);
  el.dataset.heat=!ok?'empty':target>=cfg.red?'red':hot?'near':'normal';
  el.setAttribute('aria-label',uiLang.text('EGT · Θερμοκρασία καυσαερίων πριν από την τουρμπίνα · '+(ok?fmt(target)+' °C':'Χωρίς τιμή')+
    (hot?' · Κόκκινη ζώνη':'')+(el.id==='heatCard'?' · Ρυθμίσεις και γράφημα':' · Προεπισκόπηση')));
  el.querySelector('.egtKind').textContent=uiLang.text(label);
  el.querySelector('.egtEnd').textContent=uiLang.text(cfg.red+' °C');
  const fill=el.querySelector('.egtFill'),number=el.querySelector('.egtValue');
  fill.hidden=!ok;
  function draw(v,final){
   state.shown=v;
   const width=ok?Math.max(0,Math.min(100,100*v/cfg.red)):0;
   el.style.setProperty('--temperature',shade(v,cfg)||'#a1adba');
   el.style.setProperty('--progress',width+'%');
   fill.style.width=width+'%';
   const fractional=Number.isFinite(target)&&!Number.isInteger(target);
   const digits=final||fractional?fmt(v):String(Math.round(v));
   if(number.dataset.text!==digits){
    number.dataset.text=digits;
    number.classList.toggle('longValue',digits.length>5);
    number.firstChild.nodeValue=digits+' ';
   }
  }
  const from=previous?.shown;
  if(!ok||!Number.isFinite(from)||previous.stamp!==stamp||motion.matches||document.hidden||from===target){
   draw(target,true);return;
  }
  const start=performance.now(),duration=hot?240:380;
  const tick=now=>{
   state.frame=0;
   if(!el.isConnected||animations.get(el)!==state)return;
   const t=Math.max(0,(now-start)/duration);
   if(t>=1||motion.matches||document.hidden){draw(target,true);return}
   const eased=t*t*(3-2*t);
   draw(from+(target-from)*eased,false);
   state.frame=requestAnimationFrame(tick);
  };
  state.shown=from;
  state.frame=requestAnimationFrame(tick);
 }
 function paint(value){
  const el=$('heatCard');
  if(!el)return;
  last=Number.isFinite(value)?value:null;
  const cfg=scale();
  display(el,last,cfg,selected?'Δική μου κλίμακα':'Ενδεικτική κλίμακα',key);
 }
 function preview(){
  const slider=$('egtSlider'),el=$('egtPreview');
  if(!demo||!slider||!el)return;
  const green=Number($('heatGreen').value),red=Number($('heatRed').value);
  if(!valid(green,red))return;
  const cfg={green,red};
  slider.max=red+Math.max(1,Math.round(red/9));
  display(el,Number(slider.value),cfg,'Προεπισκόπηση','demo-preview');
 }
 function explain(){
  const green=Number($('heatGreen').value),red=Number($('heatRed').value);
  $('heatHelp').textContent=uiLang.text(valid(green,red)?
   'Το χρώμα περνά από πράσινο σε κίτρινο και πορτοκαλί. Η κόκκινη λάμψη ξεκινά στους '+fmt(glowStart({green,red}))+' °C.':
   'Το κόκκινο πρέπει να αρχίζει πάνω από το πράσινο.');
  preview();
 }
 function settings(){
  if(!online||tab!==1)return;
  const cfg=scale();
  const s=gaugeDef('222439');
  const msg=s.unavailable||s.unit!=='°C'?'Δεν υπάρχει επιβεβαιωμένο πεδίο σε °C για αυτή την ECU.':
    last===null?'Δεν υπάρχει πρόσφατη έγκυρη μέτρηση.':'';
  show('EGT · Θερμοκρασία καυσαερίων',`<div class="stack">
   <p>Θερμοκρασία καυσαερίων πριν από την τουρμπίνα (222439). ${msg}</p>
   ${act('plot','Γράφημα EGT',"openPlot('222439')",'line')}
   <div class="card pad"><h3>Χρώματα και προειδοποίηση</h3>
   <div class="egtFields">
    <label for="heatGreen">Πράσινο έως (°C)<input id="heatGreen" type="text" inputmode="numeric" maxlength="4" value="${cfg.green}" oninput="turboHeat.explain()"></label>
    <label for="heatRed">Κόκκινο από (°C)<input id="heatRed" type="text" inputmode="numeric" maxlength="4" value="${cfg.red}" oninput="turboHeat.explain()"></label>
   </div>
   <small id="heatHelp"></small></div>
   ${demo?`<div class="egtDemo">
    <div id="egtPreview" class="egtHud" role="img">${instrument(true)}</div>
    <label for="egtSlider">Δοκιμή θερμοκρασίας · °C</label>
    <input id="egtSlider" type="range" min="0" max="${cfg.red+Math.max(1,Math.round(cfg.red/9))}" value="${Math.round(cfg.green*.6)}" oninput="turboHeat.preview()">
    </div>`:''}
   ${notice('Η κλίμακα είναι ενδεικτική. Τα χρώματα δεν πιστοποιούν ασφαλή λειτουργία και δεν αλλάζουν τα όρια ειδοποιήσεων της ECU.','warn')}
   <div id="heatError" role="alert" hidden></div>
   ${act('check','Αποθήκευση κλίμακας','turboHeat.save(false)')}
   ${act('history','Επαναφορά ενδεικτικής κλίμακας','turboHeat.save(true)','line')}
  </div>`);
  $('heatGreen').dataset.profile=key;
  explain();
 }
 function save(reset){
  if(!online||tab!==1||!$('heatGreen'))return;
  const target=$('heatGreen').dataset.profile;
  scale();
  if(target!==key){hide();alertNote('Το προφίλ άλλαξε. Άνοιξε ξανά την κλίμακα.');return}
  const g=$('heatGreen').value.trim(),r=$('heatRed').value.trim();
  if(!reset&&(!/^\d{1,4}$/.test(g)||!/^\d{1,4}$/.test(r)||!valid(+g,+r))){
   $('heatError').hidden=false;
   $('heatError').innerHTML=uiLang.html(notice('Χρειάζονται δύο θετικοί ακέραιοι. Το κόκκινο πρέπει να αρχίζει πάνω από το πράσινο.','err'));
   return;
  }
  selected=reset?null:{green:+g,red:+r};
  const stored=persist(key,selected);
  hide();paint(last);
  if(!stored)alertNote('Η κλίμακα θα ισχύει μόνο σε αυτή τη συνεδρία.');
 }
 return {card,paint,settings,save,scale,shade,preview,explain,glowStart};
})();
