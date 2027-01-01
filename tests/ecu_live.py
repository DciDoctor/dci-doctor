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
    p=setup()
    p.get_by_role('button',name='ΕΠΙΔΕΙΞΗ').first.click()
    wait('playing&&reading?.sweepDone')
    def nav(text):
        p.get_by_role('button',name=text,exact=True).first.click()
    def choose(i):
        p.locator('#activeSensors, #changeActive').click()
        p.locator(f'#activeModules [data-route="{i}"]').click()
    def no_picker():
        ok("!$('modulePicker')&&!$('activeSensors')&&!$('moduleFields')&&!document.body.innerText.includes('Πίνακας κινητήρα')")
    no_picker()
    ok("$('topMeters').previousElementSibling.querySelector('h1')?.textContent==='Μετρήσεις'")
    p.screenshot(path=str(output/'dashboard.png'))
    p.evaluate('ecuLive.choose(475);ecuLive.open()')
    ok("!ecuLive.selected()&&!$('activeModules')")
    for i in [1,2,3,0]:
        p.locator('.gaugeTabs button').nth(i).click()
        wait('playing&&panel==='+str(i))
        no_picker()
    nav('Λοιπά')
    wait("playing&&!!$('activeSensors')&&!$('activeSensors').hidden&&cluster.available()")
    p.screenshot(path=str(output/'active-extras.png'))
    for i,src in [(475,'765'),(468,'760'),(476,'76D')]:
        choose(i)
        wait("playing&&!!document.querySelector('.ecuField')")
        ok("!$('topMeters')&&!$('engineCards')&&!$('heatCard')&&!Object.keys(values).length")
        ok(f"""[...document.querySelectorAll('.ecuField')].every(x=>x.dataset.ecu==='CAN:{src}'&&x.dataset.key.startsWith('SIG{i}_'))""")
        ok("document.documentElement.scrollWidth<=innerWidth+1")
        if i==475:p.screenshot(path=str(output/'ecu-uch.png'))
    # No stale module content may survive the transition, even on a paused read.
    p.evaluate('suspendLink()')
    ok("!playing&&!document.querySelector('.ecuField')")
    p.evaluate('resumeLink()')
    wait("playing&&!!document.querySelector('[data-ecu=\"CAN:76D\"]')")
    p.locator('#closeActive').click()
    wait("playing&&panel===extraPanel&&!!$('manageMeters')")
    nav('Έλεγχος αισθητήρων')
    wait("tab===8&&!playing&&!!$('activeSensors')")
    p.screenshot(path=str(output/'active-check.png'))
    choose(475)
    wait("tab===8&&playing&&!!document.querySelector('.ecuField')")
    ok("!sensorAudit.running()&&!$('topMeters')")
    p.evaluate('goBack()')
    wait("tab===8&&!playing&&!!$('activeSensors')")
    choose(468)
    wait("tab===8&&playing&&!!document.querySelector('.ecuField')")
    nav('Όχημα')
    no_picker()
    ok("!ecuLive.selected()&&!playing")
    nav('Μετρήσεις')
    nav('Κινητήρας')
    no_picker()
    wait("playing&&!!$('g010C')")
    ok("!document.querySelector('.ecuField')")
    p.evaluate("openPlot('010C');suspendLink()")
    ok("!plot&&!$('plotView')&&$('overlay').hidden")
    p.evaluate('disconnect()')
    ok("!ecuLive.store.active('CAN:7E8','card').length&&!ecuLive.selected()")
    print('Visibility OK. No dashboard picker. Active sensor list limited to Extras and Sensor check. Live modules OK. UCH, ABS, UPC and engine selection; suspend, resume and disconnect clearing.')
    p.close()
    p=setup(True)
    p.evaluate(r"""()=>{
      testStore.matchNew=true;testStore.rpm='mixed';
      const original=K9K.request.bind(K9K);
      K9K.request=(id,act,data)=>{
        if(act==='send'&&data==='010C'){
           const raws={mixed:'7E9 04 41 0C 0F A0\r7E8 04 41 0C 00 00',other:'7E9 04 41 0C 0F A0',
             valid:'7E8 04 41 0C 1F 40',blank:'41 0C 0F A0',negative:'7E8 03 7F 01 31',none:'NO DATA'};
           if(testStore.rpm==='wait'){testStore.pending=id;return}
           setTimeout(()=>receive(id,true,raws[testStore.rpm]),2);return;
        }
        original(id,act,data);
      };
      startSession('virtual',false);
    }""")
    wait("playing&&values['010C']===0&&$('g010C')")
    ok("!demo&&cluster.readings().rpm===0&&ecuLive.store.lastPacket('CAN:7E9','010C')?.data==='410C0FA0'")
    for mode in ['other','blank','negative','none']:
        p.evaluate("testStore.rpm='"+mode+"'")
        wait("!$('g010C')&&cluster.readings().rpm===null&&!traces.has('010C')")
        ok("document.querySelector('[data-clock=rpm]').hidden&&!Number.isFinite(values['010C'])")
        p.evaluate("testStore.rpm='valid'")
        wait("values['010C']===2000&&cluster.readings().rpm===2000&&!!$('g010C')")
    p.evaluate("openPlot('010C');testStore.rpm='wait'")
    wait("!!testStore.pending")
    wait("!$('g010C')&&!plot&&!traces.has('010C')&&cluster.readings().rpm===null")
    p.evaluate("switchPanel(1);testStore.rpm='none';receive(testStore.pending,true,'7E8 04 41 0C 1F 40')")
    wait("panel===1&&playing&&!!$('g222442')")
    ok("!$('g010C')&&cluster.readings().rpm===null&&!traces.has('010C')")
    ok("reading.snapshot.filter(x=>x.id==='010C').every(x=>x.source_ecu_id==='CAN:7E8'&&[0,2000].includes(x.v))")
    p.evaluate('disconnect()')
    ok("!ecuLive.store.lastPacket('CAN:7E9','010C')&&testStore.requests.filter(r=>r[0]==='open').length===1")
    print('Simulated Android transport OK. Mixed 7E8/7E9, valid zero, foreign-only, missing header, NRC, NO DATA, automatic recovery, timed disappearance and cancelled replies.')
    assert not errors,errors
    browser.close()
