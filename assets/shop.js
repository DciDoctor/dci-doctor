
'use strict';
const workIcons={
 globe:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18',
 bell:'M5 10a7 7 0 0 1 14 0v3l2 4H3l2-4zM10 20a2.3 2.3 0 0 0 4 0M12 2v1',
 screenOn:'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM11 19h2M14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM12 5.5V6m0 8v.5M7.8 10h.4m7.6 0h.4M9 7l.3.3m5.4 5.4.3.3m0-6-.3.3m-5.4 5.4L9 13',
 car:'M3 11l2-6q.4-1 2-1h10q1.6 0 2 1l2 6M2 12q0-2 2-2h16q2 0 2 2v6H2zM3 18v2h3v-2m12 0v2h3v-2M5 14h2m10 0h2m-9 1h4',
 copy:'M5 3h12l4 4v14H3V3ZM7 3v6h9V3M7 20v-7h10v7',
 stats:'M4 20V10h3v10zm7 0V4h3v16zm7 0v-7h3v7z',
 clock:'M12 5a8 8 0 1 1 0 16 8 8 0 0 1 0-16Zm-2-3h4m-2 3V2m6 5 2-2m-8 8 3-4',
 back:'M20 12H4l7-7M4 12l7 7',
 record:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0'
};
const destinations=[[1,'gauge','Μετρήσεις'],[8,'scan','Έλεγχος αισθητήρων'],[7,'car','Όχημα']];
const ring=(id)=>`<span class="orbit">${icon(id)}</span>`;
function menuRow(id,title,sub,action,tail=''){
 return `<button class="menuRow" aria-label="${esc(title)}" onclick="${esc(action)}">${ring(id)}<span class="grow"><b>${esc(title)}</b>${sub?`<small>${esc(sub)}</small>`:''}</span>${tail}${icon('right')}</button>`;
}
const sectionLabel=s=>`<h3 class="sectionLabel">${s}</h3>`;
const currentVIN=()=>liveVehicle()?.vin||'';
function titleStrip(name,end=''){return `<div class="pageTitle"><h1>${name}</h1>${end}</div>`}
function vehicleName(){return prefs.vehicle||liveVehicle()?.vehicle||'Επιλογή οχήματος'}
function vinSuffix(){return currentVIN()?'VIN  •••'+currentVIN().slice(-6):'Χωρίς VIN'}
function vehicleStrip(){
 const info=liveVehicle()?.autoInfo,match=!!liveVehicle()?.profileWarning;
 return `<button class="menuRow vehicleStrip" onclick="settings()">${ring('car')}<span class="grow"><b>${esc(vehicleName())}</b><small>${esc([vinSuffix(),motorLabel(liveVehicle()),match?'Ασυμφωνία':familyName(info?.family)].filter(Boolean).join(' · '))}</small></span>${icon('right')}</button>`;
}
let ecuSeen=0;
function ecuReply(){ecuSeen=Date.now();syncLink()}
function syncLink(){
 const bar=$('linkPanel');if(!bar)return;
 const active=online&&!demo&&(!native||typeof K9K.socketOpen!=='function'||K9K.socketOpen());
 const recent=active&&ecuSeen&&Date.now()-ecuSeen<30000;
 const state=(label,status)=>`<span class="state ${status}" aria-label="${label} · ${{yes:'Συνδεδεμένο',no:'Εκτός σύνδεσης',sim:'Επίδειξη',wait:'Σε αναμονή'}[status]}">${label}</span>`;
 const status=state(elmAddress?linkLabel():'ELM327',demo?'sim':active?'yes':'no')+state('ECU',demo?'sim':recent?'yes':active&&(ecuSeen||busy)?'wait':'no');
 const displayed=uiLang.html(status);
 if(bar.innerHTML!==displayed)bar.innerHTML=displayed;
}
function workHeader(){
 const status=`<span id="linkPanel"></span>`;
 return `<div class="wordmark">${logo}<span>Dci <strong>Doctor</strong></span></div>
 ${!online&&!busy?uiLang.flags():''}
 ${online?`<button id="sessionStatus" aria-label="${demo?'Διαχείριση δοκιμής':'Διαχείριση σύνδεσης'}" onclick="sessionMenu()">${demo?'<b>DEMO</b>':''}${status}${icon('right')}</button>`:status}`;
}
setInterval(()=>{if(online&&!demo)syncLink()},5000);

