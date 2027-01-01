from pathlib import Path
import os
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
output=Path(os.environ.get("TEST_OUTPUT",root/'build'))
url=(root/'build/K9K-Obd2-Doctor.html').as_uri()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
    errors=[]
    def create(native=False):
        page=browser.new_page(locale='el-GR',viewport={'width':390,'height':820})
        page.set_default_timeout(6000)
        page.on('pageerror',lambda e: errors.append(str(e)))
        if native:page.add_init_script(path=str(root/'tests/bridge.js'))
        page.goto(url)
        return page
    def wait(expr):
        for _ in range(310):
            if p.evaluate(expr):return
            if errors:break
            p.wait_for_timeout(45)
        raise AssertionError((expr,errors,p.inner_text('body')[:300]))
    def ok(expr):
        assert p.evaluate(expr),expr
    def click(text):
        p.get_by_role('button',name=text,exact=True).first.click()
    def flip(c):
        p.locator('.switchDial[data-signal="'+c+'"]').click()
    def snap(name):
        p.screenshot(path=str(output/('dials-'+name+'.png')))
    p=create()
    assert p.locator('#topMeters').count()==0
    click('ΕΠΙΔΕΙΞΗ')
    wait('playing&&cluster.available()&&Object.values(cluster.readings()).every(v=>v!==null)')
    wait("Number.isFinite(values['0123'])")
    assert p.locator('#topMeters .clockTitle').all_inner_texts()==['Στροφές','Τούρμπο','Μπαταρία']
    assert p.locator('#topMeters .clockUnit').all_text_contents()==['rpm','bar','V']
    assert p.locator('#topMeters .clockPointer').count()==3
    assert p.locator('.dialFace').count()==0
    snap('default')
    ok("""()=>{
      const bar=$('heatCard').getBoundingClientRect();
      return $('topMeters').getBoundingClientRect().bottom<=bar.top&&bar.bottom<=document.querySelector('.gaugeTabs').getBoundingClientRect().top
       &&Number.isFinite(cluster.readings().heat)&&cluster.readings(performance.now()+6001).heat===null
       &&$('heatValue').innerText.includes('°C')&&!$('heatFill').hidden;
    }""")
    ok("""()=>{
      const cfg=turboHeat.scale();
      if(cfg.green!==500||cfg.red!==900||turboHeat.glowStart(cfg)!==850)return false;
      const colors=[100,500,600,700,800,850,900,1200].map(t=>turboHeat.shade(t,cfg));
      if(colors[0]!=='rgb(49,222,140)'||colors[0]!==colors[1]||colors[6]!=='rgb(255,68,72)'||colors[7]!==colors[6])return false;
      if(new Set(colors).size!==6||turboHeat.shade(null,cfg)!=='')return false;
      for(const [t,progress] of [[225,25],[675,75],[900,100],[1200,100],[-5,0]]){
       turboHeat.paint(null);turboHeat.paint(t);
       if(parseFloat($('heatFill').style.width)!==progress)return false;
      }
      turboHeat.paint(null);
      return $('heatFill').hidden&&$('heatValue').innerText==='— °C';
    }""")
    p.locator('#heatCard').click()
    snap('scale')
    p.fill('#heatGreen','550')
    p.fill('#heatRed','500')
    click('Αποθήκευση κλίμακας')
    assert p.locator('#heatError').is_visible()
    p.fill('#heatGreen','100')
    p.fill('#heatRed','200')
    click('Αποθήκευση κλίμακας')
    wait("$('heatKind').textContent==='Δική μου κλίμακα'&&$('heatFill').style.width==='100%'")
    ok("$('heatCard').style.getPropertyValue('--temperature')==='rgb(255,68,72)'")
    p.wait_for_timeout(300)
    snap('red')
    ok("""()=>{
      const v=cluster.readings();
      return v.rpm===values['010C']&&v.boost===(values['010B']-values['0133'])/100&&v.source==='Μπαταρία'
       &&cluster.relative(180,100)===.8&&cluster.relative(90,100)===-.1&&cluster.relative(100,100)===0
       &&[0,null,undefined,NaN,Infinity].every(n=>cluster.relative(100,n)===null&&cluster.relative(n,100)===null)
       &&!dials.scale(gaugeDef('0105'))&&!dials.scale({c:'222005',unit:'V',unavailable:true})
       &&dials.scale({c:'222401',unit:'mbar'}).max===3000&&dials.scale({c:'222401',unit:'bar'}).max===3
       &&dials.scale({c:'222542',unit:'hPa'}).min===-50&&dials.scale({c:'222005',unit:'V'}).type==='voltage'
       &&!dials.scale({c:'222005',unit:'%'})&&!dials.scale({c:'222012',unit:'mV'})
    }""")
    p.evaluate('window.token=liveCycle')
    for c in ('010C','0142','0123','010B','0133'):flip(c)
    ok("token===liveCycle&&playing&&document.querySelectorAll('.dialFace').length===5")
    p.evaluate('scrollTo(0,0)')
    for w,h in ((320,640),(360,720),(390,820),(432,900),(600,900),(800,410),(980,820)):
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(140)
        ok("""()=>{
          const els=[...document.querySelectorAll('.clockBezel')].map(e=>e.getBoundingClientRect());
          const tabs=document.querySelector('.gaugeTabs').getBoundingClientRect();
          return els.length===3&&els.every((a,i)=>Math.abs(a.height-a.width)<1&&a.top===els[0].top
             &&a.bottom<tabs.top&&(!i||a.left>els[i-1].right)&&a.left>=0&&a.right<=innerWidth)
             &&document.documentElement.scrollWidth<=innerWidth+1&&
             [...document.querySelectorAll('.gauge')].every(e=>e.scrollWidth<=e.clientWidth+1)
             &&[...document.querySelectorAll('.clockValue')].every(e=>e.getComputedTextLength()<88)
        }""")
        if w in (320,390,800):snap(str(w))
    p.set_viewport_size(dict(width=390,height=820))
    p.locator('.openPlot[data-signal="010C"]').click()
    wait("plot?.id==='010C'&&plot.points.length>0")
    p.locator('#sheet .close').click()
    ok("dials.active('010C')&&liveCycle===token")
    flip('010C')
    ok("!dials.active('010C')&&dials.active('0142')&&!!$('g010C').querySelector('.trend')")
    flip('010C')
    click('Τούρμπο & EGR')
    wait("playing&&panel===2&&Number.isFinite(values['222401'])&&cluster.readings().volt!==null")
    flip('222401')
    ok("!!$('g222401').querySelector('.dialFace')&&$('g222401').innerText.includes('bar')")
    click('Λοιπά')
    wait("playing&&panel===extraPanel&&Number.isFinite(values['222005'])")
    click('Καταγραφή')
    click('Έναρξη καταγραφής')
    wait('liveLog?.data.length>0')
    flip('222005')
    wait("liveLog?.data.length>2&&cluster.readings().volt!==null")
    ok("liveLog.data.every(x=>panels[extraPanel].list.includes(x[1]))&&dials.active('222005')&&cluster.readings().volt===values['222005']")
    click('Κινητήρας')
    wait("playing&&panel===0&&dials.active('010C')&&Number.isFinite(values['010C'])")
    ok("""()=>{
       const el=$('g010C'),needle=el.querySelector('.dialNeedle'),face=el.querySelector('.dialFace');
       for(const sample of [0,3000,6000,7000,null,NaN,Infinity]){
         values['010C']=sample;updateGauge('010C');
         const valid=Number.isFinite(sample)&&sample<=6000;
         if((getComputedStyle(needle).display!=='none')!==valid)return false;
         if(valid&&parseFloat(face.style.getPropertyValue('--angle'))!==(sample/6000-.5)*232)return false;
         if(el.querySelector('.number').textContent!==(Number.isFinite(sample)?String(sample):'—'))return false;
       }
       return el.querySelector('.dialNeedle')===needle;
    }""")
    click('Έλεγχος αισθητήρων')
    ok("!$('topMeters')&&!cluster.available()&&!document.querySelector('.switchDial')")
    click('Όχημα')
    ok("!$('topMeters')&&!cluster.available()")
    p.reload()
    click('ΕΠΙΔΕΙΞΗ')
    wait("playing&&$('g010C')?.querySelector('.dialFace')!==null&&cluster.readings().rpm>0")
    ok("dials.active('010C')&&dials.active('0142')&&turboHeat.scale().red===200")
    p.locator('#heatCard').click()
    click('Επαναφορά ενδεικτικής κλίμακας')
    ok("turboHeat.scale().red===900")
    ok("""()=>{
     const before=reading;
     const decoded=engineField('222439',50);
     if(!decoded||decoded.unit!=='°C'||verifiedEngineValue(decoded,[0x1e,0x32])!==500)return false;
     return verifiedEngineValue(decoded,[255,255])===null&&verifiedEngineValue(decoded,[5])===null;
    }""")
    p.evaluate("disconnect()")
    ok("!$('topMeters')&&!cluster.available()")
    p.close()

    p=create(True)
    p.evaluate("""()=>{
       const old=K9K.request.bind(K9K);
       K9K.request=(id,act,data)=>{
        if(act==='send'&&['010C','010B','0133','0142','222005'].includes(data)){
          const sample={'010C':'7E8 04 41 0C 2E E0','010B':'7E8 03 41 0B B4',
            '0133':testStore.bad?'7E9 03 41 33 64':'7E8 03 41 33 64','0142':'7E8 04 41 42 36 B0','222005':'NO DATA'};
          testStore.requests.push([act,data]);
          return setTimeout(()=>receive(id,true,sample[data]),3);
        }
        old(id,act,data);
       };
    }""")
    p.evaluate("startSession('virtual',false)")
    wait("playing&&cluster.readings().boost===.8&&cluster.readings().volt===null&&values['0142']===14")
    ok("cluster.readings().rpm===3000&&document.querySelector('[data-clock=volt]').hidden&&!dials.active('010C')")
    ok("document.querySelector('[data-clock=boost] .clockValue').textContent==='0,80'")
    ok("cluster.readings(performance.now()+6001).boost===null&&cluster.readings(performance.now()+6001).volt===null")
    p.evaluate("testStore.bad=true")
    wait("cluster.readings().boost===null&&document.querySelector('[data-clock=boost] .clockValue').textContent==='—'")
    ok("testStore.requests.filter(r=>r[0]==='open').length===1")
    ok("getComputedStyle(document.querySelector('[data-clock=boost] .clockPointer')).display==='none'")
    p.evaluate("suspendLink()")
    ok("!cluster.available()")
    p.evaluate("disconnect()")
    assert not errors,errors
    browser.close()
    print('Turbo heat OK. Pre-turbine DID decoding, invalid replies, stale data, color interpolation, over-scale, settings validation, storage and reset.')
    print('Top dials OK in 7 layouts. RPM, relative boost, voltage source, stale/missing and foreign replies, toggles, plots, persistence, logging and single-session isolation OK.')
