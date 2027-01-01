'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({});
const contracts=['obd','meters','greekLexicon','greek','english','language','signals'].map(x=>fs.readFileSync('assets/'+x+'.js','utf8')).join('\n');
const {greek:g,meterDefs:defs,sensors,greekTemplates:phrases}=vm.runInContext(contracts+'\n;({greek,meterDefs,sensors,greekTemplates})',context);
const before=JSON.stringify(defs);
const el=s=>/[Α-ωΆ-Ώ]/.test(s);
const greekLabel=s=>{const t=g.label(s);assert.ok(el(t)&&!t.includes('undefined')&&!t.includes('#'),s+' -> '+t);assert.equal(g.label(t),t)};
for(const def of Object.values(sensors))greekLabel(def.label);
for(const [k,v] of Object.entries(phrases)){
 assert.equal(k.split('#').length,v.split('#').length,k);assert.ok(el(v),k);
}
const all=new Set(defs.map(x=>x[1])),sid=new Set(defs.filter(x=>x[10].includes(50)).map(x=>x[1]));
assert.equal(sid.size,573);
for(const name of all)greekLabel(name);
for(const name of sid){
 assert.equal(g.label(name),g.template(name),name);
 assert.deepEqual(g.label(name).match(/\d+/g),name.match(/\d+/g),name);
}
assert.equal(JSON.stringify(defs),before);
for(const [raw,expected] of [
 ['Boost pressure','Πίεση υπερπλήρωσης'],['Boost pressure setpoint','Στόχος πίεσης υπερπλήρωσης'],
 ['Rail pressure','Πίεση ράγας καυσίμου'],['Rail pressure sensor voltage','Τάση αισθητήρα πίεσης ράγας καυσίμου'],
 ['Rail pressure setpoint','Στόχος πίεσης ράγας καυσίμου'],['Accelerator pedal voltage - track 2','Τάση πεντάλ γκαζιού · κανάλι 2'],
 ['BatteryVoltage','Τάση μπαταρίας'],['Vitesse roue arrière droite','Ταχύτητα πίσω δεξιού τροχού'],
 ['Front left wheel speed','Ταχύτητα εμπρός αριστερού τροχού'],['Vitesse roue avant gauche','Ταχύτητα εμπρός αριστερού τροχού'],
 ['DRIVER_DOOR_LOCKED_S','Κλείδωμα πόρτας οδηγού'],['Tension Batterie','Τάση μπαταρίας'],['Pression de freinage','Πίεση πέδησης']
])assert.equal(g.label(raw),expected,raw);
for(const [raw,expected] of [['ON','Ενεργό'],['OFF','Ανενεργό'],['Not pressed','Δεν έχει πατηθεί'],['Pressed','Πατημένο'],['FALSE','Όχι'],['true','Ναι'],['Unavailable','Μη διαθέσιμο'],['not active','Ανενεργό'],['Locked','Κλειδωμένο'],['Unlocked','Ξεκλείδωτο']])assert.equal(g.state(raw),expected,raw);
for(const s of ['0x00F2','7E8','ECU','_','X','01','-2,500','0.005','-5 °C','DDT_X93','14,08 V','Ήδη στα ελληνικά','2208FF',0,null,undefined])assert.equal(g.state(s),s);
const matched=[...all].filter(s=>g.template(s)).length;
console.log(matched+' complete phrase matches and '+(all.size-matched)+' composed labels.');
console.log(all.size+' unique meter labels checked for Greek text ('+defs.length+' definitions), '+sid.size+' exact SID305 labels. Direction, setpoints, raw data integrity and opposite states OK.');
const old={time:1,sim:false,data:[[1000,'D222801_0','Rail pressure',351.5,'bar']]};
const saved=JSON.stringify(old);
const stored={signalLog:{475:{items:[['2151','DRIVER_DOOR_LOCKED_S','ON','',1],['222801','Rail pressure','351,5','bar',2]],good:2,time:1,title:'UCH'}}};
let csv='';
Object.assign(context,{native:true,shortDate:String,plotTime:String,stored,old,bridge:async(action,text)=>{
 assert.equal(action,'exportCsv');csv=text;return '';
}});
vm.runInContext(fs.readFileSync('assets/telemetry.js','utf8')+'\nrecordings=()=>[old]; exportLog(0);',context);
assert.ok(csv.includes('"D222801_0","Πίεση ράγας καυσίμου","351.5","bar"'));
assert.equal(JSON.stringify(old),saved);
const report=vm.runInContext('signalReport(stored)[0]',context);
assert.ok(report.includes('Κλείδωμα πόρτας οδηγού · Ενεργό'));
assert.ok(report.includes('Πίεση ράγας καυσίμου · 351,5 · bar'));
assert.equal(stored.signalLog[475].items[0][2],'ON');
console.log('Previous session exports: Greek CSV and module report, original IDs, units, decimal values and stored enums preserved.');

const translator=vm.runInContext('uiLang',context);
for(const [,title] of defs)assert.ok(!/[Ά-ώ]{2,}/.test(translator.english(g.label(title))),title);
assert.equal(translator.english(g.label('Vitesse roue avant gauche')),'Front left wheel speed');
console.log('English sensor coverage checked for '+defs.length+' definitions.');
