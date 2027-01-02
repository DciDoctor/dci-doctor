'use strict';
const hex=n=>n.toString(16).toUpperCase().padStart(2,'0');
const bytes=s=>(s.match(/../g)||[]).map(x=>parseInt(x,16));
const pack=a=>a.map(hex).join('');
const num=a=>a.reduce((n,x)=>n*256+x,0);
function frames(raw,cmd){
 // ELM327 with CAN headers & ISO-TP, or headerless ISO/KWP. Reject truncated payloads.
 const packets=[],active={};let bad=false,numbered=null;
 function push(src,data){packets.push({src,data})}
 function flush(){
   if(numbered){
     if(numbered.n&&numbered.data.length!==numbered.n)bad=true;
     else if(numbered.data.length)push('',numbered.data);
     else bad=true;
   }
   numbered=null;
 }
 for(let line of raw.toUpperCase().split(/[\r\n>]+/)){
   // Some adapters print one extra CAN DLC digit. Accept it only
   // in a dedicated column, never by guessing from the payload.
   const dlc=line.replace(/SEARCHING\.*/g,'').trim().match(/^(7E[89A-F]|18DAF1[0-9A-F]{2})\s+([0-9A-F])\s+((?:[0-9A-F]{2}\s*)+)$/);
   if(dlc){
    if(!/^[1-8]$/.test(dlc[2])||dlc[3].replace(/\s/g,'').length!==Number(dlc[2])*2){bad=true;continue}
    line=dlc[1]+dlc[3];
   }
   let s=line.replace(/SEARCHING\.*|BUS INIT[^:]*:\s*OK/g,'').replace(/\s/g,'');
   if(!s||s===cmd||s==='OK')continue;
   if(/STOPPED|ERROR|BUSINIT|BUFFERFULL|CANERROR|UNABLE|DATAERROR/.test(s)){bad=true;continue}
   if(/^[0-9A-F]{3}$/.test(s)){flush();numbered={n:parseInt(s,16),i:0,data:[]};continue}
   if(/^[\dA-F]:[0-9A-F]+$/.test(s)){
     if(!numbered)numbered={i:0,data:[]};
     if(parseInt(s[0],16)!==(numbered.i++%16)||s.length%2)bad=true;
     else numbered.data.push(...bytes(s.slice(2)));
     continue;
   }
   if(!/^[A-F0-9]+$/.test(s)){if(s!=='NODATA')bad=true;continue}
   flush();
   let src='';
   if(s.length%2===1&&/^[0-7][A-F0-9]{2}/.test(s))src=s.slice(0,3);
   else if(/^18DA[0-9A-F]{4}/.test(s))src=s.slice(0,8);
   if(!src){
     if(s.length%2||s.length<2)bad=true;
     else push('',bytes(s));
     continue;
   }
   const frame=s.slice(src.length);
   if(!frame||frame.length>16||frame.length%2){bad=true;delete active[src];continue}
   let data=bytes(frame),pci=data.shift(),kind=pci>>4;
   if(active[src]&&kind!==2){bad=true;delete active[src];continue}
   if(kind===0){
     if(pci<1||pci>7||data.length<pci){bad=true;continue}
     push(src,data.slice(0,pci));
   }else if(kind===1){
     let n=(pci&15)*256+data.shift();
     if(active[src]||!Number.isInteger(n)||n<=7||data.length!==6)bad=true;
     else active[src]={n,i:1,data};
   }else if(kind===2){
     const x=active[src];
     if(!x||(pci&15)!==x.i||data.length<Math.min(7,x.n-x.data.length)){bad=true;delete active[src];continue}
     x.data.push(...data);x.i=(x.i+1)%16;
     if(x.data.length>=x.n){push(src,x.data.slice(0,x.n));delete active[src]}
   }else bad=true;
 }
 flush();
 return {packets,bad:bad||!!Object.keys(active).length};
}
function payload(raw,cmd,src){
 const {packets,bad}=frames(raw,cmd);
 let prefix=hex(parseInt(cmd.slice(0,2),16)+64)+cmd.slice(2);
 const found=packets.filter(x=>(src===undefined||x.src===src)&&pack(x.data).startsWith(prefix));
 if(bad||!found.length)return null;
 return (found.find(x=>x.src==='7E8'||x.src==='18DAF110')||found[0]).data.slice(prefix.length/2);
}
const sensors={};
function metric(c,label,unit,n=2,m=1,b=0,d=0){sensors[c]={c,label,unit,n,m,b,d}}
metric('010C','Στροφές','rpm',2,.25);metric('0105','Θερμοκρασία ψυκτικού','°C',1,1,-40);metric('010D','Ταχύτητα','km/h',1);
metric('0104','Φορτίο','%',1,100/255);metric('010B','Πίεση MAP','kPa',1);metric('010F','Θερμοκρασία αέρα εισαγωγής','°C',1,1,-40);
metric('0110','Ροή αέρα','g/s',2,.01,0,1);metric('0123','Πίεση ράγας','bar',2,.1,0,1);metric('012C','Εντολή EGR','%',1,100/255);
metric('0133','Ατμοσφαιρική πίεση','kPa',1);metric('0142','Τάση ECU','V',2,.001,0,2);metric('015C','Θερμοκρασία λαδιού','°C',1,1,-40);
metric('0146','Εξωτερική θερμοκρασία','°C',1,1,-40);metric('015E','Κατανάλωση','L/h',2,.05,0,2);
// Optional manufacturer-specific DIDs. Scale factors follow the supplied K9K Monitor 2.5 profile.
for(const [id,title] of Object.entries({'2442':'Θερμοκρασία εισόδου DPF','2441':'Θερμοκρασία εξόδου DPF','2439':'Θερμοκρασία πριν από την τουρμπίνα','2001':'Θερμοκρασία ψυκτικού','2008':'Θερμοκρασία καυσίμου','2007':'Θερμοκρασία λαδιού','243B':'Θερμοκρασία εισόδου καταλύτη'}))metric('22'+id,title,'°C',2,.1,['243B','2007'].includes(id)?-273:-273.15);
metric('22242C','Αιθάλη','g',2,.01,0,2);metric('222542','Διαφορά πίεσης','hPa',2,1,-32768);
metric('2224A9','Χιλιομετρητής στην αναγέννηση','km',3);metric('222554','Από την αναγέννηση','km');metric('222485','Αποτυχίες από την τελευταία επιτυχία','');metric('2225A3','Ενάρξεις από αλλαγή λαδιών','');
metric('222487','Διάρκεια','s',2,.1);metric('22246D','Κατάσταση DPF','raw',1);metric('2224A6','Όριο αιθάλης','g',2,.01,0,2);metric('2224A5','Αιθάλη μετά την αναγέννηση','g',2,.01,0,2);
metric('222401','Πίεση υπερπλήρωσης','bar',2,.001,0,2);metric('222402','Στόχος πίεσης υπερπλήρωσης','bar',2,.001,0,2);metric('222801','Πίεση ράγας','bar');
metric('222407','Θέση EGR','%',2,.0488,0,1);metric('222408','Εντολή EGR','%',2,.01,-327.68,1);metric('22240B','Πίεση πολλαπλής εισαγωγής','mbar');
metric('222412','Μάζα αέρα','mg',2,.1,0,1);metric('222413','Στόχος μάζας αέρα','mg',2,.1,0,1);metric('22FD80','Θέση VNT','%',2,.0015259);
metric('222806','Ποσότητα ψεκασμού','mg',2,.01,0,1);metric('22280D','Μεταψεκασμός','mg',2,.01,0,1);
for(let i=0;i<4;i++)metric('22FD3'+(8+i).toString(16).toUpperCase(),'Μπεκ '+(1+i),'mg',2,.01,0,2);
metric('222005','Τάση μπαταρίας','V',2,.01,0,2);metric('222489','Αραίωση λαδιού','%',2,.0015259,0,1);
metric('222006','Χιλιομετρητής','km',3);metric('22228E','Υπόλοιπο ζωής λαδιού','km');metric('222168','Εκκινήσεις','',3);metric('222004','Ροπή','Nm',2,.03125,-400);

