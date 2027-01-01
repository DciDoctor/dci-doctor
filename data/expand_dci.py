"""Reproduce the append-only dCi expansion from v2.6.3, the same ecu.zip and projects.json.
Run python3 data/expand_dci.py <extracted-v2.6.3> <ecu.zip> <projects.json>.
Rebuild data/live_only.py and data/alert_profiles.py afterwards.
No runtime downloads, arbitrary CAN commands or VIN-only ECU selection.
"""
from pathlib import Path
import json,re,zipfile,sys,csv,hashlib,struct,gzip
from collections import defaultdict,Counter
from read_definitions import js,sha,compileUnit,session,tokens,bad
base=Path(__file__).resolve().parents[1]
old,source,projects=map(Path,sys.argv[1:])
assert sha(source)=='6d87b3d6cdb2d80e93fe59219600016da53c4788621c2e03b3f55dd4809da419'
assert sha(projects)=='d62d7670911b386ee80c86ddb40c8b3528787d5b6abfe4b78a8ea5415eca03dd'
assert (old/'signals/parameters.pack').stat().st_size==93292647
assets=base/'assets'
java=Path('src/gr/k9k/diagnostics')
def get(file,name):
 s=(old/'assets'/(file+'.js')).read_text().split(name+'=',1)[1]
 return json.JSONDecoder().raw_decode(s)[0]
def write(name,items):
 (assets/(name+'.js')).write_text(''.join('const '+k+'='+js(v)+';\n' for k,v in items.items()))
def loadcsv(name):
 return list(csv.reader((old/'data'/('signal_'+name+'.csv')).open(encoding='utf-8-sig')))
def savecsv(name,rows):
 with (base/'data'/('signal_'+name+'.csv')).open('w',encoding='utf-8-sig',newline='') as f:csv.writer(f).writerows(rows)
audit,groups,history=map(loadcsv,['audit','groups','routes'])
stats=json.loads((old/'data/signal_counts.json').read_text())
net=get('networks','carNetworks')
routes,demo,fixed=(get('signalIndex',s) for s in ('signalRoutes','signalDemo','fixedSignals'))
assert len(routes)==1053 and len(history)==1054
pr={v['code'].upper():v for v in json.loads(projects.read_text())['projects'].values()}
targets=set('X24 X62 X62PH2 X70 X70PH3 X81 X81PH2 X81PH3 X81PH4 X82 X82PH2 X83 X83PH2 X83PH3 H45 XFC XFCPH2 XFDPH2 XZG XZGPH2 XZGPH3 XDD XDE X1310 U60 X60A X60B P32 W205 X60'.split())
assert not set(net)&targets
z=zipfile.ZipFile(source)
db=list(json.loads(z.read('db.json')).items())
assert len(audit)==len(db)+1
pack=bytearray((old/'signals/parameters.pack').read_bytes())
def ptr(i):return struct.unpack_from('>II',pack,8+i*8)
def book(i):
 pos,size=ptr(i)
 if not size:return []
 return json.loads(gzip.decompress(pack[pos:pos+size]).split(b'\n',1)[1])[1]
def put(i,raw):
 assert 0<=i<20000 and ptr(i)==(0,0) and len(raw)<16000000,i
 block=gzip.compress(raw,compresslevel=6,mtime=0)
 assert len(block)<=4000000
 struct.pack_into('>II',pack,8+i*8,len(pack),len(block))
 pack.extend(block)
def store(i,label,rows):
 put(i,(','.join(r[0] for r in rows)+'\n'+js([label,rows])).encode())
def diesel(f):
 m=re.match(r'(EDC16CP33|EDC16CP42|EDC16C36|EDC16C41|EDC16P|EDC16|EDC17CP19|EDC17CP58|EDC17C11|EDC17C42|EDC17C84|EDC17|MD1CS006|MD1CS016|MD1G1|MDG1|SID309|SID310|SID321|SID307|SID305|CR61|P9X)[_-]',f,re.I)
 if m:return m[1].upper()
 if f.startswith('EDC_15C_'):return 'EDC15C'
 if f.startswith('N_P32M_ECM_M1D'):return 'M1D'
 return ''
def keys(m):return set(x.upper() for x in m['projects'])
def endpoint(p,a,proto):
 if proto=='KWP2000':return (a,a) if re.fullmatch('[A-F0-9]{2}',a) else ()
 if proto!='CAN':return ()
 if a=='7A':return ('7E0','7E8')
 if a=='15':return ('18DA15F1','18DAF115')
 if p not in pr:return ()
 tab=pr[p]
 name=tab['addressing'].get(a,[''])[0]
 for suf in (['_ext'] if '29b' in name or name.endswith('_29') else ['','_ext']):
  tx,rx=tab['dnat'+suf].get(a,''),tab['snat'+suf].get(a,'')
  if tx!=rx and len(tx)==len(rx) and all(re.fullmatch('[0-7][A-F0-9]{2}|18DA[A-F0-9]{4}',t) for t in (tx,rx)) and not {tx,rx}&{'7DF','7E0','7E8','18DA10F1','18DAF110'}:return (tx,rx)
 return ()
