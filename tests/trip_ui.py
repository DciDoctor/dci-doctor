"""Trip UI and transport checks with the bundled simulator and the ELM test bridge."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
 errors=[]
 def setup(native=False):
  p=b.new_page(viewport={'width':390,'height':845},locale='el-GR')
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.set_default_timeout(9000)
  if native:p.add_init_script(path=str(root/'tests/bridge.js'))
  p.goto((root/'build/K9K-Obd2-Doctor.html').as_uri())
  return p
 def wait(test):
  for _ in range(260):
   if p.evaluate(test):return
   if errors:break
   p.wait_for_timeout(55)
  raise AssertionError((test,errors,p.inner_text('body')[:420]))
 def snap(name):p.screenshot(path=str(root/'build'/('trip-'+name+'.png')))
 def click(id):p.locator(id).click()
 def setting(k,v):p.fill('#tripInput-'+k,str(v))
 def layout():
  for w,h in [(320,640),(360,700),(800,410),(600,900),(390,845)]:
   p.set_viewport_size(dict(width=w,height=h))
   assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1&&$('sheet').scrollWidth<=$('sheet').clientWidth+1&&[...document.querySelectorAll('.tripToolbar button,.tripCell,.tripLabel,.tripRange')].every(e=>e.scrollWidth<=e.clientWidth+1)"),w
 p=setup()
 p.evaluate("void startSession('',true)")
 wait("playing&&reading?.sweepDone&&!!$('tripLaunch')")
 snap('home')
 click('#tripLaunch')
 wait("!!$('trip-range')&&$('trip-range').textContent!=='—'")
 wait("$('trip-avg').textContent!=='—'")
 snap('demo');layout()
 assert p.evaluate("$('trip-miles').textContent!=='—'&&$('trip-peak').textContent!=='—'")
 click('#tripSettings');snap('settings');layout()
 setting('capacity','50');setting('reserve','55');click('#tripSave')
 assert p.is_visible('#tripError')
 setting('reserve','4');setting('price','1,759');setting('usual','5,5');click('#tripSave')
 wait("$('tripTank')?.textContent.endsWith('50,0 L')")
 assert p.evaluate("Object.keys(localStorage).every(k=>!k.startsWith('k9k_trip_v1'))")
 click('.tripToolbar button:nth-child(2)');click('[onclick="trip.confirmReset()"]')
 click('[onclick="trip.reset()"]')
 assert p.inner_text('#trip-km')=='—'
 p.evaluate("uiLang.select('en')")
 click('#tripLaunch');wait("$('trip-range')?.textContent!=='—'")
 assert not p.evaluate("/[Α-ωΆ-Ώ]/.test($('sheet').innerText)")
 click('#tripSettings');assert not p.evaluate("/[Α-ωΆ-Ώ]/.test($('sheet').innerText)")
 click('#tripForm .alt');click('#sheet .close');p.evaluate('disconnect()');p.close()
 print('Trip UI, Greek / English, demo drive, settings, ranges, input validation, reset and layouts OK.')
 p=setup(True)
 p.evaluate("""()=>{
  const sendOriginal=K9K.request.bind(K9K);
  testStore.matchNew=true;testStore.foreign=false;
  K9K.request=(id,act,data)=>{
   const replies={'010D':'03410D48','012F':'03412F80','015E':'04415E0048'};
   if(act==='send'&&replies[data]){
    testStore.requests.push([act,data]);
    const src=testStore.foreign?'7E9':'7E8';
    setTimeout(()=>receive(id,true,src+' '+replies[data]),1);
   }else sendOriginal(id,act,data);
  };
  void startSession('emulator',false);
 }""")
 wait("playing&&reading?.vin&&!!$('tripLaunch')")
 click('#tripLaunch')
 wait("!!$('trip-pct')&&$('trip-pct').textContent==='50'&&$('trip-avg').textContent==='5,0'")
 assert p.inner_text('#trip-range')=='—'
 click('#tripSetup');setting('capacity',60);setting('reserve',5);setting('price','1.75');setting('usual',5);click('#tripSave')
 wait("$('trip-range')?.textContent==='502'&&$('trip-miles').textContent==='312'")
 assert p.inner_text('#trip-rate')=='3,60'
 snap('vehicle')
 click('#sheet .close');p.evaluate("switchPanel(1)")
 wait("playing&&panel===1")
 click('#tripLaunch');wait("$('trip-rate')?.textContent==='3,60'&&$('trip-km').textContent!=='—'")
 assert p.evaluate("testStore.requests.filter(a=>a[0]==='open').length===1")
 p.evaluate("testStore.foreign=true")
 wait("$('trip-rate').textContent==='—'&&$('trip-instant').textContent==='—'")
 p.evaluate('suspendLink()')
 assert p.inner_text('#trip-range')=='—'
 p.evaluate("resumeLink();testStore.foreign=false")
 wait("playing&&$('trip-rate').textContent==='3,60'")
 p.evaluate("disconnect();void startSession('emulator',false)")
 wait("playing&&!!$('tripLaunch')");click('#tripLaunch')
 wait("$('tripTank')?.textContent.endsWith('60,0 L')")
 click('.tripToolbar button:nth-child(2)');assert p.inner_text('#trip-km')!='—'
 p.evaluate("disconnect();testStore.matchNew=false;void startSession('emulator',false)")
 wait("playing&&!!$('tripLaunch')");click('#tripLaunch');click('#tripSettings')
 assert p.input_value('#tripInput-capacity')==''
 p.evaluate("disconnect()")
 assert not errors,errors
 print('Simulated ELM: exact consumption, km / miles, no assumed tank, VIN isolation, stale/foreign source, one reader, pause and reconnect OK.')
 b.close()
