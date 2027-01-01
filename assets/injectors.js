
'use strict';
// Earlier settings used these four strings as keys. They now denote slots, never wire commands.
const injectorIds=['22FD38','22FD39','22FD3A','22FD3B'];
let meterIssues={};
const setsByUnit=new Map();
function injectorCylinder(row){
 const title=row[1];
 if(!/^(Fuel balancing control - cylinder |Current cylinder-individual correction quantity)/i.test(title))return 0;
 return Number(title.match(/cylinder ([1-4])\)?$/i)?.[1]||0);
}
function injectorTitle(row){
 const cyl=injectorCylinder(row);
 if(!cyl)return '';
 return 'Μπεκ '+cyl+(row[2]==='συντ.'?' · Συντελεστής':' · Διόρθωση');
}
function injectorSet(idx){
 if(setsByUnit.has(idx))return setsByUnit.get(idx);
 const rows=meterDefs.filter(r=>r[10].includes(idx)&&injectorCylinder(r));
 const found={};
 if(rows.length===4&&new Set(rows.map(injectorCylinder)).size===4){
  for(const row of rows){
   const cmd=row[0],unit=row[2];
   found[injectorIds[injectorCylinder(row)-1]]={c:cmd,label:injectorTitle(row),row,unit,n:row[5],d:unit==='συντ.'?4:unit==='µs'?0:2};
  }
 }
 setsByUnit.set(idx,found);return found;
}
function injectorGauge(id){
 return injectorSet(meterIndex)[id]||{c:'',n:2,label:'Μπεκ '+(1+injectorIds.indexOf(id)),unit:'',d:2,unavailable:true};
}
function injectorDemo(c){
 const set=injectorSet(selectedUnit());
 const n=injectorIds.findIndex(id=>set[id]?.c===c);if(n<0)return '';
 const {row,unit}=set[injectorIds[n]];
 const target=(unit==='συντ.'?1:0)+[-0.026,0.011,0.039,-0.024][n]*(unit==='συντ.'?1:unit==='µs'?1000:10);
 const raw=Math.round((target*row[8]-row[7])/row[6]);
 return '62'+c.slice(2)+(raw&65535).toString(16).padStart(4,'0');
}
function missingReason(raw,cmd,a,s){
 if(/NO\s*DATA/i.test(raw))return 'Καμία απάντηση';
 const packets=frames(raw,cmd);
 const negative=packets.packets.find(p=>p.data[0]===127&&p.data[1]===parseInt(cmd.slice(0,2),16));
 if(negative&&negative.data.length>=3)return 'Άρνηση ECU · '+hex(negative.data[2]);
 if(packets.bad||!a)return 'Μη έγκυρη απάντηση';
 if(a.length!==(s.row?s.row[3]:s.n))return 'Λάθος μήκος';
 return 'Μη διαθέσιμη τιμή';
}
function injectorPanel(){
 const unit=ddtUnits[meterIndex],routed=typeof fleet!=='undefined'&&fleet.current();
 const ready=routed?!!routed.defs[injectorIds[0]]:!!injectorSet(meterIndex)[injectorIds[0]];
 const title=ready?'Μπεκ · '+familyName(unit?.family||reading?.autoInfo?.family||'ECU'):'Δεν βρέθηκε αντιστοίχιση για τα μπεκ';
 const info=ready?(gaugeDef(injectorIds[0]).unit==='συντ.'?'Η ECU δίνει συντελεστή εξισορρόπησης ανά κύλινδρο.':'Οι διορθώσεις προβάλλονται στην κλίμακα της συγκεκριμένης ECU.'):
 unit||routed?'Για τη συγκεκριμένη έκδοση δεν βρέθηκαν τέσσερα συμβατά πεδία.':'Διάλεξε το μοντέλο και κάνε αναγνώριση ECU. Δεν χρησιμοποιείται αυθαίρετη διεύθυνση μπεκ.';
 return `<div class="card pad mb"><h3>${esc(title)}</h3><p>${esc(info)}</p>
 ${ready&&!demo&&!(reading||meterIdentity)?.autoInfo?.label&&!(reading||meterIdentity)?.autoInfo?.uniqueRead?'<small>Χειροκίνητο προφίλ · επιβεβαίωσε την έκδοση ECU.</small>':''}
 ${!playing&&!busy?txt('scan','Αναγνώριση και έλεγχος μπεκ',prefs.model||demo?'refreshInjectors()':'navigate(7);settings()'):''}</div>`;
}
async function refreshInjectors(){
 if(busy||playing||tab!==1||panel!==3)return;
 clearMeasurements();
 panel=3;
 watch();
}