units=get('ddt','ddtUnits')
existing={v['label']:i for i,v in enumerate(units)}
oldindex=get('ddt','ddtIndex')
unitIds={}
engineAddrs={}
sigmeta={}
tracked=defaultdict(list)
denied=set()
engid=defaultdict(set)
secondary=defaultdict(set)
for i,(file,m) in enumerate(db):
 assert file==audit[i+1][1]
 addr,proto=m['address'],m['protocol']
 relevant=keys(m)&targets
 engine=addr in ('7A','15') and proto in ('CAN','KWP2000')
 fam=diesel(file) if engine else ''
 label=file[:-5]
 if not relevant and not engine:continue
 if addr in ('00','FF') or proto not in ('CAN','KWP2000'):continue
 doc=json.loads(z.read(file))
 obd=doc['obd']
 wire=(obd.get('send_id'),obd.get('recv_id')) if proto=='CAN' else (addr,addr) if obd.get('fastinit') else ()
 cmds={r['sentbytes']:r for r in doc.get('requests',[]) if 'sentbytes' in r}
 flags,ident=session(cmds)
 hits=set(tokens(m,cmds))
 validProjects=set()
 for p in sorted(relevant):
  part=(p,addr,proto)
  if not wire or wire!=endpoint(p,addr,proto):
   denied.add(part)
   continue
  tracked[part].append(i);validProjects.add(p)
 if validProjects:
  audit[i+1][4]=' '.join(sorted(set(audit[i+1][4].split())|validProjects))
  if not ptr(i)[1] and audit[i+1][5] in ('out_of_scope','no_supported_route'):
   rows,nr,nf=compileUnit(doc)
   count=sum(len(r[2]) for r in rows.values())
   if rows:store(i,m.get('ecuname') or label,list(rows.values()))
   audit[i+1][5:11]=['fingerprint' if hits and rows else 'common_only' if rows else 'no_eligible_reads',nr,nf,len(rows),count,len(hits)]
  sigmeta[i]=(flags,ident,hits)
 if not engine:continue
 # Never alias the auxiliary 29-bit ECM to the standard OBD address.
 known=existing.get(label)
 selected=(keys(m)&set(net))|validProjects
 if known is not None:
  units[known]['projects']=sorted(set(units[known]['projects'])|validProjects)
 elif fam and selected and wire==endpoint('',addr,proto) and ptr(i)[1] and hits:
  known=len(units);existing[label]=known
  units.append({'family':fam,'label':label,'projects':sorted(selected)})
 if known is not None:unitIds[known]=i;engineAddrs[known]=addr
 for code in hits:
  kind,rest=code.split(':',1)
  (secondary if addr=='15' else engid)[proto+':'+rest].add(known if known is not None else -1)
 if i%100==0:print('input',i,flush=True)
print('extra ECU definitions',len(units)-76,'project groups',len(tracked),'excluded conflicts',len(denied),flush=True)
assert len(unitIds)==len(units)
# No change to existing order, route IDs, indices or old request bodies.
for key,values in oldindex.items():
 engid[key].update(i for i in values if i>=0)
 if -1 in values and not engid[key]:engid[key].add(-1)
def indexOf(src):return {k:sorted(v) for k,v in sorted(src.items()) if any(i>=0 for i in v)}
write('ddt',{'ddtUnits':units,'ddtIndex':indexOf(engid),'dciSecondary':indexOf(secondary),'dciAddresses':[engineAddrs[n] for n in range(len(units))]})
metadata=get('identities','vehicleUnits')
idx=get('identities','identityIndex')
lookup={(x[0],x[2]):n for n,x in enumerate(metadata)}
oldplans=(old/java/'IdentityPlans.java').read_text()
plans=dict(t.split('=') for t in oldplans.split('for(String row : "')[1].split('"')[0].split())
hashes={}
def digest(i):
 if i not in hashes:
  hashes[i]={r[0]:hashlib.sha256(js(r).encode()).digest() for r in book(i)}
 return hashes[i]
def intersection(ids):
 same=set(digest(ids[0]).items())
 for n in ids[1:]:
  same.intersection_update(digest(n).items())
  if not same:return []
 keep=dict(same)
 return [r for r in book(ids[0]) if r[0] in keep] if keep else []
shared={tuple(map(int,r[1].split())):int(r[0]) for r in groups[1:]}
def group(ids):
 t=tuple(sorted(ids))
 if t not in shared:
  rows=intersection(t)
  if not rows:shared[t]=-2;return -2
  n=6199+len(groups);assert n<10000
  store(n,'Κοινές μετρήσεις · '+str(len(t))+' συμβατές εκδόσεις',rows)
  groups.append([n,' '.join(map(str,t)),len(rows),sum(len(r[2]) for r in rows)])
  shared[t]=n
 return shared[t]
