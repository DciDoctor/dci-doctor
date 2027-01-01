
// ELM traffic for individual modules comes from the actual JVM module driver in the harness.
window.testStore={requests:[],archives:{},wires:{},background:false,failUch:false,conflict:false};
window.K9K={
 appearance(){},keepAwake(){},exit(){},socketOpen(){return !testStore.lostSocket},
 archivePut(key,data,brief,report){if(testStore.storageError)return false;testStore.archives[key]={data,brief,report};return true},
 archiveGet(key){return testStore.archives[key].data},
 archiveList(){return JSON.stringify(Object.values(testStore.archives).map(x=>JSON.parse(x.brief)))},
 archiveDelete(key){if(!testStore.archives[key]||testStore.failDelete)return false;delete testStore.archives[key];return true},

 request(id,action,data){
  testStore.requests.push([action,data]);
  let value='';
  if(action==='send'){
   value=sample(data);
   if(testStore.matchNew){
    const hex='564631425A303030303031323334353637';
    const raw={'0902':'490201'+hex,'22F190':'62F190'+hex,'22F18A':'62F18A344245','22F1A0':'62F1A044','22F194':'62F19430304237','22F195':'62F19538353030'}[data];
    if(raw){
     const n=raw.length/2;value=n<=7?'7E8 0'+n+raw:'7E8 1014'+raw.slice(0,12)+'\r7E8 21'+raw.slice(12,26)+'\r7E8 22'+raw.slice(26);
    }
   }
   if(testStore.conflict&&data==='22F190')value=value.replace('37','38');
  }else if(action==='signals'){value='UNKNOWN';
  }else if(action==='stopSignals'){value='REQUESTED';
  }else if(action==='exportCsv'){testStore.csv=data;value='OK';
  }else if(action==='identifyModule'){
   if(testStore.failUch&&data.startsWith('745/765/'))value='FILTER';
   else value=testStore.wires[data]||'BLOCK';
   if(testStore.matchNew&&testStore.moduleMatch&&value){
    value=value.replaceAll('61815646314B','618156463142').replaceAll('394B44454D3031','5A303030303031')
     .replaceAll('4B394B44454D30','425A3030303030');
   }
  }else if(action!=='open'&&action!=='close')throw Error('Unexpected '+action);
  if(value===undefined)throw Error('No response for '+data);
  setTimeout(()=>receive(id,true,value),1);
 }
};

