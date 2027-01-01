from pathlib import Path
from playwright.sync_api import sync_playwright
import os,json
root=Path(__file__).resolve().parents[1]
output=Path(os.environ.get("TEST_OUTPUT",root/'build'))
url=(root/'build/K9K-Obd2-Doctor.html').as_uri()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"),args=['--disable-gpu'])
    errors=[]
    def setup(native=False):
        page=browser.new_page(viewport={"width":390,"height":820},locale="el-GR")
        page.set_default_timeout(12000)
        page.on('pageerror',lambda err: (errors.append(str(err)),print(err,flush=True)))
        if native:page.add_init_script(path=str(root/'tests/bridge.js'))
        page.goto(url)
        return page
    def click(label):
        p.get_by_role('button',name=label,exact=True).first.click()
    def eq(s):
        assert p.evaluate(s),s
    def wait(s):
        for _ in range(400):
            if p.evaluate(s):return
            p.wait_for_timeout(50)
        raise AssertionError((s,p.inner_text("#main")[:400]))
    def grab(name):
        p.screenshot(path=str(output/(name+'.png')))
    def layout():
        for w,h in [(320,640),(352,760),(520,320),(720,380),(980,820),(390,820)]:
            p.set_viewport_size(dict(width=w,height=h))
            eq("document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('#nav button')].every(e=>e.scrollWidth<=e.clientWidth+1)")
    p=setup()
    click('ΕΠΙΔΕΙΞΗ')
    wait('playing&&reading?.sweepDone')
    click('Έλεγχος αισθητήρων')
    eq("tab===8&&!playing&&demo")
    layout()
    grab('audit-form')
    click('Ανάφλεξη')
    p.locator('.haCheck input').first.check()
    click('Αποκλίσεις')
    click('Έναρξη ελέγχου')
    wait("screenHeld&&sensorAudit.running()")
    wait("!sensorAudit.running()")
    eq("!screenHeld&&demoRecords[0].audit.status==='FAIL'")
    assert p.locator('.haModule').count()==8
    grab('audit-results')
    layout()
    p.locator(".haModule summary").first.click()
    assert "P0105-01" in p.locator(".haModule").first.inner_text()
    p.locator(".haCheck input").first.check()
    assert p.locator(".haModule").count()<8
    click("Εξαγωγή")
    with p.expect_download() as save:
        click("Αναφορά HTML")
    content=save.value.path().read_text(encoding="utf-8")
    assert "P0105-01" in content and "<script" not in content and len(content)<200000
    click("Εξαγωγή")
    with p.expect_download() as save:
        click("Δεδομένα JSON")
    data=json.loads(save.value.path().read_text(encoding='utf-8'))
    assert data["simulated"] and data["conditions"]["cold"] and data["status"]=="FAIL"
    click('Νέος έλεγχος')
    click('Πορεία')
    click('Κανονικό')
    click('Έναρξη ελέγχου')
    wait("sensorAudit.running()")
    click('Μετρήσεις')
    wait("playing&&!sensorAudit.running()")
    eq("demoRecords.filter(v=>v.kind==='sensorAudit').length===1")
    click('Έλεγχος αισθητήρων')
    click('Έναρξη ελέγχου')
    wait("!sensorAudit.running()&&demoRecords[0].audit?.status==='PASS'")
    click("Διαγραφή αναφοράς")
    click("Διαγραφή αρχείου")
    click("Ιστορικό ελέγχων")
    p.locator("#sheet .menuRow").first.click()
    eq("demoRecords[0].audit.status==='FAIL'")
    p.evaluate("disconnect()")
    eq("demoRecords.length===0")
    p.close()
    print('Audit demo OK. 3 tabs, 8 modules, charts resume, history, delete, export JSON and HTML, 6 layouts.')
    p=setup(True)
    p.evaluate("""()=>{
      const t=testStore;
      t.matchNew=true;
      persist('history',[{ts:14,vin:'VF1BZ000001234567',model:'r-me3',project:'X95',vehicle:'Renault Megane 3 (X95)',vinVerified:true}]);
      historyList=loadArchives();
      const request=K9K.request.bind(K9K);
      let inside=false;
      K9K.request=(id,act,data)=>{
        if(inside&&['signals','send','identifyModule'].includes(act))throw Error('Concurrent exchange');
        if(!['auditRead','auditEnd','exportAudit'].includes(act))return request(id,act,data);
        t.requests.push([act,data]);
        let raw='OK';
        if(act==='exportAudit')t.exported=data;
        if(act==='auditRead'){
          inside=true;
          raw=auditDemoPackets['IDLE-healthy'][data]||'NO DATA';
          if(data==='7E0/2180')raw=raw.replace('00 83 94 00','00 B7 85 00');
          if(t.badVIN&&data==='7E0/22F190')raw=raw.replace('37','38');
        }
        if(act==='auditEnd')inside=false;
        setTimeout(()=>receive(id,true,raw),4);
      };
    }""")
    p.evaluate("startSession('simulator',false)")
    wait("playing&&values['010C']>0")
    click("Έλεγχος αισθητήρων")
    click("Έναρξη ελέγχου")
    wait("sensorAudit.running()&&testStore.requests.some(a=>a[0]==='auditRead')")
    wait("!sensorAudit.running()")
    eq("historyList[0].kind==='sensorAudit'&&historyEntry(historyList[0]).audit.modules.ecm.measured>0")
    eq("!screenHeld&&testStore.requests.filter(a=>a[0]==='auditEnd').length===1")
    click("Εξαγωγή")
    click("Δεδομένα JSON")
    eq("JSON.parse(testStore.exported).simulated===false")
    click('Νέος έλεγχος')
    p.evaluate('testStore.badVIN=true')
    click('Έναρξη ελέγχου')
    wait("!sensorAudit.running()")
    assert 'Ασυμφωνία VIN' in p.inner_text("#main")
    p.evaluate('testStore.badVIN=false')
    click("Έναρξη ελέγχου")
    wait("sensorAudit.running()")
    click("Μετρήσεις")
    wait("playing&&values['010C']>0")
    eq("testStore.requests.filter(a=>a[0]==='open').length===1&&!testStore.requests.some(a=>a[0]==='close')")
    eq("testStore.requests.filter(a=>a[0]==='auditEnd').length===3")
    eq("historyList.filter(x=>x.kind==='sensorAudit').length===1")
    assert not errors,errors
    print("Android bridge simulation OK. Single SPP session, VIN mismatch, export, cancellation and header restoration.")
    browser.close()
