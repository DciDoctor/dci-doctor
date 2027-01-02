"""Simulated ELM327. Synthetic VINs, no physical vehicle and no writes."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
cases=[
 ('SJNFCAJ10U','n-qa1','K9K','functional'),
 ('SJNFEAJ10U','n-qa1','R9M','uds'),
 ('SJNFAAJ11U','n-qa2','K9K','uds'),
 ('SJNFDNJ11U','n-qa2','R9M','functional'),
 ('SJNFDAJ11U','n-qa2','R9M','physical'),
 ('SJNFCAJ10U','n-qa1','K9K','protocol'),
 ('SJNJCAJ10U','n-qa1','K9K','rejectBroadcast'),
 ('SJNJEAJ10U','n-qa1','R9M','mixed'),
 ('SJNFAAJ11U','','','conflict'),('SJNFAAJ11U','','','truncated'),
 ('SJNFAAJ11U','','','foreign'),('SJNFAAJ11U','','','sequence'),
 ('SJNFBAJ11U','','','gasoline'),('SJNFAAJ11U','','','header')]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
 for prefix,model,family,scenario in cases:
  errors=[]
  p=b.new_page(viewport={'width':360,'height':845},locale='el-GR')
  p.on('pageerror',lambda e: errors.append(str(e)))
  p.set_default_timeout(12000)
  p.add_init_script(path=str(root/'tests/bridge.js'))
  p.goto((root/'build/K9K-Obd2-Doctor.html').as_uri())
  p.evaluate(r"""async ([prefix,mode])=>{
   const fallback=K9K.request.bind(K9K),v=prefix+'0123456';
   const single=(rx,h)=>rx+' '+hex(h.length/2)+h;
   const packet=(rx,h)=>{
    const rows=['1014'+h.slice(0,12),'21'+h.slice(12,26),'22'+h.slice(26)];
    if(mode==='sequence')rows[2]='23'+rows[2].slice(2);
    if(mode==='truncated')rows.pop();
    return rows.map(a=>rx+' 8 '+a.match(/../g).join(' ')).join('\r')
   };
   const ascii=s=>pack(Array.from(s,c=>c.charCodeAt(0)));
   let tx='7DF',headers=false;
   testStore.log=[];
   testStore.vin=v;
   testStore.safe=true;
   K9K.request=(id,act,cmd)=>{
    if(act!=='send'){
     if(['dtcErase','signals','identifyModule','audit'].includes(act))testStore.safe=false;
     return fallback(id,act,cmd);
    }
    if(cmd==='ATH1')headers=true;
    if(cmd==='ATSH7DF'||cmd==='ATSH7E0')tx=cmd.slice(4);
    if(mode==='header'&&cmd==='ATSH7E0'&&testStore.entered)tx='failed';
    if(cmd==='ATSH7DF')testStore.entered=true;
    testStore.tx=tx;
    testStore.log.push([tx,cmd]);
    if(/^(?:2E|27|31|14|04|34|35|36|37)/.test(cmd)||tx==='7DF'&&!/^(AT|01|0902)/.test(cmd))testStore.safe=false;
    const fn=tx==='7DF';
    let reply=cmd==='ATDPN'?(mode==='protocol'?'A0':'A6>'):cmd.startsWith('AT')?(tx==='failed'?'?':'OK'):'NO DATA';
    if(cmd==='0902'||cmd==='22F190'){
     const uds=cmd==='22F190';
     const correct=(testStore.changed||mode==='conflict'&&uds)?v.slice(0,-1)+'7':v;
     const pre=uds?'62F190':'490201';
     const foreign=packet('7E9',pre+ascii('SJNFDNJ11U0987654'));
     if(mode==='foreign')reply=foreign;
     else if(['uds','rejectBroadcast'].includes(mode)?!uds:mode==='mixed'?!uds:['functional','protocol','header'].includes(mode)?!fn||uds:false)reply='NO DATA';
     else reply=(fn?foreign+'\r':'')+single('7E8','7F'+cmd.slice(0,2)+'78')+'\r'+packet('7E8',pre+ascii(correct));
    }
    if(cmd.startsWith('01')){
     const data={'0100':'00180001','010C':'0C80','010D':'00','0142':'36B0','010B':'64','0133':'64','0123':'0BB8','0105':'78','0104':'4D','0110':'012C','010F':'50','015C':'80'}[cmd];
     if(data&&(!['functional','protocol','header','mixed'].includes(mode)||fn)){
      const answer='41'+cmd.slice(2)+data;
      reply=headers?single('7E8',answer):answer;
      if(headers&&fn)reply+='\r'+single('7E9',answer.replace('0C80','1770'));
     }
     if(cmd==='0100'&&(mode==='protocol'||(mode==='uds'&&headers)))reply='NO DATA';
    }
    if(mode==='rejectBroadcast'&&cmd==='ATSH7DF')reply='?';
    setTimeout(()=>receive(id,true,reply),1);
   };
   await startSession('emulator',false);
  }""",[prefix,scenario])
  def diag():
   return p.evaluate("""()=>[lastError,online,reading?.model,reading?.vinConflict,reading?.obdFunctional, motorLabel(reading), values['010C'],testStore.log.slice(-9),document.body.innerText.slice(0,218)]""")
  def wait(code):
   for k in range(150):
    if p.evaluate(code):return
    if errors:break
    p.wait_for_timeout(40)
   raise AssertionError([code,errors,diag()])
  if model:
   try:wait("playing && values['010C']===800 && values['0142']===14")
   except Exception as exc:raise AssertionError((scenario,diag(),errors)) from exc
   assert p.evaluate("""([m,f])=>reading.model===m&&reading.vin===testStore.vin&&motorLabel(reading).startsWith(f)&&
     !reading.project&&!sigEligible()&&!fleet.resolve(reading)&&vehicleStrip().includes(f)&&!reading.profileWarning&&
     mbLive.available()""",[model,family]),diag()
   assert p.evaluate("!!reading.obdFunctional")==(scenario in ('functional','protocol','mixed')),diag()
   assert p.evaluate("cluster.readings().volt===14 && cluster.readings().source==='Τάση ECU'"),diag()
   p.evaluate('navigate(7)')
   wait("!!$('nissanIdentity')&&!liveWorker")
   assert not p.evaluate("$('nissanIdentity').open")
   p.click('#nissanIdentity summary')
   assert prefix+'0123456' in p.inner_text('#nissanIdentity') and family in p.inner_text('#nissanIdentity')
   p.evaluate('navigate(8)')
   wait("!liveWorker")
   assert p.evaluate("testStore.tx==='7E0'"),diag()
   if scenario in ('functional','uds','mixed'):
    p.evaluate("testStore.log=[];sensorAudit.start()")
    result=p.evaluate("""()=>Object.values(testStore.archives).map(x=>JSON.parse(x.data)).find(x=>x.kind==='sensorAudit')?.audit""")
    assert result and result['vehicle']['engine_code']==family and result['mode_confirmed'],diag()
    assert p.evaluate("testStore.log.filter(x=>x[1]==='ATSH7DF').length<=2")
    assert result['modules']['ecm']['sensors']['ecm.rpm']['value']==800
    assert result['modules']['ecm']['sensors']['ecm.rail']['value']==300
    assert result['trace'][0]['request']==('0902' if scenario=='functional' else '22F190')
    assert result['trace'][0]['tx']==('7DF' if scenario=='functional' else '7E0')
    assert p.evaluate("testStore.tx==='7E0'"),diag()
    p.evaluate("testStore.changed=true;sensorAudit.again();sensorAudit.start()")
    assert p.evaluate("Object.values(testStore.archives).filter(x=>JSON.parse(x.data).kind==='sensorAudit').length===1 && document.body.innerText.includes('VIN κινητήρα')"),diag()
   if scenario=='physical':
    p.click('#mbActive')
    wait("document.querySelectorAll('#mbResults .ecuField').length===6")
    assert '800 rpm' in p.inner_text('[data-key="MB_7E8_010C"]')
    assert '1500 rpm' in p.inner_text('[data-key="MB_7E9_010C"]')
    assert 'Μονάδες Nissan' in p.inner_text('body')
    p.click('#closeActive')
    wait("testStore.tx==='7E0'")
  elif scenario=='header':
   assert p.evaluate("!online&&!sessionVIN&&!reading"),diag()
  elif scenario=='gasoline':
   assert p.evaluate("!motorLabel(reading)&&!mbLive.available()"),diag()
  else:
   assert p.evaluate("!reading?.vin&&!motorLabel(reading)&&!mbLive.available()"),diag()
   if scenario=='conflict':assert p.evaluate('reading.vinConflict')
  assert p.evaluate("testStore.safe"),diag()
  assert not errors,errors
  print('PASS',prefix,scenario,family,flush=True)
  p.close()
 b.close()