// Mode 01 scalar signals available to the configurable panel.
metric('010A','Πίεση καυσίμου','kPa',1,3);
metric('010E','Προπορεία ανάφλεξης','°',1,.5,-64,1);
metric('011F','Χρόνος λειτουργίας','s');
metric('0121','Απόσταση με MIL','km');
metric('0122','Πίεση ράγας ως προς την πολλαπλή','kPa',2,.079,0,2);
metric('012D','Απόκλιση EGR','%',1,100/128,-100,1);
metric('0130','Κύκλοι προθέρμανσης από διαγραφή','',1);
metric('0131','Απόσταση από διαγραφή','km');
for(let j=0;j<4;j++)metric('013'+['C','D','E','F'][j],'Θερμοκρασία καταλύτη '+['B1 S1','B2 S1','B1 S2','B2 S2'][j],'°C',2,.1,-40,1);
metric('0143','Απόλυτο φορτίο','%',2,100/255,0,1);
metric('0144','Στόχος αναλογίας λ','λ',2,1/32768,0,3);
metric('014D','Χρόνος με MIL','min');
metric('014E','Χρόνος από διαγραφή','min');
metric('0159','Απόλυτη πίεση ράγας','bar',2,.1,0,1);
metric('015D','Χρονισμός ψεκασμού','°',2,1/128,-210,2);
metric('0161','Αίτημα ροπής','%',1,1,-125);
metric('0162','Πραγματική ροπή','%',1,1,-125);
metric('0163','Ροπή αναφοράς','Nm');
for(const [pid,label] of Object.entries({'11':'Θέση πεταλούδας','2F':'Στάθμη καυσίμου','45':'Σχετική θέση πεταλούδας','47':'Πεταλούδα B','48':'Πεταλούδα C','49':'Πεντάλ γκαζιού D','4A':'Πεντάλ γκαζιού E','4B':'Πεντάλ γκαζιού F','4C':'Εντολή πεταλούδας','5A':'Σχετική θέση πεντάλ'}))metric('01'+pid,label,'%',1,100/255,0,1);

