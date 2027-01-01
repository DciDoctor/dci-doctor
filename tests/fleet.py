"""Cross-platform offline instrumentation. No physical vehicle or adapter."""
import struct, gzip, os, json, csv
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
def book(uid):
 with (root/'signals/parameters.pack').open('rb') as f:
  f.seek(8+8*uid)
  pos,length=struct.unpack('>II',f.read(8))
  f.seek(pos)
  return gzip.decompress(f.read(length)).decode().splitlines()[1]
def data(file,name):
 return json.JSONDecoder().raw_decode((root/'assets'/file).read_text().split(name+'=',1)[1])[0]
index=data('fleetIndex.js','fleetIndex')
routes=data('signalIndex.js','signalRoutes')
units=data('ddt.js','ddtUnits')
with (root/'data/signal_audit.csv').open(encoding='utf-8-sig') as f:
 ids={x['File'][:-5]:int(x['ID']) for x in csv.DictReader(f)}
for key,rows in index['primary'].items():
 target=json.loads(book(ids[units[int(key)]['label']]))[1]
 assert all(r in target and r[0].startswith('22') for r in rows)
for route,tokens in index['byRoute'].items():
 assert routes[int(route)][3] in ('15','7A')
 assert all(index['tokens'][int(t)].split(':')[0]==routes[int(route)][5] for t in tokens)
assert len(index['injectors'])%4==0
print('Validated',sum(map(len,index['primary'].values())),'added direct scalars and',len(index['injectors'])//4,'additional four-cylinder layouts')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
 errors=[]
 page=b.new_page(viewport={'width':390,'height':822},locale='el-GR')
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.add_init_script(path=str(root/'tests/bridge.js'))
 page.goto(Path(os.environ.get('FLEET_HTML',root/'build/K9K-Obd2-Doctor.html')).resolve().as_uri())
 print(page.evaluate(r"""async ([md1,upc])=>{
 const check=(v,m)=>{if(!v)throw Error(m)};
 const vin='VF11FL00001234567';
 const fingerprint='140:ROBERT BOSCH GMBH, VAT ID NO DE811128135, SUPPLIER NO 037:7C00:6000';
 const autoInfo={transport:'CAN',via:'family',family:'MD1CS016',address:'15',fingerprint};
 const car={vin,autoInfo,model:'r-tr3',project:'X82',demo:false,vinSources:{obd:vin,uds:vin}};
 const route=fleet.resolve(car);
 check(route?.index===1251&&route.uid===3002,'MD1 route '+JSON.stringify(route));
 for(const change of [{model:'r-cl4'},{vinConflict:true},{profileWarning:'conflict'},{demo:true},{autoInfo:{...autoInfo,fingerprint:'unknown'}}]){
  check(!fleet.resolve({...car,...change}),'foreign identity');
 }
 const req=JSON.parse(md1)[1],sent=[];
 let wrong=false,uid=3002;
 const valuesByCmd={'222002':'0C80','222005':'058C','222009':'03E8','22240B':'05DC','222439':'165C','222801':'012C',
 '22FD38':'FFF6','22FD39':'000B','22FD3A':'0010','22FD3B':'FFF0'};
 const old=K9K.request.bind(K9K);
 K9K.request=(id,act,data)=>{
  let reply;
  if(act==='signalBook')reply=md1.slice(+data.split('|')[1],+data.split('|')[1]+60000);
  else if(act==='signals'){
   const [route,v,known,u,list]=data.split('|');
   check(route==='1251'&&v===vin,'wrong route');
   if(u==='-1')reply='OK|'+uid+'|'+md1.length;
   else{
    check(u==='3002','book');
    const parts=list.split(',').flatMap(n=>{
     const cmd=req[n][0],val=valuesByCmd[cmd];
     sent.push(cmd);
     return [n,(wrong?'18DAF110':'18DAF115')+'='+(val?'62'+cmd.slice(2)+val:'!EMPTY')];
    });
    reply='DATA|1251|3002|18DAF115\t'+parts.join('\t');
   }
  }else if(act==='send')throw Error('wrong physical bus '+data);
  else return old(id,act,data);
  setTimeout(()=>receive(id,true,reply),1);
 };
 prefs=autoProfile(car);online=canMode=true;physical=demo=false;sessionVIN=vin;tab=1;panel=0;
 protocolSetting='0';proto='7';
 openReadSession(car);reading.sweepDone=true;
 check(sigEligible(),'session');
 uid=3003;
 let refused=false;
 try{await fleet.prepare(epoch,()=>true)}catch(e){refused=e.message==='CHANGED'}
 check(refused&&!fleet.current(),'wrong book accepted');
 uid=3002;openReadSession(car);reading.sweepDone=true;
 const wait=async(f,label)=>{for(let k=0;k<200;k++){if(f())return;await sleep(20)}throw Error(label+' '+lastError+' '+sent.slice(-12)+' '+JSON.stringify(cluster.readings()))};
 watch();
 await wait(()=>cluster.readings().heat!==null&&values['0123']===300,'cluster');
 const {rpm,volt,boost,heat}=cluster.readings();
 check(rpm===800&&volt===14.2&&boost===.5&&heat===299.4,JSON.stringify({rpm,volt,boost,heat}));
 check(ecuLive.engine()==='CAN:18DAF115'&&!ecuLive.store.active('CAN:18DAF110','hud').length,'source');
 wrong=true;
 await wait(()=>cluster.readings().rpm===null,'foreign RPM');
 wrong=false;
 pause();panel=3;watch();
 await wait(()=>values['22FD38']===-.1&&values['22FD3B']===-.16,'injectors');
 check(gaugeDef('22FD38').unit==='mg/hub','injector unit');
 pause();panel=4;prepareMeters();
 check(Object.keys(extraFields).length>40&&Object.values(extraFields).every(f=>f.routed),'extras');
 const packet=JSON.parse(upc)[1].find(x=>x[0]==='2123');
 const bms={index:476,requests:[packet]};
 const item={n:0,cmd:'2123',f:packet[2].find(x=>x[0]==='TBattSensor')};
 const a=[97,35,0,0,0,160,0,0,0,0,0,0];
 check(dciNetwork.usable(bms,item,a),'valid BMS');
 a[6]=32;check(!dciNetwork.usable(bms,item,a),'invalid temperature');
 a[6]=0;a[7]=1;check(!dciNetwork.usable(bms,item,a),'invalid BMS');
 check(!dciNetwork.usable(bms,{...item,f:item.f.map((x,i)=>i===5?1:x)},a),'changed scalar');
 return 'Simulated Trafic X82 MD1CS016, RPM 800, boost 0.5 bar, 14.2 V, EGT 299.4 °C, 300 bar, 4 signed injectors, '+Object.keys(extraFields).length+' numeric options, foreign reply, VIN and battery rejection OK.';
 }""",[book(3002),book(4511)]))
 assert not errors,errors
 b.close()
