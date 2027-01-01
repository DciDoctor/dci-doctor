from pathlib import Path
import os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
output=Path(os.environ.get("TEST_OUTPUT",root/'build'))
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
    errors=[]
    def setup(native=False):
        page=browser.new_page(viewport={"width":390,"height":820},locale="el-GR")
        page.on('pageerror',lambda e: errors.append(str(e)))
        if native:page.add_init_script(path=str(root/'tests/bridge.js'))
        page.goto((root/'build/K9K-Obd2-Doctor.html').as_uri())
        return page
    def wait(expr):
        for _ in range(340):
            if p.evaluate(expr):return
            if errors:break
            p.wait_for_timeout(40)
        raise AssertionError((expr,errors,p.inner_text('body')[:420]))
    def ok(expr):
        assert p.evaluate(expr),expr
    p=setup(True)
    p.evaluate("testStore.matchNew=true;startSession('virtual',false)")
    wait("playing&&reading?.project==='X95'&&!!sigEligible()")
    p.evaluate(r"""()=>{
      // Two synthetic catalogues on actual X95 addresses share an identifier
      // but have different unit scales. No ELM or Android hardware required.
      const t=testStore;
      function route(index,uid,step,name){
        const f=[name,'V',24,8,4,step,0,1];
        const item={cmd:'222005',f,id:'supply',n:0,k:0,idx:0};
        const b={index,uid,scan:reading,file:name,requests:[['222005',4,[f]]],plan:{quick:[0]},rows:[item],groups:[[item]]};
        ecuLive.bind(b);
      }
      route(475,222,2,'UCH voltage');route(468,333,3,'ABS voltage');
      const original=K9K.request.bind(K9K);
      t.testMode='both';
      K9K.request=(id,act,data)=>{
        if(act!=='signals')return original(id,act,data);
        const [i,vin,verified,uid,idx]=data.split('|');
        if(!['222','333'].includes(uid))return original(id,act,data);
        if(idx!=='0'||!vin)throw Error(data);
        const rx=i==='475'?'765':'760';
        const raw=t.testMode==='other'?'765=!SOURCE;760=62200509':
         t.testMode==='missing'?'765=!NRC31;760=62200509':'765=62200502;760=62200509';
        const ans='DATA|'+i+'|'+uid+'|'+rx+'\t0\t'+raw;
        if(t.testMode==='wait'){t.blocked=()=>receive(id,true,ans);return}
        setTimeout(()=>receive(id,true,ans),1);
      }
    }""")
    p.get_by_role('button',name='Λοιπά',exact=True).click()
    p.locator('#activeSensors').click()
    p.locator('#activeModules [data-route="475"]').click()
    wait("playing&&document.querySelector('.ecuField b')?.textContent==='4 V'")
    ok("document.querySelectorAll('.ecuField').length===1&&!document.body.innerText.includes('ABS voltage')")
    ok("ecuLive.store.get('CAN:760','fields/468/333','supply').value===27")
    for mode in ('other','missing'):
        p.evaluate("testStore.testMode='"+mode+"'")
        wait("!document.querySelector('.ecuField')&&$('fieldCount').textContent==='0 ενεργοί'")
        p.evaluate("testStore.testMode='both'")
        wait("document.querySelector('.ecuField b')?.textContent==='4 V'")
    p.evaluate("testStore.testMode='wait'")
    wait("!!testStore.blocked")
    p.locator('#changeActive').click()
    p.locator('#activeModules [data-route="468"]').click()
    ok("!document.querySelector('.ecuField')")
    p.evaluate("testStore.testMode='both';testStore.blocked()")
    wait("document.querySelector('.ecuField b')?.textContent==='27 V'")
    ok("document.querySelector('.ecuField').dataset.ecu==='CAN:760'&&!document.body.innerText.includes('UCH voltage')")
    ok("testStore.requests.filter(a=>a[0]==='open').length===1&&!demo")
    p.evaluate('disconnect()')
    assert not errors,errors
    browser.close()
    print('Tagged Android bridge simulation OK. Concurrent UCH/ABS samples with independent scaling, unsupported to active, late module reply during selection, one session.')