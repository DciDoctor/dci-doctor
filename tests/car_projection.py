"""Simulated Android WebView bridge. No head unit is involved."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
url=Path(os.environ.get("FLEET_HTML",base/'build/K9K-Obd2-Doctor.html')).resolve().as_uri()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
    p=browser.new_page(viewport={'width':360,'height':740})
    p.set_default_timeout(12000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.add_init_script(script=(base/'tests/bridge.js').read_text()+"""
window.carCalls=[];
K9K.carLanguage=en=>window.carEnglish=en;
K9K.carSource=value=>carCalls.push(value);
""")
    def wait(expr):
        for i in range(420):
            if p.evaluate(expr):return
            if errors:break
            p.wait_for_timeout(40)
        raise AssertionError((expr,errors,p.inner_text('body')[:160]))
    p.goto(url)
    assert p.evaluate("carEnglish===false")
    p.evaluate("testStore.matchNew=true;startSession('virtual',false)")
    wait('playing&&reading&&cluster.readings().rpm>0')
    assert p.evaluate('carCalls.at(-1)==="7E8"'),p.evaluate('[carCalls,!!reading.vin,sessionVIN===reading.vin,reading.profileWarning,source()]')
    p.evaluate('suspendLink()')
    assert p.evaluate('carCalls.at(-1)==="7E8"')
    p.evaluate('resumeLink()')
    wait('playing')
    p.evaluate('reading.vinConflict=true;carProjection.start()')
    assert p.evaluate("carCalls.at(-1)===''")
    p.evaluate('reading.vinConflict=false;carProjection.start()')
    assert p.evaluate('carCalls.at(-1)==="7E8"')
    p.evaluate('navigate(7)')
    assert p.evaluate("carCalls.at(-1)===''")
    p.locator('#carStatus').click()
    p.locator('[data-language=en]').click()
    assert p.evaluate('carEnglish')
    assert p.locator('#carStatus').get_attribute('aria-checked')=='false'
    p.evaluate('navigate(1)')
    wait('playing')
    assert p.evaluate("carCalls.at(-1)===''&&testStore.requests.filter(r=>r[0]==='open').length===1")
    p.evaluate('disconnect()')
    p.reload()
    p.evaluate('startSession("",true)')
    wait('playing')
    p.evaluate('navigate(7)')
    assert p.locator('#carStatus').get_attribute('aria-checked')=='false'
    p.locator('#carStatus').click()
    p.evaluate('navigate(1)')
    wait('playing')
    assert p.evaluate("carCalls.every(v=>v==='')&&carEnglish")
    assert not errors,errors
    browser.close()
    print('Android Auto simulated bridge: one session, suspend/resume, VIN conflict, tab exit, opt-out, language, reload and demo isolation OK.')
