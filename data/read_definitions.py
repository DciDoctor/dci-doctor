"""Read-only field compiler for the pinned DDT export. Used by expand_dci.py."""
from pathlib import Path
import math,collections,struct,zipfile,hashlib,sys,re,json,gzip,csv,os,zlib
base=Path(__file__).resolve().parents[1]
def js(v):return json.dumps(v,separators=(',',':'),ensure_ascii=False,allow_nan=False).replace('<','\\u003c')
def sha(path):
 with open(path,'rb') as f:
  h=hashlib.sha256()
  for chunk in iter(lambda:f.read(1<<20),b''):h.update(chunk)
  return h.hexdigest()
def loadunit(z,n,file):return json.loads(z.read(file))
def exact(s):return re.fullmatch(r'21[0-9A-F]{2}|22[0-9A-F]{4}',s)
sensitive=re.compile(r'crypt|secret|security.?access|password|pass.?code|private.?key|seed.?key|pin.?code|transponder|immobili[sz]|anti.?d.marr|authenticat|key.?code|access.?code|clef.?(cod|ident)|code.?cl[eé]|carte.?cod|unlock.?key',re.I)
bad=collections.Counter()
def reject(reason,n):
 bad[reason]+=n
 return None
def number(x):return type(x) in (float,int) and math.isfinite(x) and abs(x)<1e16
def strip(s):return ' '.join(str(s).split()).strip()
def field(a,k,v,prefix,size):
 d=a['data'].get(k)
 if d is None:return reject('field missing',1)
 n,b,o=d.get('bitscount',8),v.get('firstbyte',0),v.get('bitoffset',0)
 order=v.get('endian') or a.get('endian')
 if not all(type(x)==int for x in [n,b,o]) or n<1 or o<0 or o>7 or order not in ('Big','Little') or b<=prefix or (b-1)*8+o+n>size*8:return reject('bit layout',1)
 if n>1024:return reject('oversize field',1)
 if order=='Little' and n>8 and (o or n%8):return reject('unaligned little endian',1)
 unit=strip(d.get('unit',''))
 sc=d.get('scaled',False)
 m,z,div=[d.get(k,default) for k,default in [('step',1),('offset',0),('divideby',1)]]
 if sc and (not all(number(x) for x in (m,z,div)) or not m or not div):return reject('invalid scale',1)
 if d.get('bytesascii') and (o or n%8):return reject('ascii alignment',1)
 flags=(order=='Little')+2*bool(d.get('signed'))+4*bool(sc)+8*bool(d.get('bytesascii'))
 labels={str(key):strip(val) for key,val in (d.get('lists') or {}).items() if str(key).lstrip('-').isdigit() and str(val).strip()}
 if sc and n>48:return reject('precision',1)
 if not sc:m,z,div=1,0,1
 return [strip(k),unit,(b-1)*8+o,n,flags,m,z,div,labels or None]
def compileUnit(a):
 group=collections.defaultdict(list);requests=0;fields=0
 for r in a.get('requests',[]):
  c=r.get('sentbytes','')
  if not exact(c):continue
  requests+=1
  data=r.get('receivebyte_dataitems') or {}
  count=len(data);fields+=count
  size=r.get('minbytes',0);reply=r.get('replybytes','')
  error=''
  if not data:error='empty'
  elif r.get('sendbyte_dataitems') or 'aftersales' in r.get('deny_sds',[]):error='restricted service'
  elif not reply.startswith(('61' if c[1]=='1' else '62')+c[2:]) or type(size)!=int or not len(c)//2<size<=512:error='response format'
  elif sensitive.search(r.get('name','')) or any(sensitive.search(k) for k in data):error='protected data'
  if error:
   group[c].append((None,count,error));continue
  result=[field(a,k,v,len(c)//2,size) for k,v in data.items()]
  valid=sorted([f for f in result if f],key=lambda x:(x[2],x[0]))
  group[c].append(([c,size,valid] if valid else None,len(valid),'invalid fields'))
 out={}
 for c,items in group.items():
  if any(row!=items[0][0] for row,n,e in items):
   reject('conflicting requests',sum(n for _,n,e in items));continue
  row,n,e=items[0]
  if row:
   out[c]=row
   reject('duplicate fields',n*(len(items)-1))
  else:
   for row,n,e in items:reject(e,n)
 return out,requests,fields
def tokens(m,cmds):
 legacy='2180' in cmds
 uds=all('22F1'+x in cmds for x in ['A0','8A','94','95'])
 for rec in m['autoidents']:
  dv=str(rec.get('diagnostic_version',''))
  if not dv.isdecimal() or int(dv)>255:continue
  fields=[str(rec.get(k,'')).upper().strip() for k in ('supplier_code','soft_version','version')]
  if not all(re.fullmatch(r'[A-Z0-9_. ,()/+\-]{1,128}',x) for x in fields):continue
  sup,sw,rev=fields
  if legacy:
   if re.fullmatch('[A-F0-9]{6}',sup):
    try:sup=bytes.fromhex(sup).decode('ascii').strip().upper()
    except UnicodeError:continue
   if re.fullmatch('[A-Z0-9_-]{1,3}',sup) and all(re.fullmatch('[A-F0-9]{4}',s) for s in (sw,rev)):
    yield ':'.join(['L',str(int(dv)),sup,sw,rev])
  if uds:
   vals=[]
   for part,did in zip(fields,['22F18A','22F194','22F195']):
    size=cmds[did].get('minbytes',3)-3
    if len(part)==2*size and re.fullmatch('[A-F0-9]+',part):
     try:
      dec=bytes.fromhex(part).decode('ascii').strip('\x00 ').upper()
      if re.fullmatch('[A-Z0-9_. ,()/+\\-]+',dec):part=dec
     except UnicodeError:pass
    vals.append(part)
   yield ':'.join(['U',str(int(dv)),*vals])
def session(cmds):
 flags=''
 for c,s in [('1003','U'),('10C0','K'),('1001','D'),('1081','E')]:
  r=cmds.get(c)
  if r and not re.search('programming|supplier session|manufacturing|plant session|security|erase|clear|write|reset',r.get('name',''),re.I) and not 'aftersales' in r.get('deny_sds',[]):flags+=s
 ident=('L' if '2180' in cmds else '')+('U' if all('22F1'+x in cmds for x in ['A0','8A','94','95']) else '')+('K' if '2181' in cmds else '')+('V' if '22F190' in cmds else '')
 return flags,ident
