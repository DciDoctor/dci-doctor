
'use strict';
// Positions in the pack include the complete positive service and echoed identifier.
// Never synthesize a measurement from a negative, partial, unrelated or ambiguous reply.
function signalBytes(req,payload){
 const [c,length]=req;
 if(!/^(?:21[0-9A-F]{2}|22[0-9A-F]{4})$/.test(c)||typeof payload!=='string'||payload.length!==length*2||!payload.startsWith((c[1]==='1'?'61':'62')+c.slice(2))||!/^[0-9A-F]+$/.test(payload))return null;
 return bytes(payload);
}
function decodeField(a,f){
 if(!a||!f)return null;
 const [name,unit,bit,n,flags,step,offset,div,labels]=f;
 const pos=Math.floor(bit/8),o=bit%8,len=Math.ceil((o+n)/8),little=flags&1;
 if(!Number.isInteger(bit)||bit<0||!Number.isInteger(n)||n<1||n>1024||pos+len>a.length||
   (little&&n>8&&(o||n%8)))return null;
 let part=a.slice(pos,pos+len);
 if(part.some(x=>!Number.isInteger(x)||x<0||x>255))return null;
 if(n>48||flags&8){
  if(o||n%8){
   if(little||flags&8)return null;
   // Large unaligned bit strings are exact HEX, never floating point numbers.
   let digits=part.map(b=>b.toString(2).padStart(8,'0')).join('').slice(o,o+n).padStart(Math.ceil(n/8)*8,'0');
   const raw=digits.match(/.{8}/g).map(s=>parseInt(s,2).toString(16).padStart(2,'0')).join('').toUpperCase();
   return {text:'0x'+raw,raw,unit:'',v:null};
  }
  if(little)part.reverse();
  const raw=pack(part);
  if(flags&8){
   while(part.length&&[0,255,32].includes(part[part.length-1]))part.pop();
   if(!part.length||part.some(b=>b<32||b>126))return null;
   return {text:String.fromCharCode(...part),raw,unit:'',v:null};
  }
  return {text:'0x'+raw,raw,unit:'',v:null};
 }
 if(little&&n>8)part.reverse();
 let raw=0;
 // Accumulate at most 48 bits. The JS bitwise operators clamp operands to 32 bits.
 if(little&&n<=8)raw=Math.floor(num(part)/2**o)%2**n;
 else for(let j=0;j<n;j++)raw=raw*2+((part[Math.floor((j+o)/8)]>>(7-(o+j)%8))&1);
 const code=raw.toString(16).toUpperCase().padStart(Math.ceil(n/8)*2,'0');
 let signed=(flags&2)&&raw>=2**(n-1)?raw-2**n:raw;
 if(labels){
  const label=labels[raw]??labels[signed];
  return {v:null,raw:code,unit:'',unavailable:label==null,text:label==null?'Άγνωστη κατάσταση · 0x'+code:String(label)};
 }
 if(!(flags&4))return {text:'0x'+code,raw:code,unit:'',v:null};
 if(n>=8&&raw===2**n-1&&!(flags&2))return {v:null,unit:'',raw:code,text:'Μη επιβεβαιωμένη ένδειξη · 0x'+code,unavailable:true};
 if(![step,offset,div].every(Number.isFinite)||!div||!step)return null;
 const v=(signed*step+offset)/div;
 if(!Number.isFinite(v))return null;
 return {v,raw:code,unit:unit==='-'?'':unit,text:String(Number(v.toPrecision(12))).replace('.',',')};
}
function signalPrecision(f){
 const step=Math.abs(f[5]/f[7]);
 return Number.isInteger(step)&&Number.isInteger(f[6]/f[7])?0:Math.min(8,Math.max(1,Math.ceil(-Math.log10(step))+1));
}
function matchedEngineIndex(r){
 if(!r||r.profileWarning||r.vinConflict||r.interrupted)return -1;
 const a=r.verified||r.autoInfo;
 if(!a||a.via!=='exact'||!a.label||r.ddt&&a.label!==r.ddt)return -1;
 if(typeof mbVIN==='function'&&mbVIN(r.vin)&&(!r.project||!vinModelFits(r.vin,r.model,r.project)))return -1;
 const idx=unitId(a.label);
 if(idx<0||a.address==='15'||typeof dciAddresses!=='undefined'&&dciAddresses[idx]!=='7A')return -1;
 if(r.project&&!ddtUnits[idx].projects.includes(r.project))return -1;
 if(r.model&&r.project&&typeof vehicleById==='function'&&!vehicleById(r.model)?.projects.includes(r.project))return -1;
 if(a.fingerprint&&a.transport){
  const ids=ddtIndex[a.transport+':'+a.fingerprint];
  if(ids?.length!==1||ids[0]!==idx)return -1;
 }
 return idx;
}
const signalGaugeLabels={
 '2224A9':'Χιλιομετρητής στην αναγέννηση','222554':'Από την αναγέννηση','222485':'Αποτυχίες από την τελευταία επιτυχία',
 '2225A3':'Ενάρξεις από αλλαγή λαδιών','2224A6':'Όριο καύσης αιθάλης','2224A5':'Αιθάλη μετά την αναγέννηση',
 '222407':'Θέση EGR','222408':'Στόχος EGR','22246D':'Κατάσταση DPF','22FD80':'Εντολή ενεργοποιητή υπερπλήρωσης'
};
function engineField(c,index){
 const r=fixedSignals[index]?.[c],s=sensors[c];
 if(!s||!r||r[2].length!==1)return null;
 const f=r[2][0];
 if(c==='22FD80'&&!/duty cycle.*turbo/i.test(f[0]))return null;
 if(f[2]!==24||f[3]!==8*(r[1]-3)||f[3]>32||(!(f[4]&4)&&!f[8]))return null;
 const label=c==='222487'?(/current/i.test(f[0])?'Τρέχουσα διάρκεια':'Διάρκεια τελευταίας αναγέννησης'):signalGaugeLabels[c]||s.label;
 return {label,c,n:r[1]-3,unit:f[8]?'κωδ.':f[1]==='-'?'':f[1],d:f[8]?0:signalPrecision(f),signal:r};
}
function verifiedEngineValue(s,a){
 if(!s?.signal||!a||a.length!==s.n)return null;
 const f=s.signal[2][0];
 const v=decodeField([...bytes('62'+s.c.slice(2)),...a],f);
 if(!v||v.unavailable)return null;
 if(f[8])return f[8][num(a)]!=null?num(a):null;
 return v.v!=null?Number(v.v.toFixed(s.d)):null;
}

