'use strict';
// Only the Android bridge implements this opt-in/out. Android Auto receives
// an ECU address, never the VIN, adapter address, reports or simulated data.
const carProjection=(()=>{
 const supported=!!window.K9K&&typeof K9K.carSource==='function'&&typeof K9K.carLanguage==='function';
 let enabled=true;
 if(supported)try{enabled=JSON.parse(localStorage.getItem('k9k_carProjection'))?.enabled!==false}catch(_){}
 function language(){if(supported)K9K.carLanguage(uiLang.code==='en')}
 function clear(){if(supported)K9K.carSource('')}
 function start(){
  if(!supported)return;
  const rx=source(),route=fleet.current();
  const identity=reading?.verified||reading?.autoInfo;
  const good=enabled&&!demo&&online&&canMode&&tab===1&&reading&&reading.vin&&reading.vin===sessionVIN&&
   !reading.vinConflict&&!reading.profileWarning&&identity?.address!=='15'&&
   (!route||route.rx===rx)&&!ecuLive.selected();
  K9K.carSource(good?rx:'');
 }
 function row(){
  if(!supported)return '';
  const label=uiLang.code==='en'?'ELM327 · Test feature. Car display requires a trusted install such as a Google Play test track. The GitHub APK alone is insufficient.':'ELM327 · Δοκιμαστική προβολή. Απαιτείται εγκατάσταση από έμπιστη πηγή, όπως οι δοκιμές Google Play. Το APK του GitHub μόνο του δεν αρκεί.';
  return `<button id="carStatus" class="menuRow" type="button" role="switch" aria-label="Android Auto" aria-checked="${enabled}" onclick="carProjection.toggle()">
    ${ring('car')}<span class="grow"><b>Android Auto</b><small>${label}</small></span><span class="screenSwitch" aria-hidden="true"></span></button>`;
 }
 function toggle(){
  enabled=!enabled;
  if(!enabled)clear();
  if(!persist('carProjection',{enabled}))alertNote('Η επιλογή ισχύει μόνο μέχρι να κλείσει η εφαρμογή.');
  $('carStatus')?.setAttribute('aria-checked',String(enabled));
 }
 language();
 return {row,toggle,clear,start,language};
})();
