'use strict';
const fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const script=['obd','signalcodec','signalIndex'].map(x=>fs.readFileSync('assets/'+x+'.js','utf8')).join('\n');
const {decodeField,signalBytes,signalRoutes,fixedSignals,verifiedEngineValue,engineField}=vm.runInThisContext(script+'\n;({decodeField,signalBytes,signalRoutes,fixedSignals,verifiedEngineValue,engineField})');
const data=fs.readFileSync("signals/parameters.pack"),stats=JSON.parse(fs.readFileSync("data/signal_counts.json")).coverage;
assert.equal(data.subarray(0,8).toString(),'K9KP0001');
function get(i){
 let x=8+i*8,p=data.readUInt32BE(x),l=data.readUInt32BE(x+4);
 if(!l)return null;
 assert.ok(p>=160008&&l<=4000000&&p+l<=data.length);
 return zlib.gunzipSync(data.subarray(p,p+l)).toString();
}
let clusters=0,files=0,reqs=0,fields=0,shared=0,raw=0,full=0,lists=0,asciiCount=0,little=0,signed=0;
const lengths=new Map();
for(let i=0;i<10000;i++){
 const block=get(i);if(!block)continue;
 const lines=block.split('\n');assert.equal(lines.length,2);
 const [name,rows]=JSON.parse(lines[1]),keys=lines[0].split(',');
 assert.equal(keys.length,rows.length);
 assert.equal(new Set(keys).size,keys.length);
 lengths.set(i,rows.length);
 if(i>=6200)clusters++;else if(i>=5000)shared++;else files++;
 for(let j=0;j<rows.length;j++){
  const r=rows[j],[cmd,len,defs]=r;
  assert.equal(keys[j],cmd);
  if(i<5000)reqs++;
  assert.match(cmd,/^21[0-9A-F]{2}$|^22[0-9A-F]{4}$/);
  assert.ok(len>cmd.length/2&&len<=512);
  let sample=Buffer.alloc(len);
  for(let n=0;n<len;n++)sample[n]=(n*59+j*31+i)%253;
  sample.write((cmd.startsWith('21')?'61':'62')+cmd.slice(2),0,'hex');
  let a=signalBytes(r,sample.toString('hex').toUpperCase());
  assert.ok(a);
  for(const f of defs){
   if(i<5000)fields++;
   const [label,unit,bit,n,fl,m,b,d,labels]=f,pos=bit>>3,off=bit%8,len=Math.ceil((n+off)/8);
   assert.ok(bit>=cmd.length*4&&bit+n<=a.length*8&&n>0&&n<=1024);
   let v=decodeField(a,f);
   // Independent decoder, standard byte-string shift and mask, no JS 32-bit conversion.
   let bytes=sample.subarray(pos,pos+len);
   if(fl&8){asciiCount++;let s=Array(bytes.length).fill(65);assert.equal(decodeField([...a.slice(0,pos),...s],f)?.text,'A'.repeat(len));continue;}
   
   let value=(BigInt('0x'+bytes.toString('hex'))>>BigInt(fl&1?off:len*8-n-off))&((1n<<BigInt(n))-1n);
   let code=value.toString(16).padStart(Math.ceil(n/8)*2,'0').toUpperCase();
   if(fl&1){little++;code=Buffer.from(code,'hex').reverse().toString('hex').toUpperCase();value=BigInt('0x'+code)}
   if(fl&2)signed++;
   assert.equal(v?.raw,code,i+' '+cmd+' '+label);
   if(labels){lists++;continue}
   if(!(fl&4)){raw++;continue}
   if(n>=8&&!(fl&2)&&value===(1n<<BigInt(n))-1n){assert.ok(v.unavailable);continue}
   if(fl&2&&value>=1n<<BigInt(n-1))value-=1n<<BigInt(n);
   const expected=(Number(value)*m+b)/d;
   assert.ok(Number.isFinite(expected)&&v.v===expected,i+' '+cmd+' '+label);
   full++;
  }
 }
}
assert.equal(clusters,stats.family_tables);assert.equal(files,stats.packed_files);assert.equal(reqs,stats.packed_reads);assert.equal(fields,stats.packed_fields);assert.equal(shared,stats.common_routes);
for(let i=0;i<signalRoutes.length;i++){
 const [head,...map]=get(i+10000).trimEnd().split('\n'),[tx,rx,session,id,common]=head.split('/');
 const r=signalRoutes[i];
 assert.equal(tx,r[1]);assert.equal(rx,r[2]);
 if(+common>=0)assert.equal(lengths.get(+common),r[8]);
 for(const x of map){const [key,index]=x.split('\t');assert.ok(key&&(+index<0||lengths.has(+index)),x)}
}
const x=['220100',5,[]];
assert.equal(signalBytes(x,'62010000'),null);
assert.equal(signalBytes(x,'62020000AA'),null);
assert.equal(signalBytes(x,'62010000GG'),null);
assert.equal(decodeField([0xFF,0xF6],['','',0,16,6,1,0,10]).v,-1);
assert.equal(decodeField([0x12,0x34],['','',0,16,5,1,0,1]).v,0x3412);
assert.equal(decodeField([0xFF],['','',0,8,4,1,0,1]).v,null);
assert.equal(decodeField([1],['','',0,8,4,1,0,0]),null);
assert.equal(decodeField([0x80],['','',0,1,0,1,0,1,{'1':'on'}]).text,'on');
assert.equal(decodeField([0x80],['','',7,1,0,1,0,1,{'0':'off'}]).text,'off');
assert.equal(engineField('22FD80',50),null);
assert.equal(engineField('222485',50).n,1);
assert.equal(verifiedEngineValue(engineField('222442',50),[0x12,0x2A]),192);
assert.equal(verifiedEngineValue(engineField('222542',50),[0x80,5]),5);
console.log('Indexed pack OK:',files,'files',reqs,'requests',fields,'fields',shared,'shared tables',clusters,'software groups',signalRoutes.length,'routes');
console.log('Decoder comparison including shared copies:',{full,raw,lists,asciiCount,little,signed});
console.log('Signal audit OK');

