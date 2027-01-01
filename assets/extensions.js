'use strict';
function versionName(id){
 return ddtUnits[id].label.replace(/_([0-9]{8})T[0-9]{6}$/,' · $1').replace(/_+/g,' ');
}
function unitId(label){return ddtUnits.findIndex(u=>u.label===label)}
function unitForValue(v){return /^ddt-\d+$/.test(v)?ddtUnits[Number(v.slice(4))]:null}

function unitFits(uid,project,transport){
 const u=vehicleUnits[uid];
 return !!u&&!!project&&(!transport||transport===u[2])&&u[1].includes(project);
}
