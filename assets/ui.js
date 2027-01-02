
'use strict';
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const icons={...workIcons,
 tripRoute:'M5 8a3 3 0 1 1 0-6 3 3 0 1 1 0 6ZM19 22a3 3 0 1 1 0-6 3 3 0 1 1 0 6ZM8 5h9a3.5 3.5 0 0 1 0 7H7a3.5 3.5 0 0 0 0 7h9',
 tripPump:'M3 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M1 21h15M3 11h11m0 2h2a2 2 0 0 1 2 2v3a1.5 1.5 0 0 0 3 0V8l-4-4m4 6h-2l-1-2V6',
 tripSettings:'M12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 1 1 0 7ZM10 2h4l.6 2.4 2 .9 2.2-1.1 2 3.5-1.7 1.8v2l2.4 1-.7 4-2.6.1-1.3 1.6.5 2.4-3.8 1.4-1.4-2h-2l-1.4 2-3.7-1.7.7-2.5L4.6 16l-2.4-.2-.3-4 2.3-.9.4-2.1-1.5-2 2.6-3 2 1.2 1.8-.6Z',
 down:'M5 9l7 7 7-7',
 heat:'M14 13.5V5a3 3 0 0 0-6 0v8.5a5 5 0 1 0 6 0ZM11 9v9m-1 0a1 1 0 1 0 2 0 1 1 0 1 0-2 0M17 5h3m-3 4h2',
 digits:'M2 5h20v14H2zM5 10l2-1v6M10 10q3-3 3 0l-3 5h3M16 9h3v6h-3M17 12h2',
 wifi:'M2 8a16 16 0 0 1 20 0M5 11.6a11.2 11.2 0 0 1 14 0M8.2 15a6.1 6.1 0 0 1 7.6 0M13 18.5a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 ble:'M5 6l12 12-6 4V2l6 4L5 18M19 9a5 5 0 0 1 0 6M21 6.5a9.5 9.5 0 0 1 0 11',
 plot:'M3 4v16h18M6 14l4-5 4 3 6-7M16 5h4v4',
 trash:'M3 6h18M9 6V3h6v3M5 6l1 14h12l1-14M10 10v6m4-6v6',
 tune:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 plus:'M5 12h14M12 5v14',
 check:'M5 12l4 4L19 6',
 palette:'M12 3a9 9 0 1 0 0 18c1.8 0 2.4-1.6 1.5-2.9-.9-1.4 0-3.1 1.7-3.1H17a4 4 0 0 0 4-4c0-4.4-4.3-8-9-8Z M6.8 12h.2M9.3 7.7h.2M14 7.5h.2M17 10.5h.2',
 scan:'M8 3H4a1 1 0 0 0-1 1v4m13-5h4a1 1 0 0 1 1 1v4M3 16v4a1 1 0 0 0 1 1h4m8 0h4a1 1 0 0 0 1-1v-4M2 12h5l2-4 4 8 2-4h7',
 gauge:'M3 18a10 10 0 1 1 18 0ZM12 14l5-6M6 13h1m10 0h1M12 5v2',
 history:'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l4 2',
 bt:'M6 6l12 12-6 4V2l6 4L6 18',right:'M9 5l7 7-7 7',close:'M6 6l12 12M18 6 6 18',
 arrow:'M4 12h16m-6-6 6 6-6 6',play:'M7 4l13 8-13 8Z',pause:'M8 5v14m8-14v14',
 engine:'M6 7h10l2 3h2v-2h2v10h-2v-2h-2l-2 3H9l-3-3H4V9h2ZM8 4h6m-3 0v3M1 9v8m0-4h3m8-3-2 3h4l-2 3',
 chip:'M5 5h14v14H5zM9 9h6v6H9zM8 2v3m8-3v3M8 19v3m8-3v3M2 8h3m-3 8h3m14-8h3m-3 8h3',
 shield:'M12 2 3 6v6q1 7 9 10 8-3 9-10V6ZM8 12l3 3 5-6',info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.5',
 find:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 warning:'M10.4 4a1.8 1.8 0 0 1 3.2 0L22 19q0 2-2 2H4q-2 0-2-2ZM12 9v5m0 3v.2',
 share:'M12 16V3M7 8l5-5 5 5M4 12v8h16v-8',file:'M5 2h10l4 4v16H5ZM14 2v6h5M8 12h8M8 16h6',
};
const icon=k=>`<svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`;
const logo='<span class="doctorMark" aria-hidden="true"></span>';
const drawing=`<svg class="engine" viewBox="0 0 244 191" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
<defs><pattern id="grid" width="4" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(29)"><path d="M0 0v5" stroke="#7ee8ca" stroke-width=".6"/></pattern></defs>
<g transform="translate(10 9) rotate(-8 121 90)" stroke="#82ddc3" stroke-width="1.25">
<path d="M28 66l43-28 116 11 19 24-18 53-63 40-94-16Z" fill="#103538"/>
<path d="M35 105l112 11 43-26v38l-55 38-97-15Z" fill="url(#grid)" opacity=".55"/>
<path d="M43 126l8 24 75 11 14-21m-88 12 9 11 55 6 9-9m-85-26 94 13 54-34M52 105v23m9-21v21m13-20v21m10-20v22m14-19v20m11-18v19m14-18v21"/>
<path d="M36 57l5-21 45-17 108 16 6 13-1 21-45 27L33 79Z" fill="#173f40"/>
<path d="M42 37l109 17 43-19m-43 19 4 25-1 17M39 54l116 25 44-25M48 33l108 16m-92-22 104 16m-90-21 102 17"/>
<path d="M47 25l23-9 92 14 2 5-21 8-96-13Z" fill="#123d3b"/><path d="M47 25l96 14 19-9M143 39v5"/>
<ellipse cx="70" cy="21" rx="10" ry="4" fill="#f2bc71" stroke="#f2bc71"/>
<g fill="#12373b" stroke-width="1.55">${[0,1,2,3].map(i=>`<g transform="translate(${i*24} ${i*4.2})">
<path d="M46 46l6-3 14 2-6 4-14-2v10l14 3 6-4V45m-6 4v11"/>
<path d="M51 58v10q0 6-7 12t-3 23l12 3q-3-14 2-19t7-17V60"/>
<path d="M56 59v10q0 7-6 13t-4 22"/><circle cx="53" cy="52" r="2"/></g>`).join('')}</g>
<path d="M26 99l109 18 4-6-1-7L32 88l-6 3Z" fill="#163d40"/><path d="M26 92l112 18M31 97l99 18"/>
<path d="M152 70l47-18 14 22-4 51-38 27-25-10-10-23Z" fill="#12393b"/>
<g transform="rotate(-13 174 103)">${[[184,75,18],[164,120,23],[203,114,11],[149,86,9]].map(([x,y,r])=>`<g transform="translate(${x} ${y})"><ellipse rx="${r*.82}" ry="${r}" fill="#173f40"/><ellipse rx="${r*.6}" ry="${r*.74}"/><ellipse rx="3" ry="4" fill="#75edc2"/><path d="M0 ${-r*.69}v${r*.38}M0 ${r*.69}v-${r*.38}M${-r*.55} 0h${r*.3}M${r*.55} 0h-${r*.3}"/></g>`).join('')}</g>
<path d="M142 77q-1-12 38-27 21-5 31 44t-34 47q-37 12-35-64Z" stroke="#ffca78" stroke-width="2"/>
<path d="M96 99h10v13H96zm-51-8 9 2v11l-9-1zm78 14 8 1v11l-8-1Z" fill="#73e4bc"/>
<path d="M34 59Q4 47 7 83l2 18q3 18 31 19l17-4v-8l-20 1q-15 0-17-10l-1-24q0-12 13-7" fill="#173e3f"/>
<path d="M12 65l11 6M8 80h11M9 87h11M28 106l-5 11m19-8v10m5-11v10"/>
</g></svg>`;
function recall(key,fallback){try{return JSON.parse(localStorage.getItem('k9k_'+key))||fallback}catch(e){return fallback}}
function persist(key,v){try{localStorage.setItem('k9k_'+key,JSON.stringify(v));return true}catch(e){return false}}
let prefs=recall('prefs',{vehicle:'',id:'generic',protocol:'0'}),historyList=[];
let tab=1,prev=null,toastTimer;
const shortDate=ts=>new Date(ts).toLocaleString(uiLang.code==='en'?'en-GB':'el-GR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
const notice=(v,how='info')=>`<div class="${how}">${icon(how==='info'?'info':'warning')}<div>${v}</div></div>`;
const kv=(k,v)=>`<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`;
const act=(ico,text,fn,style='')=>`<button class="action ${style}" onclick="${esc(fn)}">${icon(ico)}${text}</button>`;
const txt=(ico,text,fn)=>`<button class="text" onclick="${esc(fn)}">${icon(ico)}${text}</button>`;
const box=(ico,title,sub,fn,style='')=>`<button class="item" onclick="${esc(fn)}"><span class="iconbox ${style}">${icon(ico)}</span><span class="grow"><strong>${esc(title)}</strong><small>${esc(sub)}</small></span>${icon('right')}</button>`;
const hint=val=>`<div class="hint">${icon('shield')}<span>${val}</span></div>`;
const demoBanner=()=>`<div class="warn mb">${icon('play')}<b>Επίδειξη · εικονικά δεδομένα</b></div>`;
function alertNote(v){$('toast').hidden=false;$('toast').textContent=uiLang.text(v);clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3500)}
function dismissNote(){clearTimeout(toastTimer);$('toast').hidden=true}
function show(title,html,back=null){
 dismissNote();
 plot=null;
 if(document.activeElement)document.activeElement.blur();
 prev=back;
 $('sheet').innerHTML=uiLang.html(`<div class="sheethead spread"><h2>${esc(title)}</h2><button class="close" aria-label="Κλείσιμο" onclick="hide()">${icon('close')}</button></div>${html}`);
 $('wrap').inert=true;$('nav').inert=true;
 $('overlay').hidden=false;$('sheet').scrollTop=0;document.body.style.overflow='hidden';
}
function hide(){
 cancelPicker();
 plot=null;
 const resume=meterDraft?.resume;
 $('wrap').inert=false;$('nav').inert=false;
 meterDraft=null;prev=null;$('overlay').hidden=true;document.body.style.overflow='';$('sheet').innerHTML='';
 if(resume&&tab===1&&panel===extraPanel)watch();
}
function topPage(){window.scrollTo(0,0)}


