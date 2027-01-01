from pathlib import Path
import os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
output=Path(os.environ.get("TEST_OUTPUT",root/'build'))
url=(root/'build/K9K-Obd2-Doctor.html').as_uri()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
    errors=[]
    def setup(native=False):
        q=browser.new_page(viewport={"width":390,"height":820},locale="el-GR")
        q.set_default_timeout(6000)
        q.on('pageerror',lambda e: errors.append(str(e)))
        if native:q.add_init_script(path=str(root/'tests/bridge.js'))
        q.goto(url)
        q.evaluate("""()=>{
          window.focusTimes={};
          new MutationObserver(()=>{
            if(!focusTimes.ready&&playing&&$('topMeters')&&!$('topMeters').hidden)focusTimes.ready=performance.now();
            if(!focusTimes.expanded&&$('wrap').classList.contains('dialFocus'))focusTimes.expanded=performance.now();
          }).observe($('wrap'),{attributes:true,childList:true,subtree:true,attributeFilter:['class','hidden']});
        }""")
        return q
    def wait(expr):
        for _ in range(310):
            if p.evaluate(expr):return
            if errors:break
            p.wait_for_timeout(45)
        raise AssertionError((expr,errors,p.inner_text('body')[:400]))
    def ok(expr):
        assert p.evaluate(expr),expr
    def click(text):
        p.get_by_role('button',name=text,exact=True).first.click()
    def snap(name):
        p.screenshot(path=str(output/(name+'.png')))
    full="$('wrap').classList.contains('dialFocus')"
    visible="!!$('head').offsetHeight&&!!$('measurementHeader')?.offsetHeight"
    hidden="!$('head').offsetHeight&&!$('measurementHeader').offsetHeight"
    width="document.querySelector('.clockBezel').getBoundingClientRect().width"
    p=setup()
    click('ΕΠΙΔΕΙΞΗ')
    wait('playing&&focusTimes.ready&&Number.isFinite(cluster.readings().heat)')
    ok(visible)
    p.evaluate("window.startCycle=liveCycle")
    before=p.evaluate(width)
    snap('dashboard-initial')
    wait(full)
    delta=p.evaluate('focusTimes.expanded-focusTimes.ready')
    assert 4900<=delta<6000,delta
    p.wait_for_timeout(360)
    ok(hidden)
    ok("liveCycle===startCycle&&playing&&$('nav').clientHeight>0")
    after=p.evaluate(width)
    assert after>before*1.05,(before,after)
    print('Automatic expansion OK. Delay %.0f ms. Diameter %.1f to %.1f px at 390 px.'%(delta,before,after))
    snap('dashboard-expanded')
    for w,h in [(320,640),(360,720),(390,820),(432,900),(600,900),(800,410),(980,820)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(110)
        ok("""()=>{
          const d=[...document.querySelectorAll('.clockBezel')].map(e=>e.getBoundingClientRect());
          const egt=$('heatCard').getBoundingClientRect(),nav=$('nav').getBoundingClientRect();
          return d.length===3&&d.every((r,i)=>r.width>0&&Math.abs(r.width-r.height)<1&&r.top===d[0].top&&r.top>=0&&r.left>=0
            &&r.right<=innerWidth&&r.bottom<egt.top&&r.bottom<nav.top&&(!i||r.left>d[i-1].right))&&
            egt.bottom<=document.querySelector('.gaugeTabs').getBoundingClientRect().top&&
            document.documentElement.scrollWidth<=innerWidth+1&&$('heatCard').scrollWidth<=$('heatCard').clientWidth+1;
        }""")
        if w in (320,800,980):snap('focus-'+str(w))
    p.set_viewport_size(dict(width=390,height=820))
    p.locator('[data-clock=boost]').click()
    ok(visible)
    ok("liveCycle===startCycle&&playing")
    p.wait_for_timeout(2200)
    ok(visible)
    wait(full)
    p.locator('#topMeters').press("Enter")
    ok(visible)
    click('Λοιπά')
    wait("playing&&panel===extraPanel")
    click('Καταγραφή')
    click('Έναρξη καταγραφής')
    wait("liveLog?.data.length>1")
    p.evaluate("window.rec=liveLog;window.logCount=rec.data.length")
    wait(full)
    ok("liveLog===rec&&rec.data.length>logCount")
    click('Μετρήσεις')
    ok(visible)
    ok("liveLog===rec&&playing")
    click('Έλεγχος αισθητήρων')
    ok("!!$('head').offsetHeight&&!$('topMeters')&&!$('wrap').classList.contains('dialFocus')")
    click('Όχημα')
    ok("!!$('head').offsetHeight&&!$('topMeters')")
    p.close()
    print('Seven layouts, touch, keyboard, 5s re-hide, uninterrupted logging, tab changes and EGT placement OK.')
    p=setup(True)
    p.evaluate("testStore.matchNew=true;startSession('simulator',false)")
    wait("playing&&!!$('topMeters')&&!$('topMeters').hidden")
    wait(full)
    ok(hidden)
    p.evaluate("suspendLink()")
    ok(visible)
    p.evaluate("resumeLink()")
    wait("playing&&!!$('topMeters')&&!$('topMeters').hidden")
    ok(visible)
    wait(full)
    p.locator('[data-clock=rpm]').click()
    click('Διαχείριση σύνδεσης')
    click('Αποσύνδεση')
    wait("!online&&!busy")
    ok("!!$('head').offsetHeight&&!$('topMeters')&&testStore.requests.filter(r=>r[0]==='open').length===1")
    assert not errors,errors
    browser.close()
    print('Simulated Android single session, suspend/resume, connection access and disconnect OK.')
