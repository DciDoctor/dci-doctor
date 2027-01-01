"""Reviewed Kadjar, Clio, Scénic and Dacia audit bindings. Build against the same immutable pack used on the vehicle."""
from collections import defaultdict
from functools import lru_cache
import gzip
import json
import struct

# Address, request, response. No address is inferred from a similar model.
ENDPOINTS = {'abs': ('01', '740', '760'), 'uch': ('26', '745', '765'),
             'upc': ('27', '74D', '76D'), 'cluster': ('51', '743', '763'),
             'hvac': ('29', '744', '764')}
PROJECTS = ('HFE HFEPH2 X65 X85 X98 X98PH2 XJA XJAPH2 X84 X84PH2 X95 X95PH2 '
            'XFA XFAPH2 X79 X79PH2 XJD X1310 X90 X52 XJI X67 X92').split()
# key, request, source field, engineering unit in the pack. Check the full
# response and the source-specific layout again when building the profile.
FIELDS = {
    'abs': [
        *[('abs.' + corner.lower(), '224B0' + str(j), 'WheelSpeed ' + corner, 'km/h')
          for j, corner in enumerate(('FL', 'FR', 'RL', 'RR'))],
        ('abs.voltage', '22012F', 'Supply voltage', 'V'),
        ('abs.steer', '220100', 'Steering wheel angle', '°'),
        ('abs.yaw', '224B0C', 'Yaw speed', '°/s'),
        ('abs.lateral', '224B0B', 'Lateral acceleration', 'g'),
        ('abs.brake', '224B11', 'Brake pedal position', ''),
    ],
    'uch': [
        ('uch.ambient', '228002', 'EXTERNAL_TEMP', '°C'),
        ('uch.door_rl', '22605A', 'REAR_LEFT_DOOR_OPENED', ''),
        ('uch.door_rr', '22605B', 'REAR_RIGHT_DOOR_OPENED', ''),
        ('uch.door_fl', '226194', 'FRONT_LEFT_DOOR_OPENED', ''),
        ('uch.door_fr', '226193', 'FRONT_RIGHT_DOOR_OPENED', ''),
        ('uch.door_rl', '226121', 'REAR_LEFT_DOOR_OPENED', ''),
        ('uch.door_rr', '226123', 'REAR_RIGHT_DOOR_OPENED', ''),
    ],
    'upc': [
        ('upc.voltage', '2110', 'BatteryVoltage_USM', 'V'),
        ('upc.voltage', '2208AE', 'BatteryVoltage', 'V'),
        ('upc.voltage', '2102', 'adcBatteryVoltage1', 'mVolt'),
        ('bms.temp', '2102', 'adcBatteryTemp', '°C'),
        ('bms.current', '2102', 'adcBatteryCurrent', 'A'),
    ],
    'cluster': [
        ('cluster.voltage', '222006', 'BatteryVoltage', 'mV'),
        ('cluster.voltage', '222006', 'BatteryVoltage', 'V'),
        ('cluster.voltage', '222006', 'Tension Batterie', 'V'),
        ('cluster.voltage', '2112', 'Tension Batterie', 'Volts'),
    ],
    'hvac': [
        ('hvac.sun_left', '22A10F', 'CAN_RX_EMM_CANHS_R_02.IH_LeftSolarLevel', 'W/m²'),
        ('hvac.sun_right', '22A10F', 'CAN_RX_EMM_CANHS_R_02.IH_RightSolarLevel', 'W/m²'),
        ('hvac.sun_left', '22423D', 'IH_LeftSolarLevel', 'W/m²'),
        ('hvac.sun_right', '224272', 'IH_RightSolarLevel', 'W/m²'),
        ('hvac.sun_left', '2143', 'IH_LeftSolarLevel', 'W/m²'),
        ('hvac.sun_right', '2143', 'IH_RightSolarLevel', 'W/m²'),
        ('hvac.evap', '224144', 'OH_AC_EvaporatorTempMeasure', '°C'),
        ('hvac.evap', '2144', 'OH_EvaporatorTempMeasure', '°C'),
        ('hvac.evap', '22400A', 'IH_EvapTemp', '°C'),
    ],
}


