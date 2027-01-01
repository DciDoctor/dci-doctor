'use strict';
// Local presentation layer. Do not feed translated text into the bus, field
// selection, sensor validity, unit conversion or event detection.
const greek=(()=>{
 const terms=new Map(),cache=new Map();
 let longest=1;
 const words=s=>s.replace(/([A-Z]+)([A-Z][a-z])/g,'$1 $2').replace(/([a-z])([A-Z])/g,'$1 $2')
   .replace(/[._|,/:()\[\]#;=<>-]+/g,' ').trim().replace(/\s+/g,' ');
 const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const cap=s=>s.slice(0,1).toUpperCase()+s.slice(1);
 for(const line of greekPhrases.trim().split('\n')){
  const [keys,nom,gen]=line.split('|');
  for(const key of keys.split(';')){
   terms.set(norm(key),[nom,gen]);
   longest=Math.max(longest,key.split(' ').length);
  }
 }
 function template(raw){
  const key=words(raw).toLowerCase().replace(/\d+/g,'#');
  if(!Object.prototype.hasOwnProperty.call(greekTemplates,key))return '';
  const ns=raw.match(/\d+/g)||[];
  let n=0;
  return greekTemplates[key].replace(/#/g,()=>ns[n++]);
 }
 function compose(raw,isState){
  const text=words(raw),parts=text.split(' '),keys=parts.map(norm);
  if(!text)return raw;
  const output=[],group=[];
  let known=0;
  function flush(){
   if(!group.length)return;
   const last=group.pop();
   output.push([last[0],...group.reverse().map(x=>x[1])].join(' '));
   group.length=0;
  }
  for(let i=0;i<parts.length;){
   let j=Math.min(parts.length,i+longest),pair;
   while(j>i){
    const key=keys.slice(i,j).join(' ');
    pair=terms.get(key);
    if(pair)break;
    j--;
   }
   // Do not turn prepositions into ON/OFF readings or a time qualifier
   // into electrical current. Preserve ambiguous all-caps identifiers.
   if(j===i+1&&parts.length>1){
    if(keys[i]==='on'&&i<parts.length-1&&parts[i]==='on')pair=['σε'];
    if(keys[i]==='current'&&i===0&&!/^(sensor|consumption|measurement|intensity|draw|limit|flow|feedback)$/.test(keys[1]))pair=['τρέχουσα ένδειξη'];
    if(/^(ET|AT|IN|IT|OR|NO|OU|CAN|MAP|ABS|VIN|ECU|PID|PWM|LED|CRC|ID|DC|AC)$/.test(parts[i]))pair=undefined;
   }
   if(!pair){
    flush();
    if(/^\d+$/.test(parts[i])&&output.length)output[output.length-1]+=' '+parts[i];
    else if(!/^(?:the|of|du|des|de|la|le|les|d)$/.test(parts[i]))output.push(parts[i]);
    i++;continue;
   }
   known++;
   if(pair[1])group.push(pair);
   else{flush();output.push(pair[0])}
   i=j;
  }
  flush();
  if(!known)return raw;
  const phrase=output.join(' · ').replace(/ · (για|από|προς|στο|στη|σε|ανά|με|χωρίς|όχι|και|ή|μεταξύ|όταν|κατά|πριν|μετά|είναι) · /g,' $1 ');
  // Never strip decimal punctuation, flags or operators from a status value.
  if(isState&&/[+\-]?\d+([.,]\d+)|[=<>%]/.test(raw))return raw;
  return cap(phrase);
 }
 function localize(value,isState){
  if(typeof value!=='string'||!/[A-Za-zÀ-ÿ]/.test(value)||/[Α-ωΆ-Ώ]/.test(value))return value;
  const raw=value.trim(),key=(isState?'s':'l')+raw;
  if(cache.has(key))return cache.get(key);
  if(/^(?:0x[\da-f]+|[+-]?\d+(?:[.,]\d+)?(?:\s*(?:°?[CF]|m?[VAs]|dB|rpm|kPa|bar|km\/h))?)$/i.test(raw))return value;
  const result=(!isState&&template(raw))||compose(raw,isState);
  if(cache.size>=4096)cache.clear();
  cache.set(key,result);
  return result;
 }
 return {label:s=>localize(s,false),state:s=>localize(s,true),template};
})();
