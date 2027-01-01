'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const create=vm.runInNewContext(fs.readFileSync('assets/tripCore.js','utf8')+'\ncreateTripMeter');
const close=(v,n)=>assert.ok(Number.isFinite(v)&&Math.abs(v-n)<1e-7,String(v)+' != '+n);
const cfg={capacity:60,price:1.75,reserve:5,usual:6};
let t=create();
const view=ms=>t.view(0,ms,cfg);
assert.equal(view(0).range,null);
assert.equal(view(0).km,null);
t.ingest('012F',50,0);
close(view(0).fuel,30);close(view(0).range,25*100/6);
assert.equal(view(0).avg,null);
assert.equal(t.view(0,0,{}).range,null);
for(let s=0;s<=3600;s++){
 const ms=s*1000;
 t.ingest('010D',100,ms);
 if(s%2===0)t.ingest('015E',5,ms);
 if(s%10===0)t.ingest('012F',50,ms);
}
const r=view(3600000);
for(const [k,v] of Object.entries({km:100,litres:5,avg:5,instant:5,range:500,cost:8.75,per100:8.75,mean:100,peak:100,moving:3600000,stopped:0,coverage:1}))close(r[k],v);
assert(r.useMeasured);
const restored=create(t.saved());
assert.equal(restored.view(0,0,cfg).km,null);
close(restored.view(1,0,cfg).km,100);
assert.equal(restored.view(1,0,cfg).range,null);
t.reset(0,3600500);assert.equal(view(3601000).km,null);close(t.view(1,3601000,cfg).km,100);
t.ingest('010D',100,3601000);t.ingest('015E',5,3601000);
close(view(3601000).km,50/3600);close(view(3601000).fuel,30);
close(t.view(1,3601000,cfg).km,100+100/3600);
t.reset(1,3601000);assert.equal(t.view(1,3601000,cfg).km,null);
t=create();
for(let i=0;i<=60;i++){
 t.ingest('010D',0,i*1000);t.ingest('015E',.6,i*1000);
}
const stopped=view(60000);
close(stopped.km,0);close(stopped.litres,.01);close(stopped.stoppedLitres,.01);close(stopped.stopped,60000);
assert.equal(stopped.instant,null);assert.equal(stopped.avg,null);
for(const [i,n] of [null,NaN,Infinity,-1,255,1e9,'5'].entries())assert.equal(t.ingest('015E',n,70000+i),false);
t.ingest('010D',100,70000);
t.ingest('015E',5,75000);t.ingest('010D',100,75000);
close(view(75000).litres,.01);close(view(75000).km,500/3600);
assert.equal(view(82000).rate,null);
t.ingest('012F',0,82000);close(view(82000).range,0);
assert.equal(view(113000).range,null);
t.ingest('012F',50,114000);assert.equal(t.ingest('012F',100,113000),false);
close(view(114000).fuel,30);t.clear();
assert.equal(view(114000).fuel,null);
t.ingest('010D',0,115000);close(view(115000).km,500/3600);
const p=create();
for(let i=0;i<101;i++){
 p.ingest('010D',36,i*1000);
 if(i%2===0)p.ingest('015E',i===50?null:3.6,i*1000+300);
}
const q=p.view(0,100300,cfg);
close(q.km,1);close(q.avg,10);close(q.coverage,.957);
assert.equal(p.ingest('010D',120,101000,110000),false);
assert.equal(p.view(0,110000,cfg).kph,null);
const bad=create({...p.saved(),km:-1});assert.equal(bad.view(1,0,cfg).km,null);
console.log('Trip integration, paired samples, idling, reserve, cost, stale gaps, reset and restoration OK.');
