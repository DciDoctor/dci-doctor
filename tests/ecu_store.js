'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const api=vm.runInNewContext(['obd','modules','ecuStore'].map(f=>fs.readFileSync('assets/'+f+'.js','utf8')).join('\n')+'\n;({createEcuStore,ecuSource,routedPackets})');
let now=0;
const e=api.createEcuStore(()=>now);
const can='CAN:7E8',other='CAN:765',id='222222',scope='live';
const row={id,scope,value:0,source_ecu_id:can,stale_ms:1000,valid:true,is_active:true,supported:true};
const add=(a={})=>e.ingest({...row,...a});
const get=(src=can)=>e.get(src,scope,id);
e.ingestList([row,{...row,source_ecu_id:other,value:22},{...row,source_ecu_id:'KWP2000:26',value:33}]);
assert.equal(get().value,0);assert.equal(get(other).value,22);assert.equal(get('KWP2000:26').value,33);
assert.equal(e.active(can,scope).length,1);
assert.equal(e.active(other,scope).length,1);
for(const source_ecu_id of [undefined,null,'','CAN:FFF','7E8','CAN:7E8:765','MOCK:7E8','CAN:26']){
 assert.equal(add({source_ecu_id,value:777}),null);assert.equal(get().value,0);
}
for(const bad of [{valid:false},{supported:false},{supported:null},{timeout:true},{stale:true},{error:'NRC31'},{stale_ms:0},
 {is_active:false},{is_active:1},{is_active:'true'},{is_active:undefined},
 ...[null,undefined,NaN,Infinity,-Infinity,'24',false,{}].map(value=>({value})),
 ...['N/A',' n.a. ','NA','—','UNSUPPORTED','timeout','Not available','null','NaN','Μη διαθέσιμο'].map(value=>({value,enum:true}))]){
 add(bad);assert.equal(get(),null);assert.equal(e.active(can,scope).length,0);
 assert.equal(get(other).value,22);add();assert.equal(get().value,0);
}
add({value:'OFF',enum:true});assert.equal(get().value,'OFF');
now=1001;assert.equal(get(),null);assert.equal(e.active(other,scope).length,0);
add({value:40});add({value:44,at:400});assert.equal(get().value,40);
e.packet(other,id,'62222200');assert.equal(e.lastPacket(can,id),undefined);
assert.equal(e.lastPacket(other,id).source_ecu_id,other);
e.pause();assert.equal(get(),null);assert.equal(e.lastPacket(other,id),undefined);
const p=(raw,rx='7E8',cmd='010C')=>api.routedPackets(raw,cmd,rx);
assert.equal(p('7E9 04 41 0C 00 FF\r7E8 04 41 0C 00 00').get('7E8'),'410C0000');
assert.equal(p('7E9 04 41 0C 00 FF').get('7E8'),undefined);
assert.equal(p('410C0100').size,0);
assert.equal(p('7E8 04 41 0C 00 FF\r7E8 04 41 0C 00 00').get('7E8'),'!FRAME');
assert.equal(p('7E8 04 41 0D 00 FF').get('7E8'),'!FRAME');
assert.equal(p('7E8 04 41 0C 00').size,0);
assert.equal(p('18DAF110 04 41 0C 00 FF','18DAF110').get('18DAF110'),'410C00FF');
assert.equal(p('84 F1 7A 41 0C 00 FF','7A').get('7A'),'410C00FF');
assert.equal(p('84 F1 7A 41 0C 00 FF 00','7A').size,0);
assert.equal(p('48 6B 10 41 0C 00 00 10','10').get('10'),'410C0000');
console.log('ECU registry OK. Mixed lists, same ID in three sources, strict booleans, valid zero / enum, missing values, stale expiry, old timestamps, pause, CAN11/29, KWP and ISO headers.');
