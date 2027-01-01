
'use strict';
const moduleTitles={
 '01':'ABS / ESP','04':'Ηλεκτρικό τιμόνι','07':'Ρύθμιση προβολέων','08':'Πίεση ελαστικών','0D':'Ηλεκτρικό χειρόφρενο','0E':'Αισθητήρες στάθμευσης','13':'Ηχοσύστημα','1C':'Τηλεματική','1E':'Τετρακίνηση','23':'Τετραδιεύθυνση','24':'Προσαρμοζόμενο cruise control','26':'UCH / Αμάξωμα','27':'UPC / Τροφοδοσία','29':'Κλιματισμός','2B':'Εμπρός ραντάρ','2C':'Αερόσακοι / SRS','2F':'Πρόσβαση οχήματος','51':'Πίνακας οργάνων','58':'Πλοήγηση','61':'Κάμερες περιμετρικής προβολής','62':'Εμπρός κάμερα','6B':'Έλεγχος τυφλού σημείου','6E':'Αυτόματο κιβώτιο','A5':'Πόρτα οδηγού','A6':'Πόρτα συνοδηγού','401':'Πίνακας οργάνων','408':'Κάμερα οπισθοπορείας','415':'Αριστερός προβολέας','416':'Δεξιός προβολέας'
};

Object.assign(moduleTitles,{
 '26':'Εγκέφαλος καμπίνας · UCH / BCM','27':'Τροφοδοσία και φώτα · UPC','07':'Φώτα πορείας · HLS','16':'Προσαρμοζόμενα φώτα','2A':'Θέση οδήγησης και καθίσματα','F7':'Αριστερή πόρτα / κάθισμα','F8':'Δεξιά πόρτα / αναδίπλωση','70':'Προβολείς εκκένωσης','71':'Αριστερός προβολέας εκκένωσης','72':'Δεξιός προβολέας εκκένωσης','7B':'Αριστερό φως · ADB','73':'Δεξί φως · ADB','18':'Αυτόματο κιβώτιο','2D':'ABS / ESP','1A':'Πρόσθετη θέρμανση','59':'Πολυμέσα','0F':'Hands-free','60':'Προβολή στο παρμπρίζ','63':'Πίσω αριστερό ραντάρ','64':'Πίσω δεξί ραντάρ','A7':'Πίσω πόρτα','405':'Κεντρική οθόνη','40E':'Μονάδα πολυμέσων','D0':'Κεντρική πύλη','C0':'Πρόσβαση hands-free'
});
Object.assign(moduleTitles,{
 '02':'Ηλεκτρονική ανάρτηση','09':'Έλεγχος υβριδικού κινητήρα','0B':'Μπαταρία λιθίου 12 V','11':'Υποβοήθηση οδηγού · ADAS','14':'Μίζα και γεννήτρια','15':'Κινητήρας · ECM 29 bit','25':'Δυναμική οχήματος · IDM','32':'Εποπτεία ισχύος · DC/DC','37':'Έλεγχος μπαταρίας','3A':'Προσαρμογέας CAN','3F':'Εντοπισμός οχήματος','40':'Διατήρηση λωρίδας','46':'Διαγνωστική μονάδα STIC','47':'Καταγραφή διαδρομής · SR','4D':'Ηλεκτρονικός επιλογέας','50':'Στροφόμετρο','55':'Μίζα και γεννήτρια 48 V','56':'Ενεργοποιητής επιλογέα','66':'Έλεγχος φόρτισης','67':'Φορτιστής μπαταρίας','68':'Ηλεκτρονικά ισχύος','6C':'Σύστημα περιμετρικής προβολής','77':'Τηλεματική · DCM / TCU','79':'Αέριο καύσιμο','81':'Ηχητική ειδοποίηση πεζών','82':'Ασύρματη φόρτιση','86':'Ενισχυτής ήχου','87':'Σύνδεση πολυμέσων · C-Box','93':'Έλεγχος μπαταρίας λιθίου','95':'Έλεγχος ηλεκτρικού οχήματος','97':'Πύλη φόρτισης PLC','A8':'Έλεγχος δεύτερης μπαταρίας','AB':'Ψηφιακό κλειδί Bluetooth','D2':'Πύλη ασφαλείας','D3':'Δοσομέτρηση AdBlue','DA':'Έλεγχος οχήματος · VCM','DB':'Έλεγχος μπαταρίας λιθίου','DC':'Έλεγχος δεύτερης μπαταρίας','DD':'Μετατροπέας DC/DC','DE':'Φορτιστής μπαταρίας','DF':'Αντιστροφέας INV-ME','E0':'Σύστημα EVAP','E1':'Δοσομέτρηση AdBlue','E2':'Ηλεκτρική υποβοήθηση πέδησης','E3':'Γεννήτρια υψηλής τάσης','E9':'Πίσω αριστερός αντιστροφέας','403':'Επείγουσα κλήση','40F':'Χειριστήρια τηλεφώνου','418':'Μονάδα SWSP','427':'Κεντρική πύλη CCGW','428':'Μονάδα κολόνας τιμονιού'
});
const priority=['26','27','07','16','415','416','7B','73','70','71','72','29','2A','A5','A6','F7','F8','A7','2F','C0','01','2C'];
const moduleName=row=>row[8]||moduleTitles[row[2]]||row[3];
function networkFor(config){
 const m=vehicleById(config.model),sim=config.demo??demo;
 const key=(m?.projects.includes(config.project)?config.project:m?.projects[0]||(sim&&!config.model&&!config.vehicle?'X95':'')).toUpperCase();
 const found=carNetworks[key];
 const order=x=>priority.includes(x[2])?priority.indexOf(x[2]):priority.length;
 const rows=[...(found?.[0]||[])];
 for(const [peer,address] of verifiedOptions[key]||[]){
  const route=carNetworks[peer][0].find(x=>x[2]===address&&x[6]==='CAN');
  if(route&&!rows.some(x=>x[2]===address||x[0]===route[0]||x[1]===route[1]))rows.push([...route,peer]);
 }
 if(['X95','X95PH2'].includes(key)){
  const i=rows.findIndex(x=>x[2]==='1C');
  if(i>=0)rows[i]=[...rows[i].slice(0,7),null,'Ηλιοροφή / αναδιπλούμενη οροφή'];
 }
 rows.sort((a,b)=>order(a)-order(b));
 return {key,rows,unavailable:found?.[1]||[]};
}
function modulePackets(raw,c,rx){
 if(rx.length!==2){
  const ans=frames(raw,c);
  if(ans.packets.length&&/NO\s*DATA/i.test(raw))ans.bad=true;
  return ans;
 }
 const packets=[];let bad=false;
 for(const line of raw.toUpperCase().split(/[\r\n>]+/)){
  const s=line.replace(/\s/g,'');
  if(!s||s===c||s==='NODATA')continue;
  if(/^486B[0-9A-F]{8,}$/.test(s)&&s.length%2===0){
   const b=bytes(s);
   if(b.length<7||(b.slice(0,-1).reduce((x,y)=>x+y,0)&255)!==b[b.length-1]){bad=true;continue}
   packets.push({src:hex(b[2]),data:b.slice(3,-1)});continue;
  }
  if(!/^[89AB][0-9A-F]F1[0-9A-F]+$/.test(s)||s.length%2){bad=true;continue}
  const a=bytes(s),src=hex(a[2]),offset=(a[0]&63)?3:4,n=(a[0]&63)||a[3];
  if(!n||a.length<offset+n||a.length>offset+n+1){bad=true;continue}
  if(a.length===offset+n+1&&(a.slice(0,-1).reduce((x,y)=>x+y,0)&255)!==a[a.length-1]){bad=true;continue}
  packets.push({src,data:a.slice(offset,offset+n)});
 }
 return {packets,bad:bad||!!(packets.length&&/NO\s*DATA/i.test(raw))};
}

