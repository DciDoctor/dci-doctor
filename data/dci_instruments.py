"""Emit new engine gauges and audit bindings, keeping all existing user IDs."""
import csv,json,gzip,struct,re,sys
from pathlib import Path
from collections import defaultdict, Counter
from functools import lru_cache
from read_definitions import js
from live_only import event
root=Path(__file__).resolve().parents[1]
a=root/'assets'
def data(s,name):return json.JSONDecoder().raw_decode(s.split(name+'=')[1])[0]
def read(n):return (a/(n+'.js')).read_text()
def saved(n):return (Path(sys.argv[1])/'assets'/(n+'.js')).read_text()
units=data(read('ddt'),'ddtUnits')
addresses=data(read('ddt'),'dciAddresses')
engineIndex=data(read('ddt'),'ddtIndex')
tables=read('signalIndex')
routes=data(tables,'signalRoutes')
fixed=data(saved('signalIndex'),'fixedSignals')
meters=data(saved('meters'),'meterDefs')
transports=data(saved('meters'),'meterTransport')
oldmap={r[1] for r in meters}
basekeys={tuple(r[:10]):r[10] for r in meters}
source={row['File']:row for row in csv.DictReader((root/'data/signal_audit.csv').open(encoding='utf-8-sig'))}
sig=(root/'signals/parameters.pack').open('rb')
def block(i):
 sig.seek(8+8*i)
 pos,size=struct.unpack('>II',sig.read(8))
 if not size:return ''
 sig.seek(pos)
 return gzip.decompress(sig.read(size)).decode()
@lru_cache(maxsize=32)
def book(i):
 s=block(i)
 return json.loads(s.split('\n',1)[1])[1] if s else []
def idOf(n):return int(source[units[n]['label']+'.json']['ID'])
# Only carry over a fixed dashboard role when both the field and the physical
# quantity are known at that DID. Each new ECU supplies its own scale and offset.
roles=defaultdict(set)
for c,(_,size,fields) in fixed['50'].items():
 if len(fields)!=1 or c in ['22F187','22F190','22FD80']:continue
 f=fields[0];roles[c].add((f[0],f[1]))
for c in ['222439','222005','222542','222801','222441','222442','222401','222402','222412','222413']:
 for r in fixed.values():
  if c in r and len(r[c][2])==1:
   name,u=r[c][2][0][:2]
   if name in {t[0] for t in roles[c]}:roles[c].add((name,u))
