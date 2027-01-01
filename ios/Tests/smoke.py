"""Host browser checks. Tests the real Dci Doctor iOS web layer with simulated hardware."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import gzip,struct,os,json
root=Path(__file__).resolve().parents[1]
def block(i):
 with (root/'parameters.pack').open('rb') as f:
  f.seek(8+8*i);pos,n=struct.unpack('>II',f.read(8))
  f.seek(pos);return gzip.decompress(f.read(n)).decode()
with sync_playwright() as pw:
 opts={'args':['--disable-gpu']}
 if os.getenv('CHROMIUM'):opts['executable_path']=os.environ['CHROMIUM']
 browser=pw.chromium.launch(**opts)
 p=browser.new_page(viewport={'width':390,'height':766},locale='el-GR',is_mobile=True,has_touch=True)
 errors=[]
 p.on('pageerror',lambda e: (errors.append(str(e)),print('Page error',str(e)[:250])))
 p.expose_function('fixtureBlock',block)
 p.add_init_script(path=str(root/'Tests/fake-device.js'))
 p.goto((root/'Web/index.html').as_uri())
 p.evaluate('list=>radio.allow=list',(root/'allowed.txt').read_text().split())
 def ready(expr):
  try:
   for _ in range(260):
    if p.evaluate('!!('+expr+')'):return
    p.wait_for_timeout(50)
   raise TimeoutError(expr)
  except Exception:
   print('UI state',p.locator('body').inner_text()[:340],p.evaluate('({blocked:radio.blocked,sent:radio.sent.slice(-15)})'))
   raise
 assert not errors,errors
 assert p.evaluate("native && K9K.ios && !online && !demo")
 for w,h in [(320,550),(375,635),(393,750),(760,345),(820,1100),(390,766)]:
  p.set_viewport_size(dict(width=w,height=h))
  assert p.locator('.linkChoice').count()==2
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  assert not p.locator('#link-classic').count()
 if os.getenv('TEST_OUTPUT'):p.screenshot(path=os.environ['TEST_OUTPUT']+'/iosHome.png')
 p.locator('#link-ble').tap()
 ready("document.querySelector('#elmList .item')")
 assert p.locator('#elmList .item').count()==1
 p.locator('#elmList .item').tap()
 ready("reading?.project==='X62' && values['010C']===800 && playing")
 assert p.evaluate("radio.screen && radio.opened[0]==='ble|B8B28D39-B784-4C23-ACAA-E39B826C59CA' && selectedUnit()===206")
 p.evaluate("navigate(8)")
 ready("!liveWorker && !sigRun && !playing")
 print('Simulated BLE, device UUID filter, automatic Master III / SID321, live 800 RPM, single connection OK.')
 print(p.evaluate(r"""async()=>{
  const expect=(v,t)=>{if(!v)throw Error(t)};
  const route=signalRoutes.findIndex(x=>x[0]==='X62'&&x[3]==='26'&&x[5]==='CAN');
  expect(route===1145,'route');
  const wire=await bridge('identifyModule','745/765/K/X62');
  const [state,...pairs]=wire.split('\t');
  expect(['AUTOFC','READ'].includes(state),'UCH identity '+wire);
  const m={tx:'745',rx:'765',address:'26',protocol:'CAN',logs:[]};
  for(let j=0;j<pairs.length;j+=2)m.logs.push({cmd:pairs[j],raw:pairs[j+1]});
  moduleIdentity(m,'X62',reading.vin);
  expect(m.vinMatch&&m.readIdentity==='CAN:26:16:021:0002:0000','module ID');
  m.valid=true;reading.modules=[m];
  const j={stream:()=>true,epoch,scan:reading,previous:{}};
  const b=await sigIdentify(j,route);
  expect(b.uid===529&&b.index===route,'UCH book');
  const n=b.requests.findIndex(x=>x[0]==='22FD05');
  await sigBatch(j,b,[n]);
  expect(b.groups[n][0].data?.v===12.48,'UCH voltage');
  radio.foreign=true;
  await sigBatch(j,b,[n]);
  expect(!b.groups[n][0].data,'foreign CAN crossed source');
  radio.foreign=false;radio.bad=true;
  let code='';
  try{await sigBatch(j,b,[n])}catch(e){code=e.message}
  expect(code==='VIN'&&radio.tx==='7E0','VIN or restore '+code);
  radio.bad=false;
  expect(await bridge('auditRead','745/2E1234')==='!BLOCK','UDS write');
  await bridge('auditRead','7DF/0100');
  const raw=await bridge('auditRead','745/22FD05');
  expect(raw.startsWith('765 '),'audit routing');
  await bridge('auditEnd');
  expect(radio.tx==='7E0','audit restoration');
  expect(radio.opened.length===1,'multiple opens');
  expect(!radio.sent.some(c=>/^(04|14|27|2E|31|34|35|36|37)/.test(c)),'write');
  const a=await bridge('signalSelection','529|22FD05|0');
  expect(JSON.parse(a)[1][0][0]===n,'reusing sensor selection');
  saveReadings();
  expect(Object.keys(radio.logs).length>0,'history');
  stopLink();render();
  return 'VIN mismatch, genuine pack, source filtering, UCH 12.48V, archive, safety filter and header restore OK.';
 }"""))
 p.locator('#link-wifi').tap()
 p.fill('#elmHost','192.168.0.10');p.fill('#elmPort','35000')
 p.evaluate('connectWifi()')
 ready("online && playing && values['010C']===800")
 assert p.evaluate("radio.opened[1]==='wifi|192.168.0.10|35000' && !radio.blocked.length")
 p.evaluate('iosDisconnected()')
 ready('!online && !playing && !radio.screen')
 p.evaluate('startSession("",true)')
 ready("demo && playing && values['010C']>0")
 assert p.evaluate("radio.opened.length===2 && reading.project==='X95' && document.querySelectorAll('#nav button').length===3")
 assert not errors,errors
 print('Wi-Fi form, disconnect, 6 viewport sizes and isolated demo session passed. No physical Apple device tested.')
 browser.close()
