
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=['obd','ddt','signalcodec','alertProfiles','alertRules','alerts'].map(x=>fs.readFileSync('assets/'+x+'.js','utf8')).join('\n');
const api=vm.runInThisContext(src+'\n;({makeAlertRules,makeBuzzer,readAlertField,alertProfiles,alertFields,ddtUnits,accepted})');
const profile=api.alertProfiles[api.ddtUnits[50].label];
assert(profile);
const java=fs.readFileSync('src/gr/k9k/diagnostics/Commands.java','utf8').split('Arrays.asList("')[1].split('"')[0].split(' ');
for(const [label,p] of Object.entries(api.alertProfiles)){
 assert(api.ddtUnits.some(u=>u.label===label));
 for(const [cmd,id] of Object.entries(p)){
  assert.match(cmd,/^22[0-9A-F]{4}$/);
  assert(java.includes(cmd)&&api.accepted.includes(cmd));
  const f=api.alertFields[id][1],read=v=>api.readAlertField(p,cmd,v);
  for(const a of [null,[],[null],[255],[255,255],[NaN],[-1],[1,2,3],['1']])assert.equal(read(a),null);
  if(cmd==='222056'){
   assert.equal(read([0x83]),3);assert.equal(read([0x0f]),null);
  }
  if(cmd.startsWith('22211')){
   const b=f[2]===24?128:1;assert.equal(read([b]),1);assert.equal(read([b^255]),0);
  }
  if(cmd==='22FDB5')assert.equal(f[0],'Low oil pressure warning');
  if(['222004','222063','222064'].includes(cmd)){
   assert.equal(read([62,128]),100);
   assert.equal(read([43,192]),-50);
  }
 }
}
assert.equal(api.readAlertField(profile,'22FFFF',[1]),null);
const output=[];
let now=0;
const rules=api.makeAlertRules((kind,title,detail)=>output.push(kind),()=>now);
const check=(...kinds)=>{assert.deepEqual(output,kinds);output.length=0};
for(const n of [null,undefined,NaN,Infinity,-Infinity,'4',false]){
 rules.limit('x','x',n,0,1);rules.limit('x','x',-3,n,1);rules.limit('x','x',4,0,n);
 rules.flag('222114',n);
}
rules.limit('x','x',-2,10,2);
rules.limit('x','x',10,10,30);rules.limit('x','x',30,10,30);check();
rules.limit('x','x',9,10,30);check('limit');
rules.flag('222115',1);rules.flag('222114',1);rules.flag('222114',1);check('limit','limit');
for(let i=0;i<90;i++){now+=1000;rules.flag('222114',1)}
check();
rules.flag('222114',0);rules.flag('222114',0);rules.flag('222114',1);check('limit');
rules.flag('222114',0);rules.flag('222114',0);now+=59999;rules.flag('222114',1);check();
now+=1;rules.flag('222114',1);check('limit');
rules.torque(9,10,30);rules.torque(31,10,30);check();
rules.torque(31,10,30);check('limit');
now+=61000;rules.torque(23,10,30);rules.torque(24,10,30);
rules.torque(-1,0,10);rules.torque(-1,0,10);check('limit');
rules.flag('223221',1);rules.flag('223221',null);rules.flag('223221',3);check();
rules.flag('223221',2);rules.flag('222B56',1);check('limit','limit');
const step=(mode,count=30,state=0,shop=0)=>rules.regeneration({mode,count,state,shop});
step(1);step(null,null,null,0);step(2);step(3,null);step(1,31);check('start','end');
rules.breakContinuity();step(1);step(2,31);step(1,31);check('start'); // concurrent counter change is not proof
rules.breakContinuity();
step(1);step(1);step(2);step(3);step(3);check('start');
step(null,null,null,null);step(3,31);check();step(1,31);step(1,31);check('end');
step(2,31);step(1,31);step(1,31);check('start'); // idle alone is not success
step(2,31);step(3,31,80);step(1,32,80);check('start');
step(1,32);step(3,32);step(1,32,64);step(1,32,64);check('start','end');
step(3,32,64);step(1,32,64);check('start'); // old success must not be replayed
step(2,32);step(1,37);check('start'); // jumps and resets are invalid
rules.breakContinuity();step(3);step(3);check();step(1,31);check('end');
step(3,31);check('start');rules.breakContinuity();step(1,32);check();
step(2,32);now+=30000;step(1,33);check('start');
rules.breakContinuity();
for(const shop of [0,1,2,2,3,3,4,4,0])step(null,null,null,shop);check('start','end');
for(const shop of [1,2,5,4])step(null,null,null,shop);check('start');
rules.breakContinuity();
for(const [mode,shop] of [[1,0],[2,1],[3,2],[3,2],[1,3],[1,4],[1,4]])step(mode,30,0,shop);check('start','end');
console.log('Alert profile/decoder and allowlist audit OK for',Object.keys(api.alertProfiles).length,'profiles. Thresholds, cooldown, regeneration state transitions, failed/aborted and stale sessions OK.');
// A delayed permission/unlock must never resurrect a silenced alarm.
(async()=>{
 let release,enabled=true,started=0;
 const pending=new Promise(resolve=>{release=resolve});
 global.window={AudioContext:class {
  state='suspended';
  resume(){return pending.then(()=>{this.state='running'})}
  createGain(){started++;throw Error('must not schedule audio')}
 }};
 const b=api.makeBuzzer(()=>enabled);
 const job=b.play('limit');enabled=false;b.stop();enabled=true;release();await job;
 assert.equal(started,0);console.log('Delayed unlock cancellation OK.');
})().catch(err=>{console.error(err);process.exitCode=1});