for i,u in enumerate(units):
 if i<76:continue
 meta=source[u['label']+'.json']
 transports.append(meta['Transport'])
 if addresses[i]!='7A':continue
 own={}
 for row in book(idOf(i)):
  cmd,n,fields=row
  prefix=len(cmd)//2
  if len(fields)==1 and (fields[0][0],fields[0][1]) in roles[cmd]:
   own[cmd]=row
  if n-prefix>40 or sum(f[3] for f in fields)>8*(n-prefix):continue
  for f in fields:
   name,unit,pos,width,fl,m,b,d,labels=f
   if labels or fl&8 or not fl&4 or not 8<=width<=32 or width%8 or pos%8 or not unit or event(name):continue
   if name not in oldmap and not re.search(r'^(?:fuel balancing control - cylinder [1-4]|Current cylinder-individual correction quantity|Boost pressure|Rail pressure|engine speed|battery voltage|temperature before turbine|mass air flow|oil temperature|fuel temperature|engine coolant temperature|atmospheric pressure|EGR valve position|CSF upstream temperature|CSF downstream temperature|intake air temperature|intake manifold pressure|soot mass in CSF)(?:$| - )',name,re.I):continue
   if re.search('config|memorized|traceability|freeze|history|fault|failure|stored value|security|password',name,re.I):continue
   if sum(v[2]==pos for v in fields)!=1:continue
   tpl=(cmd,name,unit,n-prefix,pos//8-prefix,width//8,m,b,d,fl&3)
   if tpl not in basekeys:
    basekeys[tpl]=[];meters.append([*tpl,basekeys[tpl]])
   if i not in basekeys[tpl]:basekeys[tpl].append(i)
 if own:fixed[str(i)]=own
(a/'meters.js').write_text('// Numeric read definitions for live instruments\nconst meterTransport='+js(transports)+';\nconst meterDefs='+js(meters)+';\n')
(a/'signalIndex.js').write_text(tables.split('fixedSignals=')[0]+'fixedSignals='+js(fixed)+';\n')
codes={r[0] for r in meters}
path=Path('src/gr/k9k/diagnostics/MeasureReads.java')
text=(Path(sys.argv[1])/path).read_text()
old=text.split('Arrays.asList("')[1].split('"')[0]
codes.update(old.split())
assert all(re.fullmatch('21[0-9A-F]{2}|22[0-9A-F]{4}',c) for c in codes)
new=' '.join(sorted(codes));assert len(new)<64000
(root/path).write_text(text.replace(old,new))
meta=json.loads((root/'data/signal_counts.json').read_text())
meta['coverage']['fixed_gauge_ecus']=len(fixed)
(root/'data/signal_counts.json').write_text(json.dumps(meta,indent=2))
print('New meters',len(meters)-5599,'DIDs',len(codes),'fixed gauges',len(fixed),'engine profiles',len(units))
with (root/'data/dci_coverage.csv').open('w',encoding='utf-8-sig',newline='') as f:
 out=csv.writer(f);out.writerow(['ECU','Ορισμός','Διεύθυνση','Έργα','Υπογραφές','Πεδία βάσης','Πρόσθετα όργανα','Σταθερά όργανα'])
 for i,u in enumerate(units):
  s=source[u['label']+'.json']
  out.writerow([u['family'],u['label'],addresses[i],' '.join(u['projects']),s['Identities'],s['Packed fields'],sum(i in r[10] for r in meters),len(fixed.get(str(i),{}))])
# Extend plausibility checks only with matching engineering units, measured
# quantities and known request identifiers. No generic writes or DTC maps.
originals={k:json.loads((root/'data/audit'/(k.lower()+'.json')).read_text()) for k in ['X95','X38','X43','X91','X91PH3']}
x=originals['X95']
patterns=defaultdict(set)
references=defaultdict(list)
for obj in originals.values():
 for role,module in obj['modules'].items():
  for v in module.get('variants',[]):
   for name,f in v['signals'].items():
    if role!='ecm':references[role,f['cmd'],f['field']].append((name,f))
    if f.get('reject_bits') or name=='ecm.brake':continue
    patterns[role,f['cmd'],f['field']].add(name)
# Explicit, reviewed aliases. Each value still uses its own module's position,
# length, endian convention and scaling. Never derive battery SoC from voltage.
aliases={
 'uch':{'228000 BATT_VOLTAGE':'voltage','210C BATT_VOLTAGE':'voltage',
        '2144 D_BatVoltage':'voltage','2144 D_ExternalTemperature':'ambient',
        '22FD05 BAT_VOLTAGE':'voltage','22FD06 D_ExternalTemperature':'ambient'},
 'upc':{'2102 I_BATT_VOLTAGE_mes':'voltage','2122 BatteryVoltage_USM':'voltage','2207D3 BatteryVoltage_USM':'voltage'},
 'cluster':{'22020B Supply voltage':'voltage','222006 BatteryVoltageMeasurement':'voltage','222006 Wire Input_Battery':'voltage'},
 'abs':{'22012F Supply voltage':'voltage','21C2 Tension d alimentation':'voltage'},
 'hvac':{'2121 D_BatVoltage':'voltage'}
}
for role,fields in aliases.items():
 for k,signal in fields.items():
  c,label=k.split(' ',1);patterns[role,c,label].add(role+'.'+signal)
doorfields={'DoorsStatus.'+a+'_door_status':'uch.door_'+b for a,b in [('Front_left','fl'),('Front_right','fr'),('Rear_left','rl'),('Rear_right','rr')]}
roles={(m['tx'],m['rx']):role for role,m in x['modules'].items() if 'variants' in m}
@lru_cache(maxsize=None)
def exact_fields(role,i):
 result={};invalid=set()
 for c,size,fs in book(i):
  for field in fs:
   title,unit,pos,width,fl,m,b,d,labels=field
   keys=patterns.get((role,c,title))
   if role=='uch' and c=='22FD02' and title in doorfields and labels=={'0':'Closed','1':'Open'} and width==1 and fl==0:
    key=doorfields[title]
    if key in result:invalid.add(key);continue
    result[key]=dict(cmd=c,length=size-len(c)//2,bit=pos-len(c)*4,bits=width,scale=1,offset=0,divisor=1,field=title)
    continue
   # Only reuse a state or validity bit when the complete data layout matches.
   refs=references.get((role,c,title),[])
   matches={}
   for k,v in refs:
    if (v['length'],v['bit'],v['bits'])!=(size-len(c)//2,pos-len(c)*4,width):continue
    if (v.get('endian')=='little',v.get('signed',False))!=(bool(fl&1),bool(fl&2)):continue
    if width==1 and not x['catalog'][k]['unit'] and (not labels or labels.get('0')!=labels.get('1')):
     matches[k]=v
    elif width>1 and fl&4 and not fl&8 and not labels and unit.replace('Volt','V')==x['catalog'][k]['unit'] and (m,b,d)==(v['scale'],v['offset'],v['divisor']):
     matches[k]=v
   if len(matches)==1:
    k,v=next(iter(matches.items()))
    if k in result:invalid.add(k)
    result[k]=v;continue
   if not keys or len(keys)!=1 or width>32 or fl&8 or labels or not fl&4:continue
   key=next(iter(keys))
   if unit.replace('Volt','V')!=x['catalog'][key]['unit'] or unit in ('','-'):continue
   if key in result:
    # When a dedicated record and a composite record describe the same
    # measurement, select the dedicated record by name and engineering unit.
    old=result[key]['cmd']
    if old!=c and role in aliases and c+' '+title in aliases[role]:
     if old not in ['2144','2122']:continue
    else:invalid.add(key);continue
   f=dict(cmd=c,length=size-len(c)//2,bit=pos-len(c)*4,bits=width,scale=m,offset=b,divisor=d,field=title)
   if fl&1:f['endian']='little'
   if fl&2:f['signed']=True
   elif width>=8:f['invalid']=[2**width-1]
   result[key]=f
 return {k:v for k,v in result.items() if k not in invalid}
engineids={idOf(i) for i in range(len(units)) if addresses[i]=='7A'}
variants={};allsets=[];uniques={};num=Counter()
for n,r in enumerate(routes):
 project,tx,rx,addr,title,proto=r[:6]
 role=roles.get((tx,rx))
 if not role or proto!='CAN' or role=='ecm' and addr!='7A':continue
 seen=set()
 for v in originals.get(project,{}).get('modules',{}).get(role,{}).get('variants',[]):seen.update(v['ids'])
 choices=defaultdict(set);methods=defaultdict(set)
 for line in block(10000+n).splitlines()[1:]:
  token,i=line.split('\t');choices[token[2:]].add(int(i));methods[token[2:]].add(token[0])
 pick=defaultdict(list)
 for token,ids in choices.items():
  if token in seen or len(ids)!=1:continue
  i=next(iter(ids))
  if i<0:continue
  if role=='ecm':
   candidates=engineIndex.get('CAN:'+token,[])
   if not candidates or -1 in candidates:continue
   if i<5000 and i not in engineids:continue
   if i>=5000 and not all(idOf(j) in engineids for j in candidates):continue
  pick[i,''.join(sorted(methods[token]))].append(token)
 for (i,method),ids in pick.items():
  fields=exact_fields(role,i)
  if not fields:continue
  name=block(i).split('\n',1)[1].split('",',1)[0].strip('["')[:96]
  key=js(fields)
  if key not in uniques:uniques[key]=len(allsets);allsets.append(fields)
  variants.setdefault(project,{}).setdefault(role,[]).append([name,sorted(ids),uniques[key],method])
  num[role]+=len(ids)
data={'fields':allsets,'projects':{k:v for k,v in variants.items() if v}}
(root/'data/dci_audit.json').write_text(js(data))
print('Audit extensions',len(data['projects']),'projects',num,'unique layouts',len(allsets))

