from pathlib import Path
import os
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
output = Path(os.environ.get("TEST_OUTPUT",root/'build'))
url = (root/'build/K9K-Obd2-Doctor.html').as_uri()
probe = """
window.pulses=[];window.buses=0;window.stopped=0;
const start=OscillatorNode.prototype.start, stop=OscillatorNode.prototype.stop;
OscillatorNode.prototype.start=function(at){
 window.pulses.push([this.frequency.value,this.type,at,this.context.state]);return start.call(this,at);
};
OscillatorNode.prototype.stop=function(...args){
 if(!args.length)window.stopped++;return stop.apply(this,args);
};
const connect=AudioNode.prototype.connect;
AudioNode.prototype.connect=function(node,...args){
 if(node===this.context.destination)window.buses++;
 return connect.call(this,node,...args);
};
"""
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),
        args=['--disable-gpu','--autoplay-policy=user-gesture-required'])
    errors=[]
    def setup(native=False):
        p=browser.new_page(viewport={"width":390,"height":820},locale="el-GR")
        p.set_default_timeout(12000)
        p.on('pageerror',lambda e: (errors.append(str(e)),print('Page error',str(e)[:160])))
        p.add_init_script(probe)
        if native:p.add_init_script(path=str(root/'tests/bridge.js'))
        p.goto(url)
        return p
    def wait(expr,arg=None):
        for i in range(260):
            if p.evaluate(expr,arg):return
            if errors:break
            p.wait_for_timeout(55)
        raise AssertionError((expr,errors,p.evaluate("window.mock||null"),p.inner_text('body')[:240]))
    def click(title):
        p.get_by_role('button',name=title,exact=True).first.click()
    def eq(expr):
        assert p.evaluate(expr),expr
    def snap(name):
        p.screenshot(path=str(output/(name+'.png')))
    def switch(container='#main'):
        return p.locator(container+' .buzzerSwitch')
    def garage():
        click('ΕΠΙΔΕΙΞΗ')
        wait('playing&&reading?.project==="X95"')
        click('Όχημα')
    def seen(kind):
        wait("k=>!$('liveNotice').hidden&&$('liveNotice').dataset.kind===k",arg=kind)
    p=setup()
    garage()
    assert switch().get_attribute('aria-checked')=='false'
    for w in [320,360,600,390]:
        p.set_viewport_size(dict(width=w,height=810))
        switch().scroll_into_view_if_needed()
        eq("document.documentElement.scrollWidth<=innerWidth")
        eq("Array.from(document.querySelectorAll('.buzzerSwitch b')).every(b=>b.scrollWidth<=b.clientWidth+1)")
    switch().click()
    p.evaluate('window.scrollTo(0,document.documentElement.scrollHeight)')
    p.wait_for_timeout(200)
    snap('buzzer-settings')
    eq("recall('buzzer',{}).enabled===true")
    p.reload()
    garage()
    assert switch().get_attribute('aria-checked')=='true'
    click('Δοκιμή ειδοποιήσεων')
    examples=[('limit','Υπέρβαση ορίου',[680]*3),('start','Έναρξη αναγέννησης DPF',[1240]*2),('end','Ολοκλήρωση αναγέννησης DPF',[880])]
    for k,title,expected in examples:
        p.evaluate('pulses.length=0')
        click(title)
        seen(k)
        wait('pulses.length>0')
        assert p.evaluate('pulses.map(p=>p[0])')==expected
        eq("pulses.every(p=>p[3]==='running')&&buses>0")
        if k=='start':snap('buzzer-start')
    click('Υπέρβαση ορίου')
    p.evaluate('stopped=0')
    switch('#sheet').click()
    eq('stopped>0&&!recall("buzzer",{}).enabled')
    p.evaluate('pulses.length=0')
    for k,title,_ in examples:
        click(title);seen(k)
    eq('pulses.length===0')
    p.reload();garage()
    assert switch().get_attribute('aria-checked')=='false'
    p.close()
    print('Web Audio in Chromium, user gesture required: 3 distinct patterns, settings persistence (on and off), immediate mute, muted visual alerts and narrow layouts OK.')
    p=setup(True)
    p.evaluate("""()=>{
      testStore.matchNew=true;persist('buzzer',{enabled:true});
      const record={ts:14,vin:'VF1BZ000001234567',model:'r-me3',project:'X95',vehicle:'Renault Megane 3 (X95)',vinVerified:true};
      persist('history',[record]);
    }""")
    p.reload()
    p.evaluate("""()=>{
      testStore.matchNew=true;
      window.mock={mode:1,count:10,oil:0,log:[],reads:[],wrong:false};
      const orig=K9K.request.bind(K9K);
      K9K.request=(id,act,c)=>{
       const values={'222056':mock.mode,'222434':0,'22254F':0,'222481':mock.count,'222114':mock.oil,'222115':0,'222063':0x2bc0,'222004':0x3e80,'222064':0x4b00};
       if(act!=='send'||!(c in values))return orig(id,act,c);
       const len=['222063','222004','222064'].includes(c)?2:1;
       let payload=(mock.wrong?'7E9 ':'7E8 ')+'0'+(3+len)+'62'+c.slice(2)+values[c].toString(16).padStart(2*len,'0').toUpperCase();
       mock.reads.push(c);
       setTimeout(()=>receive(id,true,payload),1);
      };
      new MutationObserver(()=>{
       if(!$('liveNotice').hidden)mock.log.push($('liveNotice').dataset.kind);
      }).observe($('liveNotice'),{childList:true});
      const button=document.createElement('button');button.textContent='Connect test device';
      button.onclick=()=>{button.remove();startSession('simulator',false)};document.body.prepend(button);
    }""")
    click('Connect test device')
    wait("playing&&selectedUnit()===50&&mock.reads.includes('222481')")
    eq("!demo&&mock.log.length===0&&pulses.length===0")
    p.evaluate("mock.mode=3")
    seen('start')
    snap('buzzer-live')
    eq("pulses.length===2&&mock.log.join()==='start'")
    p.evaluate("mock.count=11;mock.mode=1")
    seen('end')
    eq("pulses.length===3")
    p.evaluate("mock.oil=1")
    seen('limit')
    eq("pulses.length===6&&mock.log.join()==='start,end,limit'")
    p.evaluate("mock.reads.length=0;mock.wrong=true;mock.mode=2")
    wait("mock.reads.filter(x=>x==='222481').length>=2")
    eq("pulses.length===6&&mock.log.join()==='start,end,limit'")
    p.evaluate("reading.vinConflict=true;mock.reads.length=0")
    p.wait_for_timeout(1200)
    eq("mock.reads.length===0")
    p.evaluate("disconnect()")
    eq("!online&&$('liveNotice').hidden&&testStore.requests.filter(r=>r[0]==='open').length===1")
    p.close()
    assert not errors,errors
    print('Virtual X95/SID305: automatic input via serialized bridge, start, confirmed finish, oil limit, wrong CAN source, VIN conflict and disconnect OK.')
    browser.close()