def bindings(role, rows, catalog):
    result = {}
    for key, cmd, field, unit in FIELDS[role]:
        if key in result:
            continue
        def normalized(u):
            return {'kph':'km/h', 'Volts':'V'}.get(u, u)
        matches = [(size, f) for c, size, fields in rows if c == cmd
                   for f in fields if f[0].lower() == field.lower() and normalized(f[1]) == normalized(unit)]
        if len(matches) != 1:
            continue
        size, (field, unit, pos, bits, flags, m, z, d, labels) = matches[0]
        if flags not in (0, 4, 6) or not m or not d or not 1 <= bits <= 32:
            continue
        length, bit = size - len(cmd)//2, pos - 4*len(cmd)
        if bit < 0 or bit+bits > length*8:
            continue
        spec = dict(cmd=cmd, field=field, length=length, bit=bit, bits=bits,
                    scale=m, offset=z, divisor=d)
        if key.startswith('uch.door_'):
            if (flags, bits, labels) != (0, 1, {'0': 'false', '1': 'true'}):
                continue
        elif key == 'abs.brake':
            if (flags, bits, labels) != (0, 8, {'0':'Released', '1':'Pressed', '255':'Unavailable'}):
                continue
            spec['invalid'] = list(range(2, 256))
        elif labels or not flags & 4 or not unit:
            continue
        elif flags & 2:
            spec['signed'] = True
        elif bits >= 8:
            spec['invalid'] = [2**bits - 1]
        if unit in ('mV', 'mVolt'):
            spec['divisor'] *= 1000
            unit = 'V'
        assert catalog[key]['unit'] == normalized(unit)
        result[key] = spec
    return result


def extend(root, extra, catalog):
    text = (root/'assets/signalIndex.js').read_text(encoding='utf-8')
    routes = json.JSONDecoder().raw_decode(text.split('signalRoutes=', 1)[1])[0]
    with (root/'signals/parameters.pack').open('rb') as pack:
        @lru_cache(maxsize=64)
        def record(uid):
            pack.seek(8+8*uid)
            pos, size = struct.unpack('>II', pack.read(8))
            pack.seek(pos)
            return gzip.decompress(pack.read(size)).decode().splitlines()

        for project in PROJECTS:
            for role, (address, tx, rx) in ENDPOINTS.items():
                found = [i for i, r in enumerate(routes) if r[:4] == [project, tx, rx, address] and r[5] == 'CAN']
                if len(found) != 1:
                    continue
                route = found[0]
                header, *pairs = record(10000+route)
                assert header.split('/')[:2] == [tx, rx]
                identities = defaultdict(set)
                methods = defaultdict(set)
                for pair in pairs:
                    token, uid = pair.split('\t')
                    method, identity = token.split(':', 1)
                    identities[identity].add(int(uid))
                    methods[identity].add(method)
                groups = defaultdict(list)
                for identity, ids in identities.items():
                    if len(ids) == 1 and min(ids) >= 0:
                        groups[min(ids), ''.join(sorted(methods[identity]))].append(identity)
                # Preserve all previously reviewed bindings. Never grow a
                # profile by borrowing another identity's field layout.
                existing = extra['projects'].get(project, {}).get(role, [])
                prior = {(t, method): ix for _, ids, ix, method in existing for t in ids}
                variants = []
                for (uid, method), ids in groups.items():
                    name, requests = json.loads(record(uid)[1])
                    added = bindings(role, requests, catalog)
                    if not added:
                        continue
                    for identity in ids:
                        old_ix = prior.get((identity, method))
                        fields = dict(added)
                        if old_ix is not None:
                            fields.update(extra['fields'][old_ix])
                        if fields not in extra['fields']:
                            extra['fields'].append(fields)
                        ix = extra['fields'].index(fields)
                        if old_ix == ix:
                            continue
                        variants.append((name[:96], identity, ix, method))
                if not variants:
                    continue
                changed = {identity for _, identity, _, _ in variants}
                merged = defaultdict(list)
                for name, ids, ix, method in existing:
                    for identity in ids:
                        if identity not in changed:
                            merged[name, ix, method].append(identity)
                for name, identity, ix, method in variants:
                    merged[name, ix, method].append(identity)
                extra['projects'].setdefault(project, {})[role] = [
                    [name, sorted(ids), ix, method] for (name, ix, method), ids in merged.items()]
