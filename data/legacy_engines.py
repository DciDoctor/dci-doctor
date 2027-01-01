"""One-time migration from the 2.8.1 tree. Run with the pinned ecu.zip.
Keep only named live quantities from reviewed local-identifier records. The
older export omits replybytes. SignalReader checks the positive service and
identifier, then signalBytes enforces the exact declared response length.
"""
import csv, gzip, hashlib, json, struct, sys, unicodedata, zipfile
from pathlib import Path
from read_definitions import field, js, sha

ROOT=Path(__file__).resolve().parents[1]
# Only 7A addresses with existing, project-specific unmapped legacy identities.
CAN=(1850,1851,1887,1895,1897)
KLINE=(1928,1930,1931)
LABELS={
 'regime moteur':('Engine speed','tr/min'),
 'vitesse vehicule':('Vehicle speed','km/h'),
 'tension batterie':('Battery voltage','V'),
 'temperature eau':('Engine coolant temperature','°C'),
 'temperature huile':('Oil temperature - engine','°C'),
 'temperature carburant':('Fuel temperature','°C'),
 'temperature air':('Intake air temperature','°C'),
 'pression atmospherique':('Atmospheric pressure','hPa'),
 'pression sural.':('Boost pressure','hPa'),
 'consigne pression suralimentation':('Boost pressure setpoint','hPa'),
 'pression rail':('Rail pressure','hPa'),
 'pression carburant':('Fuel pressure','hPa'),
 'consigne de pression rail':('Rail pressure setpoint','hPa'),
 'consigne de position vanne egr':('EGR valve position setpoint','%'),
 'recopie egr':('EGR feedback','%'),
 'egppcd_tlinpretrbn - temperature avant turbine':('Temperature before turbine','°C'),
 'egppcd_tlinpretrbn - temperature avant turbine tavt':('Temperature before turbine','°C'),
 'debit air frais':('Fresh air flow','kg/h')
}
def records(uid, ecu):
    allowed={'21A0','21A1','21A3','21A6','2171'} if uid in CAN else {'21A9','21AA'}
    rows={}
    for req in ecu['requests']:
        cmd=req['sentbytes']
        if cmd not in allowed:continue
        assert not req.get('sendbyte_dataitems') and not req.get('deny_sds')
        assert req['name'].lower().startswith('trame '+cmd[2:].lower())
        assert cmd not in rows
        assert not req.get('replybytes') or req['replybytes'].startswith('61'+cmd[2:])
        size=req['minbytes']
        fields=[]
        for name, pos in req['receivebyte_dataitems'].items():
            key=unicodedata.normalize('NFD',name).encode('ascii','ignore').decode().lower().strip()
            if key not in LABELS:continue
            f=field(ecu,name,pos,2,size)
            label,u=LABELS[key]
            if not f or f[4] not in (4,6) or f[8] or f[3] not in (8,16) or f[2]%8:continue
            if {'km / h':'km/h','degC':'°C'}.get(f[1],f[1])!=u:continue
            f[:2]=[label,u]
            fields.append(f)
        if fields:
            assert len({f[0] for f in fields})==len(fields)
            rows[cmd]=[cmd,size,sorted(fields,key=lambda f:f[2])]
    return list(rows.values())