async function identifyModules(j){
 const r=j.scan;
 if(demo)return;
 const net=networkFor(r);
 for(const row of net.rows){
  sigGuard(j);
  const [tx,rx,address,name,plan,,protocol]=row;
  const project=row[7]||net.key;
  if(r.modules.some(m=>m.tx===tx&&m.rx===rx&&m.protocol===protocol))continue;
  if(!signalRoutes.some(s=>(s[0]===project||['X95','X95PH2'].includes(project)&&['X95','X95PH2'].includes(s[0]))&&s[1]===tx&&s[2]===rx&&s[3]===address&&s[5]===protocol))continue;
  await sensorTurn(j);
  let wire;
  try{wire=await bridge('identifyModule',[tx,rx,plan,project].join('/'))}
  catch(e){e.lost=true;throw e}
  sigGuard(j);
  const [state,...pairs]=wire.split('	');
  if(state==='PAUSE')throw Error('PAUSE');
  if(!['READ','AUTOFC'].includes(state)||pairs.length%2)continue;
  const m={tx,rx,address,name,protocol,title:moduleName(row),logs:[]};
  if(row[7])m.sourceProject=row[7];
  for(let i=0;i<pairs.length;i+=2){
   if(/^(218[01]|22F1(A0|8A|90|94|95))$/.test(pairs[i]))m.logs.push({cmd:pairs[i],raw:pairs[i+1]});
  }
  moduleIdentity(m,project,r.vin);
  delete m.logs;
  m.valid=!!(!m.idConflict&&!m.badIdentity&&(m.vinMatch||m.readIdentity));
  if(m.valid)ecuReply();
  r.modules.push(m);
 }
}
