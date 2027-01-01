
'use strict';
// name / background / ink / secondary / action / tint / line / banner / glow / accent / secondary accent
const palettes={
 pro:['Pro Dark · Μπλε','#121417','#FFFFFF','#9BA1A6','#00A8E8','#152e40','#303740','#0e1925','#084b70','#00A8E8','#89dcff'],
 shop:['Pro Dark · Πορτοκαλί','#121417','#FFFFFF','#9BA1A6','#FF6B00','#39271c','#36383e','#231a14','#783911','#FF6B00','#ffc682'],
 sunset:['Ηλιοβασίλεμα','#fff7ef','#39231f','#74534b','#ab361b','#ffe5d4','#ead8cb','#451e27','#a74323','#ffbe65','#ff926e'],
 berry:['Βυσσινί','#fff5f6','#3d1f2c','#744c5c','#ac224c','#ffdee8','#eed2da','#430f2a','#9b2655','#ffb5af','#ff7897'],
 grape:['Αμέθυστος','#f9f5ff','#312348','#69547f','#7435ad','#eee1ff','#e1d6ef','#2a164b','#763492','#e6b1ff','#ffbf86'],
 sea:['Αιγαίο','#f1f7ff','#162d49','#4a607d','#1257ab','#dcecff','#cfdef0','#10274c','#155a94','#89e0ff','#ffc994'],
 mint:['Πετρόλ','#f5f8f6','#122f33','#516769','#006c5b','#dbf6ed','#d6e5e0','#102f33','#235753','#75f0c4','#ffba6b'],
 night:['Νυχτερινό','#151720','#faf5f2','#c6c1ca','#ffba69','#3c302b','#41404c','#302332','#914329','#ffc36a','#ff8a64']
};
let palette='sunset';
function applyPalette(id,save=false){
 palette=Object.prototype.hasOwnProperty.call(palettes,id)?id:'sunset';
 const theme=palettes[palette],root=document.documentElement;
 root.dataset.theme=palette;root.dataset.mode=['night','pro','shop'].includes(palette)?'dark':'light';
 ['bg','ink','soft','green','dim','line','banner','glow','mint','spark'].forEach((key,i)=>root.style.setProperty('--'+key,theme[i+1]));
 document.querySelector('meta[name=theme-color]').content=theme[1];
 if(window.K9K&&typeof K9K.appearance==='function')K9K.appearance(theme[1],['night','pro','shop'].includes(palette));
 if(save&&online&&tab===7)render();
 if(save&&!persist('workshopPalette',palette))alertNote('Το θέμα θα ισχύει μόνο σε αυτή τη συνεδρία.');
}
function chooseColor(id){
 applyPalette(id,true);
 document.querySelectorAll('.swatch').forEach(el=>el.setAttribute('aria-pressed',el.dataset.value===palette?'true':'false'));
 $('colorName').textContent=uiLang.text(palettes[palette][0]);
}
function colors(){
 show('Χρώματα εφαρμογής',`<div class="stack">
 <div class="preview">${drawing}<div class="caption" style="text-transform:none">Dci Doctor</div><h2 id="colorName">${palettes[palette][0]}</h2><div class="sampleLine"></div></div>
 <div class="swatches">${Object.entries(palettes).map(([k,t])=>`<button class="swatch" aria-pressed="${palette===k}" data-value="${k}" onclick="chooseColor('${k}')"><span class="stripe" style="background:linear-gradient(115deg,${t[7]},${t[8]} 56%,${t[10]} 56%,${t[10]} 76%,${t[9]} 76%)"><span class="checked">${icon('check')}</span></span><b>${t[0]}</b></button>`).join('')}</div>
 <small>Πάτησε ένα θέμα για να το εφαρμόσεις. Η επιλογή σου αποθηκεύεται αυτόματα στη συσκευή.</small>
 ${act('check','Τέλος','hide()')}</div>`);
}

