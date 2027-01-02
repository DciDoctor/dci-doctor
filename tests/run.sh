#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build/test
python3 tools/prepare_catalog.py
python3 standalone.py
python3 - <<'PY'
import json,pathlib,re
p=pathlib.Path
net=json.loads(p("assets/networks.js").read_text().split("=",1)[1].strip().rstrip(";"))
routes=sorted({"/".join([r[0],r[1],r[4],k]) for k,(rows,other) in net.items() for r in rows})
p("build/routes").write_text("\n".join(routes)+"\n")
java=p('src/gr/k9k/diagnostics')
src=(java/'MainActivity.java').read_text()
assert set(re.findall('action.equals\\("([a-zA-Z]+)"\\)',src))=={'open','close','settings','exportCsv','exportAudit','auditRead','auditEnd','devices','signals','stopSignals','signalBook','signalSelection','identifyModule','send'}
assert all(not (java/(n+'.java')).exists() for n in ['EngineClear','InjectorService','FilterService','IntervalService','WorkshopPlans','WorkshopLink','InjectorPlans'])
for path in ('Commands','MeasureReads'):
 for cmd in (java/(path+'.java')).read_text().split('Arrays.asList("')[1].split('"')[0].split():
  assert re.fullmatch('AT[A-Z0-9]+|01[A-F0-9]{2}|0902|21[A-F0-9]{2}|22[A-F0-9]{4}',cmd) and cmd!='0101',cmd
print('Android bridge and allowlists restricted to connection, identification, measurement, bounded sensor audit and local file operations.')
PY
java com.sun.tools.javac.Main -encoding UTF-8 -d build/test src/gr/k9k/diagnostics/{CarTelemetry,ElmPort,BleUart,AuditAllow,AuditLink,Commands,EventRows,ReadChannel,ReadDeadline,IdentityPlans,ModuleRead,MeasureReads,Archive,SignalReader}.java tests/*.java
java -cp build/test gr.k9k.diagnostics.CarTelemetryTest
java -cp build/test gr.k9k.diagnostics.ReadDeadlineTest
java -cp build/test gr.k9k.diagnostics.TransportTest
java -cp build/test gr.k9k.diagnostics.SensorAuditTest
node tests/greek.js
node tests/ecu_store.js
node tests/ecu_modules.js
node tests/audit_core.js
java -cp build/test gr.k9k.diagnostics.ModuleReadTest build/routes build/captures
java -cp build/test gr.k9k.diagnostics.SignalReaderTest
python3 tests/x95_fixtures.py
java -Xmx360m -cp build/test gr.k9k.diagnostics.X95IdentityTest
python3 data/alert_profiles.py --check
node tests/alerts.js
node tests/vin_settings.js
node tests/extended_plan.js
python3 -u tests/appearance.py
python3 -u tests/greek_ui.py
python3 -u tests/ecu_live.py
python3 -u tests/ecu_wire.py
node tests/signals_audit.js
python3 -u tests/live.py
python3 -u tests/audio_ui.py
python3 -u tests/audit_ui.py
python3 -u tests/links.py
python3 -u tests/dashboard_focus.py
python3 -u tests/dials.py
python3 -u tests/egt.py

python3 -u tests/dci_ui.py
python3 -u tests/fleet.py
python3 -u tests/fleet_matrix.py
python3 -u tests/model_audit.py
python3 -u tests/r9m_f9q.py
python3 -u tests/language.py
python3 -u tests/car_projection.py
node tests/trip_core.js
python3 -u tests/trip_ui.py
python3 -u tests/qashqai.py
