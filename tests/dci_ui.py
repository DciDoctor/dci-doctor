"""Virtual ELM. These are synthetic data frames for catalogued identities, not road tests."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,gzip,struct
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
 errors=[]
 page=b.new_page(viewport={'width':390,'height':822},locale='el-GR')
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.add_init_script(path=str(root/'tests/bridge.js'))
 page.goto((root/'build/K9K-Obd2-Doctor.html').as_uri())
 with (root/'signals/parameters.pack').open('rb') as pack:
  pack.seek(8+8*4801)
  pos,length=struct.unpack('>II',pack.read(8))
  pack.seek(pos)
  book_json=gzip.decompress(pack.read(length)).decode().splitlines()[1]
 print(page.evaluate(r"""async epsBook=>{
 const check=(v,m)=>{if(!v)throw Error(m)};
 check(document.title==='Dci Doctor','brand');
 const text=s=>[...s].map(c=>hex(c.charCodeAt(0))).join('');
 const vin='VF1MA000001234567',sid='193:CONTINENTAL_ENGINE_SYSTEM:0B00:2060';
 const reader=(rx,data)=>{
  if(data.length<=14)return rx+' '+hex(data.length/2)+data;
  let out=rx+' 1'+(data.length/2).toString(16).padStart(3,'0')+data.slice(0,12);
  for(let n=12,j=1;n<data.length;n+=14,j++)out+='\r'+rx+' '+hex(32+j%16)+data.slice(n,n+14);
  return out.toUpperCase();
 };
 const uds=id=>{
  const [dia,sup,sw,rev]=id.split(':');
  return {'22F1A0':'62F1A0'+hex(+dia),'22F18A':'62F18A'+text(sup),'22F194':'62F194'+text(sw),'22F195':'62F195'+text(rev)};
 };
 const packets={...uds(sid),'0902':'490201'+text(vin),'22F190':'62F190'+text(vin)};
 const old=K9K.request.bind(K9K);
 K9K.request=(i,act,data)=>{
  if(act==='send'&&packets[data])return setTimeout(()=>receive(i,true,reader('7E8',packets[data])),1);
  old(i,act,data);
 };
 await startSession('simulator',false);
 check(reading?.vin===vin&&reading.model==='r-ma3'&&reading.project==='X62'&&reading.autoInfo.family==='SID321'&&matchedEngineIndex(reading)===206,'X62 auto: '+JSON.stringify([reading?.vin,reading?.project,reading?.autoInfo,matchedEngineIndex(reading)]));
 pause();
 const a=reading.autoInfo;
 fleet.clear();
 for(const cmd of ['010C','010B','0133']){
  fleet.noteMissing(cmd);
  check(gaugeDef(cmd).c===cmd,'premature OEM change');
  fleet.noteMissing(cmd);
 }
 check(gaugeDef('010C').c==='222002'&&meterNumber('010C',[12,128])===800,'OEM RPM');
 check(meterNumber('010B',[5,221])===150.1&&meterNumber('0133',[3,232])===100,'OEM MAP and atmospheric pressure in kPa');
 cluster.start();
 check([...cluster.requests(measureGroups())].some(([cmd])=>cmd==='222002'),'OEM HUD request');
 cluster.receiveValue('222002',[12,128]);cluster.receiveValue('22240B',[5,220]);cluster.receiveValue('222009',[3,232]);
 check(cluster.readings().rpm===800&&cluster.readings().boost===0.5,'Master SID321 dials');
 fleet.noteMissing('222002');
 check(gaugeDef('010C').c==='010C','failed OEM recovery');
 cluster.clear();fleet.clear();
 check(profileForVIN(vin,{...a,fingerprint:sid.slice(0,-1)+'1'},[]).conflict,'changed engine at same VIN');
 check(profileForVIN('VF1BZ000001234567',a,[]).conflict,'cross-model');
 check(!profileForVIN('VF1MA000001234568',{via:'unknown',fingerprint:'x',transport:'CAN'},[]),'unknown cannot choose a project');
 check(profileForVIN(vin,a,[{vin,model:'r-me3',project:'X95',vinVerified:true}]).conflict,'wrong history');
 check(matchedEngineIndex({...reading,project:'X95'})===-1,'X95 and X62');
 check(matchedEngineIndex({...reading,autoInfo:{...a,address:'15'}})===-1,'wrong address');
 const t=identifyEngine([129,'037','1710','4000'],'CAN','UDS','','');
 check(profileForVIN('VF11FL00001234567',t,[])?.project==='X82'&&t.family==='EDC17C42','Trafic');
 const moduleWire=(rx,v,id)=>['READ',...Object.entries({'22F190':'62F190'+text(v),...uds(id)}).flatMap(([c,d])=>[c,reader(rx,d)])].join('\t');
 const v2='VF11FL00001234567',finger='140:ROBERT BOSCH GMBH, VAT ID NO DE811128135, SUPPLIER NO 037:7C00:6000';
 testStore.wires['18DA15F1/18DAF115/DU/X82']=moduleWire('18DAF115',v2,finger);
 const v={vin:v2,autoInfo:{}};
 await secondaryEngine(v,epoch);
 check(v.autoInfo.family==='MD1CS016'&&v.autoInfo.address==='15'&&profileForVIN(v2,v.autoInfo,[])?.project==='X82','29 bit MD1 '+JSON.stringify(v.autoInfo));
 const bad={vin:v2.slice(0,-1)+'8',autoInfo:{}};
 await secondaryEngine(bad,epoch);
 check(bad.vinConflict&&!bad.autoInfo.fingerprint,'29 bit wrong VIN');
 testStore.wires['743/763/DU/X62PH2']=moduleWire('763',vin,'4:CONTINENTAL_0:V06:V0070');
 check((await confirmGeneration({model:'r-ma3',project:'X62',via:'type'},reading,epoch)).project==='X62PH2','phase');
 const f=Object.values(auditProfiles).filter(p=>!p.mock);
 let count=0;
 for(const p of f)for(const [role,m] of Object.entries(p.modules)){
  const set=new Set();
  for(const v of m.variants||[]){
   for(const id of v.ids){check(!set.has(id),'collision '+id);set.add(id)}
   if(v.readOnly)for(const [name,field] of Object.entries(v.signals)){
    check(name.startsWith(role+'.')||role==='upc'&&name.startsWith('bms.'),'mixed field');
    check(/^(?:21[0-9A-F]{2}|22[0-9A-F]{4})$/.test(field.cmd),'unsafe command');count++;
   }
  }
 }
 check(count>5000&&f.length===83,'project count');
 const legacy=(diag,s,soft,rev)=>'6180'+'00'.repeat(5)+hex(diag)+text(s)+'00'.repeat(5)+soft+rev;
 const table={};
 for(const [cmd,data] of Object.entries(packets))table['7E0/'+cmd]=reader('7E8',data);
 table['745/2180']=reader('765',legacy(16,'021','0002','0000'));
 table['74D/2180']=reader('76D',legacy(36,'414','C140','1162'));
 table['745/22FD05']=reader('765','62FD05A0');
 table['745/22FD06']=reader('765','62FD0641');
 table['745/22FD02']=reader('765','62FD0201');
 table['74D/2123']=reader('76D','61230000006E055000000000');
 table['74D/2207D3']=reader('76D','6207D3E0');
 table['7E0/222002']=reader('7E8','6220020C80');
 table['7E0/222003']=reader('7E8','6220030000');
 table['7E0/222005']=reader('7E8','6220050578');
 const audit=async(observed=[])=>{
  let time=0;
  const io={demo:false,observed,vin,engine:sid,now:()=>time,guard(){},update(){},onReply(){},wait:async ms=>time+=ms,
   exchange:async k=>{time+=2;return table[k]||'NO DATA'}};
  return auditCore.run(auditProfiles.X62,{mode:'IDLE',steady:true},io,6000);
 };
 const report=await audit();
 const {uch,upc,ecm}=report.modules;
 check(uch.identified&&upc.identified&&ecm.identified,'matched UCH UPC ECM '+JSON.stringify([uch.note,upc.note,ecm.note]));
 const get=(mod,k)=>mod.sensors[k]?.value;
 check(get(uch,'uch.voltage')===12.48&&get(uch,'uch.ambient')===25&&get(uch,'uch.door_fl')===1&&get(uch,'uch.door_fr')===0,'cabin states');
 check(get(upc,'bms.temp')===25&&get(upc,'bms.voltage')===12.8&&get(upc,'upc.voltage')===14,'BMS '+JSON.stringify([get(upc,'bms.temp'),get(upc,'bms.voltage'),get(upc,'upc.voltage')]));
 check(get(ecm,'ecm.voltage')===14&&ecm.sensors['ecm.voltage'].source_ecu_id==='CAN:7E8','ECM volts');
 check(upc.sensors['bms.temp'].source_ecu_id==='CAN:76D'&&!uch.sensors['bms.temp'],'BMS routing');
 check(!report.trace.some(t=>t.stage==='dtc'||t.stage==='freeze'),'extra DTC');
 table['745/22FD05']=reader('76D','62FD05A0');
 table['74D/2123']=reader('76D','61230000006E255000000000');
 const mixed=await audit();
 check(get(mixed.modules.uch,'uch.voltage')===null&&get(mixed.modules.upc,'bms.temp')===null,'foreign CAN / invalid battery bit');
 check(get(mixed.modules.upc,'bms.voltage')===12.8,'valid adjacent reading');
 check(!(await audit([{tx:'745',rx:'765',protocol:'CAN',address:'26',readIdentity:'CAN:26:16:021:0003:0000'}])).modules.uch.identified,'changed module');
 const route=signalRoutes.findIndex(x=>x[0]==='X62'&&x[3]==='26');
 const book={scan:reading,index:route,source_ecu_id:'CAN:765',groups:[[{id:'abc',f:['BAT_VOLTAGE','V',24,8,4,0.078,0,1,null],cmd:'22FD05',source_ecu_id:'CAN:76D',time:Date.now(),data:{v:12.48,unit:'V'}}]]};
 const entry={route,project:'X62',address:'26',source_ecu_id:'CAN:765',values:[]};
 dciNetwork.snapshot(book,[0],entry);check(!entry.values.length,'foreign value propagated');
 book.groups[0][0].source_ecu_id='CAN:765';
 dciNetwork.snapshot(book,[0],entry);check(entry.values.length===1&&entry.values[0].status==='PASS','physical measurement');
 // Verify a real EPS catalog entry without using the 11-bit X95 role table.
 const routeEPS=signalRoutes.findIndex(x=>x[0]==='X62'&&x[3]==='04');
 check(routeEPS===1138,'EPS route');
 while(liveWorker||sigRun)await sleep(20);
 reading.modules=[];
 testStore.wires['742/762/DU/X62']=moduleWire('762',vin,'4:TRW AUTOMOTIVE GMBH D-45881 GELSENKIRCHEN:41517201:EPHSRBB01A01');
 let foreign=false;
 const prior=K9K.request.bind(K9K),epsRows=JSON.parse(epsBook)[1];
 K9K.request=(i,action,data)=>{
  let answer;
  if(action==='signals'&&data.startsWith('1138|')){
   const [idx,car,known,uid,list]=data.split('|');
   if(car!==vin||known!=='1')throw Error('wrong EPS session');
   if(uid==='-1')answer='OK|4801|'+epsBook.length;
   else{
    const rows=list.split(',').flatMap(n=>[n,(foreign?'765':'762')+'='+(epsRows[n][0]==='220116'?'62011621':'!EMPTY')]);
    answer='DATA|1138|4801|762\t'+rows.join('\t');
   }
  }else if(action==='signalBook'&&data==='4801|0')answer=epsBook;
  else return prior(i,action,data);
  setTimeout(()=>receive(i,true,answer),1);
 };
 const net=async()=>{
  const io={demo:false,guard(){},update(){}};
  const out={modules:{},status:'UNSUPPORTED'};
  await dciNetwork.run({epoch,scan:reading},io,out);
  return out.network_modules.find(m=>m.route===routeEPS);
 };
 const eps=await net();
 check(eps.values.some(v=>v.source_ecu_id==='CAN:762'&&v.request==='220116'&&v.value===33),'network EPS '+JSON.stringify(eps).slice(0,320));
 foreign=true;
 const missing=await net();
 check(!missing.values.length,'EPS cross-module / stale');
 return 'Native bridge EPS route 1138 verified with genuine field layout and a simulated response from the wrong CAN address. Simulated Master III SID321 and Trafic III EDC17C42, MD1CS016 29-bit, X62PH2 confirmation, conflicts and '+count+' audit field bindings in '+f.length+' projects checked. X62 BCM doors, supply, ambient, actual UPC battery voltage, battery validity bits, ECM and cross-source rejection OK.';
 }""",book_json))
 assert not errors,errors
 b.close()
