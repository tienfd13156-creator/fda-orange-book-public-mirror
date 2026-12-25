'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process'),zlib=require('node:zlib');
const test=require('node:test'),assert=require('node:assert/strict');
const {validateZip,publishFiles,crc32}=require('./validate_fda.cjs'),{publish}=require('./publish_mirror.cjs');
const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'data/latest.json'))),original=fs.readFileSync(path.join(__dirname,'data',manifest.file));
const temp=t=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'mirror-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));return d};
function read(zip){
 const files={};let p=zip.readUInt32LE(zip.length-6);
 while(zip.readUInt32LE(p)===0x02014b50){
  const n=zip.readUInt16LE(p+28),at=zip.readUInt32LE(p+42),begin=at+30+zip.readUInt16LE(at+26)+zip.readUInt16LE(at+28);
  files[zip.toString('utf8',p+46,p+46+n)]=zlib.inflateRawSync(zip.subarray(begin,begin+zip.readUInt32LE(p+20))).toString('utf8');
  p+=46+n+zip.readUInt16LE(p+30)+zip.readUInt16LE(p+32);
 }
 return files;
}
function pack(files){
 const local=[],central=[];let offset=0;
 for(const [name,text] of Object.entries(files)){
  const raw=Buffer.from(text),body=zlib.deflateRawSync(raw,{level:1}),label=Buffer.from(name),common=Buffer.alloc(26);
  common.writeUInt16LE(20,0);common.writeUInt16LE(8,4);common.writeUInt32LE(crc32(raw),10);
  common.writeUInt32LE(body.length,14);common.writeUInt32LE(raw.length,18);common.writeUInt16LE(label.length,22);
  const head=Buffer.from([0x50,0x4b,1,2,20,0]),tail=Buffer.alloc(14);tail.writeUInt32LE(offset,10);
  local.push(Buffer.from([0x50,0x4b,3,4]),common,label,body);central.push(head,common,tail,label);
  offset+=30+label.length+body.length;
 }
 const directory=Buffer.concat(central),end=Buffer.alloc(22),n=Object.keys(files).length;
 end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(n,8);end.writeUInt16LE(n,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...local,directory,end]);
}
const base=read(original);
const cell=(file,column,value)=>{const l=base[file].split('\n'),eol=l[1].endsWith('\r')?'\r':'',r=l[1].replace(/\r$/,'').split('~');r[column]=value;l[1]=r.join('~')+eol;return {...base,[file]:l.join('\n')}};
const python=process.platform==='win32'?'python':'python3';
const inPython=zip=>cp.spawnSync(python,['-B','-c','import sys,fetch_fda;fetch_fda.validate_zip(sys.stdin.buffer.read())'],{cwd:__dirname,input:zip}).status===0;
test('the published FDA ZIP passes both validators',()=>{
 assert.deepEqual(validateZip(original),manifest.counts);assert.deepEqual(validateZip(pack(base)),manifest.counts);assert(inPython(original));
});
for(const [name,files] of Object.entries({
 'renamed or reordered columns':{...base,'patent.txt':base['patent.txt'].replace('Patent_Expire_Date_Text~Drug_Substance_Flag','Drug_Substance_Flag~Patent_Expire_Date_Text')},
 'an invalid expiry date':cell('patent.txt',4,'not a date'),
 'an impossible calendar date':cell('exclusivity.txt',4,'Feb 30, 2027'),
 'an extra file':{...base,'readme.txt':'x'},
 'a missing table':{'products.txt':base['products.txt'],'patent.txt':base['patent.txt']},
 'a short product identifier':cell('products.txt',6,'123'),
 'an unlinked patent':cell('patent.txt',1,'999999'),
 'an unknown product type':cell('products.txt',12,'ABC'),
 'a hidden line separator':cell('products.txt',2,'A\x85B')
}))test('both validators reject '+name,()=>{const zip=pack(files);assert.throws(()=>validateZip(zip));assert.equal(inPython(zip),false)});
test('a file left by an interrupted run does not block the next download',t=>{
 const out=temp(t);fs.writeFileSync(path.join(out,manifest.file+'.tmp'),'partial');
 assert.equal(publishFiles(original,out).sha256,manifest.sha256);
 assert.deepEqual(fs.readdirSync(out).sort(),[manifest.file,manifest.file+'.tmp','latest.json'].sort());
});
test('publishing moves forward, can be repeated and never rolls back',t=>{
 const dir=temp(t),remote=path.join(dir,'remote.git'),seed=path.join(dir,'seed'),input=path.join(dir,'input'),checkout=path.join(dir,'checkout');
 const git=(...a)=>cp.execFileSync('git',a,{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
 git('init','--bare','-b','main',remote);git('init','-b','main',seed);
 fs.writeFileSync(path.join(seed,'README.md'),'x');git('-C',seed,'add','.');
 git('-C',seed,'-c','user.name=t','-c','user.email=t@example.com','commit','-m','x');git('-C',seed,'push',remote,'main');
 fs.mkdirSync(input);fs.writeFileSync(path.join(input,manifest.file),original);
 const at=ms=>fs.writeFileSync(path.join(input,'latest.json'),JSON.stringify({...manifest,fetchedAt:new Date(ms).toISOString()}));
 const now=Date.now(),send=()=>publish(input,checkout,{testRepository:remote});
 at(now-86400000);const first=send().commit;assert.equal(git('-C',remote,'rev-parse','main'),first);
 assert.equal(send().commit,first);
 at(now-2*86400000);assert.throws(send,/newer snapshot/);assert.equal(git('-C',remote,'rev-parse','main'),first);
 at(now);assert.notEqual(send().commit,first);
});
