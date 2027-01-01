"""VIN, real compiled definitions and simulated ELM replies. No road or hardware tests."""
import json, os, struct, gzip
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
def book(uid):
    with (root/'signals/parameters.pack').open('rb') as f:
        f.seek(8+8*uid)
        off,n=struct.unpack('>II',f.read(8))
        f.seek(off)
        return gzip.decompress(f.read(n)).decode().splitlines()[1]
books={str(uid):book(uid) for uid in [1850,1851,1887,1895,1897,1928,1930,1931,1919]}
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
    page=browser.new_page(viewport={'width':390,'height':822},locale='el-GR')
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.add_init_script(path=str(root/'tests/bridge.js'))
    page.goto(Path(os.environ.get('FLEET_HTML',root/'build/K9K-Obd2-Doctor.html')).resolve().as_uri())
    print(page.evaluate(r"""async books=>{
 const check=(v,m)=>{if(!v)throw Error(m)};
 const ascii=s=>[...s].map(c=>hex(c.charCodeAt(0))).join('');
 const vinOf=prefix=>prefix.padEnd(17,'0');
 const frame=(rx,data)=>{
  if(data.length<=14)return rx+' '+hex(data.length/2)+data;
  let out=rx+' 1'+(data.length/2).toString(16).padStart(3,'0')+data.slice(0,12);
  for(let n=12,j=1;n<data.length;n+=14,j++)out+='\r'+rx+' '+hex(32+j%16)+data.slice(n,n+14);
  return out.toUpperCase();
 };
 const md=s=>findCars('',s).map(m=>m.id);
 for(const q of ['R9M','r9m','1,6'])for(const id of r9mModels)check(md(q).includes(id),q+' '+id);
 for(const q of ['F9Q','f9q','1.9'])for(const id of f9qModels)check(md(q).includes(id),q+' '+id);
 check(!md('R9M').includes('r-cl4')&&!md('F9Q').includes('r-kad'),'motor leak');
 check(md('R9M Megane 3').includes('r-me3')&&md('F9Q Scenic 2').includes('r-sc2'),'combined query');
 const uid=1919,id='3:ROBERT BOSCH GMBH, VAT ID NO DE811128135, SUPPLIER NO 037:170C:2400';
 const engine={transport:'CAN',via:'family',family:'EDC17C84',fingerprint:id};
 for(const [prefix,key] of Object.entries({RFE:'HFE',RFB:'XFB',RFF:'XFF',RFD:'XFD',RFA:'XFA',RFC:'XFC',RZG:'XZG','1FL':'X82',BZ:'X95'})){
  const vin=vinOf('VF1'+prefix),pair=profileForVIN(vin,engine,[]);
  check(pair?.project===key,key+' '+JSON.stringify(pair));
  const route=fleet.resolve({...pair,autoInfo:engine,vin});
  check(route?.uid===uid,key+' uid');
  const mod=auditProfiles[key].modules,defs=mod.ecm.variants.find(v=>v.ids.includes(id))?.signals;
  for(const k of ['rpm','rail','rail_target','egr_target','throttle_target','maf','dpf','coolant','baro','map','voltage'])
   check(defs?.['ecm.'+k],key+' missing '+k);
  for(const role of ['abs','uch','upc','hvac'])check(mod[role]?.variants.length,key+' missing '+role);
 }
 check(reportsR9M('62F80A01'+ascii('R9M 409'.padEnd(20,' '))),'engine name');
 for(const name of ['K9K','R9M / K9K','R9M??','R9N','XXR9M'])check(!reportsR9M('62F80A01'+ascii(name.padEnd(20,' '))),name);
 demo=false;online=true;canMode=true;physical=true;proto='6';tab=8;
 let target,route,reply,req,mode='IDLE',bad='',reads=0,now=0;
 const set=(car)=>{
  sessionVIN=car.vin;prefs=autoProfile(car);
  openReadSession({...car,vinSources:{'0902':car.vin,'22F190':car.vin}});
  route=fleet.resolve(reading);
  target=route?.uid;req=target&&JSON.parse(books[target])[1];
 };
 const old=K9K.request.bind(K9K);
 K9K.request=(ticket,act,data)=>{
  let result;
  if(act==='signalBook')result=books[target].slice(+data.split('|')[1],+data.split('|')[1]+60000);
  else if(act==='signals'){
   const [ix,v,known,u,list]=data.split('|');
   check(+ix===route.index&&v===sessionVIN,'wrong route');
   if(u==='-1')result='OK|'+target+'|'+books[target].length;
   else{
    check(+u===target,'uid');reads++;
    result='DATA|'+ix+'|'+target+'|'+route.rx+'\t'+list.split(',').flatMap(n=>{
     const [cmd,len,fields]=req[n];
     if(cmd==='22F80A')return [n,(bad==='foreign'?(route.rx.length===2?'26':'7E9'):route.rx)+'=62F80A01'+ascii((bad==='other'?'K9K':'R9M 409').padEnd(20,' '))];
     const a=new Uint8Array(len),dv=new DataView(a.buffer);a.set(bytes('61'+cmd.slice(2)));
     for(const [name,unit,bit,bits] of fields){
      const x={'Engine speed':mode==='KOEO'?0:mode==='IDLE'?800:2000,'Vehicle speed':mode==='ROAD_LOAD'?6000:0,
       'Atmospheric pressure':1000,'Rail pressure':3000,'Rail pressure setpoint':3000,'Fuel pressure':3000,
       'Battery voltage':700,'Engine coolant temperature':3530,'Temperature before turbine':5730}[name];
      if(x!=null&&bits===16)dv.setUint16(bit/8,x);
     }
     return [n,(bad==='foreign'?(route.rx.length===2?'26':'7E9'):route.rx)+'='+(bad==='short'?pack([...a]).slice(0,-2):pack([...a]))];
    }).join('\t');
   }
  }else return old(ticket,act,data);
  setTimeout(()=>receive(ticket,true,result),0);
 };
 const car={vin:vinOf('VF1RFE'),model:'r-kad',project:'HFE',autoInfo:engine};
 for(bad of ['foreign','other','']){
  set(car);check(!motorLabel(reading),'no inference by C84');
  const before=reads;
  await readMotorName(reading,epoch,()=>true);await readMotorName(reading,epoch,()=>true);
  check(reads===before+1&&!!motorLabel(reading)===!bad,'engine proof '+bad);
 }
 const clock=()=>({demo:false,vin:sessionVIN,now:()=>now,guard(){},update(){},onReply(){},wait:async ms=>now+=ms});
 const known=['1850','1851','1887','1895','1897','1928','1930','1931'];
 let covered=0;
 for(const [ix,map] of Object.entries(fleetIndex.byRoute)){
  const [project,tx,rx,addr,title,protocol]=signalRoutes[ix];
  for(const [t,u] of Object.entries(map)){
   if(!known.includes(String(u)))continue;
   const fingerprint=fleetIndex.tokens[t].slice(protocol.length+1),autoInfo={transport:protocol,via:'family',fingerprint};
   const kwp=protocol==='KWP2000';
   physical=canMode=!kwp;proto=kwp?'5':'6';
   const vin=vinOf(kwp?'VF1JK':'VF1BM').slice(0,13)+String(1000+covered);
   const pair=profileForVIN(vin,autoInfo,[]);
   check(pair?.model===(kwp?'r-es4':'r-me2'),'VIN '+u+' '+JSON.stringify(pair));
   set({vin,autoInfo,model:pair.model,project});
   check(target===u&&route.index===+ix,'exact identity '+u);
   check(kwp?!motorLabel(reading):motorLabel(reading).startsWith('F9Q'),'F9Q identity');
   check(!fleet.resolve({...reading,vin:vinOf('VF1RFE')}),'cross-model');
   covered++;
  }
 }
 for(const [vin,project,model,fingerprint,transport] of [
  ['VF1BM','X84','r-me2','68:037:0091:C000','CAN'],['VF1JK','X81','r-es4','20:037:00CB:A000','KWP2000']]){
  physical=canMode=transport==='CAN';proto=canMode?'6':'5';
  set({vin:vinOf(vin),project,model,autoInfo:{transport,via:'family',fingerprint}});
  const job={epoch,scan:reading},io=clock();
  const p=await legacyEngineAudit.profile(job,io);
  const defs=fleet.slots(p.book);
  for(const key of ['010C','010D','0105','222005','0133'])check(defs[key],transport+' '+key);
  check(canMode?!!defs['0123']:!defs['0123'],'fuel versus rail pressure');
  for(mode of ['KOEO','IDLE','ROAD_LOAD']){
   const report=await auditCore.run(p,{mode},io,1200);
   const v=k=>report.modules.ecm.sensors['ecm.'+k]?.value;
   check(report.mode_confirmed&&v('coolant')===80&&v('baro')===1000,transport+' '+mode+' '+v('coolant'));
   if(canMode)check(v('rail')===300&&v('rail_target')===300,'hPa -> bar');
  }
  for(bad of ['short','foreign']){
   const report=await auditCore.run(p,{mode:'IDLE'},io,1200);
   check(!report.mode_confirmed&&!report.modules.ecm.measured,bad+' or stale packet');
  }
  bad='';
 }
 const obd=auditCore.obdProfile(auditProfiles.X95,'7E8');
 physical=canMode=true;proto='6';
 for(const [prefix,model] of [['SJNFDNJ11U','n-qa2'],['SJNFEAJ10','n-qa1'],['JN1TCAT32U','n-xt3'],['VNVF40','n-nv3'],['ZFAFFL','f-ta']]){
  const vin=vinOf(prefix),pair=profileForVIN(vin,engine,[]);
  check(pair?.model===model&&!pair.project,'OBD vehicle '+model);
  set({...pair,vin,autoInfo:engine});
  check(!fleet.resolve(reading)&&!sigEligible(),'no Renault network on '+model);
  check(!!motorLabel(reading)===['n-qa1','n-qa2','n-xt3'].includes(model),'VIN only '+model);
 }
 const io=clock();
 let wrong=false;
 const obdData=cmd=>cmd==='0902'?'490201'+ascii(wrong?vinOf('SJNFDNJ11U'):sessionVIN):
  '41'+cmd.slice(2)+({'010C':'0C80','010D':'00','010B':'64','0133':'64','0105':'78','0123':'0BB8','0142':'36B0'}[cmd]||'FF');
 io.exchange=async key=>frame('7E8',obdData(key.split('/')[1]));
 const report=await auditCore.run(obd,{mode:'IDLE'},io,1200);
 check(report.mode_confirmed&&report.modules.ecm.sensors['ecm.rail'].value===300&&report.modules.ecm.sensors['ecm.voltage'].value===14,'OBD readings');
 check(!JSON.stringify(report).includes(ascii(sessionVIN)),'VIN exposed');
 wrong=true;
 try{await auditCore.run(obd,{mode:'IDLE'},io,1200);throw Error('wrong VIN accepted')}catch(e){check(e.message.includes('VIN κινητήρα'),'VIN rejection')}
 return {R9M:r9mModels.size,F9Q:f9qModels.size,legacyRoutes:covered,tests:'Bosch CAN, KWP2000, OBD, VIN, all modes, stale/foreign rejected'};
}""",books))
    assert not errors,errors
    browser.close()
