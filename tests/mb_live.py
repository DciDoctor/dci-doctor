from pathlib import Path
import os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
 for mode in ('6','7'):
  errors=[]
  p=b.new_page(viewport={'width':360,'height':845},locale='el-GR')
  p.on('pageerror',lambda e: errors.append(str(e)))
  p.set_default_timeout(5800)
  p.add_init_script(path=str(root/'tests/bridge.js'))
  p.goto((root/'build/K9K-Obd2-Doctor.html').as_uri())
  def wait(code):
   for i in range(165):
    if p.evaluate(code):return
    if errors:break
    p.wait_for_timeout(40)
   raise AssertionError([code,errors,p.inner_text('body')[:270],p.evaluate('testStore.requests.slice(-6)')])
  assert p.evaluate("""()=>{
   const models=vehicles.filter(x=>x.brand==='Mercedes-Benz');
   for(const m of models){
    const vin='WDD'+generation[m.id].code.slice(1,4)+'000AB123456';
    const pair=profileForVIN(vin,{},[]);
    if(!vinModelFits(vin,m.id,m.projects[0])||!pair||pair.model!==(m.projects[0]==='VS11'?'m-w420':m.id))return false;
    if(vinModelFits(vin,'r-me3','X95')||vinModelFits('VF1BZ000001234567',m.id,m.projects[0]))return false;
   }
   const vin='W1V420100AB123456';
   return models.length===13&&profileForVIN(vin,{},[]).project==='VS11'&&
     profileForVIN(vin,{},[{vin,model:'m-t',project:'VS11',vinVerified:true}]).model==='m-t'&&
     !profileForVIN('WDDABC100AB123456',{},[])&&profileForVIN('WDD176100AB123456',{},[{vin:'WDD176100AB123456',model:'m-t',vinVerified:true}]).conflict;
  }""")
  p.evaluate(r"""protocol=>{
   const fallback=K9K.request.bind(K9K),simple=protocol==='6';
   const first=simple?'7E8':'18DAF110',second=simple?'7E9':'18DAF118',bad=simple?'760':'18DA10F1';
   const vin='WDD176100AB123456',v=pack(Array.from(vin,c=>c.charCodeAt(0)));
   let broadcast=false;
   K9K.request=(id,act,cmd)=>{
    if(act!=='send')return fallback(id,act,cmd);
    testStore.requests.push([act,cmd]);
    if(cmd==='ATSH7DF')broadcast=true;
    if(cmd==='ATSH7E0')broadcast=false;
    let reply=cmd==='ATDPN'?'A'+protocol:cmd.startsWith('AT')?'OK':'NO DATA';
    if(cmd==='0902'||cmd==='22F190'){
     const full=(cmd==='0902'?'490201':'62F190')+v;
     reply=first+' 1014'+full.slice(0,12)+'\r'+first+' 21'+full.slice(12,26)+'\r'+first+' 22'+full.slice(26);
    }
    if(cmd.startsWith('01')){
     const masks={'0100':'06410000180001','010C':'04410C0C80','010D':'03410D00','0142':'04414236B0'};
     const data=masks[cmd];
     if(data)reply=first+' '+data;
     if(data&&(broadcast||!simple)){
      if(!testStore.drop)reply+='\r'+second+' '+data.replace('0C80','1770').replace('36B0','300C');
      if(testStore.dupe&&cmd==='010C')reply+='\r'+second+' '+data;
      reply+='\r'+bad+' '+data;
     }
    }
    setTimeout(()=>receive(id,true,reply),4);
   };
   void startSession('emulator',false);
  }""",mode)
  wait("playing&&reading?.model==='m-a1'&&mbLive.available()")
  assert p.locator('#mbActive').count()==0
  p.evaluate("switchPanel(extraPanel)");wait("!!$('mbActive')&&playing")
  p.click('#mbActive')
  a,bid=('7E8','7E9') if mode=='6' else ('18DAF110','18DAF118')
  def key(rx,cmd):return f'[data-key="MB_{rx}_{cmd}"]'
  wait("document.querySelectorAll('#mbResults .ecuField').length===6")
  assert '800 rpm' in p.inner_text(key(a,'010C')) and '1500 rpm' in p.inner_text(key(bid,'010C'))
  assert '0 km/h' in p.inner_text(key(bid,'010D'))
  assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
  p.screenshot(path=str(root/'build'/('mb'+mode+'.png')))
  p.click(key(bid,'010C')+' button');wait("!!$('plotView')")
  assert bid in p.inner_text('#plotView')
  p.evaluate('testStore.dupe=true')
  wait("!plot&&document.querySelectorAll('#mbResults .ecuField').length===5")
  p.evaluate("testStore.dupe=false;testStore.drop=true")
  wait("document.querySelectorAll('#mbResults .ecuField').length===3")
  assert not p.locator(key(bid,'0142')).count()
  p.click('#closeActive');wait("!ecuLive.selected()&&playing")
  assert p.evaluate("!testStore.requests.some(r=>r[0]==='dtcErase'||r[0]==='send'&&/^(2E|27|31|14|04)/.test(r[1]))")
  if mode=='6':assert p.evaluate("testStore.requests.filter(r=>r[1]?.startsWith('ATSH')).at(-1)[1]==='ATSH7E0'")
  p.evaluate('navigate(8)');wait("!!$('mbActive')")
  p.evaluate('reading.vinConflict=true');assert not p.evaluate('mbLive.available()')
  assert not errors,errors
  print('PASS • 13 model hints, shared W420, CAN',mode,'two responders, wrong ID, duplicate, missing, plot, restoration, VIN guard')
  p.close()
 b.close()

