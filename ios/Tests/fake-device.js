// Test-only scripted WKScriptMessageHandler. Never part of the application bundle.
window.radio={sent:[],active:0,opened:[],closed:0,blocked:[],logs:{},screen:false,tx:'7E0'};
window.prompt=(channel,data)=>{
 if(channel!=='DciDoctor.local')throw Error('wrong channel');
 const [op,key,entry,summary]=JSON.parse(data),db=radio.logs;
 if(op==='list')return JSON.stringify(Object.values(db).map(x=>JSON.parse(x.summary)));
 if(op==='put'){db[key]={entry,summary};return 'OK'}
 if(op==='get')return db[key]?.entry;
 if(op==='delete'){delete db[key];return 'OK'}
};
window.webkit={messageHandlers:{dci:{async postMessage({action,data:c}){
 const t=radio;
 if(action==='devices')return c==='stop'?'[]':JSON.stringify([{name:'ELM327 test',address:'B8B28D39-B784-4C23-ACAA-E39B826C59CA'},{name:'invalid',address:'AA:BB:22:CC:00:FF'}]);
 if(action==='open'){t.opened.push(c);t.tx='7E0';return 'OK'}
 if(action==='close'){t.closed++;return 'OK'}
 if(action==='awake'){t.screen=c==='1';return 'OK'}
 if(action==='block')return window.fixtureBlock(+c);
 if(action==='theme'||action==='settings')return 'OK';
 if(action==='exportAudit'||action==='exportCsv'){t.exported=c;return 'OK'}
 if(action!=='exchange')throw Error('unknown action '+action);
 if(!t.allow.includes(c)){t.blocked.push(c);throw Error('unexpected command '+c)}
 if(t.active)throw Error('Concurrent exchange');
 t.active++;t.sent.push(c);
 await new Promise(r=>setTimeout(r,1));
 t.active--;
 if(c.startsWith('ATSH'))t.tx=c.slice(4);
 if(c.startsWith('AT'))return c==='ATDPN'?'A6':c==='ATZ'?'ELM327 1.5':'OK';
 const text=s=>[...s].map(ch=>hex(ch.charCodeAt(0))).join('');
 const packet=(rx,h)=>{
  if(h.length<=14)return rx+' '+hex(h.length/2)+h;
  let result=rx+' 1'+(h.length/2).toString(16).padStart(3,'0')+h.slice(0,12);
  for(let i=12,j=1;i<h.length;i+=14,j++)result+='\r'+rx+' '+hex(32+j%16)+h.slice(i,i+14);
  return result.toUpperCase();
 };
 const vin=text('VF1MA000001234567');
 if(t.tx==='745'){
  if(c==='2180')return packet('765','6180'+'00'.repeat(5)+'10'+text('021')+'00'.repeat(5)+'00020000');
  if(c==='2181')return packet('765','6181'+(t.bad?text('VF1MA000001234568'):vin));
  if(c==='22FD05')return packet(t.foreign?'76D':'765','62FD05A0');
  if(c==='22FD02')return packet('765','62FD0201');
  return 'NO DATA';
 }
 if(t.tx!=='7E0')return 'NO DATA';
 const response={'0902':'490201'+vin,'22F190':'62F190'+vin,'22F1A0':'62F1A0C1','22F18A':'62F18A'+text('CONTINENTAL_ENGINE_SYSTEM'),'22F194':'62F194'+text('0B00'),'22F195':'62F195'+text('2060'),'0100':'4100BE3EA813','010C':'410C0C80','0105':'41057C','222005':'622005058C','010B':'410B64','0133':'413364','010D':'410D00','0104':'410430'};
 return response[c]?packet('7E8',response[c]):'NO DATA';
}}}};
