'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const read=f=>fs.readFileSync(f,'utf8');
const ctx=vm.createContext({});
vm.runInContext(['obd','ecuStore','identify','auditCore'].map(s=>read('assets/'+s+'.js')).join('\n'),ctx);
const core=vm.runInContext('auditCore',ctx);
const load=name=>JSON.parse(read('data/audit/'+name+'.json'));
const demo=load('demo');
async function audit(mode,scenario='healthy',delay=8,modify=()=>{},project='mock'){
 let time=0;
 const p=load(project),table={...demo[mode+'-'+scenario]};
 const io={demo:p.mock,vin:'VF1BZ000001234567',now:()=>time,guard(){},update(){},onReply(){},
  wait:async ms=>time+=ms,exchange:async key=>{time+=delay;return table[key]||'NO DATA'}};
 modify(table,io,p);
 return core.run(p,{mode,cold:mode==='KOEO',straight:mode==='ROAD_LOAD',steady:mode!=='KOEO'},io);
}
(async()=>{
 for(const mode of ['KOEO','IDLE','ROAD_LOAD']){
  const r=await audit(mode);
  assert.equal(r.status,'PASS',JSON.stringify(r.checks.filter(c=>c.status!=='PASS')));
  assert.equal(Object.values(r.modules).reduce((a,b)=>a+b.measured,0),75);
  assert.equal(r.trace.filter(t=>t.module==='srs').map(t=>t.request).join(','),'1902FF');
  assert.equal(r.trace[0].tx,'7DF');
  assert.equal(r.responders.length,2);
  assert.ok(!JSON.stringify(r).includes('564631425A'));
  for(const t of r.timing)assert.ok(t.mean_ms>=t.target_ms&&t.max_ms<=(t.group==='fast'?250:2000));
  const f=await audit(mode,'faults');
  assert.equal(f.status,'FAIL');
  assert.equal(f.modules.ecm.dtcs[0].frozen_values.length,2);
  assert.equal(f.modules.srs.dtcs[0].code,'B0001-1B');
  assert.equal(f.modules.abs.sensors['abs.fr'].status,'FAIL');
  assert.equal(f.modules.bms.sensors['bms.temp'].status,'FAIL');
  assert.ok(f.checks.some(c=>c.label.startsWith('MAP'))===(mode==='KOEO'));
  console.log(mode,r.timing.length,'groups',f.status,'with simulated faults');
 }
 const partial=await audit('IDLE','partial');
 assert.equal(partial.status,'WARN');
 assert.equal(partial.modules.uch.status,'UNSUPPORTED');
 const stale=await audit('IDLE','healthy',120);
 assert.ok(stale.partial&&Object.values(stale.modules.ecm.sensors).some(x=>x.value===null&&x.note.includes('Παλιά')));
 const conflict=await audit('KOEO','healthy',8,a=>a['740/2181']=a['740/2181'].replace('37','38'));
 assert.equal(conflict.modules.abs.status,'UNSUPPORTED');
 assert.ok(!conflict.trace.some(t=>t.tx==='740'&&t.request==='220200'));
 const bad=await audit('KOEO','faults',8,a=>a['7E0/22240B']=a['7E0/22240B'].replace('7E8','7E9'));
 assert.equal(bad.modules.ecm.sensors['ecm.map'].status,'UNSUPPORTED');
 assert.equal(bad.modules.ecm.status,'FAIL');
 assert.strictEqual(bad.modules.ecm.sensors['ecm.map'].is_active,false);
 const mixed=await audit('KOEO','healthy',8,a=>a['7E0/22240B']+='\r7E9 05 62 24 0B FF FF');
 assert.strictEqual(mixed.modules.ecm.sensors['ecm.map'].source_ecu_id,'CAN:7E8');
 assert.strictEqual(mixed.modules.ecm.sensors['ecm.map'].is_active,true);
 assert.equal(mixed.modules.ecm.sensors['ecm.map'].status,'PASS');
 const rpt=await audit('KOEO','healthy',8,(a,io)=>{
  const original=io.exchange;let n=0;
  io.exchange=async id=>id==='7E0/222002'&&++n===3?'7E8 056220020C80':original(id);
 });
 assert.ok(!rpt.mode_confirmed);
 assert.ok(rpt.checks.every(c=>c.status==='UNSUPPORTED'));
 const x=await audit('IDLE','healthy',8,()=>{},'x95');
 assert.equal(x.modules.ecm.sensors['ecm.rpm'].value,815);
 for(const m of Object.values(x.modules))for(const s of Object.values(m.sensors)){
  if(s.source_ecu_id)assert.equal(s.source_ecu_id,m.source_ecu_id);
  if(s.is_active)assert.ok(Number.isFinite(s.value));
 }
 assert.equal(x.modules.abs.sensors['abs.fl'].value,0);
 assert.ok(!x.trace.some(t=>t.tx==='76A'));
 assert.equal(core.code([129,35]),'B0123');
 assert.throws(()=>core.trouble([255,1,1]));
 console.log('Sensor checks OK. Matched SID305 and ABS, correct mode gating, stale values, DTC, snapshot, SRS and VIN isolation.');
})().catch(err=>{console.error(err);process.exit(1)});
