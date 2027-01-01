
'use strict';
// Only successful, complete, unambiguous replies from the engine are eligible.
function identityPayload(raw,cmd,src){
 const parsed=frames(raw,cmd);
 if(parsed.bad||parsed.packets.length!==1)return null;
 const p=parsed.packets[0];
 if((p.src||'')!==(src||''))return null;
 return payload(raw,cmd,src);
}
function identText(a){
 if(!a?.length||a.length>128)return '';
 const b=a.slice();
 while(b.length&&[0,255,32].includes(b[b.length-1]))b.pop();
 if(!b.length||b.some(n=>n<32||n>126||n===58))return '';
 return String.fromCharCode(...b).trim().toUpperCase();
}
function udsID(diag,sup,sw,rev,module=false){
 const key=[diag?.[0],identText(sup),identText(sw),identText(rev)];
 return diag?.length===1&&key[0]!=null&&key[1]&&key.slice(2).every(t=>module?!!t:/^[0-9A-Z]{4}$/.test(t))?key:null;
}
function legacyID(a){
 // 61 80 is already stripped. Full record byte offsets 7, 8, 16, 18.
 if(!a||a.length<18)return null;
 const key=[a[5],identText(a.slice(6,9)),pack(a.slice(14,16)),pack(a.slice(16,18))];
 return key[1]?key:null;
}
function identifyEngine(data,transport,method,model,project){
 const record={method,transport,via:'none',family:'',label:'',matches:0};
 if(!data)return record;
 record.fingerprint=data.join(':');
 const hit=ddtIndex[[transport,...data].join(':')];
 if(!hit?.length){record.via='unknown';return record}
 const ids=hit.filter(i=>i>=0);
 const families=[...new Set(ids.map(i=>ddtUnits[i].family))];
 record.matches=ids.length;
 if(families.length!==1||ids.length!==hit.length){record.via='multiple';return record}
 record.family=families[0];if(!model&&ids.length===1)record.uniqueRead=ddtUnits[ids[0]].label;
 const m=vehicleById(model);
 const applicable=m&&ids.some(i=>projectKeys(m,project).some(p=>ddtUnits[i].projects.includes(p)));
 if(!applicable){record.via=m?.projects.length?'mismatch':'family';return record}
 if(ids.length!==1){record.via='family';return record}
 record.label=ddtUnits[ids[0]].label;
 record.via='exact';
 return record;
}
async function autoReadEngine(rec,request,config){
 const mode=config.method||'auto', kwp=['4','5'].includes(proto);
 const get=async cmd=>identityPayload(await request(cmd),cmd,source());
 const transport=physical?'CAN':kwp?'KWP2000':'';
 let data=null,method='',tried=false;
 if(physical&&mode!=='old'){
  tried=true;
  const diag=await get('22F1A0');
  if(diag?.length===1){
   const old=rec.logs.find(l=>l.cmd==='22F18A');
   const supplier=old?identityPayload(old.raw,'22F18A',source()):await get('22F18A');
   if(supplier)data=udsID(diag,supplier,await get('22F194'),await get('22F195'));
   if(data)method='UDS';
  }
 }
 if((physical||kwp)&&mode!=='new'&&!data){
  tried=true;
  data=legacyID(await get('2180'));
  if(data)method='2180';
 }
 const info=identifyEngine(data,transport,method,config.model,config.project);
 if(!tried)info.via='unsupported';
 rec.autoInfo=info;
 if(data)rec.identity.push(['Μέθοδος αναγνώρισης',method],['Vdiag (hex)',hex(data[0])],['Κωδικός προμηθευτή',data[1]],['Αναγνωριστικό λογισμικού',data[2]],['Αναθεώρηση',data[3]]);
 if(info.via==='exact')rec.ddt=info.label;
}
function familyName(f){
 if(!f)return '';
 if(f==='DCM12'||f==='DCM34')return 'Delphi DCM'+f[3]+'.'+f[4];
 if(f==='DDCR')return 'Delphi DDCR';
 if(f.startsWith('SID'))return 'Continental '+f;
 if(/^(MD1|MDG1|EDC)/.test(f))return 'Bosch '+f;
 return f;
}
