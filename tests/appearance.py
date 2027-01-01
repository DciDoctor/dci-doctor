from pathlib import Path
import os,xml.etree.ElementTree as ET
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
output=Path(os.environ.get("TEST_OUTPUT",root/'build'))
url=(root/'build/K9K-Obd2-Doctor.html').as_uri()
ns='{http://schemas.android.com/apk/res/android}'
src=ET.parse(root/'res/drawable/doctor_motor.xml').getroot()
inset=float(src.attrib[ns+'inset'].strip('%'))/100
assert src[0].attrib[ns+'src']=='@drawable/doctor_mark'
icon=ET.parse(root/'res/drawable-v33/icon.xml').getroot()
assert icon.find('monochrome').attrib[ns+'drawable']=='@drawable/doctor_mono'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
    p=browser.new_page(locale='el-GR')
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.goto(url)
    assert p.evaluate("['.doctorMark','.launchArt'].every(s=>getComputedStyle(document.querySelector(s)).backgroundImage.includes('data:image/png;base64,'))")
    for w,h in [(320,640),(360,720),(390,820),(432,900),(600,900),(512,320),(570,320),(640,360),(800,410),(980,820)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(120)
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
        assert p.evaluate("document.querySelector('.launchTitle h1').scrollWidth<=document.querySelector('.launchTitle h1').clientWidth+1"),w
        assert p.locator('.launchButtons button').count()==4
        for label in ('Bluetooth Classic','Wi-Fi','BLE'):
            assert p.get_by_role('button',name=label,exact=True).is_visible()
        assert p.evaluate("[...document.querySelectorAll('.linkChoice')].every(b=>b.scrollWidth<=b.clientWidth+1&&b.clientHeight>=44)"),w
        assert p.get_by_role('button',name='ΕΠΙΔΕΙΞΗ',exact=True).is_visible()
        assert p.evaluate("document.querySelector('.launchButtons .action.line').getBoundingClientRect().bottom<=innerHeight+1"),w
        a=p.locator('.launchHero').bounding_box()
        b=p.locator('.launchButtons').bounding_box()
        assert a['x']+a['width']<=b['x'] or a['y']+a['height']<=b['y'],(w,a,b)
        if w in [320,390,512,600,640,800]:
            p.screenshot(path=str(output/('buzzer-home'+str(w)+'.png')))
    # Render a simulated launcher mask at the 72dp viewport of a 108dp layer.
    p.evaluate("""inset=>{
        const art=getComputedStyle(document.querySelector('.doctorMark')).backgroundImage;
        document.body.replaceChildren();
        const bg=document.createElement('div');
        bg.style.cssText='display:flex;align-items:center;gap:18px;padding:20px;background:#243648;width:max-content';
        document.body.appendChild(bg);
        for(const [size,round] of [[192,50],[120,28],[48,50],[32,20]]){
            const item=document.createElement('span');
            item.style.cssText='background-color:#051221;display:inline-block;background-position:center;background-repeat:no-repeat;';
            item.style.width=item.style.height=size+'px';item.style.borderRadius=round+'%';
            item.style.backgroundSize=(((1-2*inset)*108/72)*100)+'%';
            item.style.backgroundImage=art;
            bg.appendChild(item);
        }
    }""",inset)
    p.locator('body>div').screenshot(path=str(output/'buzzer-launcher.png'))
    assert not errors,errors
    browser.close()
    print('Offline art OK in 10 layouts; simulated round and rounded-square launcher masks rendered. Android 13 monochrome vector reference OK.')

