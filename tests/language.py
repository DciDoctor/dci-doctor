"""Language preference, offline live views and exports on simulated transports."""
import json, os, re
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
html = Path(os.environ.get("FLEET_HTML", root/"build/K9K-Obd2-Doctor.html"))
greek_word = re.compile(r"[Ά-ώ]{2,}")
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--disable-gpu'])
    errors = []
    p = browser.new_page(viewport={'width':390,'height':845},locale='en-GB')
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(6500)
    def wait(expr):
        for _ in range(400):
            if p.evaluate(expr):
                return
            p.wait_for_timeout(40)
        raise AssertionError((expr,errors,p.inner_text('body')[:300]))
    def click(name):
        p.get_by_role('button',name=name,exact=True).first.click()
    def english(area='body'):
        words = greek_word.findall(p.locator(area).inner_text())
        assert not words, (area, words[:20])
    def layout():
        for w,h in [(320,640),(360,720),(780,400),(390,845)]:
            p.set_viewport_size(dict(width=w,height=h))
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),w
    p.goto(html.resolve().as_uri())
    assert p.evaluate("document.documentElement.lang==='el'")
    layout()
    assert p.locator('#head [data-language] svg').count()==2
    click('English')
    english()
    assert p.locator('#head [data-language=en]').get_attribute('aria-pressed')=='true'
    layout()
    click('Ελληνικά')
    click('ΕΠΙΔΕΙΞΗ')
    wait('playing&&reading?.sweepDone')
    click('Όχημα')
    p.evaluate('window.sameVehicle=reading')
    assert p.locator('.languageSetting b').inner_text()=='Γλώσσα'
    assert p.locator('[data-language=el]').get_attribute('aria-pressed')=='true'
    click('English')
    assert p.evaluate("uiLang.code==='en'&&document.documentElement.lang==='en'&&online&&demo&&window.sameVehicle===reading")
    english()
    layout()
    for op in ['help()', 'colors()', 'settings()', 'linkSettings()', 'showSessions()', 'logMenu()', 'performanceMenu()']:
        p.evaluate(op)
        english('#sheet')
        p.evaluate('hide()')
    click('Live data')
    wait('playing&&reading?.sweepDone&&document.querySelectorAll(".clockTitle").length===3')
    wait("Number.isFinite(values['010C'])")
    english()
    layout()
    click('Other')
    wait("playing&&!!$('activeSensors')&&!$('activeSensors').hidden")
    p.locator('#activeSensors').click()
    p.locator('#activeModules [data-route="468"]').click()
    wait('playing&&!!document.querySelector(".ecuField")')
    p.get_by_text('Front left wheel speed',exact=True).first.wait_for()
    english()
    p.locator('.ecuField > button.text').first.click()
    wait("plot?.points?.length>0&&plot.s.src==='CAN:760'")
    english('#sheet')
    p.evaluate('hide();ecuLive.choose(-1)')
    wait('playing&&!ecuLive.selected()')
    click('Sensors')
    p.locator('#sensorSearch').fill('coolant')
    assert 'coolant' in p.inner_text('#meterResults').lower()
    english('#sheet')
    p.evaluate('hide()')
    click('Sensor check')
    click('Ignition on')
    p.locator('.haCheck input').first.check()
    click('Deviations')
    click('Start test')
    wait("!sensorAudit.running()&&demoRecords[0]?.audit?.status==='FAIL'")
    english()
    layout()
    for kind in ['HTML report','JSON data']:
        click('Export')
        with p.expect_download() as save:
            click(kind)
        output=save.value.path().read_text(encoding='utf-8')
        assert 'P0105-01' in output
        if kind.startswith('HTML'):
            assert '<html lang="en">' in output and '<script' not in output
            plain=re.sub('<[^>]*>',' ',output.split('</style>')[-1])
        else:
            assert json.loads(output)['simulated']
            plain=output
        assert not greek_word.search(plain), (kind,greek_word.findall(plain)[:25])
    p.reload()
    english()
    assert p.evaluate("document.documentElement.lang==='en'")
    click('Wi-Fi')
    english('#sheet')
    p.evaluate('hide()')
    click('DEMO')
    wait('playing&&reading?.sweepDone')
    click('Vehicle')
    assert p.locator('.languageSetting b').inner_text()=='Language'
    click('Ελληνικά')
    assert p.evaluate("online&&demo&&uiLang.code==='el'")
    click('Μετρήσεις')
    wait('playing')
    p.reload()
    assert p.evaluate("document.documentElement.lang==='el'") and 'ΕΠΙΔΕΙΞΗ' in p.inner_text('body')
    assert not errors,errors
    browser.close()
    print('Greek / English persistence, same demo session, charts, ABS, sensor search, audit, HTML, JSON and 4 layouts OK.')