const panels=[
 ['Κινητήρας','010C 0105 010D 0104 0142 0123 010B 0110 010F 012C 0133 015C 0146 015E'],
 ['DPF','22242C 222542 222442 222441 2224A9 222554 22246D 222487 222485 2225A3 2224A6 2224A5 22243B 222439'],
 ['Τούρμπο & EGR','222401 222402 222407 222408 222412 222413 22240B 22FD80'],
 ['Ψεκασμός','22FD38 22FD39 22FD3A 22FD3B 222801 222008 222806 22280D'],
 ['Λοιπά','222001 222007 222005 222489 222006 22228E 222168 222004']
].map(([label,list])=>({label,list:list.split(' ')}));
function value(c,a){
 const {n,m,b,d}=sensors[c];
 if(!a||a.length!==n||(c.startsWith('22')&&a.every(v=>v===255)))return null;
 return Number((num(a)*m+b).toFixed(d));
}
const accepted=['ATZ','ATE0','ATL0','ATS1','ATH0','ATH1','ATSP0','ATSP3','ATSP4','ATSP5','ATSP6','ATSP8','ATDPN','ATSH7E0','ATSH7DF','0100','0902','22F190','22F18A','22F1A0','22F194','22F195','2180','222056','222063','222064','222114','222115','222434','222481','22254F','222B56','223221','22FDB5',...Object.keys(sensors)];
