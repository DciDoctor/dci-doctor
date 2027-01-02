'use strict';
const ecuLive=(()=>{
 const store=createEcuStore(),books=new Map(),bySource=new Map();
 let originalKey=null,chosen=-1,page=0,kline='',ticker=0;
 const sourceOf=book=>ecuSource(signalRoutes[book.index][2]);
 const engine=()=>ecuSource((typeof fleet!=='undefined'&&fleet.current()?.rx)||source()||kline);
 const inSection=()=>tab===8||tab===1&&panel===extraPanel;
 const selected=()=>(chosen>=0||chosen===-2)&&inSection();
 function leave(){originalKey=null;chosen=-1;page=0}
 const scope=b=>'fields/'+b.index+'/'+b.uid;
 const ttl=cmd=>['010C','010B','0123','222801'].includes(cmd)?3000:6000;
 function clearLive(){
  mbLive.clear();
  if(ticker&&native&&!demo&&online)bridge('stopSignals').catch(()=>{});
  clearInterval(ticker);ticker=0;store.pause();
  if(plot)hide();
  values={};graph={};plotReset();
 }
 function reset(){if(typeof fleet!=='undefined')fleet.clear();originalKey=null;clearLive();chosen=-1;page=0;kline='';books.clear();bySource.clear();store.reset()}
 async function headers(g,current){
  if(canMode)return;
  // A K-line payload without a verified sender must never become an engine value.
  kline='';
  if(!/OK/i.test(await send('ATH1',g)))throw Error('Δεν ενεργοποιήθηκαν οι διευθύνσεις K-Line.');
  if(!current())return;
  const vin=reading?.vin;
  if(!vin||reading.vinConflict)throw Error('Χρειάζεται επιβεβαίωση VIN για τις μετρήσεις K-Line.');
  for(const cmd of ['0902','22F190']){
   const raw=await send(cmd,g);
   if(!current())return;
   const sources=routedPackets(raw,cmd,'00');
   const ids=[...sources].filter(([rx,h])=>!h.startsWith('!')&&identText(bytes(h.slice(cmd.length+(cmd==='0902'?2:0))))===vin);
   if(ids.length===1){kline=ids[0][0];return}
  }
  throw Error('Δεν επιβεβαιώθηκε η διεύθυνση της ECU κινητήρα στο K-Line.');
 }
 function bind(book){
  const src=sourceOf(book);
  if(!src||book.scan!==reading)throw Error('SOURCE');
  const existing=bySource.get(src);
  if(existing&&(existing.index!==book.index||existing.uid!==book.uid))throw Error('AMBIGUOUS');
  if(books.get(book.index)===book)return;
  if(book.source_ecu_id!==undefined&&book.source_ecu_id!==src)throw Error('SOURCE');
  book.source_ecu_id=src;
  book.byCmd=new Map();
  for(const n of book.plan.quick){
   const cmd=book.requests[n][0];
   book.byCmd.set(cmd,book.byCmd.has(cmd)?-1:n);
   for(const item of book.groups[n]){
    // Only catalogue rows without source metadata inherit their verified
    // envelope. An explicit source is authoritative, even in a mixed list.
    if(!Object.prototype.hasOwnProperty.call(item,'source_ecu_id'))item.source_ecu_id=src;
    if(liveSensorField(item))store.register(item);
   }
  }
  books.set(book.index,book);bySource.set(src,book);
  const entry=$('activeSensors');
  if(entry&&inSection())entry.hidden=false;
  const list=$('activeModules');
  if(list&&inSection())list.innerHTML=uiLang.html(modules());
 }
 function field(book,item,decoded,at){
  const valid=!item.error&&!!decoded&&!decoded.unavailable;
  if(item.source_ecu_id!==sourceOf(book)||!liveSensorField(item))return false;
  const row=store.ingest({source_ecu_id:item.source_ecu_id,scope:scope(book),id:item.id,
   is_active:valid,supported:valid,valid,at,stale_ms:item.stale_ms??6000,
   label:item.f[0],cmd:item.cmd,unit:decoded?.unit,text:decoded?.text,
   enum:decoded?.v===null,value:decoded?.v===null?decoded.text:decoded?.v});
  if(chosen===book.index&&selected()&&pageIds(book).includes(item.n)){
   if(row?.is_active===true&&Number.isFinite(row.value)){
    rememberPoint(item.id,row.value);
    if(plot?.id===item.id&&!plot.held)paintPlot();
   }else if(traces.has(item.id))expire(item.id);
  }
  return row?.is_active===true;
 }
 function foreign(rx,cmd,h,at){
  const src=ecuSource(rx);
  if(!src)return;
  store.packet(src,cmd,h);
  const other=bySource.get(src),n=other?.byCmd.get(cmd);
  // A DID is not a global decoder. Unidentified sources retain only raw evidence.
  if(other&&other.scan===reading&&n>=0)sigApply(other,n,h,Date.now(),at,src);
 }
 function response(raw,cmd,at){
  const rx=source()||kline,packets=routedPackets(raw,cmd,rx);
  for(const [src,h] of packets)if(src!==rx)foreign(src,cmd,h,at);
  const h=packets.get(rx);
  if(!h||h.startsWith('!')||performance.now()-at>ttl(cmd))return null;
  store.packet(engine(),cmd,h);
  return bytes(h.slice(cmd.length));
 }
 function sample(type,id,value,cmd,at){
  const valid=Number.isFinite(value);
  const row=store.ingest({source_ecu_id:engine(),scope:type,id,value,at,stale_ms:ttl(cmd),valid,supported:valid,is_active:valid});
  return row?.is_active===true?row.value:null;
 }
 const hud=(cmd,t)=>store.get(engine(),'hud',cmd,t)?.value??null;
 const cards=list=>list.filter(id=>store.get(engine(),'card',id));
 function expire(id){
  delete graph[id];traces.delete(id);
  if(plot?.id===id)hide();
 }
 function update(){
  if(!playing||selected())return;
  const list=panels[panel].list.filter(id=>panel!==1||id!=='222439');
  const active=cards(list),grid=$('engineCards');
  for(const id of list)if(!active.includes(id)&&values[id]!==undefined){
   delete values[id];expire(id);
  }
  if(hud('222439')===null&&!active.includes('222439')){
   delete values['222439'];
   if(traces.has('222439'))expire('222439');
  }
  if(!grid)return;
  const key=active.join(',');
  if(grid.dataset.live!==key){
   grid.dataset.live=key;
   // Reuse active cards, including their graph and dial controls.
   const old=new Map([...grid.children].map(c=>[c.querySelector('.openPlot').dataset.signal,c]));
   for(const [id,node] of old)if(!active.includes(id))node.remove();
   active.forEach((id,i)=>{
    if(!old.has(id)){
     const template=document.createElement('template');template.innerHTML=uiLang.html(gaugeCard(id));
     grid.insertBefore(template.content.firstElementChild,grid.children[i]||null);
    }
   });
  }
  const msg=$('noLiveCards');
  if(msg)msg.hidden=!!active.length;
 }
 // Both entry points reuse the same foreground reader.
 function entry(){
  if(!inSection())return '';
  return (mbLive.available()?`<button type="button" class="activeSensors" id="mbActive" onclick="ecuLive.choose(-2)">${icon('chip')}<span>${mbLive.title()}</span>${icon('right')}</button>`:'')+`<button type="button" class="activeSensors" id="activeSensors"  onclick="ecuLive.open()" ${books.size?'':'hidden'}>
   ${icon('scan')}<span>Ενεργοί αισθητήρες</span>${icon('right')}</button>`;
 }
 function modules(){
  return [...books.keys()].map(i=>`<button type="button" class="menuRow" data-route="${i}" onclick="ecuLive.choose(${i})">
   ${ring('chip')}<span class="grow"><b>${esc(sigTitle(i))}</b></span>${icon('right')}</button>`).join('');
 }
 function open(){
  if(!online||!inSection()||busy||sensorAudit.running()||!books.size)return;
  show('Ενεργοί αισθητήρες',`<div class="menuList" id="activeModules">${modules()}</div>`);
 }
 function choose(i,p=0){
  if(!online||!inSection()||busy||sensorAudit.running()||!Number.isInteger(p)||p<0)return;
  if(i===-1?!selected():i===-2?!mbLive.available()||p>=mbLive.count:!books.has(i)||p*6>=books.get(i).plan.quick.length)return;
  hide();finishLog();pause();originalKey=null;chosen=i;page=p;lastError='';
  render();topPage();
  if(tab===1||selected())watch();
 }
 function pageIds(b){return b.plan.quick.slice(page*6,page*6+6)}
 function view(){
  if(!selected())return '';
  if(chosen===-2)return mbLive.view(page);
  const b=books.get(chosen),total=Math.ceil(b.plan.quick.length/6);
  return `<div class="spread wrap mb"><button class="text" id="closeActive" onclick="ecuLive.choose(-1)">‹ ${tab===8?'Έλεγχος αισθητήρων':'Λοιπά'}</button>
  <span id="fieldCount" class="tag"></span></div>
  <h1>Ενεργοί αισθητήρες</h1>
  <button type="button" class="activeSensors" id="changeActive" onclick="ecuLive.open()">${icon('chip')}<span>${esc(sigTitle(chosen))}</span>${icon('right')}</button>
  ${total>1?`<div class="spread mb"><button class="chip" ${page?'':'disabled'} onclick="ecuLive.choose(${chosen},${page-1})">‹ Πίσω</button>
  <span>Ομάδα ${page+1} / ${total}</span><button class="chip" ${page+1===total?'disabled':''} onclick="ecuLive.choose(${chosen},${page+1})">Επόμενη ›</button></div>`:''}
  <div id="moduleFields" class="stack"></div>${lastError?act('play','Νέα προσπάθεια','watch()','mt'):''}`;
 }
 function toggleOriginal(id){
  originalKey=originalKey===id?null:id;
  paintFields();
 }
 function plotDef(id){
  if(chosen===-2&&selected())return mbLive.plotDef(id);
  const b=books.get(chosen);
  if(!b||b.scan!==reading||!selected())return null;
  const item=pageIds(b).flatMap(n=>b.groups[n]).find(x=>x.id===id);
  const s=item&&store.get(b.source_ecu_id,scope(b),id);
  return Number.isFinite(s?.value)?{src:b.source_ecu_id,c:item.cmd,label:greek.label(s.label),unit:s.unit||'',d:signalPrecision(item.f)}:null;
 }
 function fieldCard(s){
  const name=greek.label(s.label),value=s.enum?greek.state(s.text):uiLang.code==='en'&&Number.isFinite(s.value)?s.text.replace(',','.'):s.text;
  const hasSource=name!==s.label||value!==s.text,expanded=originalKey===s.id;
  const info=hasSource&&expanded?`<small class="sourceLabel">${esc(s.label)}${value!==s.text?' · '+esc(s.text):''}</small>`:'';
  const label=hasSource?`<button type="button" class="fieldName" aria-expanded="${expanded}" data-id="${esc(s.id)}" onclick="ecuLive.toggleOriginal(this.dataset.id)">${esc(name)}${icon('down')}</button>`:esc(name);
  const graph=Number.isFinite(s.value)?`<button type="button" class="text" aria-label="Γράφημα · ${esc(name)}" data-id="${esc(s.id)}" onclick="openPlot(this.dataset.id)">${icon('plot')}</button>`:'';
  return `<div class="card pad ecuField" title="${esc(s.label)}" data-ecu="${esc(s.source_ecu_id)}" data-key="${esc(s.id)}"><div>${label}<small class="mono">${esc(s.cmd)}</small>${info}</div><b>${esc(value)} ${esc(s.unit||'')}</b>${graph}</div>`;
 }
 function paintFields(){
  const b=books.get(chosen),out=$('moduleFields');
  if(!selected()||!b||!out)return;
  const rows=pageIds(b).flatMap(n=>b.groups[n].map(item=>store.get(b.source_ecu_id,scope(b),item.id))).filter(Boolean);
  if(plot?.id?.startsWith('SIG')&&!rows.some(s=>s.id===plot.id))expire(plot.id);
  $('fieldCount').textContent=uiLang.text(rows.length+' ενεργοί');
  const txt=rows.map(fieldCard).join('')||
    '<p class="pad">Δεν υπάρχουν ενεργές ενδείξεις σε αυτή την ομάδα.</p>';
  if(out._last!==txt){out.innerHTML=uiLang.html(txt);out._last=txt}
 }
 async function run(g,current){
  if(chosen===-2)return mbLive.run(g,current,page);
  const b=books.get(chosen);
  if(!b||b.scan!==reading||!sigEligible()||!signalProjectFits(chosen)||sigUnit(chosen)?.idConflict||sigUnit(chosen)?.badIdentity)throw Error('Η μονάδα χρειάζεται νέα αναγνώριση.');
  const j={stream:current,epoch:g,scan:reading};
  const ids=pageIds(b);
  playing=true;lastError='';render();paintFields();
  ticker=setInterval(paintFields,250);
  while(current()){
   try{
    for(let n=0;n<ids.length&&current();){
     n+=await sigBatch(j,b,ids.slice(n,n+4));
     if(current())paintFields();
    }
   }catch(e){
    if(!current())return;
    if(e.lost){e.linkLost=true;throw e}
    store.pause();paintFields();
    if(!['EMPTY','NRC78','FRAME','BUFFER','TIMEOUT','SEQUENCE'].includes(e.message))throw Error(sigReason(e.message));
   }
   await sleep(350);
  }
 }
 return {plotDef,toggleOriginal,store,reset,pause:clearLive,engine,headers,bind,field,foreign,response,sample,hud,cards,update,entry,open,selected,choose,leave,view,run};
})();
