"""Verify VIN routing and decoder isolation across all packaged Mercedes entries."""
from pathlib import Path
import os,json,csv
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with (root/'data/signal_routes.csv').open(encoding='utf-8-sig') as f:
 by_project={p:[] for p in ['W205','VS10','VS11','X60B']}
 for row in csv.DictReader(f):
  if row['Project'] in by_project:by_project[row['Project']].append(int(row['Index']))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
 p=b.new_page(viewport={'width':320,'height':650})
 p.add_init_script(path=str(root/'tests/bridge.js'))
 p.goto((root/'build/K9K-Obd2-Doctor.html').as_uri())
 result=p.evaluate("""catalog=>{
   let count=0,nets=new Set(),routes=new Set();
   const check=(ok,name)=>{if(!ok)throw Error(name)};
   for(const m of vehicles.filter(v=>v.brand==='Mercedes-Benz')){
    const wmi=({'m-ci1':'WDF','m-ci2':'W1V','m-t':'W1V','m-vi':'WDF','m-xd':'WDF','m-gl':'WDC','m-a2':'W1K','m-b2':'W1K','m-cl2':'W1K'})[m.id]||'WDD';
    const vin=wmi+generation[m.id].code.slice(1,4)+'100AB123456';
    const project=m.projects[0]||'';
    const r=profileForVIN(vin,{},[{model:m.id,project,vin,vinVerified:true}]);
    check(r.model===m.id&&r.project===project,'route '+m.id);
    online=true;demo=false;sessionVIN=vin;physical=canMode=true;proto='6';prefs=autoProfile(r);
    connectedVehicle=reading={...r,vin,vinSources:{'0902':vin},modules:[],demo:false,network:{key:project}};
    check(mbLive.available(),m.id);
    const expected=catalog[project]||[],hits=sigIndices();
    check(hits.length===expected.length&&hits.every(i=>expected.includes(i)),m.id+' '+hits.join(','));
    if(hits.length){
     check(sigEligible(),m.id+' eligibility');
     hits.forEach(i=>{routes.add(i);const s=signalRoutes[i];check(s[0]===project,m.id+' extra project');});
     nets.add(project);
    }
    connectedVehicle=reading={...reading,vin:'WDD999000AB123456'};
    check(!mbLive.available()&&!sigEligible(),m.id+' changed VIN');
    count++;
   }
   check(mbHints('WDDABC100AB123456').length===0,'unknown type');
   check(profileForVIN('W1V420100AB123456',{},[]).model==='m-w420','ambiguous W420');
   return [count,nets.size,routes.size];
 }""",by_project)
 assert result==[13,4,62],result
 print('PASS: 13 model entries, 4 distinct networks, 62 catalog routes (including read-restricted and unsupported cases), vehicle mismatch rejected')
 b.close()
