
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const script=['obd','greekLexicon','greek','instruments','vehicleSignals'].map(x=>fs.readFileSync('assets/'+x+'.js','utf8')).join('\n');
const store={},api={demo:false,prefs:{model:'r-me3',project:'X95'},sessionVIN:'VF1BZ000001234567',meterDefs:[],accepted:[],historyList:[],
 recall:(key,other)=>store[key]||other,persist:(key,val)=>{store[key]=val;return true}};
vm.createContext(api);vm.runInContext(script,api);
const A=api.vehicleMeterKey(),vin=api.sessionVIN;
store[A]={base:['010C','010D']};
api.historyList.push({vin,ts:1,project:'X95',model:'r-me3',vinPlan:{version:3,pack:'K9KP0001-93292647-11b1209e',routes:{484:{uid:4014,cmds:['222442']}}}});
const earlier=()=>api.previousVinPlan({...api.prefs,ts:3,vin:api.sessionVIN});
assert.equal(earlier()[484].uid,4014);
api.sessionVIN='VF1BZ000001234568';
assert.notEqual(A,api.vehicleMeterKey());
assert.equal(api.savedGaugeSettings().base,undefined);
assert.equal(earlier()[484],undefined);
store[api.vehicleMeterKey()]={base:['0105']};
api.sessionVIN=vin;
assert.deepEqual(api.savedGaugeSettings().base,['010C','010D']);
api.demo=true;assert.equal(api.savedGaugeSettings().base,undefined);
api.demo=false;api.prefs.project='X91';assert.equal(api.savedGaugeSettings().base,undefined);
assert.equal(earlier()[484],undefined);
console.log('VIN profile isolation OK: separate settings and read plans for two X95 VINs, a different project and demo.');