def main(path):
    assert sha(path)=='6d87b3d6cdb2d80e93fe59219600016da53c4788621c2e03b3f55dd4809da419'
    z=zipfile.ZipFile(path)
    base=ROOT/'signals/parameters.pack'
    assert sha(base)=='125455b9671025735f91a52a61ca83c8d38beb6e3848fc9a613269b0dd2443d8'
    pack=bytearray(base.read_bytes())
    def ptr(i):return struct.unpack_from('>II',pack,8+8*i)
    def put(i,b):
        coded=gzip.compress(b,compresslevel=6,mtime=0)
        struct.pack_into('>II',pack,8+8*i,len(pack),len(coded))
        pack.extend(coded)
    def data(file,key):
        return json.JSONDecoder().raw_decode((ROOT/'assets'/file).read_text().split(key+'=',1)[1])[0]
    def save(file,key,val):
        f=ROOT/'assets'/file
        pre,rest=f.read_text().split(key+'=',1)
        n=json.JSONDecoder().raw_decode(rest)[1]
        f.write_text(pre+key+'='+js(val)+rest[n:])
    def table(name):
        return list(csv.reader((ROOT/'data'/name).open(encoding='utf-8-sig')))
    def write(name,rows):
        with (ROOT/'data'/name).open('w',encoding='utf-8-sig',newline='') as f:
            csv.writer(f,lineterminator='\n').writerows(rows)
    routes=data('signalIndex.js','signalRoutes')
    units=data('ddt.js','ddtUnits')
    index=data('ddt.js','ddtIndex')
    addresses=data('ddt.js','dciAddresses')
    ecus=table('signal_audit.csv')
    links=table('signal_routes.csv')
    summary=table('dci_coverage.csv')
    delta=hits=0
    for uid in CAN+KLINE:
        meta=ecus[1+uid]
        assert int(meta[0])==uid and meta[2]=='7A' and meta[5]=='no_eligible_reads' and ptr(uid)==(0,0)
        name=meta[1][:-5]
        ecu=json.loads(z.read(meta[1]))
        rows=records(uid,ecu)
        quantity=sum(len(fs) for c,l,fs in rows)
        assert {'Engine speed','Vehicle speed','Battery voltage','Atmospheric pressure'}<={f[0] for c,l,fs in rows for f in fs}
        fingerprints={':'.join(x[k] for k in ('diagversion','supplier','soft','version')) for x in ecu['autoidents']}
        allowed=[]
        for i,r in enumerate(routes):
            if r[0] not in meta[4].split() or r[3]!='7A' or r[5]!=meta[3]:continue
            off,size=ptr(10000+i)
            old=gzip.decompress(pack[off:off+size]).decode().splitlines()
            header=old[0]
            assert header.split('/')[:2]==r[1:3]
            pairs=[l.split('\t') for l in old[1:]]
            targets=[x for x in pairs if x[0].startswith('L:') and x[0][2:] in fingerprints]
            if not targets:continue
            assert {x[0][2:] for x in targets}==fingerprints and all(x[1]=='-3' for x in targets)
            for x in targets:x[1]=str(uid)
            put(10000+i, ('\n'.join([header]+['\t'.join(x) for x in pairs])).encode())
            allowed.append(r[0])
            r[7]+=1
            links[i+1][7]=str(r[7])
        assert allowed
        family='EDC15C' if uid in KLINE else 'EDC16C36' if uid in (1850,1851) else 'EDC16'
        for fp in sorted(fingerprints):
            token=meta[3]+':'+fp
            assert token not in index,token
            index[token]=[len(units)]
        units.append(dict(family=family,label=name,projects=allowed))
        addresses.append('7A')
        put(uid,(','.join(r[0] for r in rows)+'\n'+js([name,rows])).encode())
        meta[5]='fingerprint'
        meta[8:10]=[str(len(rows)),str(quantity)]
        meta[11]='yes'
        delta+=quantity
        hits+=len(rows)
        summary.append([family,name,'7A',' '.join(allowed),len(fingerprints),quantity,0,0])
        print(uid,allowed,len(fingerprints),len(rows),quantity)
    for k,v in [('ddtUnits',units),('ddtIndex',index),('dciAddresses',addresses)]:save('ddt.js',k,v)
    save('signalIndex.js','signalRoutes',routes)
    save('meters.js','meterTransport',data('meters.js','meterTransport')+['CAN']*5+['KWP2000']*3)
    write('signal_audit.csv',ecus)
    write('signal_routes.csv',links)
    write('dci_coverage.csv',summary)
    f=ROOT/'data/signal_counts.json'
    stats=json.loads(f.read_text())
    for k,n in {'packed_fields':delta,'packed_reads':hits,'packed_files':8,'identified_files':8,'identified_fields':delta}.items():
        stats['coverage'][k]+=n
    stats['coverage']['packed_size']=len(pack)
    stats['excluded']['response format']-=delta
    f.write_text(json.dumps(stats,ensure_ascii=False,indent=2)+'\n')
    digest=hashlib.sha256(pack).hexdigest()
    for path in ['data/fleet_index.py','tools/prepare_catalog.py','assets/vehicleSignals.js','ios/Tests/verify.py']:
        f=ROOT/path
        f.write_text(f.read_text().replace(sha(base),digest).replace('125455b9',digest[:8]).replace('108958141',str(len(pack))))
    base.write_bytes(pack)
    for i,offset in enumerate(range(0,len(pack),8388608)):
        p=ROOT/f'signals/parts/parameters.{i+1:02d}'
        chunk=pack[offset:offset+8388608]
        if p.read_bytes()!=chunk:p.write_bytes(chunk)
    print('Added',delta,'measurements',hits,'records',digest)
if __name__=='__main__':main(Path(sys.argv[1]))