function goBack(){
 if(!$('overlay').hidden){if(prev)prev();else hide();return}
 if(ecuLive.selected()){ecuLive.choose(-1);return}
 if(busy&&!reading){disconnect();return}
 if(online){if(tab!==1)navigate(1);else sessionMenu();return}
 if(native)K9K.exit();
}
$('overlay').onclick=e=>{if(e.target===$('overlay'))hide()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendLink();else resumeLink();syncReadingScreen()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')goBack()});
function navigate(t){
 if(!online||![1,7,8].includes(t)||busy&&!reading&&!connectedVehicle)return;
 if(t===tab&&ecuLive.selected()){ecuLive.choose(-1);return}
 if(t===1&&tab===1){dashboardFocus.reveal();topPage()}
 const changed=t!==tab;
 if(changed){
  if(tab===8)sensorAudit.cancel();
  if(tab===1){finishLog();saveReadings()}
  dismissNote();pause();ecuLive.leave();tab=t;topPage();
 }
 hide();render();
 if(changed&&tab===1)watch();
}
function progress(t){task=t;if(tab===1)render()}
// One foreground display request for the entire read, including VIN detection,
 // module changes and long parameter reads. It never writes to the ELM socket.
let keepReadingScreen=recall('readingScreen',{}).enabled!==false,screenHeld=false;
function syncReadingScreen(){
 const readingNow=!!(sensorAudit.running()||busy||playing||liveRequested||sigRun&&!sigRun.stopped);
 const want=!document.hidden&&!linkSuspended&&keepReadingScreen&&readingNow;
 if(want===screenHeld)return;
 if(native&&typeof K9K.keepAwake==='function')K9K.keepAwake(want);
 screenHeld=want;
}
function toggleReadingScreen(){
 keepReadingScreen=!keepReadingScreen;
 const saved=persist('readingScreen',{enabled:keepReadingScreen});
 document.querySelectorAll('.readingScreen').forEach(button=>button.setAttribute('aria-checked',String(keepReadingScreen)));
 syncReadingScreen();
 if(!saved)alertNote('Η επιλογή ισχύει μόνο μέχρι να κλείσει η εφαρμογή.');
}
function readingScreenRow(){
 return `<button type="button" class="menuRow readingScreen" role="switch" aria-label="Οθόνη ενεργή κατά την ανάγνωση" aria-checked="${keepReadingScreen}" onclick="toggleReadingScreen()">
 ${ring('screenOn')}<span class="grow"><b>Οθόνη ενεργή</b><small>Κατά τη σύνδεση και τις ζωντανές μετρήσεις</small></span><span class="screenSwitch" aria-hidden="true"></span></button>`;
}
function render(){syncReadingScreen();workRender();cluster.paint()}

function workingCard(){
 return `<div class="card empty" role="status"><div class="spin"></div><h2>${esc(task)}</h2><p>${demo?'Εικονική μονάδα κινητήρα':'Κράτησε ανοιχτή την εφαρμογή και την ανάφλεξη.'}</p>${act('close','Διακοπή','disconnect()','line mt')}</div>`;
}
function disconnect(){
 stopLink();hide();tab=1;render();topPage();
}
function sessionMenu(){
 if(!online)return;
 show(demo?'Επίδειξη':'Ενεργή σύνδεση',`<div class="stack">
 <p>${demo?'Χρησιμοποιείς εικονικά δεδομένα.':`${elmLabel()}${proto?' · '+esc(protocols[proto]):''}<br>Η σύνδεση είναι κοινή για όλες τις ενότητες.`}</p>
 ${act('close',demo?'Τέλος δοκιμής':'Αποσύνδεση','disconnect()','line danger')}
 ${act(linkTypes[linkType()].icon,connectionTitle(),'linkSettings()','line')}${act('info','Βοήθεια','help()','alt')}</div>`);
}
function help(){
 show('Βοήθεια',`<div class="stack">
 <div class="card pad"><h3>Μετρήσεις</h3><p>Η ανάγνωση ξεκινά αυτόματα μετά τη σύνδεση. Μετά από 5 δευτερόλεπτα τα όργανα μεγαλώνουν και η κεφαλίδα κρύβεται. Πάτησε ένα καντράν ή ξανά την καρτέλα «Μετρήσεις» για να εμφανιστεί η σύνδεση. Τα τρία όργανα δείχνουν στροφές, πίεση υπερπλήρωσης πάνω από την ατμοσφαιρική (MAP μείον ατμοσφαιρική πίεση) και τάση μπαταρίας. Η τάση ECU εμφανίζεται σε δική της κάρτα. Οι «Ενεργοί αισθητήρες» ανά μονάδα εμφανίζονται στα «Λοιπά» και στον «Έλεγχο αισθητήρων» μόλις αναγνωριστούν οι μονάδες. Πάτησε το EGT για ρύθμιση της κλίμακας και γράφημα θερμοκρασίας. Στην Επίδειξη μπορείς να δοκιμάσεις τα χρώματα με το ρυθμιστικό. Πάτησε την τιμή σε κάρτα με το σύμβολο οργάνου για να εμφανίσεις στροφόμετρο, μανόμετρο, βαρόμετρο ή βολτόμετρο. Πάτησε ξανά για την ψηφιακή προβολή. Το εικονίδιο επάνω δεξιά ανοίγει το γράφημα. Στα «Λοιπά», πάτησε «Αισθητήρες» για να προσθέσεις ή να αφαιρέσεις ενδείξεις.</p></div>
 <div class="card pad"><h3>Αναγνώριση οχήματος</h3><p>Η εφαρμογή διαβάζει το VIN και τα αναγνωριστικά λογισμικού. Αν λείπει το μοντέλο, άνοιξε το Όχημα και επίλεξε το προφίλ. Εμφανίζονται μόνο ενεργοί αισθητήρες της επιλεγμένης μονάδας.</p></div>
 <div class="card pad"><h3>Έλεγχος αισθητήρων</h3><p>Διάλεξε ανάφλεξη, ρελαντί ή πορεία και πάτησε Έναρξη ελέγχου. Δες τις αποκλίσεις ανά μονάδα και αποθήκευσε την αναφορά. Η επιστροφή στις Μετρήσεις διακόπτει τον έλεγχο και επαναφέρει τα όργανα.</p></div>
 <div class="card pad"><h3>Ειδοποιήσεις</h3><p>Στο Όχημα, στις Ρυθμίσεις, άνοιξε τον Βομβητή. Η ένταση ακολουθεί τα πολυμέσα. Στην Επίδειξη μπορείς να δοκιμάσεις τους τρεις ήχους. Με κλειστό βομβητή τα μηνύματα παραμένουν ορατά.</p>
 <p>Οι ειδοποιήσεις λειτουργούν κατά τις ζωντανές μετρήσεις, για όσα όρια και σήματα υποστηρίζει η αναγνωρισμένη ECU. Η λήξη αναγέννησης χρειάζεται επιβεβαίωση επιτυχίας από την ECU.</p></div>
 <div class="card pad"><h3>Αποθήκευση</h3><p>Το ιστορικό κρατά δείγματα με ώρα ανά όχημα. Στις «Μετρήσεις → Λοιπά», πάτησε «Καταγραφή» για να αποθηκεύσεις τις τιμές των επιλεγμένων αισθητήρων. Από το «Όχημα → Καταγραφές» μπορείς να τις εξαγάγεις σε CSV.</p></div>
 ${hint('Όσο η εφαρμογή είναι ανοιχτή και διαβάζει, η επιλογή Οθόνη ενεργή αποτρέπει την αυτόματη αναμονή. Μη χειρίζεσαι την οθόνη κατά την οδήγηση.')}
 <div class="card pad"><h3>Dci Doctor</h3><p>Δημιουργός · <b>Dcidoctor</b></p></div>
 <small>Dci Doctor 2.8.5 beta · Bluetooth Classic / Wi-Fi / BLE · Ορισμοί αισθητήρων DDT4All</small></div>`);
}
function normalize(v){return v.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()}
function gauges(){
 const personal=panel===extraPanel;
 if(personal||panel===3)prepareMeters();
 // The common HUD replaces the old automatic EGT card. Keep explicitly
 // selected extras and the original read, graph and logging paths intact.
 const list=panel===1?panels[panel].list.filter(c=>c!=='222439'):panels[panel].list;
 const manual=meterIndex>=0&&!demo&&!(reading||meterIdentity)?.autoInfo?.label;
 const hasOld=list.some(id=>meterSource(id)==='K9K');
 const notes=personal?
 (hasOld?'Οι ειδικές ενδείξεις dCi είναι πειραματικές. ':'')+
 (list.some(id=>id.startsWith('D'))?(manual?'Επιβεβαίωσε την έκδοση ECU στο προφίλ. ':'')+'Οι μονάδες ECU εξαρτώνται από την έκδοση. ':'')+
 'Εμφανίζονται μόνο ενεργοί αισθητήρες της επιλεγμένης μονάδας. Όσο περισσότερες μετρήσεις επιλέγεις, τόσο πιο αργά ανανεώνονται.':
 (panel===3?'Οι υπόλοιπες ενδείξεις ψεκασμού είναι πειραματικές. ':'')+'Οι μη διαθέσιμοι αισθητήρες κρύβονται αυτόματα. Οι μικρές καμπύλες δείχνουν τα τελευταία 28 έγκυρα δείγματα. Το εικονίδιο επάνω δεξιά ανοίγει γράφημα έως 5 λεπτών.';
 return `<div id="measurementHeader" class="spread"><h1>Μετρήσεις</h1>${busy?'':`<span class="tag ${playing?'on':''}">${playing?'Ανάγνωση':liveRequested?'Προετοιμασία':!list.length?'Χωρίς επιλογές':lastError?'Χωρίς ανάγνωση':'Αναμονή'}</span>`}</div>
 ${cluster.row()}${turboHeat.card()}${trip.button()}
 <div class="gaugeTabs mt mb">${panels.map(({label},i)=>`<button class="chip ${panel===i?'active':''}" aria-pressed="${panel===i}" onclick="switchPanel(${i})">${label}</button>`).join('')}</div>
 ${personal?meterSummary()+ecuLive.entry():panel===3?injectorPanel():''}
 ${(personal||panel===3)&&!reading&&meterIdentity?.profileWarning?notice(esc(meterIdentity.profileWarning),'warn'):''}
 ${busy?`<div class="mb">${notice(esc(task))}</div>`:list.length&&lastError&&!liveRequested&&!playing?act('play','Νέα προσπάθεια','watch()','mb'):''}
 ${panel&&panel!==3&&!personal?`<div class="mb">${notice('Οι ενδείξεις απαιτούν αντίστοιχο ορισμό στην αναγνωρισμένη ECU.','warn')}</div>`:''}
 ${list.length?`${dials.tip(list)}<div class="dashboard" id="engineCards">${ecuLive.cards(list).map(gaugeCard).join('')}</div><p id="noLiveCards" class="pad" ${ecuLive.cards(list).length?'hidden':''}>Αναμονή για μετρήσεις…</p>${hint(notes)}`:
 `<div class="card empty"><div class="iconbox">${icon('gauge')}</div><h3>Δεν έχεις επιλέξει μετρήσεις</h3><p>Πρόσθεσε τα όργανα που θέλεις να βλέπεις εδώ.</p>${act('plus','Προσθήκη αισθητήρων','editMeters()','alt mt')}</div>`}`;
}
function switchPanel(i){
 if(tab!==1||!online||panel===i)return;
 finishLog();pause();ecuLive.leave();panel=i;values={};graph={};meterIssues={};lastError='';
 render();topPage();watch();
}
function gaugeText(c,s){
 return Number.isFinite(values[c])?values[c].toFixed(s.d).replace('.',uiLang.decimal):'—';
}
function gaugeSamples(c){
 if(values[c]===undefined)return '';
 if(!Number.isFinite(values[c]))return meterIssues[c]||'Χωρίς τιμή';
 return graph[c]?.length?'× '+graph[c].length:'Μέτρηση';
}
function gaugeInner(c,spec,on){
 const a=graph[c]||[],s=gaugeDef(c),personal=panel===extraPanel;
 const number=`<div class="readout"><span class="number">${gaugeText(c,s)}</span> <small>${esc(s.unit)}</small></div>`;
 const editable=personal&&!playing&&!busy;
 let body;
 if(on)body=dials.face(spec,values[c])+number+'<small class="scaleNote">Εκτός κλίμακας</small>';
 else{
  const lo=Math.min(...a),hi=Math.max(...a);
  const path=a.length>1?a.map((v,i)=>(i?'L':'M')+(i*140/(a.length-1))+','+(hi===lo?14:25-22*(v-lo)/(hi-lo))).join(' '):'M0 22H140';
  body=number+`<svg class="trend" viewBox="0 0 140 28" aria-hidden="true" preserveAspectRatio="none"><path d="${path}" stroke="${a.length>1?'var(--green)':'var(--line)'}" vector-effect="non-scaling-stroke" stroke-width="2" fill="none"/></svg>`;
 }
 return `${editable?`<button class="removeMeter" aria-label="Αφαίρεση · ${esc(s.label)}" onclick="removeMeter('${c}')">${icon('close')}</button>`:''}
 <h3>${esc(s.label)}</h3>${body}
 <div class="gaugeFoot spread wrap${editable?' editable':''}"><span class="mono">${personal?meterSource(c)+' ':''}${esc(meterCode(c))}</span><small class="sampleCount">${esc(gaugeSamples(c))}</small></div>`;
}
function updateGauge(c){
 const el=$('g'+c);
 if(el){
  const on=el.parentElement.classList.contains('analog');
  if(on){
   const s=gaugeDef(c),spec=dials.scale(s);
   if(!dials.update(el,spec,values[c],gaugeText(c,s),gaugeSamples(c)))el.innerHTML=uiLang.html(gaugeInner(c,spec,!!spec));
  }else el.innerHTML=uiLang.html(gaugeInner(c,null,false));
 }
 if(plot?.id===c&&!plot.held)paintPlot();
}
if(prefs.model&&vehicleById(prefs.model)&&prefs.project===undefined){
 const car=vehicleById(prefs.model);
 prefs.project=car.projects[0]||'';
 prefs.vehicle=[car.brand+' '+projectTitle(car,prefs.project),prefs.year,prefs.motor].filter(Boolean).join(' · ');
}

const liveAlerts=createLiveAlerts();
historyList=loadArchives();
applyPalette(recall('workshopPalette','pro'));
render();

