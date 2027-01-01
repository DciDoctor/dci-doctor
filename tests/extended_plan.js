'use strict';
// Rehydrate across native 16-command page boundaries, with no ranking or discovery.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const api={demo:false,online:true,epoch:1,document:{hidden:false},reading:{},native:true,sessionVIN:'VF1BZ000001234567'};
vm.createContext(api);
vm.runInContext(['obd','signalIndex','vehicleSignals','signals'].map(x=>fs.readFileSync('assets/'+x+'.js','utf8')).join('\n'),api);
(async()=>{
 const sample=vm.runInContext('signalDemo[4014]',api);
 assert.ok(sample[1].length>256);
 const list=sample[1].filter(r=>r[2].some(f=>!api.eventField(f[0]))).slice(0,257).map(r=>r[0]).reverse(),calls=[];
 const job={epoch:1,scan:api.reading};api.job=job;vm.runInContext('sigRun=job',api);
 api.bridge=async(action,str)=>{
  assert.equal(action,'signalSelection');const [id,codes,pos]=str.split('|');
  assert.equal(id,'4014');const keys=codes.split(',');assert.ok(keys.length<=16);
  if(pos==='0')calls.push(keys.length);
  const items=keys.map(c=>{const n=sample[1].findIndex(x=>x[0]===c);return [n,sample[1][n]]});
  return JSON.stringify([sample[0],items]).slice(+pos,+pos+60000);
 };
 const b=await api.savedSignalBook(job,484,{uid:4014,cmds:list});
 assert.equal(calls.length,17);
 assert.equal(JSON.stringify(b.plan.quick.map(n=>b.requests[n][0])),JSON.stringify(list));
 assert.equal(b.plan.quick.length,257);assert.equal(new Set(b.plan.quick).size,257);
 api.bridge=async()=>JSON.stringify([sample[0],[[0,sample[1][1]]]]);
 await assert.rejects(api.savedSignalBook(job,484,{uid:4014,cmds:[sample[1][0][0]]}),/CATALOG/);
 console.log('Long VIN plan: recovered 257 reversed packet definitions in 17 groups with no rediscovery, rejected mismatched selection.');
})().catch(err=>{console.error(err);process.exitCode=1});

