'use strict';
// A single selected transport serves all pages until disconnect.
let elmAddress='',pickerJob=null;
const linkTypes={
 classic:{icon:'bt',title:'Bluetooth Classic',short:'Bluetooth',detail:'Classic'},
 wifi:{icon:'wifi',title:'Wi-Fi',short:'Wi-Fi',detail:'TCP/IP'},
 ble:{icon:'ble',title:'BLE',short:'BLE',detail:'Low Energy'}
};
function linkType(){
 return elmAddress.startsWith('wifi|')?'wifi':elmAddress.startsWith('ble|')?'ble':'classic';
}
function linkLabel(){return linkTypes[linkType()].short}
function connectionTitle(){return linkLabel()+' & σύνδεση'}
function elmLabel(){return 'ELM327 '+linkTypes[linkType()].title}
function linkEndpoint(){return elmAddress.replace(/^(wifi|ble)\|/,'').replace('|',':')}
function connectionButtons(){
 return `<div class="linkCaption">ΣΥΝΔΕΣΗ ELM327</div>
 <div class="linkChoices" role="group" aria-label="Σύνδεση ELM327">
 ${Object.entries(linkTypes).map(([key,l])=>`<button class="linkChoice" id="link-${key}" aria-label="${l.title}" onclick="connection('${key}')">
 ${ring(l.icon)}<span><b>${l.short}</b> <span class="linkDetail">${l.detail}</span></span></button>`).join('')}</div>`;
}
function androidLinkSettings(key){
 const wifi=key==='wifi';
 return native?act(wifi?'wifi':'bt','Ρυθμίσεις '+(wifi?'Wi-Fi':'Bluetooth')+' Android',
  `bridge('settings','${wifi?'wifi':'bluetooth'}').catch(e=>alertNote(e.message))`,'line'):'';
}
function cancelPicker(){
 if(!pickerJob)return;
 pickerJob=null;
 if(native)bridge('devices','stop').catch(()=>{});
}
function previewLink(){
 return notice('Η σύνδεση με αντάπτορα λειτουργεί στην εφαρμογή Android. Εδώ μπορείς να δοκιμάσεις την Επίδειξη.')+
  act('play','ΕΠΙΔΕΙΞΗ','startSession("",true)','alt');
}
function validEndpoint(ip,port){
 const parts=ip.split('.');
 if(parts.length!==4||!parts.every(n=>/^(0|[1-9]\d{0,2})$/.test(n)&&+n<256))return false;
 const [a,b,,d]=parts.map(Number);
 return d>0&&d<255&&(a===10||a===192&&b===168||a===172&&b>=16&&b<=31||a===169&&b===254)
  &&/^[1-9]\d{0,4}$/.test(port)&&+port<=65535;
}
function wifiForm(){
 let {ip,port}=recall('wifiEndpoint',{});
 if(typeof ip!=='string'||typeof port!=='string'||!validEndpoint(ip,port)){ip='192.168.0.10';port='35000'}
 show('Σύνδεση Wi-Fi',`<div class="stack">
 <p>Συνδέσου στο Wi-Fi του αντάπτορα από το Android. Μείνε στο δίκτυό του ακόμη κι αν δεν έχει Internet.</p>
 ${androidLinkSettings('wifi')}
 <div class="card pad"><h3>ELM327 · TCP/IP</h3>
 <div class="linkFields">
 <label for="elmHost">Διεύθυνση IP<input id="elmHost" dir="ltr" type="text" inputmode="url" autocomplete="off" spellcheck="false" maxlength="15" value="${ip}"></label>
 <label for="elmPort">Θύρα TCP<input id="elmPort" dir="ltr" type="text" inputmode="numeric" autocomplete="off" maxlength="5" value="${port}"></label></div>
 <small>Χρησιμοποίησε την τοπική IP και τη θύρα που αναγράφει ο κατασκευαστής του αντάπτορα.</small></div>
 <div hidden id="wifiError" role="alert"></div>
 ${native?act('wifi','Σύνδεση Wi-Fi','connectWifi()'):previewLink()}</div>`);
}
function connectWifi(){
 const ip=$('elmHost').value.trim(),port=$('elmPort').value.trim();
 if(!validEndpoint(ip,port)){
  $('wifiError').innerHTML=uiLang.html(notice('Έλεγξε την τοπική διεύθυνση IPv4 και τη θύρα TCP (1–65535).','err'));
  $('wifiError').hidden=false;return;
 }
 startSession('wifi|'+ip+'|'+port);
}
function rememberEndpoint(){
 if(linkType()!=='wifi')return;
 const [,ip,port]=elmAddress.split('|');
 if(validEndpoint(ip,port))persist('wifiEndpoint',{ip,port});
}
async function connection(key='classic'){
 if(online||busy||pickerJob)return;
 if(key==='wifi')return wifiForm();
 const ble=key==='ble',profile=linkTypes[key];
 const message=ble?'Επίλεξε τον αντάπτορα Bluetooth Low Energy από τη λίστα. Κράτησέ τον κοντά στο κινητό.':
  'Κάνε πρώτα σύζευξη με τον ELM327 στις ρυθμίσεις Bluetooth του Android. Επίλεξέ τον από τις συζευγμένες συσκευές.';
 show(profile.title,`<div class="stack"><p>${message}</p>
 ${native?`<div id="elmList" aria-live="polite"><div class="pickerWait"><span class="spin"></span>${ble?'Αναζήτηση BLE…':'Ανάκτηση συσκευών…'}</div></div>
 ${androidLinkSettings(key)}
 <div id="rescan" hidden>${act('history',ble?'Νέα αναζήτηση':'Ανανέωση λίστας',`connection('${key}')`,'alt')}</div>`:previewLink()}
 ${hint(ble?'Χρειάζεται συμβατό κανάλι ELM327 BLE. Σε Android 8–11 έλεγξε και την τοποθεσία αν δεν εμφανίζονται συσκευές.':'Απαιτείται Bluetooth Classic με SPP. Κλείσε άλλες εφαρμογές που χρησιμοποιούν τον αντάπτορα.')}</div>`);
 if(!native)return;
 const target=$('elmList');
 pickerJob=target;
 try{
  const result=await bridge('devices',key);
  if(pickerJob!==target)return;
  const priority=d=>/ELM|OBD|VLINK|VEEPEAK|V-LINK|VGATE/i.test(d.name)?0:1;
  const list=JSON.parse(result).filter(d=>/^(?:[0-9A-F]{2}:){5}[0-9A-F]{2}$/i.test(d.address))
   .sort((a,b)=>priority(a)-priority(b)||String(a.name).localeCompare(String(b.name)));
  target.innerHTML=uiLang.html(list.length?`<div class="card">${list.map(d=>box(profile.icon,d.name,d.address,
   `startSession('${ble?'ble|':''}${d.address}')`)).join('')}</div>`:
    notice(ble?'Δεν βρέθηκε συσκευή BLE. Έλεγξε την τροφοδοσία του αντάπτορα.':'Δεν βρέθηκε συζευγμένη συσκευή Bluetooth Classic.'));
 }catch(e){if(pickerJob===target)target.innerHTML=uiLang.html(notice(esc(e.message),'err'))}
 finally{if(pickerJob===target){pickerJob=null;$('rescan').hidden=false}}
}
