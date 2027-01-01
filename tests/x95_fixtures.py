"""Construct ID fixtures, by project, with independent checks of the physical addresses."""
import csv,struct,gzip
from pathlib import Path
with open('data/signal_routes.csv',encoding='utf-8-sig')as f:
 routes=[r for r in csv.DictReader(f) if r['Project'] in ('X95','X95PH2')]
assert len(routes)==42
with open('signals/parameters.pack','rb') as f,open('build/x95.tsv','w') as dest:
 for r in routes:
  i=int(r['Index'])
  f.seek(8+8*(10000+i));offset,n=struct.unpack('>II',f.read(8))
  f.seek(offset);h,*rows=gzip.decompress(f.read(n)).decode().splitlines()
  tx,rx,session,flags,common=h.split('/')
  assert [tx,rx]==[r['TX'],r['RX']]
  if not rows:
   assert r['Address'] in ('F7','F8') and int(common)==5000+i
   continue
  for item in rows:
   key,uid=item.split('\t')
   assert key[0] in flags
   print(i,rx,key,uid,common,sep='\t',file=dest)
