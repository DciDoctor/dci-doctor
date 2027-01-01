"""Build the live alert allowlist from the shipped measurement definitions.
DID alone is insufficient: e.g. FDB5 may be an EGR voltage, not oil pressure.
Run from the root of the source tree. No ECU/database download is required.
"""
import csv, gzip, json, struct, sys
from pathlib import Path
from collections import Counter

root = Path(__file__).resolve().parents[1]
assets = root / 'assets'
units = json.loads((assets/'ddt.js').read_text().split('const ddtUnits=')[1].split(';\n')[0])
with (root/'data/signal_audit.csv').open(encoding='utf-8-sig') as file:
    ids = {row['File']: (int(row['ID']), row['Transport']) for row in csv.DictReader(file)}

addresses=json.loads((assets/'ddt.js').read_text().split('const dciAddresses=')[1].split(';')[0])
secondary={u['label'] for u,a in zip(units,addresses) if a=='15'}
def definitions():
    with (root/'signals/parameters.pack').open('rb') as f:
        assert f.read(8) == b'K9KP0001'
        for u in units:
            label = u['label']
            uid, transport = ids[label+'.json']
            if transport != 'CAN' or u.get('label') in secondary:
                continue
            f.seek(8+8*uid)
            start, size = struct.unpack('>II', f.read(8))
            if not size:
                continue
            f.seek(start)
            prefix, data = gzip.decompress(f.read(size)).decode().split('\n', 1)
            _, rows = json.loads(data)
            assert prefix.split(',') == [r[0] for r in rows]
            yield label, {c:(n,fields[0]) for c,n,fields in rows if len(fields)==1}

names = {
 '222004': 'Estimated effective engine torque',
 '222063': 'Minimum engine torque',
 '222064': 'Maximum engine torque',
 '222056': 'Combustion mode',
 '222481': 'CSF - Number of regeneration success',
 '22254F': 'CSF - CSF statemachine actual state',
 '222434': 'CSF statemachine status for aftersale diagnosis regeneration',
 '222114': 'OWE - Boolean set if the first oil dilution threshold is passed',
 '222115': 'OWE - Boolean set if the second oil dilution threshold is passed',
 '22FDB5': 'Low oil pressure warning',
 '222B56': 'Temperature warning 1',
 '223221': 'BMS thermal incident alert',
}
torque = ['222004','222063','222064']

def usable(code, length, field):
    name, unit, bit, width, flags, m, b, d, labels = field
    if name != names[code]:
        return False
    if code in torque:
        return (length==5 and unit in ('N.m','N·m') and (bit,width,flags)==(24,16,4)
                and d and m/d==1/32 and b/d==-400 and not labels)
    if length != 4 or (m,b,d)!=(1,0,1):
        return False
    enum = {int(k):v.strip().lower() for k,v in (labels or {}).items()}
    shape = (bit,width,flags)
    if code=='222056':
        return shape==(28,4,0) and enum.get(1)=='regular injection' and enum.get(2)=='start particulate filter regeneration' and enum.get(3)=='particulate filter regeneration'
    if code=='222481':
        return shape==(24,8,4) and not labels
    if code=='22254F':
        return shape==(24,8,0) and enum.get(64)=='nsx_pft_rgn_ok' and enum.get(80)=='nsx_pft_rgn_fail'
    if code=='222434':
        return (shape==(29,3,0) and enum.get(2)=='regeneration state' and enum.get(3)=='cooling state'
                and 'succ' in enum.get(4,'') and 'fail' in enum.get(5,''))
    if code=='222B56':
        return shape==(31,1,0) and enum=={0:'no warm',1:'detected warm'}
    if code=='223221':
        return (shape==(24,8,0) and 'no bms ti alert' in enum.get(0,'')
                and enum.get(1)=='bms ti alert suspended' and enum.get(2)=='bms ti alert confirmed')
    if code=='22FDB5':
        return shape==(31,1,4) and not labels
    return shape in [(31,1,0),(24,1,0)] and enum=={0:'no',1:'yes'}

def generate():
    fields, profiles, counts = [], {}, Counter()
    for label, rows in definitions():
        valid = {c:rows[c] for c in names if c in rows and usable(c,*rows[c])}
        if not all(c in valid for c in torque) or len({str(valid[c][1][1:8]) for c in torque})!=1:
            for c in torque:
                valid.pop(c, None)
        if '222056' not in valid:
            for c in ('22254F','222481'):
                valid.pop(c,None)
        if not valid:
            continue
        profiles[label] = {}
        for c, row in valid.items():
            if row not in fields:
                fields.append(row)
            profiles[label][c] = fields.index(row)
            counts[c]+=1
    print('Exact CAN profiles',len(profiles),'of',len(units),'eligible signal counts',dict(counts))
    assert units[50]['label'] in profiles
    dump=lambda v: json.dumps(v,ensure_ascii=False,separators=(',',':'))
    return ("// Generated offline by data/alert_profiles.py from parameters.pack\n"
            +"const alertFields="+dump(fields)+";\nconst alertProfiles="+dump(profiles)+";\n")

if __name__=='__main__':
    text = generate()
    target = assets/'alertProfiles.js'
    if '--check' in sys.argv:
        assert text==target.read_text(), 'Regenerate alert profiles after changing measurement definitions.'
    else:
        target.write_text(text)

