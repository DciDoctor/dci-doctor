'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
let wire='',clock=0;
const ctx=vm.createContext({performance:{now:()=>clock},reading:{vin:'V',modules:[]},epoch:10,
 native:true,demo:false,document:{hidden:false},online:true,$:()=>null,ecuReply:()=>{},bridge:async()=>wire});
vm.runInContext(['obd','greekLexicon','greek','ecuStore','signalIndex','signalcodec','vehicleSignals','signals','ecuLive'].map(x=>fs.readFileSync('assets/'+x+'.js','utf8')).join('\n'),ctx);
const api=vm.runInContext('ecuLive',ctx);
const book=(index,uid,step)=>{
 const f=['Supply','V',24,8,4,step,0,1];
 const item={id:'supply',cmd:'222005',f};
 return {index,uid,scan:ctx.reading,requests:[['222005',4,[f]]],plan:{quick:[0]},rows:[item],groups:[[item]]};
};
(async()=>{
 const uch=book(475,222,2),abs=book(468,333,3),job={epoch:10,stream:()=>true,scan:ctx.reading};
 const foreign={...uch.rows[0],source_ecu_id:'CAN:76D',id:'external'};
 uch.groups[0].push(foreign);
 api.bind(abs);
 async function read(s){
  wire='DATA|475|222|765\t0\t'+s;
  await ctx.sigBatch(job,uch,[0]);
 }
 const lookup=(src,b)=>api.store.get('CAN:'+src,'fields/'+b.index+'/'+b.uid,'supply');
 await read('765=62200502;760=62200509');
 assert.equal(lookup('765',uch).value,4);assert.equal(lookup('760',abs).value,27);
 assert.equal(lookup('765',abs),null);assert.equal(lookup('760',uch),null);
 assert.equal(api.store.definition('CAN:765','external'),undefined);
 assert.equal(api.store.definition('CAN:76D','external').id,'external');
 assert.equal(foreign.data,null);
 await read('765=!SOURCE;760=62200504');
 assert.equal(lookup('765',uch),null);assert.equal(lookup('760',abs).value,12);
 await read('765=62200500;76D=62200505');
 assert.equal(lookup('765',uch).value,0);
 assert.equal(api.store.lastPacket('CAN:76D','222005').data,'62200505');
 assert.equal(api.store.active('CAN:76D','fields/475/222').length,0);
 for(const msg of ['765=!NRC31','765=!EMPTY','765=622005FF','765=622005','765=62200601']){
  await read(msg);assert.equal(lookup('765',uch),null);
 }
 await read('765=62200508');clock+=6001;assert.equal(lookup('765',uch),null);
 await assert.rejects(read('765=62200508;765=62200507'),/FRAME/);
 await assert.rejects(read('62200509'),/FRAME/);
 wire='DATA|468|333|760\t0\t760=62200506';
 await assert.rejects(ctx.sigBatch(job,uch,[0]));
 assert.equal(lookup('760',abs),null);
 job.stream=()=>false;
 await assert.rejects(read('765=62200501'),/PAUSE/);
 console.log('Module stream OK. Same DID and local ID with separate UCH and ABS scales, mixed metadata, UPC raw-only, ignored duplicates, timeout and late callback.');
})().catch(err=>{console.error(err);process.exit(1)});