freeCommon=iter(i for i in range(6053,6200) if not ptr(i)[1])
extras=set()
for (p,a,proto),ids in sorted(tracked.items()):
 if (p,a,proto) in denied:continue
 tx,rx=endpoint(p,a,proto)
 if not any(ptr(i)[1] for i in ids):continue
 if p in net and any(tx==r[0] or rx==r[1] for r in net[p][0]):continue
 sig=defaultdict(set)
 flags=set();ident=set()
 for i in ids:
  fl,identifiers,hits=sigmeta[i]
  flags.update(fl);ident.update(identifiers)
  for tok in hits:sig[tok].add(i)
 if not ident:continue
 marker=''.join(sorted(flags));idflags=''.join(sorted(ident))
 tuples={}
 for tok,choices in sorted(sig.items()):
  x=next(iter(choices))
  uid=group(choices) if len(choices)>1 else x if ptr(x)[1] else -3
  tuples[tok]=uid
  if 0<=uid<5000:audit[uid+1][-1]='yes'
 common=-1;both=[]
 if len(ids)>1 or not sig:
  both=intersection(ids)
  if both:
   common=next(freeCommon,None)
   if common is None:
    common=next(n for n in range(5000,6053) if not ptr(n)[1])
   store(common,'Κοινά πεδία · '+p+' / '+a,both)
 good=len(set(v for v in tuples.values() if 0<=v<5000))
 clusters=len(set(v for v in tuples.values() if v>=6200))
 name,long=pr.get(p,{}).get('addressing',{}).get(a,['ECM' if a=='7A' else a,a])[:2]
 n=len(routes)
 head='/'.join([tx,rx,marker,idflags,str(common)])
 put(10000+n,(head+'\n'+'\n'.join(t+'\t'+str(v) for t,v in tuples.items())).encode())
 routes.append([p,tx,rx,a,name,proto,len(ids),good,len(both),-1,clusters])
 history.append([n,p,a,proto,tx,rx,len(ids),good,len(both),clusters]);extras.add(p)
 net.setdefault(p,[[],[]])
 if a=='7A':continue
 plan=marker or '_'
 net[p][0].append([tx,rx,a,name,plan,long,proto])
 plans['/'.join([tx,rx,plan,p])]=idflags
 for i in ids:
  f,m=db[i]
  name0=m['ecuname'] or f[:-5]
  uid=lookup.get((name0,proto))
  if uid is None:
   uid=len(metadata);metadata.append([name0,sorted(keys(m)),proto]);lookup[(name0,proto)]=uid
  else:metadata[uid][1]=sorted(set(metadata[uid][1])|{p})
  for tok in sigmeta[i][2]:
   key=proto+':'+a+':'+tok[2:]
   li=idx.setdefault(key,[])
   if uid not in li:li.append(uid)
write('identities',{'identityIndex':idx,'vehicleUnits':metadata})
write('networks',{'carNetworks':net})
newplans=' '.join(k+'='+v for k,v in sorted(plans.items()))
assert len(newplans)<65535
(base/java/'IdentityPlans.java').write_text(oldplans.replace(oldplans.split('for(String row : "')[1].split('"')[0],newplans))
(base/'signals/parameters.pack').write_bytes(pack)
savecsv('groups',groups);savecsv('routes',history);savecsv('audit',audit)
print('projects',sorted(extras),'routes',len(routes),'families',len(groups)-1,'pack',len(pack),flush=True)
v=stats['coverage'];aud=audit[1:];used={int(row[0]) for row in aud if row[-1]=='yes'}
covers=set(int(y) for r in groups[1:] for y in r[1].split())
v.update(projects=len(net),routes=len(routes),family_tables=len(groups)-1,packed_size=len(pack),family_routes=sum(bool(r[10]) for r in routes),common_routes=sum(bool(ptr(i)[1]) for i in range(5000,6200)),family_files=len(covers),family_only_files=len(covers-used),identities_with_subset=len(covers|used),identified_files=len(used),identified_fields=sum(int(aud[i][9]) for i in used),unique_routes=sum(bool(r[7]) for r in routes),any_routes=sum(bool(r[7] or r[8]) for r in routes))
v.update(in_scope=sum(bool(r[4]) for r in aud),scope_fields=sum(int(r[7]) for r in aud if r[4]),route_files=sum(r[5] not in ('out_of_scope','no_supported_route') for r in aud),route_fields=sum(int(r[7]) for r in aud if r[5] not in ('out_of_scope','no_supported_route')),packed_fields=sum(int(r[9]) for r in aud),packed_reads=sum(int(r[8]) for r in aud),packed_files=sum(int(r[9])>0 for r in aud),files_with_fingerprint=sum(int(r[9])>0 and int(r[10])>0 for r in aud))
stats['excluded']=dict(Counter(stats['excluded'])+bad)
write('signalIndex',{'signalRoutes':routes,'signalDemo':demo,'fixedSignals':fixed})
(base/'data/signal_counts.json').write_text(json.dumps(stats,indent=2))
print('families',Counter(u['family'] for u in units))

