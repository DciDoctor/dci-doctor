'use strict';
// Keep the session, source addresses, search keys and saved profiles independent
// of the view language. Only translate presentation strings at the output boundary.
const uiLang=(()=>{
 const key='dci.language';
 let code='el';
 try{if(localStorage.getItem(key)==='en')code='en'}catch(_){}
 const greekText=/[Ά-ώ]/;
 let dictionary;
 const cache=new Map(),catalog=new Map();
 function build(){
  // Longest match first so e.g. a complete sensor label outranks "pressure".
  const phrases=new Map(), buckets=new Map();
  function add(original,translation){
   if(!original||!translation||!greekText.test(original)||phrases.has(original))return;
   const parts=original.split('#');
   if(parts.length!==translation.split('#').length)return;
   const item={original,translation};
   if(parts.length>1){
    const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    item.pattern=new RegExp('^'+parts.map(escape).join('(\\d+)'));
   }
   phrases.set(original,item);
   const c=original[0];
   if(!buckets.has(c))buckets.set(c,[]);
   buckets.get(c).push(item);
  }
  for(const [el,en] of Object.entries(englishUI))add(el,en);
  // Reuse English source terms and numbered catalogue templates rather than
  // storing a second copy of the ECU database or parsing translated labels.
  const title=s=>s.charAt(0).toUpperCase()+s.slice(1);
  const acronyms=/\b(?:abs|ecu|dpf|egr|bms|vnt|tcu|can|vin|rpm|adc|esp|maf|egt|mil|pwm|hvac|pid|obd|dcc|srs|scr|uch|upc|bcm|soc|soh|dtc)\b/gi;
  const format=s=>title(s.replace(acronyms,a=>a.toUpperCase()).replace(/milage/g,'mileage'));
  for(const line of greekPhrases.trim().split('\n')){
   const [source,nom,gen]=line.split('|'),english=source.split(';')[0];
   for(const form of [nom,gen]){
    if(!form||form.length<2)continue;
    add(title(form),format(english));add(form,english);
   }
  }
  for(const [source,el] of Object.entries(greekTemplates))add(el,format(source));
  // A composed Greek label loses the original word order. Prefer the
  // catalogue's English field name for these entries (including old logs).
  if(typeof meterDefs!=='undefined'){
   const names=new Set(meterDefs.map(row=>row[1]));
   for(const name of names){
    if(greek.template(name))continue;
    const label=greek.label(name);
    if(!greekText.test(label)||/[<>&"']/.test(name))continue;
    const readable=name==='Pression hydraulique calculee'?'Calculated hydraulic pressure':
     title(name.replace(/_/g,' ').replace(/([a-z])([A-Z])/g,'$1 $2').trim());
    if(!catalog.has(label))catalog.set(label,readable);
   }
  }
  for(const list of buckets.values())list.sort((a,b)=>b.original.length-a.original.length);
  return buckets;
 }
 function english(value){
  if(typeof value!=='string'||!greekText.test(value))return value;
  const exact=value.trim();
  if(Object.prototype.hasOwnProperty.call(englishUI,exact))return value.replace(exact,()=>englishUI[exact]);
  if(cache.has(value))return cache.get(value);
  if(!dictionary)dictionary=build();
  const trimmed=value.trim();
  if(catalog.has(trimmed))return value.replace(trimmed,()=>catalog.get(trimmed));
  let out='',i=0;
  const letter=/[a-zA-ZΆ-ώ0-9]/;
  while(i<value.length){
   let found=false;
   const list=dictionary.get(value[i]);
   if(list&&(!i||!letter.test(value[i-1]))){
    for(const entry of list){
     let length=entry.original.length, result=entry.translation;
     if(entry.pattern){
      const match=entry.pattern.exec(value.slice(i));if(!match)continue;
      let j=0;length=match[0].length;result=result.replace(/#/g,()=>match[++j]);
     }else if(!value.startsWith(entry.original,i))continue;
     if(i+length<value.length&&letter.test(value[i+length-1])&&letter.test(value[i+length]))continue;
     out+=result;i+=length;found=true;break;
    }
   }
   if(!found)out+=value[i++];
  }
  if(value.length<=220&&!/\d{10}/.test(value)){
   if(cache.size>=2048)cache.clear();
   cache.set(value,out);
  }
  return out;
 }
 function text(value){return code==='en'?english(value):value}
 // Translate rendered text and accessibility labels only. Never rewrite IDs,
 // event handlers, data attributes, input values or the SVG geometry.
 function html(markup){
  if(code!=='en'||!markup||!greekText.test(markup))return markup;
  return markup.replace(/<[^>]*>|[^<]+/g,part=>{
   if(!greekText.test(part))return part;
   if(part[0]!=='<')return english(part);
   return part.replace(/((?:aria-label|aria-valuetext|title|placeholder)=")([^"]*)"/g,
    (_,attr,label)=>attr+english(label)+'"');
  });
 }
 function apply(){
  document.documentElement.lang=code;
  document.getElementById('nav').setAttribute('aria-label',text('Μενού'));
  document.getElementById('sheet').setAttribute('aria-label',text('Λεπτομέρειες'));
 }
 const names={el:'Ελληνικά',en:'English'};
 const images={"el":"<svg aria-hidden=\"true\" viewBox=\"0 0 27 18\"><path fill=\"#0d5eaf\" d=\"M0 0H27V18H0Z\"/><path stroke=\"#fff\" stroke-width=\"2\" d=\"M10 3H27M10 7H27M0 11H27M0 15H27M5 0V10M0 5H10\"/></svg>","en":"<svg aria-hidden=\"true\" viewBox=\"0 0 60 30\" preserveAspectRatio=\"xMidYMid slice\"><path fill=\"#012169\" d=\"M0 0H60V30H0Z\"/><path stroke=\"#fff\" stroke-width=\"6\" d=\"M0 0L60 30M0 30L60 0\"/><path fill=\"#c8102e\" d=\"M0 0L30 15H25.53L0 2.24ZM60 0L30 15V12.76L55.53 0ZM60 30L30 15H34.47L60 27.76ZM0 30L30 15V17.24L4.47 30Z\"/><path stroke=\"#fff\" stroke-width=\"10\" d=\"M30 0V30M0 15H60\"/><path stroke=\"#c8102e\" stroke-width=\"6\" d=\"M30 0V30M0 15H60\"/></svg>"};
 function flags(){
  return `<div class="langFlags" role="group" aria-label="Γλώσσα">${Object.entries(names).map(([id,name])=>
   `<button type="button" lang="${id}" data-language="${id}" aria-label="${name}" title="${name}" aria-pressed="${code===id}" onclick="uiLang.select('${id}')">${images[id]}</button>`).join('')}</div>`;
 }
 function row(){
  return `<div class="menuRow languageSetting">${ring('globe')}<span class="grow"><b>Γλώσσα</b><small>${names[code]}</small></span>${flags()}</div>`;
 }
 function select(id){
  if(id!=='el'&&id!=='en')return;
  let saved=true;
  try{localStorage.setItem(key,id)}catch(_){saved=false}
  code=id;
  apply();carProjection.language();hide();render();
  if(!saved)alertNote('Η επιλογή ισχύει μόνο μέχρι να κλείσει η εφαρμογή.');
 }
 if(typeof document!=='undefined')apply();
 return {text,html,english,row,flags,select,get code(){return code},get decimal(){return code==='en'?'.':','}};
})();
