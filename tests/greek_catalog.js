'use strict';
// Run separately from the short UI checks. Save the original, display
// translation and match method outside of the APK for terminology review.
const fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const {liveSensorField,greek,meterDefs}=vm.runInNewContext(
 ['meters','signalIndex','vehicleSignals','greekLexicon','greek'].map(n=>fs.readFileSync('assets/'+n+'.js','utf8')).join('\n')+
 '\n;({liveSensorField,greek,meterDefs})');
const data=fs.readFileSync('signals/parameters.pack');
assert.equal(data.subarray(0,8).toString(),'K9KP0001');
const labels=new Set(),states=new Set();
for(let i=0;i<10000;i++){
 const offset=8+i*8,start=data.readUInt32BE(offset),len=data.readUInt32BE(offset+4);
 if(!len)continue;
 assert.ok(start>=160008&&len<=4000000&&start+len<=data.length);
 const line=zlib.gunzipSync(data.subarray(start,start+len)).toString().split('\n')[1];
 const [,requests]=JSON.parse(line);
 for(const [,,fields] of requests)for(const f of fields){
  if(!liveSensorField({f}))continue;
  labels.add(f[0]);
  if(f[8])for(const x of Object.values(f[8]))states.add(String(x));
 }
}
fs.mkdirSync('build',{recursive:true});
function report(name,set,isState){
 const rows=[],counts={phrase:0,glossary:0,original:0};
 for(const raw of set){
  const shown=isState?greek.state(raw):greek.label(raw);
  assert.equal(typeof shown,'string');
  if(raw.trim())assert.ok(shown.trim().length);
  assert.equal(isState?greek.state(shown):greek.label(shown),shown);
  const method=raw===shown?'original':!isState&&greek.template(raw)?'phrase':'glossary';
  counts[method]++;
  rows.push(JSON.stringify({raw,shown,method}));
 }
 fs.writeFileSync('build/greek-'+name+'.jsonl',rows.join('\n')+'\n');
 console.log('Offline terminology review',name,set.size,JSON.stringify(counts));
}
report('meters',new Set(meterDefs.map(r=>r[1])),false);
report('modules',labels,false);
report('states',states,true);