function workRender(){
 const connecting=busy&&!connectedVehicle&&!reading;
 $('wrap').classList.toggle('welcome',!online||connecting);
 $('nav').hidden=!online||connecting;
 const error=lastError?`<div class="mb" role="alert">${notice(esc(lastError),'err')}</div>`:'';
 $('head').innerHTML=uiLang.html(workHeader());syncLink();
 if(!online||connecting){
  $('nav').innerHTML='';$('main').innerHTML=uiLang.html(busy?workingCard():error+welcome());return;
 }
 $('nav').innerHTML=uiLang.html(destinations.map(([id,ico,title])=>`<button ${tab===id?'class="current" aria-current="page"':''} onclick="navigate(${id})">${ring(ico)}${title}</button>`).join(''));
 $('main').innerHTML=uiLang.html(ecuLive.selected()?error+ecuLive.view():tab===7?garageHome():tab===8?sensorAudit.page():error+gauges());
 if(tab===1&&plot)paintPlot();
}
function nissanVinView(r){
 if(!qashqaiMatch(r)||r.vin!==sessionVIN||!motorLabel(r))return '';
 const t=(el,en)=>uiLang.code==='en'?en:el;
 const labels=Object.keys(r.vinSources).map(c=>c==='0902'?'OBD':'UDS');
 return `<details class="card pad mt" id="nissanIdentity">
  <summary>${t('Προβολή VIN και κινητήρα','Show VIN and engine')}</summary>
  <p class="mono" dir="ltr">${esc(r.vin)}</p>
  ${kv(t('Κινητήρας από VIN','Engine from VIN'),motorLabel(r))}
  ${kv(t('Ανάγνωση VIN','VIN reading'),labels.join(' + '))}
  ${kv(t('Πρωτόκολλο','Protocol'),protocols[proto]||'OBD')}
 </details>`;
}
function garageHome(){
 const saved=recordings().length;
 const sessions=meterSessions();
 return titleStrip('Όχημα & ρυθμίσεις')+sectionLabel('Το αυτοκίνητό μου')+vehicleStrip()+nissanVinView(liveVehicle())+
 (liveVehicle()?.profileWarning?notice(esc(liveVehicle().profileWarning),'warn'):'')+
 `<div class="menuList mt">
 ${menuRow('history','Ιστορικό μετρήσεων',sessions.length?'Αναγνώσεις οχήματος · '+sessions.length:'Τιμές αισθητήρων ανά ημερομηνία','showSessions()')}
 ${menuRow('record','Καταγραφές',saved?'Αποθηκευμένες καταγραφές · '+saved:'Καταγραφή και εξαγωγή CSV','logMenu()')}
 ${menuRow('stats','Στατιστικά','Ανάλυση αποθηκευμένων μετρήσεων','performanceMenu()')}</div>
 ${sectionLabel('Ρυθμίσεις')}<div class="menuList">
 ${uiLang.row()}
 ${carProjection.row()}
 ${menuRow(linkTypes[linkType()].icon,connectionTitle(),demo?'Επίδειξη χωρίς σύνδεση':'ELM327 · '+(protocols[proto]||'Αυτόματη επιλογή'),'linkSettings()')}
 ${readingScreenRow()}
 ${liveAlerts.row()}
 ${menuRow('palette','Χρώματα εφαρμογής',palettes[palette][0],'colors()')}
 ${menuRow('info','Βοήθεια','Dci Doctor · 2.8.5 beta · Dcidoctor','help()')}</div>
 ${txt('close',demo?'Τέλος επίδειξης':'Αποσύνδεση','disconnect()','mt')}`;
}
function linkSettings(){
 show(connectionTitle(),`<div class="stack"><div class="card pad">${kv(demo?'ELM327':linkTypes[linkType()].title,demo?'Επίδειξη':linkEndpoint())}${kv('Πρωτόκολλο',demo?'Εικονικό':protocols[proto]||'Δεν αναγνωρίστηκε')}${kv('ECU',demo?'Εικονική':ecuSeen?'Τελευταία απάντηση '+plotTime(ecuSeen):'Χωρίς απάντηση')}</div>
 <div class="menuList">${readingScreenRow()}</div>
 <small>Η σύνδεση με τον ELM327 παραμένει ανοιχτή όσο διαβάζει η εφαρμογή. Μετά την ανάγνωση ισχύει ο χρόνος αναμονής του κινητού.</small>
 <p>Η ένδειξη ECU γίνεται πράσινη με έγκυρη απάντηση και γκρι μετά από 30 δευτερόλεπτα χωρίς νέα δεδομένα.</p>
 ${demo?'':androidLinkSettings(linkType())}
 ${act('close',demo?'Τέλος επίδειξης':'Αποσύνδεση','disconnect()','alt')}</div>`);
}

