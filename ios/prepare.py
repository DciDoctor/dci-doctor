"""Bundle the shared dashboard and the verified Android catalog in the Xcode project.
The distributed iOS project already includes the outputs. Run in Doctor/ios for regeneration.
"""
import base64,gzip,json,os,re,shutil,struct,subprocess,sys
from pathlib import Path
here=Path(__file__).resolve().parent
root=here.parent
subprocess.run([sys.executable,str(root/'tools/prepare_catalog.py')],check=True)
java=root/'src/gr/k9k/diagnostics'
def js(o):return json.dumps(o,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
def src(n):return (java/(n+'.java')).read_text()
def group(n):return set(src(n).split('Arrays.asList("')[1].split('"')[0].split())
subprocess.run([sys.executable,str(root/'standalone.py')],check=True)
direct=group('Commands')|group('MeasureReads')
plans=dict(t.split('=') for t in src('IdentityPlans').split('for(String row : "')[1].split('"')[0].split())
audit={'7DF':['*',['0100'],False],'752':['772',['1902FF'],False]}
for line in src('AuditAllow').splitlines():
 if not 'case "' in line:continue
 tx,commands,rx=re.search(r'case "(\w+)": return " (.*?) "\.contains.*\? "(\w+)" : null;',line).groups()
 audit[tx]=[rx,commands.split(),'1904[' in line]
assert len(plans)==1513 and len(audit)==8
blocked={}
for ids,s in re.findall(r'add\("([0-9,]+)","([^"]+)"\);',src('EventRows')):
 bits=gzip.decompress(base64.b64decode(s))
 rows=[i*8+j for i,n in enumerate(bits) for j in range(8) if n&(1<<j)]
 for uid in ids.split(','):blocked[uid]=rows
assert len(blocked)>3000
allow=direct|set('ATFCSM0 ATFCSM1 ATCRA ATAR ATCAF1 ATCFC1 ATFCSD300005 ATFCSD300000 ATST64 ATST00 ATD ATSP7 ATSP9 ATAL ATFI ATCM1FFFFFFF ATCM7FF 1001 1003 1081 10C0 2181'.split())
def headers(tx,rx):
 if len(tx)==2:allow.add('ATSH81'+tx+'F1');return
 if len(tx)==8:allow.add('ATCP'+tx[:2])
 allow.update(('ATSH'+tx[-6:],'ATCRA'+rx,'ATFCSH'+tx,'ATCF'+rx))
for key in plans:headers(*key.split('/')[:2])
for tx,(rx,cmds,snap) in audit.items():
 if tx!='7DF':headers(tx,rx)
 allow.update(cmds)
pack=root/'signals/parameters.pack'
with pack.open('rb') as f:
 assert f.read(8)==b'K9KP0001'
 table=list(struct.iter_unpack('>II',f.read(160000)))
 for i,(off,n) in enumerate(table):
  if not n:continue
  f.seek(off)
  data=gzip.decompress(f.read(n)).split(b'\n',1)[0].decode()
  if i>=10000:
   headers(*data.split('/')[:2])
  else:
   commands=data.split(',')
   assert all(re.fullmatch(r'21[0-9A-F]{2}|22[0-9A-F]{4}',c) for c in commands)
   skip=set(blocked.get(str(i),[]))
   allow.update(c for j,c in enumerate(commands) if j not in skip)
assert not any(c.startswith(('04','14','27','2E','31','34','35','36','37','3D')) for c in allow)
assert all(re.fullmatch('[A-Z0-9]{2,16}',c) for c in allow)
(here/'allowed.txt').write_text('\n'.join(sorted(allow))+'\n')
shutil.copyfile(pack,here/'parameters.pack')
html=(root/'build/K9K-Obd2-Doctor.html').read_text()
bridge=(here/'Adapter.js').read_text().replace('__IOS_RULES__',js(dict(direct=sorted(direct),audit=audit,plans=plans,blocked=blocked)))
assert '</script' not in bridge
# Platform-specific replacements target only the app, never translation keys.
translations=(root/'assets/english.js').read_text()
assert html.count(translations)==1
html=html.replace(translations,'/* DCI_LANGUAGE_TABLE */')
def change(old,new):
 global html
 assert html.count(old)==1,(old[:90],html.count(old))
 html=html.replace(old,new)
change('const native=!!window.K9K;',bridge+'\nconst native=!!window.K9K;')
change(" classic:{icon:'bt',title:'Bluetooth Classic',short:'Bluetooth',detail:'Classic'},","")
change("?'ble':'classic';","?'ble':'wifi';")
change("function connectionTitle(){return linkLabel()+' & σύνδεση'}","function connectionTitle(){return demo?'Σύνδεση ELM327':linkLabel()+' & σύνδεση'}")
change("async function connection(key='classic'){","async function connection(key='ble'){\n if(!['ble','wifi'].includes(key))return;")
change("const message=ble?'Επίλεξε τον αντάπτορα Bluetooth Low Energy από τη λίστα. Κράτησέ τον κοντά στο κινητό.':\n  'Κάνε πρώτα σύζευξη με τον ELM327 στις ρυθμίσεις Bluetooth του Android. Επίλεξέ τον από τις συζευγμένες συσκευές.';","const message='Επίλεξε τον ELM327 Bluetooth Low Energy. Δεν χρειάζεται σύζευξη στις Ρυθμίσεις του iOS.';")
change("ble?'Χρειάζεται συμβατό κανάλι ELM327 BLE. Σε Android 8–11 έλεγξε και την τοποθεσία αν δεν εμφανίζονται συσκευές.':'Απαιτείται Bluetooth Classic με SPP. Κλείσε άλλες εφαρμογές που χρησιμοποιούν τον αντάπτορα.'","'Χρειάζεται συμβατός αντάπτορας BLE. Οι συσκευές που λειτουργούν μόνο με Bluetooth Classic / SPP δεν υποστηρίζονται.'")
change("act(wifi?'wifi':'bt','Ρυθμίσεις '+(wifi?'Wi-Fi':'Bluetooth')+' Android',","act(wifi?'wifi':'bt','Άδειες εφαρμογής στο iOS',")
change("Συνδέσου στο Wi-Fi του αντάπτορα από το Android. Μείνε στο δίκτυό του ακόμη κι αν δεν έχει Internet.","Στις Ρυθμίσεις του iPhone ή iPad επίλεξε το Wi-Fi του αντάπτορα. Επίτρεψε την πρόσβαση στο τοπικό δίκτυο και μείνε συνδεδεμένος ακόμη κι αν δεν έχει Internet.")
change('/^(?:[0-9A-F]{2}:){5}[0-9A-F]{2}$/i.test(d.address)','/^[A-F0-9]{8}(?:-[A-F0-9]{4}){3}-[A-F0-9]{12}$/i.test(d.address)')
change("box(profile.icon,d.name,d.address,","box(profile.icon,d.name,'BLE · '+d.address.slice(-8),")
change("Dci Doctor 2.8.3 beta · Bluetooth Classic / Wi-Fi / BLE","Dci Doctor 2.8.3 beta · iOS · Wi-Fi / BLE")
change('Η σύνδεση με αντάπτορα λειτουργεί στην εφαρμογή Android.','Η σύνδεση με αντάπτορα λειτουργεί στην εφαρμογή για iOS.')
change('.linkChoices{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))','.linkChoices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))')
change('</style>\n</head>','input,select,textarea{font-size:max(16px,1em)}html{-webkit-text-size-adjust:100%}button{touch-action:manipulation}</style>\n</head>')
html=html.replace('/* DCI_LANGUAGE_TABLE */',translations)
(here/'Web/index.html').write_text(html)
print('Embedded iOS HTML, allowed exchanges, project routes, audit targets, field masks:',len(html),len(allow),len(plans),len(audit),len(blocked))
