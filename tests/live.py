from pathlib import Path
from playwright.sync_api import sync_playwright
import os,json,gzip,struct,base64
root=Path(__file__).resolve().parents[1]
output=Path(os.environ.get("TEST_OUTPUT",root/'build'))
with sync_playwright() as pw:
    browser=pw.chromium.launch(downloads_path=str(output),executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
    errors=[]
    def setup(native=False):
        q=browser.new_page(viewport={"width":390,"height":820},locale="el-GR")
        q.set_default_timeout(6500)
        q.on('pageerror',lambda e: (errors.append(str(e)),print(str(e)[:160],flush=True)))
        if native:q.add_init_script(path=str(root/'tests/bridge.js'))
        q.goto((root/'build/K9K-Obd2-Doctor.html').as_uri())
        return q
    def wait(expr):
        for _ in range(600):
            if p.evaluate(expr):return
            if errors:break
            p.wait_for_timeout(55)
        raise Exception(expr+' | '+p.inner_text('body')[:470]+str(errors))
    def click(s):
        p.get_by_role('button',name=s,exact=True).first.click()
    def snap(k):
        p.screenshot(path=str(output/(k+'.png')))
    def eq(s):
        assert p.evaluate(s),s
    def close():
        p.locator('#sheet .close').click()
    def layout():
        for w,h in [(320,640),(352,800),(800,410),(980,820),(390,820)]:
            p.set_viewport_size(dict(width=w,height=h))
            eq("document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('#nav button')].every(e=>e.scrollWidth<=e.clientWidth+1)")
            eq("[...document.querySelectorAll('.meterActions button')].every(e=>e.scrollWidth<=e.clientWidth+1 && e.clientHeight>=44)")
    def nav():
        assert p.locator('#nav button').all_inner_texts()==['Μετρήσεις','Έλεγχος αισθητήρων','Όχημα']
        eq("!document.querySelector('.liveTools')&&typeof window.openAllMeters==='undefined'&&!document.querySelector('#main button[onclick=\"openAllMeters()\"]')")
        eq("!Array.from(document.querySelectorAll('#main button')).some(b=>b.innerText.trim()==='Επιδόσεις')")
        eq("['manageMeters','logAction'].every(id=>!!$(id)===(tab===1&&panel===extraPanel))")
        eq("['runScan','clearScopes','catalog','eraseLamp','serviceHome','injectorTransaction','resetInterval','runFilter','monitorsView','freezeView','ecuView','dtcView'].every(x=>typeof window[x]==='undefined')")
        eq("!document.body.innerText.match(/Διάγνωση|Εργαλεία|Service Reset|DTC|Κωδικοποιήσεις|Σάρωση βλαβών/)")
    p=setup()
    eq("!online&&tab===1&&$('nav').hidden")
    click('ΕΠΙΔΕΙΞΗ')
    wait('playing&&reading?.sweepDone&&values["010C"]>0')
    eq("reading.signalStats.checked===22&&demo&&screenHeld&&tab===1&&reading.project==='X95'&&currentVIN().length===17")
    nav();layout();snap('meter')
    p.evaluate("beginLog()")
    eq("liveLog===null")
    p.locator('.openPlot').first.click()
    wait('plot&&plot.points.length>0')
    for s in [30,60,300]:
        p.locator(f'[data-range="{s}"]').click()
        eq('plot.seconds==='+str(s))
    p.locator('#freezePlot').click()
    eq('!!plot.held&&playing')
    p.locator('#freezePlot').click()
    close()
    for i in [1,2,3,4]:
        p.locator('.gaugeTabs button').nth(i).click()
        wait('playing&&panel==='+str(i)+'&&Object.values(values).some(Number.isFinite)')
        if i==3:
            wait('injectorIds.every(id=>Number.isFinite(values[id]))')
            snap('injectors')
        layout();nav()
    assert p.locator('.meterActions button').all_inner_texts()==['Αισθητήρες','Καταγραφή']
    snap('extras')
    click('Καταγραφή')
    click('Έναρξη καταγραφής')
    wait("liveLog?.data.length>=2&&$('logAction').innerText.includes('REC')")
    eq("liveLog.group==='Λοιπά'&&liveLog.data.every(x=>panels[extraPanel].list.includes(x[1]))")
    layout();snap('extras-recording')
    click('Κινητήρας')
    wait('playing&&panel===0')
    eq("!liveLog&&recordings().length===1&&recordings()[0].group==='Λοιπά'&&!$('logAction')")
    click('Λοιπά')
    wait("playing&&panel===extraPanel&&$('logAction').innerText.includes('Καταγραφή')")
    print('Only Extras has the recording and sensor buttons. Live sample count, 5 layouts and automatic save on group change OK.')
    p.locator('#manageMeters').click()
    p.locator('#sensorSearch').fill("010C")
    p.locator('[data-meter="010C"]').click()
    p.locator('#saveMeters').click()
    wait("playing&&panels[4].list.includes('010C')")
    p.locator('#manageMeters').click()
    p.locator('#sensorSearch').fill("010C")
    p.locator('[data-meter="010C"]').click()
    p.locator('#saveMeters').click()
    wait("playing&&!panels[4].list.includes('010C')")
    p.evaluate("pause();render()")
    assert p.evaluate("panels[4].list.length>0&&Object.keys(extraFields).length>0")
    count=p.evaluate("""()=>{
     const before=panels[4].list.slice();
     const valid=allMeters.filter(k=>gaugeDef(k));
     for(const c of valid){
      if(!gaugeCard(c).includes('data-signal="'+c+'"'))throw Error(c)
     }
     const id=Object.keys(extraFields)[0];panels[4].list=[id];
     rememberPoint(id,0,1000);rememberPoint(id,null,2000);rememberPoint(id,-1.5,3000);
     openPlot(id);const path=document.querySelector('#plotSurface path').getAttribute('d');
     if(plot.points.length!==2||path.split('M').length!==3||!document.querySelector('#plotStats b'))throw Error(path);
     hide();traces.delete(id);openPlot(id);
     if(!document.querySelector('.plotEmpty'))throw Error('missing data');
     hide();panels[4].list=before;render();return valid.length;
    }""")
    assert count==656,count
    p.evaluate("watch()")
    print('Demo opens on instruments, 3 tabs, 5 panels, four injector values, 656 chart buttons, add/remove sensor, plot hold and 5 layouts OK.')
    click('Όχημα')
    nav();layout();snap('garage')
    eq("!playing&&!screenHeld")
    click('Ιστορικό μετρήσεων')
    p.locator('#sheet .menuRow').first.click()
    eq("!!document.querySelector('#sheet details')")
    p.locator('#sheet summary').first.click()
    wait("!!document.querySelector('#sheet details .kv')")
    close()
    click('Χρώματα εφαρμογής')
    p.locator('.swatch').nth(1).click()
    click('Τέλος')
    click('Βοήθεια');nav();close()
    p.locator('.vehicleStrip').click()
    click('Αλλαγή')
    p.locator('#modelSearch').fill("X95")
    wait("!!document.querySelector('.modelItem')")
    p.locator('.modelItem').first.click()
    p.locator('#engineChoice').click()
    eq("!$('manualDF')")
    p.get_by_text('Αυτόματη αναγνώριση',exact=True).first.click()
    p.locator('#identifyNow').click()
    wait("playing&&tab===1&&reading?.project==='X95'")
    eq("demo&&selectedUnit()===50")
    p.evaluate("disconnect()")
    eq("!online&&!screenHeld&&demoRecords.length===0")
    print('Vehicle settings, theme, sensor-only history and X95 profile change OK.')
    p.close()
    with (root/'signals/parameters.pack').open('rb') as f:
        f.seek(8+8*4014)
        start,size=struct.unpack('>II',f.read(8))
        f.seek(start)
        book=gzip.decompress(f.read(size)).decode().split('\n',1)[1]
    captures={k:base64.b64decode(v).decode('ascii') for k,v in (line.split('\t') for line in (root/'build/captures').read_text().splitlines())}
    p=setup(True)
    p.evaluate('w=>{testStore.wires=w}',captures)
    installer="""book=>{
        const t=testStore;t.matchNew=t.moduleMatch=true;
        t.changes=[];K9K.keepAwake=on=>{t.changes.push(on);t.awake=on};
        const old=K9K.request.bind(K9K);
        K9K.request=(id,act,data)=>{
            if(!['signals','stopSignals','signalBook','signalSelection'].includes(act))return old(id,act,data);
            t.requests.push([act,data]);
            const a=data.split('|');
            let value='';
            if(act==='signalSelection'){
                const [name,rows]=JSON.parse(book);
                const list=a[1].split(',').map(c=>{const n=rows.findIndex(x=>x[0]===c);return [n,rows[n]]});
                value=JSON.stringify([name,list]).slice(+a[2],+a[2]+60000);
            }
            if(act==='signalBook')value=book.slice(+a[1],+a[1]+60000);
            if(act==='signals'){
                if(a[1]!=='VF1BZ000001234567')throw Error('wrong unit '+data);
                value=a[0]!=='484'?'UNKNOWN':a[3]==='-1'?'OK|4014|'+book.length:'DATA|484|4014|7E8'+a[4].split(',').map(n=>'\\t'+n+'\\t7E8='+(n==='221'?t.short?'62244212':t.hot?'6224421234':'622442122A':'!NRC31')).join('');
            }
            setTimeout(()=>receive(id,true,value),5);
        };
    }"""
    p.evaluate(installer,book)
    p.evaluate("""()=>{
      const record={ts:14,vin:'VF1BZ000001234567',model:'r-me3',project:'X95',vehicle:'Renault Megane 3 (X95)',vinVerified:true,entries:[{code:'LEGACY_ONLY'}]};
      persist('history',[record]);window.beforeHistory=localStorage.getItem('k9k_history'); historyList=loadArchives();
    }""")
    p.evaluate("startSession('simulator',false)")
    wait("playing&&values['010C']>0")
    nav()
    eq("testStore.changes.join()==='true'&&tab===1&&currentVIN()==='VF1BZ000001234567'")
    eq("!testStore.requests.some(a=>a[0]==='identifyModule')")
    wait("!sigRun&&reading?.sweepDone")
    eq("reading.signalLog[484].good===1&&reading.signalLog[484].uid===4014")
    eq("previousVinPlan({...reading,ts:Date.now()+1})[484]?.uid===4014")
    eq("!previousVinPlan({...reading,vin:'VF1BZ000001234568',ts:Date.now()+1})[484]")
    eq("testStore.requests.some(x=>x[0]==='identifyModule'&&x[1].startsWith('745/765/'))")
    eq("testStore.requests.every(([a,c])=>a==='send'?accepted.includes(c)&&!['0101','03','07','0A','04','090A','0904','17FF00','1902AF'].includes(c):['open','identifyModule','signals','signalBook','signalSelection'].includes(a))")
    eq("testStore.requests.filter(a=>a[0]==='open').length===1&&testStore.changes.join()==='true'&&!!testStore.archives[reading.savedKey]")
    print('Simulated ELM327, single SPP session. First live values before module identification. VIN plan, no fault services. Modules checked',p.evaluate('reading.modules.length'))
    eq("!$('logAction')&&!$('manageMeters')")
    click('Λοιπά')
    wait("playing&&panel===extraPanel&&$('logAction')")
    click('Καταγραφή')
    click('Έναρξη καταγραφής')
    wait('liveLog?.data.length>=2')
    p.locator('#logAction').click()
    click('Τέλος και αποθήκευση')
    eq("!liveLog&&recordings().length===1&&recordings()[0].group==='Λοιπά'")
    p.locator('#sheet .menuRow').first.click()
    click('Εξαγωγή CSV')
    wait("testStore.csv?.includes('Time,Signal,Label,Value,Unit,Demo')")
    close()
    if not p.locator('#sessionStatus').is_visible():p.locator('#topMeters').click()
    click('Διαχείριση σύνδεσης');click('Bluetooth & σύνδεση')
    p.get_by_role('switch').click()
    eq("!screenHeld&&playing&&!testStore.awake")
    close()
    click('Όχημα');nav()
    eq("!playing&&!screenHeld&&online")
    click('Ιστορικό μετρήσεων')
    p.locator('#sheet .menuRow').first.click()
    click('Διαγραφή αναφοράς');click('Ακύρωση')
    eq('meterSessions().length===1&&!document.body.innerText.includes("LEGACY_ONLY")')
    click('Διαγραφή αναφοράς');click('Οριστική διαγραφή')
    eq('meterSessions().length===0&&recordings().length===1&&historyList.length===1')
    close()
    click('Μετρήσεις');wait('playing')
    p.evaluate('suspendLink()');eq('!playing&&online')
    p.evaluate('resumeLink()');wait('playing&&!screenHeld')
    eq("testStore.requests.filter(x=>x[0]==='open').length===1")
    p.evaluate('disconnect()')
    eq("!online&&!screenHeld&&meterSessions().length===0&&localStorage.getItem('k9k_history')===beforeHistory")
    p.evaluate("localStorage.removeItem('k9k_history')") # remove this test's fixture to isolate the VIN plan
    print('Data logging and CSV, single session deletion isolation, display preference, suspend/resume and disconnect OK.')
    p.reload()
    p.evaluate('w=>{testStore.wires=w}',captures)
    p.evaluate(installer,book)
    p.evaluate("testStore.hot=true;void 0")
    p.evaluate("startSession('simulator',false)")
    wait("reading?.sweepDone&&!sigRun")
    eq("playing&&tab===1&&!screenHeld&&recordings().length===1&&connectedVehicle.via==='memory'")
    eq("!testStore.requests.some(a=>a[0]==='signalBook')&&reading.signalStats.reused>=1")
    eq("reading.signalLog[484].items[0][2]!=='192'")
    p.evaluate("disconnect();testStore.conflict=true;testStore.requests.length=0;void 0")
    p.evaluate("startSession('simulator',false)")
    wait("playing&&values['010C']>0")
    eq("reading.vinConflict&&!sigEligible()&&selectedUnit()===-1&&!testStore.requests.some(a=>a[0]==='signals')")
    p.evaluate("let was=K9K.request.bind(K9K); K9K.request=(id,a,d)=>{if(a==='send')receive(id,false,'Transport error');else was(id,a,d)};void 0")
    wait("!online&&!screenHeld&&!busy")
    print('Cold restart with VIN preference and fresh live samples, conflicting VIN, Bluetooth loss recovery OK.')
    assert not errors,errors
    browser.close()
