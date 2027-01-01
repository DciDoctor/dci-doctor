"""Generate positive route matches from the same signed-offline pack used by the bridges.

The VIN never chooses a layout. A fingerprint must have just one matching
book within its project and address. A shared book contains only identical
rows from the source definitions. Do not copy scaling factors between ECUs.
"""
import csv, gzip, hashlib, json, re, struct
from collections import defaultdict
from pathlib import Path
from read_definitions import js

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets'
def load(name, key):
    body = (ASSETS / (name+'.js')).read_text(encoding='utf8')
    return json.JSONDecoder().raw_decode(body.split(key+'=',1)[1])[0]

def generate():
    units = load('ddt','ddtUnits')
    addresses = load('ddt','dciAddresses')
    routes = load('signalIndex','signalRoutes')
    networks = load('networks','carNetworks')
    tables = {'7A':load('ddt','ddtIndex'),'15':load('ddt','dciSecondary')}
    pack = (ROOT / 'signals/parameters.pack').read_bytes()
    assert hashlib.sha256(pack).hexdigest()=='06512bf1b77cc1e96f276cef5424ca012260891a40c55b0e0c0b1eaa12590edf'
    def read(uid):
        off,n=struct.unpack_from('>II',pack,8+uid*8)
        return gzip.decompress(pack[off:off+n]).decode() if n else ''
    with (ROOT/'data/signal_audit.csv').open(encoding='utf-8-sig') as file:
        ids = {x['File'][:-5]:int(x['ID']) for x in csv.DictReader(file)}
    with (ROOT/'data/signal_groups.csv').open(encoding='utf-8-sig') as file:
        rows=csv.reader(file); next(rows)
        groups={int(x[0]):set(map(int,x[1].split())) for x in rows}
    keys = sorted(set(k for d in tables.values() for k in d))
    engines, projects = {}, defaultdict(list)
    for i, (project,tx,rx,addr,title,protocol,*stats) in enumerate(routes):
        raw=read(10000+i).splitlines()
        assert raw[0].split('/')[:2]==[tx,rx]
        if addr!='2C' and (stats[1] or stats[2] or stats[4]):
            projects[project].append((i,addr))
        if addr not in tables: continue
        choices=defaultdict(set)
        for line in raw[1:]:
            token, uid=line.split('\t')
            choices[protocol+':'+token[2:]].add(int(uid))
        selected={}
        for token,uids in choices.items():
            candidates=tables[addr].get(token,[])
            if not candidates or -1 in candidates or len(uids)!=1: continue
            uid=next(iter(uids))
            if uid<0:continue
            local={ids[units[j]['label']] for j in candidates
                   if addresses[j]==addr and project in units[j]['projects']}
            if not groups.get(uid,{uid})<=local:continue
            selected[keys.index(token)]=uid
        if selected:engines[i]=selected
    # Broaden the existing direct 11-bit scalar instruments, only for exact
    # matches. Verify the field name, physical unit, width and reply offset.
    fixed=load('signalIndex','fixedSignals')
    names=defaultdict(set)
    for cmd,(_,size,items) in fixed['50'].items():
        if cmd in ('22FD80','22F187','22F190') or len(items)!=1:continue
        names[cmd].add(tuple(items[0][:2]))
    names['222487'].add(('CSF - Current regeneration duration','s'))
    for code,label in [('222412','Mass air flow'),('222413','Mass air flow setpoint'),
                       ('222806','Total fuel quantity'),('22280D','Post injection quantity')]:
        for u in ['mg','mg/s','mg/hub','mg/stk']:names[code].add((label,u))
    names['22243B'].add(('Catalyst exhaust gas 1 upstream temperature (from sensor)','°C'))
    known=set()
    for path in ['MeasureReads','Commands']:
        known.update((ROOT/f'src/gr/k9k/diagnostics/{path}.java').read_text().split('Arrays.asList("')[1].split('"')[0].split())
    present={i for row in load('meters','meterDefs')
             if re.match('Fuel balancing control - cylinder |Current cylinder-individual correction quantity',row[1],re.I)
             for i in row[-1]}
    injectors=[]
    direct={}
    for index,unit in enumerate(units):
        if addresses[index]!='7A':continue
        raw=read(ids[unit['label']])
        if not raw:continue
        pending=[]
        for row in json.loads(raw.split('\n',1)[1])[1]:
            cmd,size,fields=row
            if index not in present and cmd in known and len(fields)==1 and size==5:
                name,u,pos,width,flags,m,b,d,labels=fields[0]
                match=re.search(r'cylinder ([1-4])\)?$',name,re.I)
                if (match and re.match('Fuel balancing control - cylinder |Current cylinder-individual correction quantity',name,re.I)
                    and (pos,width)==(24,16) and flags in (4,6) and m and d and not labels):
                    cyl=int(match[1])
                    base=int(cmd[2:],16)-cyl+1
                    if not u and base==0xFD07 and 32768<=d<=32800 and m==1 and not b:u='συντ.'
                    if base in (0xFD07,0x2831,0xFD38) and u in ('mg/hub','mg','µs','συντ.','mg/strk'):
                        pending.append((cyl,base,[cmd,name,u,2,0,2,m,b,d,flags&3,[index]]))
            if cmd not in names or cmd not in known or cmd in fixed.get(str(index),{}) or len(fields)!=1:continue
            name,u,pos,width,flags,m,b,d,labels=fields[0]
            if (name.rstrip('.'),u) not in names[cmd] or pos!=24 or width!=8*(size-3) or width>32:continue
            if not flags&4 or flags&8 or labels or not m or not d:continue
            direct.setdefault(index,[]).append(row)
        if (len(pending)==4 and {n for n,_,_ in pending}=={1,2,3,4}
                and len({(base,tuple(row[2:10])) for _,base,row in pending})==1):
            injectors.extend(row for _,_,row in pending)
    roles={cmd:sorted(values) for cmd,values in names.items()}
    result={'injectors':injectors,'roles':roles,'tokens':keys,'byRoute':engines,'primary':direct}
    (ASSETS/'fleetIndex.js').write_text('const fleetIndex='+js(result)+';\n',encoding='utf8')
    lines=['project,model_ids,eligible_routes,engine_fingerprints,addresses']
    models=defaultdict(list)
    for row in (ASSETS/'vehicles.js').read_text().splitlines():
        if re.match(r'^[a-z0-9]+-[^|]+\|',row):
            model,_,codes,*_=row.split('|')
            for code in codes.split():models[code].append(model)
    for key in sorted(networks):
        linked=projects[key]
        lines.append(','.join([key,' '.join(models[key]),str(len(linked)),
                     str(sum(len(engines.get(i,{})) for i,_ in linked)),
                     ' '.join(sorted(set(a for _,a in linked)))]))
    (ROOT/'data/fleet_coverage.csv').write_text('\n'.join(lines)+'\n')
    print('Extra injector sets',len(injectors)//4,'Projects',len(networks),'routes',sum(map(len,projects.values())),'engine routes',len(engines),
          'engine fingerprints by route',sum(map(len,engines.values())),'added scalars',sum(map(len,direct.values())),'definitions',len(direct))
if __name__=='__main__':generate()
