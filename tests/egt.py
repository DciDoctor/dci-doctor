from pathlib import Path
import os
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
output=Path(os.environ.get("TEST_OUTPUT",root/'build'))
url=(root/'build/K9K-Obd2-Doctor.html').as_uri()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
    p=browser.new_page(locale='el-GR',viewport=dict(width=390,height=820),reduced_motion='no-preference')
    p.set_default_timeout(6000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    def wait(expr):
        for _ in range(310):
            if p.evaluate(expr):return
            if errors:break
            p.wait_for_timeout(40)
        raise AssertionError((expr,errors,p.inner_text('body')[:300]))
    def ok(expr):
        assert p.evaluate(expr),expr
    def click(text):
        p.get_by_role('button',name=text,exact=True).first.click()
    def close():
        p.locator('#sheet .close').click()
    def slider(t):
        p.evaluate("t=>{$('egtSlider').value=t;turboHeat.preview()}",t)
    p.goto(url)
    click('ΕΠΙΔΕΙΞΗ')
    wait("playing&&Number.isFinite(cluster.readings().heat)")
    ok("document.querySelectorAll('#main .egtHud').length===1&&!document.querySelector('.heatCard')")
    p.locator('#heatCard').click()
    ok("$('previewValue').textContent==='300 °C'")
    # Test the real frame callback at a midpoint and retarget it in the opposite direction.
    ok("""()=>{
      const raf=window.requestAnimationFrame, cancel=window.cancelAnimationFrame;
      let next=0,frames=new Map();
      const slider=$('egtSlider'),hud=$('egtPreview');
      const set=t=>{slider.value=t;turboHeat.preview()};
      const number=()=>parseFloat($('previewValue').textContent);
      const tick=t=>{const batch=[...frames.values()];frames.clear();batch.forEach(cb=>cb(t))};
      try{
        window.requestAnimationFrame=cb=>{frames.set(++next,cb);return next};
        window.cancelAnimationFrame=id=>frames.delete(id);
        set(900);
        if(hud.dataset.heat!=='red'||number()!==300||frames.size!==1)return false;
        tick(performance.now()+120);
        const mid=number();
        if(!(mid>580&&mid<625)||hud.style.getPropertyValue('--temperature')===turboHeat.shade(300,turboHeat.scale()))return false;
        if(Math.abs(parseFloat($('previewFill').style.width)-mid/9)>.15)return false;
        set(200);
        if(frames.size!==1||number()!==mid)return false;
        tick(performance.now()+190);
        if(number()<=200||number()>=mid)return false;
        tick(performance.now()+500);
        return number()===200&&!frames.size&&hud.dataset.heat==='normal';
      }finally{window.requestAnimationFrame=raf;window.cancelAnimationFrame=cancel}
    }""")
    for t,state in [(500,'normal'),(650,'normal'),(780,'normal'),(849,'normal'),(850,'near'),(900,'red'),(985,'red'),(260,'normal')]:
        slider(t)
        wait("$('previewValue').textContent==='"+str(t)+" °C'")
        ok("$('egtPreview').dataset.heat==='"+state+"'")
        glow=p.evaluate("getComputedStyle($('egtPreview'),'::before').animationName")
        assert (glow=='egtGlow')==(t>=850),(t,glow)
        ok("cluster.readings().heat<300&&$('heatCard').dataset.heat==='normal'")
        if t in (650,850,985):
            p.locator('#egtPreview').screenshot(path=str(output/('hud-'+str(t)+'.png')))
    p.emulate_media(reduced_motion='reduce')
    slider(950)
    ok("$('previewValue').textContent==='950 °C'&&getComputedStyle($('egtPreview'),'::before').animationName==='none'")
    ok("getComputedStyle($('egtPreview'),'::before').opacity>0")
    close()
    p.emulate_media(reduced_motion='no-preference')
    p.locator('#heatCard').click()
    click('Γράφημα EGT')
    wait("plot?.id==='222439'&&plot.points.length>0")
    ok("plot.points.every(x=>x.v<300)")
    close()
    click('DPF')
    wait("playing&&panel===1&&Number.isFinite(values['222439'])")
    ok("!$('g222439')&&document.querySelectorAll('#main .egtHud').length===1")
    ok("""()=>{
       turboHeat.paint(940);turboHeat.paint(null);
       return $('heatCard').dataset.heat==='empty'&&$('heatFill').hidden&&$('heatValue').textContent==='— °C';
    }""")
    # All user-selected values including the previous release's 1000 °C are retained.
    p.evaluate("persist('turbo_scale_v1_'+vehicleMeterKey(),{green:470,red:1000})")
    p.reload()
    click('ΕΠΙΔΕΙΞΗ')
    wait("playing&&Number.isFinite(cluster.readings().heat)")
    ok("turboHeat.scale().green===470&&turboHeat.scale().red===1000")
    for w,h in [(320,640),(360,720),(390,820),(432,900),(600,900),(800,410),(980,820)]:
        p.set_viewport_size(dict(width=w,height=h))
        ok("""()=>{
         const card=$('heatCard'),top=$('topMeters').getBoundingClientRect();
         const r=card.getBoundingClientRect(),tabs=document.querySelector('.gaugeTabs').getBoundingClientRect();
         return top.bottom<=r.top&&r.bottom<=tabs.top&&card.scrollWidth<=card.clientWidth+1&&
         card.querySelector('.egtName').getBoundingClientRect().right<=card.querySelector('.egtReading').getBoundingClientRect().left;
        }""")
    p.close()

    # Real connection code and decoder, virtual Android ELM replies for a matched X95/SID305.
    p=browser.new_page(locale='el-GR',viewport=dict(width=390,height=820))
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.add_init_script(path=str(root/'tests/bridge.js'))
    p.goto(url)
    p.evaluate("""()=>{
      persist('history',[{ts:42,vin:'VF1BZ000001234567',model:'r-me3',project:'X95',vehicle:'Renault Megane 3 (X95)',vinVerified:true}]);
    }""")
    p.reload()
    p.evaluate("""()=>{
      testStore.matchNew=true;
      testStore.egt=450;
      const orig=K9K.request.bind(K9K);
      K9K.request=(id,act,c)=>{
        if(act!=='send'||c!=='222439')return orig(id,act,c);
        const raw=Math.round(10*testStore.egt+2730).toString(16).padStart(4,'0');
        const packet=(testStore.wrong?'7E9 ':'7E8 ')+'05622439'+raw;
        setTimeout(()=>receive(id,true,packet.toUpperCase()),1);
      };
      startSession('simulator',false);
    }""")
    wait("playing&&!demo&&selectedUnit()===50&&cluster.readings().heat===450")
    ok("$('heatValue').textContent==='450 °C'&&$('heatCard').dataset.heat==='normal'")
    p.evaluate('testStore.egt=916.4')
    wait("$('heatCard').dataset.heat==='red'&&$('heatValue').textContent==='916,4 °C'")
    ok("traces.get('222439').every(q=>q.v===450||q.v===916.4)")
    p.locator('#heatCard').click()
    ok("!$('egtSlider')&&!$('egtPreview')")
    close()
    p.evaluate("testStore.wrong=true")
    wait("$('heatCard').dataset.heat==='empty'&&$('heatFill').hidden")
    ok("$('heatValue').textContent==='— °C'&&$('heatCard').hidden&&!traces.has('222439')")
    p.evaluate("disconnect()")
    ok("!$('heatCard')&&testStore.requests.filter(r=>r[0]==='open').length===1")
    print('EGT via simulated SID305 Android transport OK. Decoded 450 and 916.4 °C, unmodified chart samples, rejected 7E9, no live demo controls.')
    assert not errors,errors
    browser.close()
    print('EGT HUD OK. Single readout, warming and cooling interpolation, retarget, thresholds, reduced motion, invalid sample, preview isolation, retained user scale, selectable chart and seven layouts.')
