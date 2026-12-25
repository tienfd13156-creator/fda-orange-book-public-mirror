'use strict';
// Public FDA files only. Independent of the Google application's data store.
const fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto');
const SOURCE='https://www.fda.gov/media/76860/download?attachment=';
const BASELINE={products:48990,patents:22599,exclusivities:2462};
const LIMIT=20*1024*1024,EXPANDED_LIMIT=100*1024*1024;
// Same rules as .github/workflows/verify-orange-book.yml and the website, so bad files stop before main.
const HEADERS={
 'products.txt':'Ingredient~DF;Route~Trade_Name~Applicant~Strength~Appl_Type~Appl_No~Product_No~TE_Code~Approval_Date~RLD~RS~Type~Applicant_Full_Name',
 'patent.txt':'Appl_Type~Appl_No~Product_No~Patent_No~Patent_Expire_Date_Text~Drug_Substance_Flag~Drug_Product_Flag~Patent_Use_Code~Delist_Flag~Submission_Date',
 'exclusivity.txt':'Appl_Type~Appl_No~Product_No~Exclusivity_Code~Exclusivity_Date'
};
const MONTHS='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
function checkDate(text){
 const m=/^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/.exec(text),month=m?MONTHS.indexOf(m[1]):-1;
 const date=m&&new Date(Date.UTC(+m[3],month,+m[2]));
 if(month<0||date.getUTCMonth()!==month||date.getUTCDate()!==+m[2])throw Error('Invalid FDA date');
}
const crcTable=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function crc32(bytes){let crc=0xffffffff;for(const b of bytes)crc=crcTable[(crc^b)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;}
function unzip(payload){
 if(payload.length<22||payload.length>LIMIT||payload.readUInt32LE(0)!==0x04034b50)throw Error('Not a supported FDA ZIP');
 let end=-1;
 for(let i=payload.length-22;i>=Math.max(0,payload.length-65557);i--){
  if(payload.readUInt32LE(i)===0x06054b50&&i+22+payload.readUInt16LE(i+20)===payload.length){end=i;break;}
 }
 if(end<0||payload.readUInt16LE(end+4)||payload.readUInt16LE(end+6))throw Error('Unsupported ZIP directory');
 const count=payload.readUInt16LE(end+10),directoryBytes=payload.readUInt32LE(end+12),directoryStart=payload.readUInt32LE(end+16);
 if(!count||count>100||count!==payload.readUInt16LE(end+8)||directoryStart+directoryBytes!==end)throw Error('Invalid ZIP directory');
 const files=new Map();let cursor=directoryStart,total=0;
 for(let i=0;i<count;i++){
  if(cursor+46>end||payload.readUInt32LE(cursor)!==0x02014b50)throw Error('Invalid ZIP member');
  const flags=payload.readUInt16LE(cursor+8),method=payload.readUInt16LE(cursor+10),crc=payload.readUInt32LE(cursor+16);
  const compressed=payload.readUInt32LE(cursor+20),size=payload.readUInt32LE(cursor+24),nameLength=payload.readUInt16LE(cursor+28);
  const extraLength=payload.readUInt16LE(cursor+30),commentLength=payload.readUInt16LE(cursor+32),offset=payload.readUInt32LE(cursor+42);
  const next=cursor+46+nameLength+extraLength+commentLength;
  total+=size;
  if(next>end||(flags&1)||![0,8].includes(method)||total>EXPANDED_LIMIT||payload.readUInt16LE(cursor+34))throw Error('Unsupported or oversized ZIP member');
  const fullName=payload.subarray(cursor+46,cursor+46+nameLength).toString('utf8');
  if(offset+30>directoryStart||payload.readUInt32LE(offset)!==0x04034b50||payload.readUInt16LE(offset+8)!==method)throw Error('Invalid local ZIP header');
  const localFlags=payload.readUInt16LE(offset+6),localNameLength=payload.readUInt16LE(offset+26),localExtraLength=payload.readUInt16LE(offset+28);
  const begin=offset+30+localNameLength+localExtraLength;
  if((localFlags&1)||begin+compressed>directoryStart)throw Error('Invalid ZIP bounds');
  const packed=payload.subarray(begin,begin+compressed);
  const bytes=method===0?Buffer.from(packed):zlib.inflateRawSync(packed,{maxOutputLength:EXPANDED_LIMIT});
  if(bytes.length!==size||crc32(bytes)!==crc)throw Error('ZIP CRC or size failed');
  if(!Object.hasOwn(HEADERS,fullName)||files.has(fullName))throw Error('Unexpected or duplicate file in ZIP');
  files.set(fullName,new TextDecoder('utf-8',{fatal:true}).decode(bytes).replace(/^\uFEFF/,''));
  cursor=next;
 }
 if(cursor!==end)throw Error('Invalid ZIP directory length');
 return files;
}
function validateZip(payload){
 const files=unzip(payload),ids=new Set(),counts={};
 for(const [name,header] of Object.entries(HEADERS)){
  if(!files.has(name))throw Error('Missing FDA table');
  const text=files.get(name);
  // Python treats these as line breaks and JavaScript does not. Reject instead of counting differently.
  if(/\r(?!\n)|[\x0b\x0c\x1c-\x1e\x85\u2028\u2029]/.test(text))throw Error('Unexpected control character');
  const lines=text.split(/\r?\n/);
  if(lines.at(-1)==='')lines.pop();
  if(lines.shift()!==header)throw Error('FDA header changed');
  if(!lines.length)throw Error('Invalid FDA rows');
  const width=header.split('~').length;
  for(const line of lines){
   const r=line.split('~');
   if(r.length!==width)throw Error('Invalid FDA rows');
   const id=(name==='products.txt'?r.slice(5,8):r.slice(0,3)).join('|');
   if(!/^[AN]\|\d{6}\|\d{3}$/.test(id))throw Error('Invalid FDA identifier');
   if(name==='products.txt'){
    if(ids.has(id))throw Error('Duplicate product');
    ids.add(id);
    if(!r[0]||!r[1].includes(';')||!r[2]||!['OTC','DISCN','RX'].includes(r[12]))throw Error('Incomplete product');
    if(r[9]!=='Approved Prior to Jan 1, 1982')checkDate(r[9]);
   }else{
    if(!ids.has(id)||!r[3])throw Error('Unlinked or incomplete FDA record');
    checkDate(r[4]);
    if(name==='patent.txt'&&r[9])checkDate(r[9]);
   }
  }
  counts[{'products.txt':'products','patent.txt':'patents','exclusivity.txt':'exclusivities'}[name]]=lines.length;
 }
 return counts;
}
function publishFiles(payload,output){
 const counts=validateZip(payload),latest=path.join(output,'latest.json');
 const old=fs.existsSync(latest)?JSON.parse(fs.readFileSync(latest,'utf8')).counts:BASELINE;
 for(const k of Object.keys(BASELINE)){
  if(!Number.isSafeInteger(old[k])||old[k]<=0)throw Error('Invalid prior counts; manual review required');
  if(counts[k]<old[k]*0.8)throw Error('Count loss exceeds 20%; previous mirror retained');
 }
 const sha256=crypto.createHash('sha256').update(payload).digest('hex');
 const manifest={schema:1,source:SOURCE,fetchedAt:new Date().toISOString(),sha256,bytes:payload.length,file:sha256+'.zip',counts};
 fs.mkdirSync(output,{recursive:true});
 const target=path.join(output,manifest.file);
 if(fs.existsSync(target)){
  if(crypto.createHash('sha256').update(fs.readFileSync(target)).digest('hex')!==sha256)throw Error('Existing hash-named ZIP is corrupt');
 }else{
  // Unique per run: a file left by an interrupted run must not block later downloads.
  const partial=target+'.'+process.pid+'-'+crypto.randomUUID()+'.tmp';
  try{fs.writeFileSync(partial,payload,{flag:'wx'});fs.renameSync(partial,target);}
  finally{fs.rmSync(partial,{force:true});}
 }
 const pending=latest+'.tmp';fs.writeFileSync(pending,JSON.stringify(manifest,null,2));fs.renameSync(pending,latest);
 return manifest;
}
if(require.main===module){
 const [input,output]=process.argv.slice(2);
 if(!input||!output)throw Error('Usage: node validate_fda.cjs downloaded.zip output-directory');
 if(fs.statSync(input).size>LIMIT)throw Error('Download exceeds ZIP limit');
 const manifest=publishFiles(fs.readFileSync(input),output);
 console.log(JSON.stringify({sha256:manifest.sha256,bytes:manifest.bytes,counts:manifest.counts}));
}
module.exports={validateZip,publishFiles,crc32};

