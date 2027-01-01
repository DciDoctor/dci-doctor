"""VIN and CAN fixtures for the bundled Android WebView. No hardware or real VIN."""
import gzip
import os
from pathlib import Path
import struct
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
def book(uid):
    with (root/'signals/parameters.pack').open('rb') as f:
        f.seek(8+8*uid)
        pos, size = struct.unpack('>II', f.read(8))
        f.seek(pos)
        return gzip.decompress(f.read(size)).decode().splitlines()[1]

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--disable-gpu'])
    page = browser.new_page(viewport={'width':390, 'height':822}, locale='el-GR')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script(path=str(root/'tests/bridge.js'))
    page.goto(Path(os.environ.get('FLEET_HTML',root/'build/K9K-Obd2-Doctor.html')).resolve().as_uri())
    print(page.evaluate(r"""async ([sidBook,absBook])=>{
 const check=(test,msg)=>{if(!test)throw Error(msg)};
 const ascii=s=>[...s].map(c=>hex(c.charCodeAt(0))).join('');
 const vin='VF1RFE00001234567',sid='129:CONTINENTAL_ENGINE_SYSTEM:00FE:2000';
 const frame=(rx,data)=>{
  if(data.length<=14)return rx+' '+hex(data.length/2)+data;
  let out=rx+' 1'+(data.length/2).toString(16).padStart(3,'0')+data.slice(0,12);
  for(let n=12,j=1;n<data.length;n+=14,j++)out+='\r'+rx+' '+hex(32+j%16)+data.slice(n,n+14);
  return out.toUpperCase();
 };
 const uds=id=>{
  const [dia,sup,sw,rev]=id.split(':');
  return {'22F1A0':'62F1A0'+hex(+dia),'22F18A':'62F18A'+ascii(sup),'22F194':'62F194'+ascii(sw),'22F195':'62F195'+ascii(rev)};
 };
 const legacy=id=>{
  const [diag,s,soft,rev]=id.split(':');
  return '6180'+'00'.repeat(5)+hex(+diag)+ascii(s)+'00'.repeat(5)+soft+rev;
 };
 const expected={VF1RFE:'r-kad',VF1JM:'r-sc2',VF1JZ:'r-sc3',VF1RFA:'r-sc4',VF1BR:'r-cl3',
    VF1BH:'r-cl4',VF1RJA:'r-cl5',UU1HS:'d-du1',UU1HM:'d-du2',UU15S:'d-sa2',UU1BS:'d-sa1',
    UU14S:'d-lo2',UU17S:'d-lo2',UU1LS:'d-lo1',UU10S:'d-do',UU18S:'d-do',UU1JS:'d-lod'};
 const checked=new Set(),books=new Set();
 for(const [prefix,model] of Object.entries(expected)){
  const vin=prefix.padEnd(17,'0');
  check(vinModels(vin).length===1&&vinModels(vin)[0].id===model,prefix);
  check(!profileForVIN(vin,{transport:'CAN',via:'unknown',fingerprint:'?'},[]),'prefix alone '+prefix);
  for(const [i,tokens] of Object.entries(fleetIndex.byRoute)){
   const [project,,,address,,transport]=signalRoutes[i];
   if(!vehicleById(model).projects.includes(project))continue;
   for(const [token,uid] of Object.entries(tokens)){
    const fingerprint=fleetIndex.tokens[token].slice(transport.length+1);
    const autoInfo={transport,address,fingerprint,via:'family'};
    const pair=profileForVIN(vin,autoInfo,[]);
    check(pair?.model===model&&fleet.resolve({...pair,autoInfo,vin})?.address===address,'auto '+model+' '+i+' '+token);
    const r=fleet.resolve({model,project,autoInfo,vin});
    check(r?.index===+i&&r.uid===uid,'wrong book '+project+' '+token);
    checked.add(i+'/'+token);books.add(uid);
   }
  }
 }
 check(checked.size===5343&&books.size===125,'route coverage');
 check(vinModelFits('VF1JZ000001234567','r-gs3','X95')&&!vinModelFits('VF1JZ000001234567','r-me3','X95'),'shared platform');
 check(!vinModelFits('UU15SD00001234567','d-lo2','X52'),'Sandero in Logan profile');
 const autoInfo={transport:'CAN',fingerprint:sid,via:'family',family:'SID310'};
 const wire=(rx,id,v)=>['READ',...Object.entries({...uds(id),'22F190':'62F190'+ascii(v)}).flatMap(([c,d])=>[c,frame(rx,d)])].join('\t');
 const rec={vin,autoInfo};
 demo=false;canMode=true;physical=true;online=true;proto='6';sessionVIN=vin;
 const pair=profileForVIN(vin,autoInfo,[]);
 check(pair.project==='HFE','shared engine profile');
 const key='7E6/7EE/UD/HFE',udm='17:CONTINENTAL_ENGINE_SYSTEM:0AS1:6700';
 testStore.wires[key]=wire('7EE',udm,vin);
 check((await confirmGeneration({...pair,via:'memory'},rec,epoch)).project==='HFEPH2','cached Kadjar facelift');
 testStore.wires[key]=wire('7EE',udm,vin.slice(0,-1)+'8');
 check((await confirmGeneration(pair,rec,epoch)).conflict,'other VIN');
 delete testStore.wires[key];
 check((await confirmGeneration(pair,rec,epoch)).project==='HFE','missing optional module');
 let vehicleVIN=vin;
 const table={};
 const reply=(tx,rx,c,body)=>table[tx+'/'+c]=frame(rx,body);
 const identify=(tx,rx,id,useUDS=false)=>{
  if(useUDS)for(const [c,d]of Object.entries(uds(id)))reply(tx,rx,c,d);
  else reply(tx,rx,'2180',legacy(id));
  reply(tx,rx,'22F190','62F190'+ascii(vehicleVIN));
 };
 const audit=async(project,observed=[])=>{
  let t=0;
  return auditCore.run(auditProfiles[project],{mode:'IDLE',steady:true},{
   demo:false,observed,vin:vehicleVIN,now:()=>t,guard(){},update(){},onReply(){},
   wait:async ms=>t+=ms,exchange:async k=>{t+=3;return table[k]||'NO DATA'}
  },6000);
 };
 const val=(m,k)=>m.sensors[k]?.value;
 identify('7E0','7E8',sid,true);
 reply('7E0','7E8','222002','6220020C80');reply('7E0','7E8','222003','6220030000');
 identify('740','760','4:037:2053:1320');
 for(let i=0;i<4;i++)reply('740','760','224B0'+i,'624B0'+i+'0000');
 reply('740','760','224B11','624B1101');
 reply('740','760','220100','6201007FFF');
 identify('745','765','4:001:0002:0000',true);
 reply('745','765','226194','62619480');reply('745','765','226193','62619300');
 identify('743','763','16:JCI_NVO:285J23369R:285J23369R',true);
 reply('743','763','222006','6220063778');
 identify('74D','76D','1:414:D300:2130');
 const a=new Uint8Array(74),dv=new DataView(a.buffer);
 dv.setUint16(38,14200);dv.setInt32(46,-3200);dv.setInt16(50,27);
 reply('74D','76D','2102','6102'+pack([...a]));
 identify('744','764','4:740:2030:2030');
 reply('744','764','22400A','62400A7080');
 for(const project of ['HFE','HFEPH2']){
  const report=await audit(project);
  const {ecm,abs,uch,upc,cluster,hvac}=report.modules;
  check(val(ecm,'ecm.rpm')===800&&report.mode_confirmed,project+' engine');
  check(['fl','fr','rl','rr'].every(w=>val(abs,'abs.'+w)===0),'wheels');
  check(report.checks.some(c=>c.keys.includes('abs.fl')&&c.status==='PASS'),'stationary check');
  check(val(abs,'abs.brake')===1&&Number.isFinite(val(abs,'abs.steer'))&&Math.abs(val(abs,'abs.steer'))<1e-8,'brake and steering');
  check(val(uch,'uch.door_fl')===1&&val(uch,'uch.door_fr')===0,'doors');
  check(val(cluster,'cluster.voltage')===14.2,'cluster');
  check(val(upc,'bms.current')===-3.2&&val(upc,'bms.temp')===27&&val(upc,'upc.voltage')===14.2,'UPC ADC');
  check(upc.sensors['bms.current'].source_ecu_id==='CAN:76D'&&!uch.sensors['bms.current'],'isolation');
  check(val(hvac,'hvac.evap')===5,'evaporator');
  check(!report.trace.some(t=>t.stage==='dtc'||t.stage==='freeze'),'read-only sensor pass');
 }
 reply('740','760','224B03','624B0307D0');
 check((await audit('HFE')).checks.some(c=>c.keys.includes('abs.rr')&&c.status==='FAIL'),'stationary moving wheel');
 reply('740','760','224B11','624B11FF');reply('740','760','224B03','624B03FFFF');
 reply('745','764','226194','62619480');reply('743','763','222006','62200637');
 reply('74D','76D','22F190','62F190'+ascii(vin.slice(0,-1)+'8'));
 const bad=(await audit('HFE')).modules;
 check(val(bad.abs,'abs.brake')===null&&val(bad.abs,'abs.rr')===null,'reserved');
 check(val(bad.uch,'uch.door_fl')===null&&val(bad.cluster,'cluster.voltage')===null,'foreign and partial');
 check(!bad.upc.identified&&bad.upc.identity_changed,'UPC VIN mismatch');
 for(const [project,wheel,cabin,modern]of [
   ['X98','4:037:0197:0400','10:021:0010:0000'],['X52','4:037:0197:0400','10:021:0010:0000'],
   ['XJD','4:037:2239:0180','10:021:0011:0000'],['X67','20:368:6160:5027','10:021:0010:0000'],
   ['X92','20:368:6160:5027','10:021:0010:0000'],['XFA','4:676583:N31RAD00035:F06/1','4:CONTINENTAL AUTOMOTIVE:1426:0700',true]
 ]){
  vehicleVIN=({X98:'VF1BH',XJD:'UU1HM',X52:'UU15S',X67:'UU10S',X92:'UU1JS',XFA:'VF1RFA'})[project].padEnd(17,'0');
  for(const k of Object.keys(table))delete table[k];
  identify('740','760',wheel,modern);identify('745','765',cabin,modern);
  reply('740','760','224B00','624B0004D2');
  reply('745','765','228002','62800241');reply('745','765','226194','62619480');
  const {abs,uch}=(await audit(project)).modules;
  check(val(abs,'abs.fl')===12.34,project+' wheel');
  check(modern?val(uch,'uch.door_fl')===1:val(uch,'uch.ambient')===25,project+' UCH');
 }
 const requests=JSON.parse(absBook)[1];
 const groups=requests.map(([cmd,length,fields],n)=>fields.map((f,k)=>({cmd,f,n,k})));
 const b={index:2,uid:6210,requests,groups};
 b.plan=vinProfile(b);
 check(dciNetwork.selectedRows(b).map(n=>requests[n][0]).filter(c=>/^224B0[0-3]$/.test(c)).length===4,'first sweep');
 check(!fleet.resolve({model:'r-kad',project:'HFE',autoInfo,vin:'VF1BH000001234567'}),'Clio in Kadjar profile');
 const car={vin,model:'r-kad',project:'HFE',autoInfo,demo:false};
 prefs=autoProfile(car);tab=1;panel=0;protocolSetting='0';
 openReadSession(car);reading.sweepDone=true;
 const req=JSON.parse(sidBook)[1],old=K9K.request.bind(K9K);
 const readings={'222002':'0C80','222005':'058C','222009':'03E8','22240B':'05DC','222439':'165C','22F442':'3714','22F404':'80','222408':'83E7'};
 K9K.request=(id,act,data)=>{
  let result;
  if(act==='signalBook'){
   const at=+data.split('|')[1];result=sidBook.slice(at,at+60000);
  }else if(act==='signals'){
   const [route,v,known,u,list]=data.split('|');
   check(route==='20'&&v===vin,'wrong route');
   if(u==='-1')result='OK|6349|'+sidBook.length;
   else result='DATA|20|6349|7E8\t'+list.split(',').flatMap(n=>{
    const cmd=req[n][0],val=readings[cmd];return [n,'7E8='+(val?'62'+cmd.slice(2)+val:'!EMPTY')];
   }).join('\t');
  }else return old(id,act,data);
  setTimeout(()=>receive(id,true,result),1);
 };
 const wait=async f=>{for(let k=0;k<200;k++){if(f())return;await sleep(20)}throw Error(lastError+' '+JSON.stringify([values,cluster.readings()]))};
 watch();
 await wait(()=>values['0142']===14.1&&values['0104']>50&&cluster.readings().heat!==null);
 const hud=cluster.readings();
 check(hud.rpm===800&&hud.volt===14.2&&hud.boost===.5&&hud.heat===299.4,'SID310 cluster');
 pause();panel=2;watch();await wait(()=>values['222408']===10);pause();
 return {engineRoutePairs:checked.size,engineBooks:books.size,checks:'VIN, phase, timed audit, wheels, doors, HVAC, signed battery current, foreign frames and SID310 dials OK'};
}""", [book(6349), book(6210)]))
    assert not errors, errors
    browser.close()
