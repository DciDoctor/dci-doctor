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
    p.set_default_timeout(8000)
    nav('Λοιπά')
    wait("playing&&!!$('activeSensors')&&!$('activeSensors').hidden")
    for route,label in [(475,'Τροφοδοσία οπτικού αισθητήρα'),(468,'Ταχύτητα εμπρός αριστερού τροχού'),(476,'Κατάσταση μίζας'),(484,'Πίεση υπερπλήρωσης')]:
        choose(route)
        wait('playing&&!!document.querySelector(".ecuField")')
        field=p.locator('.fieldName').filter(has_text=label).first
        field.wait_for(state='attached')
        assert field.is_visible()
        assert p.locator('.ecuField .sourceLabel').count()==0
        if route==468:
            p.screenshot(path=str(output/'greek-abs.png'))
            assert p.locator('.fieldName').count()==6
            assert 'Ταχύτητα πίσω δεξιού τροχού' in p.inner_text('#moduleFields')
            p.locator('.ecuField > button.text').first.click()
            wait("plot?.points?.length>0&&plot.s.src==='CAN:760'&&plot.id.startsWith('SIG468_')")
            p.evaluate('hide()')
            field.click()
            assert p.locator('.sourceLabel').inner_text()=='Vitesse roue avant gauche'
            p.wait_for_timeout(500)
            assert p.locator('.sourceLabel').inner_text()=='Vitesse roue avant gauche'
            field.click()
            assert p.locator('.sourceLabel').count()==0
        if route==475:
            p.screenshot(path=str(output/'greek-uch.png'))
        if route==476:
            p.screenshot(path=str(output/'greek-upc.png'))
        ok("document.documentElement.scrollWidth<=innerWidth+1")
    p.locator('#closeActive').click()
    wait("playing&&panel===4&&!!$('manageMeters')")
    p.locator('#manageMeters').click()
    q=p.locator('#sensorSearch')
    for term in ['υπερπληρωσης','boost pressure','222401']:
        q.fill(term)
        assert p.locator('[data-meter="D222401_0"] strong').inner_text()=='Πίεση υπερπλήρωσης',term
    q.fill('rail pressure sensor voltage')
    assert 'Τάση αισθητήρα πίεσης ράγας καυσίμου' in p.inner_text('#meterResults')
    q.fill('πίεση')
    p.screenshot(path=str(output/'greek-search.png'))
    ok("document.documentElement.scrollWidth<=innerWidth+1")
    assert not errors,errors
    print('Greek UI, X95 demo, 4 modules, original French on demand and search in Greek, English and by DID OK.')
    browser.close()
