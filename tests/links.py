from pathlib import Path
import os
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
url=(root/'build/K9K-Obd2-Doctor.html').as_uri()
output=Path(os.environ.get("TEST_OUTPUT",root/'build'))
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
    p=browser.new_page(viewport=dict(width=390,height=820),locale='el-GR')
    p.set_default_timeout(4500)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    def wait(expr):
        for _ in range(250):
            if p.evaluate(expr):return
            if errors:break
            p.wait_for_timeout(40)
        raise AssertionError((expr,errors,p.inner_text('body')[:400]))
    def click(name):
        p.get_by_role('button',name=name,exact=True).first.click()
    def close():
        p.locator('#sheet .close').click()
    def opens():
        return p.evaluate("testStore.requests.filter(r=>r[0]==='open').map(r=>r[1])")
    p.goto(url)
    for name in ['Bluetooth Classic','Wi-Fi','BLE']:
        click(name)
        assert 'Android' in p.inner_text('#sheet') and p.evaluate('!online&&!busy')
        close()
    p.add_init_script(path=str(root/'tests/bridge.js'))
    p.reload()
    p.evaluate("""()=>{
        const prev=K9K.request.bind(K9K);
        K9K.request=(id,action,data)=>{
            if(action==='devices'||action==='settings'){
                testStore.requests.push([action,data]);
                if(action==='settings'||data==='stop')return receive(id,true,'');
                if(testStore.hold){testStore.held=id;return}
                if(testStore.deny)return receive(id,false,'Δεν δόθηκε άδεια.');
                const bt=[{name:'Audio',address:'00:10:20:30:40:50'},
                    {name:'ELM <OBD>',address:'AA:BB:CC:DD:EE:FF'},
                    {name:'Bad',address:"malformed"}];
                return receive(id,true,JSON.stringify(bt));
            }
            if(action==='open'&&testStore.failOpen){
                testStore.requests.push([action,data]);return receive(id,false,'Διακοπή δοκιμής.');
            }
            return prev(id,action,data);
        };
    }""")
    assert not opens()
    click('BLE')
    assert p.locator('#elmList button').count()==2
    assert 'ELM <OBD>' in p.locator('#elmList button').first.inner_text()
    p.screenshot(path=str(output/'pickerBLE.png'))
    close()
    p.evaluate("testStore.hold=true")
    click('BLE')
    wait('testStore.held>0')
    close()
    assert p.evaluate("testStore.requests.some(r=>r[0]==='devices'&&r[1]==='stop')")
    click('Wi-Fi')
    p.evaluate("receive(testStore.held,true,'[]');testStore.hold=false")
    assert not p.locator('#elmList').count()
    click('Ρυθμίσεις Wi-Fi Android')
    assert p.evaluate("testStore.requests.some(r=>r[0]==='settings'&&r[1]==='wifi')")
    assert p.input_value('#elmHost')=='192.168.0.10' and p.input_value('#elmPort')=='35000'
    p.screenshot(path=str(output/'pickerWiFi.png'))
    for ip,port in [('1.1.1.1','80'),('127.0.0.1','23'),('elm.local','80'),
                    ('192.168.0.10','65536'),('10.0.0.1','0'),('10.0.0.1','aa')]:
        p.fill('#elmHost',ip)
        p.fill('#elmPort',port)
        click('Σύνδεση Wi-Fi')
        assert p.locator('#wifiError').is_visible() and not opens()
    p.fill('#elmHost','192.168.1.42')
    p.fill('#elmPort','12345')
    click('Σύνδεση Wi-Fi')
    for count,(label,address,status) in enumerate([
        ('Wi-Fi','wifi|192.168.1.42|12345','Wi-Fi'),
        ('BLE','ble|AA:BB:CC:DD:EE:FF','BLE'),
        ('Bluetooth Classic','AA:BB:CC:DD:EE:FF','Bluetooth')],1):
        if count>1:
            click(label)
            p.locator('#elmList button').first.click()
        wait("online&&playing&&values['010C']>0")
        assert status in p.inner_text('#linkPanel')
        assert opens()[-1]==address
        click('Όχημα')
        click(status+' & σύνδεση')
        assert address.replace('wifi|','').replace('ble|','').replace('|',':') in p.inner_text('#sheet')
        close()
        click('Έλεγχος αισθητήρων')
        click('Μετρήσεις')
        wait("playing&&values['010C']>0")
        assert len(opens())==count
        click('Διαχείριση σύνδεσης')
        click('Αποσύνδεση')
        wait("!online&&!busy&&!elmAddress")
        assert p.evaluate("testStore.requests.filter(r=>r[0]==='close').length")==count
    p.evaluate('testStore.deny=true')
    click('BLE')
    wait("$('elmList').innerText.includes('άδεια')")
    close()
    assert len(opens())==3
    click('Wi-Fi')
    p.evaluate('testStore.failOpen=true')
    p.fill('#elmHost','192.168.1.77')
    click('Σύνδεση Wi-Fi')
    wait("!online&&!busy&&!elmAddress&&lastError.includes('Διακοπή')")
    p.reload()
    click('Wi-Fi')
    assert p.input_value('#elmHost')=='192.168.1.42' and p.input_value('#elmPort')=='12345'
    assert not errors,errors
    browser.close()
    print('Connection UI simulation OK. Classic, Wi-Fi, BLE, offline preview, picker cancellation, permissions, addresses, single session across tabs, failed open and saved endpoint.')
