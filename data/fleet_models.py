"""Model-level catalog links. Project phases are alternatives, never merged at runtime."""
from pathlib import Path
import re,csv,json
root=Path(__file__).resolve().parents[1]
def data(file,name):
 return json.JSONDecoder().raw_decode((root/'assets'/file).read_text().split(name+'=',1)[1])[0]
routes=data('signalIndex.js','signalRoutes')
index=data('fleetIndex.js','fleetIndex')
units=data('ddt.js','ddtUnits')
addresses={'26':'UCH / BCM','27':'UPC','0B':'BMS 12 V','01':'ABS / ESP','04':'Διεύθυνση','29':'Κλιματισμός','51':'Καντράν'}
brand=''
models=[]
for row in (root/'assets/vehicles.js').read_text().splitlines():
 if row.startswith('brandModels('):brand=row.split("'")[1]
 if not re.match(r'^[a-z0-9]+-[^|]+\|',row):continue
 key,name,keys,*_=row.split('|')
 codes=keys.split()
 group=[(i,r) for i,r in enumerate(routes) if r[0] in codes and r[3]!='2C' and (r[7] or r[8] or r[10])]
 exact=[r[0] for i,r in group if str(i) in index['byRoute']]
 linked=sorted({r[0] for _,r in group})
 status='Κινητήρας και δίκτυο' if exact and any(r[3] not in ('7A','15') for _,r in group) else 'Διαδρομή κινητήρα' if exact else 'Μερική αντιστοίχιση δικτύου' if linked else 'Χωρίς αντιστοίχιση δικτύου'
 by_address=[' '.join(sorted({r[0] for _,r in group if r[3]==a})) for a in addresses]
 models.append([brand,name,key,status,' '.join(linked),' '.join(sorted(set(exact))),*by_address])
with (root/'data/fleet_models.csv').open('w',encoding='utf-8-sig',newline='') as f:
 out=csv.writer(f,lineterminator='\n')
 out.writerow(['Μάρκα','Μοντέλο','ID','Ενσωματωμένος κατάλογος','Έργα δικτύου','Έργα με αντιστοίχιση κινητήρα',*addresses.values()])
 out.writerows(models)
print('Rows',len(models),'with a project route',sum(bool(m[4]) for m in models),'with an engine identity route',sum(bool(m[5]) for m in models))
