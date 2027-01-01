"""Structural matrix of the packaged catalog, independent of any hardware."""
from pathlib import Path
import struct,gzip,json,os,csv
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
def data(file,name):
 return json.JSONDecoder().raw_decode((root/'assets'/file).read_text().split(name+'=',1)[1])[0]
index=data('fleetIndex.js','fleetIndex')
routes=data('signalIndex.js','signalRoutes')
pack=(root/'signals/parameters.pack').open('rb')
def record(i):
 pack.seek(8+8*i)
 pos,length=struct.unpack('>II',pack.read(8))
 pack.seek(pos)
 return gzip.decompress(pack.read(length)).decode().splitlines()
projects=set()
by_uid={}
eligible=[]
for i,r in enumerate(routes):
 if r[3]=='2C' or not (r[7] or r[8] or r[10]):continue
 eligible.append(i)
 projects.add(r[0])
 lines=record(10000+i)
 assert lines[0].split('/')[:2]==r[1:3]
 mappings={}
 for line in lines[1:]:
  fingerprint,k=line.split('\t')
  mappings.setdefault(r[5]+':'+fingerprint[2:],set()).add(int(k))
 for token,uid in index['byRoute'].get(str(i),{}).items():
  assert mappings[index['tokens'][int(token)]]=={uid}
  by_uid.setdefault(uid,i)
assert len(projects)==83 and len(by_uid)==240
print('Verified',len(eligible),'non-SRS catalog routes in',len(projects),'projects,',sum(map(len,index['byRoute'].values())),'exact engine route/identity pairs')
relevant=set(index['roles'])|set('222002 222003 222009 22240B 222001 222007 22240D 222801 22F410 22F442 22F404 22F42C 22F446 22F45E 21A0 21A1 21A2 21A3 21A6 21A9 21AA 2171 2121 22FD07 22FD08 22FD09 22FD0A 22FD38 22FD39 22FD3A 22FD3B 222831 222832 222833 222834'.split())
layouts=[]
for uid,i in by_uid.items():
 rows=json.loads(record(uid)[1])[1]
 layouts.append([i,uid,[r for r in rows if r[0] in relevant]])
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
 page=browser.new_page()
 page.goto((root/'build/K9K-Obd2-Doctor.html').as_uri())
 print(page.evaluate("""books=>{
 const counts={layouts:books.length,rpm:0,relativeBoost:0,volts:0,egt:0,injectors:0};
 for(const [index,uid,requests] of books){
  const groups=requests.map(([cmd,length,fields],n)=>fields.map((f,k)=>({cmd,f,n,k})));
  const defs=fleet.slots({index,uid,requests,groups,plan:{quick:groups.map((_,n)=>n)}});
  for(const [id,d] of Object.entries(defs)){
   if(!Number.isFinite(d.d)||!Number.isFinite(d.scale)||d.item.cmd!==d.c||!groups[d.item.n].includes(d.item))throw Error(uid+'/'+id);
  }
  for(const [id,unit] of Object.entries({'010B':'kPa','0133':'kPa','222005':'V','222439':'°C','0123':'bar','0142':'V','0104':'%','012C':'%','0146':'°C','015E':'L/h'})){
   if(defs[id]&&defs[id].unit!==unit)throw Error(uid+'/'+id+' '+defs[id].unit);
  }
  if(defs['010C'])counts.rpm++;
  if(defs['010B']&&defs['0133'])counts.relativeBoost++;
  if(defs['222005'])counts.volts++;
  if(defs['222439'])counts.egt++;
  const cyl=injectorIds.filter(i=>defs[i]);
  if(cyl.length===4)counts.injectors++;
  else if(cyl.length)throw Error('Partial injector set '+uid);
 }
 if(!counts.rpm||!counts.relativeBoost||!counts.volts||!counts.egt||!counts.injectors)throw Error('Empty matrix');
 return counts;
 }""",layouts))
 browser.close()
