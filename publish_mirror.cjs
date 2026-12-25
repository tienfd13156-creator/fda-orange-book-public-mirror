'use strict';
// Publishes only validated PUBLIC FDA ZIPs and a reconstructed public manifest.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process');
const {validateZip}=require('./validate_fda.cjs');
const SOURCE='https://www.fda.gov/media/76860/download?attachment=';
const REPOSITORY='https://tienfd13156-creator@github.com/tienfd13156-creator/fda-orange-book-public-mirror.git';
const git=process.platform==='win32'?'C:\\Program Files\\Git\\cmd\\git.exe':'git';
const safePath=p=>/^data\/(?:[a-f0-9]{64}\.zip|latest\.json)$/.test(p);
function checkedInput(input){
 const m=JSON.parse(fs.readFileSync(path.join(input,'latest.json'),'utf8'));
 if(m.schema!==1||m.source!==SOURCE||!/^[a-f0-9]{64}$/.test(m.sha256)||m.file!==m.sha256+'.zip')throw Error('Invalid public manifest');
 const age=Date.now()-Date.parse(m.fetchedAt);
 if(!Number.isFinite(age)||age< -300000||age>45*86400000)throw Error('Public snapshot is stale or future-dated');
 const filename=path.join(input,m.file);
 if(fs.statSync(filename).size>20*1024*1024)throw Error('ZIP exceeds size limit');
 const bytes=fs.readFileSync(filename),counts=validateZip(bytes);
 if(m.bytes!==bytes.length||crypto.createHash('sha256').update(bytes).digest('hex')!==m.sha256)throw Error('Public ZIP hash/size differs');
 for(const k of ['products','patents','exclusivities'])if(counts[k]!==m.counts[k])throw Error('Public ZIP counts differ');
 // Never upload unknown fields from local JSON (including any accidental private data).
 return {bytes,manifest:{schema:1,source:SOURCE,fetchedAt:m.fetchedAt,sha256:m.sha256,bytes:bytes.length,file:m.file,counts}};
}
function publish(input,checkout,options={}){
 const item=checkedInput(input),repository=options.testRepository||REPOSITORY;
 if(options.testRepository&&!path.isAbsolute(repository))throw Error('Tests require an absolute local repository path');
 const destination=path.resolve(checkout);
 if(destination===path.resolve(input)||fs.existsSync(destination)&&!fs.existsSync(path.join(destination,'.git')))throw Error('Use a dedicated mirror checkout');
 function run(args,cwd=destination){
  const environment={...process.env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'Never',GCM_CREDENTIAL_STORE:'wincredman'};
  // Git treats some trace variables as enabled even when their value is "0".
  for(const key of Object.keys(environment))if(/^(?:GIT_TRACE|GCM_TRACE|GIT_CURL_VERBOSE)/i.test(key))delete environment[key];
  const result=cp.spawnSync(git,['-c','credential.helper=','-c','credential.helper=manager','-c','credential.useHttpPath=true',...args],{
   cwd,encoding:'utf8',timeout:120000,maxBuffer:1024*1024,
   env:environment});
  if(result.error||result.status!==0){
   const safe=String(result.stderr||'').split(/\r?\n/).filter(line=>/^(fatal:|error:|remote: (?:Permission|Write))/i.test(line))
    .filter(line=>!/authorization|password|token=/i.test(line)).join(' ').replace(/github_pat_[A-Za-z0-9_]+|gh[pousr]_[A-Za-z0-9_]+/g,'[REDACTED]').slice(0,700);
   throw Error('Git '+args[0]+' failed (exit '+result.status+'). '+(safe||'Check connection and repository-specific Windows credential.'));
  }
  return result.stdout.trim();
 }
 if(!fs.existsSync(destination)){
  fs.mkdirSync(path.dirname(destination),{recursive:true});run(['clone','--branch','main','--single-branch',repository,destination],path.dirname(destination));
 }
 if(run(['remote','get-url','origin'])!==repository)throw Error('Mirror checkout has an unexpected remote');
 if(run(['status','--porcelain']))throw Error('Mirror checkout has uncommitted files; retained for review');
 run(['pull','--ff-only','origin','main']);
 const data=path.join(destination,'data');fs.mkdirSync(data,{recursive:true});
 const latest=path.join(data,'latest.json');
 if(fs.existsSync(latest)){
  const live=JSON.parse(fs.readFileSync(latest,'utf8')),had=Date.parse(live.fetchedAt),now=Date.parse(item.manifest.fetchedAt);
  if(!(now>had||now===had&&live.sha256===item.manifest.sha256))throw Error('Mirror already has a newer snapshot; nothing was changed');
 }
 const zipTarget=path.join(data,item.manifest.file);
 if(fs.existsSync(zipTarget)&&crypto.createHash('sha256').update(fs.readFileSync(zipTarget)).digest('hex')!==item.manifest.sha256)throw Error('Hash-named remote ZIP has changed');
 fs.writeFileSync(zipTarget,item.bytes);
 fs.writeFileSync(latest,JSON.stringify(item.manifest,null,2)+'\n');
 run(['add','--','data/'+item.manifest.file,'data/latest.json']);
 const staged=run(['diff','--cached','--name-only']).split('\n').filter(Boolean);
 if(staged.some(p=>!safePath(p)))throw Error('Refusing to publish files outside the public FDA data allowlist');
 if(staged.length)run(['-c','user.name=FDA public data mirror','-c','user.email=363631656+tienfd13156-creator@users.noreply.github.com','commit','-m','Update verified public FDA ZIP']);
 // Includes any pending commit from an earlier failed authentication attempt.
 const pending=run(['diff','--name-only','origin/main..HEAD']).split('\n').filter(Boolean);
 if(pending.some(p=>!safePath(p)))throw Error('Unpublished commits contain files outside the FDA data allowlist');
 for(const p of pending){
  if(p.endsWith('.zip')){
   const candidate=fs.readFileSync(path.join(destination,p));validateZip(candidate);
   if(crypto.createHash('sha256').update(candidate).digest('hex')!==path.basename(p,'.zip'))throw Error('Pending ZIP filename/hash differ');
  }
 }
 run(['push','origin','HEAD:main']); // Fast-forward only. Never force-push or delete old data.
 return {published:true,sha256:item.manifest.sha256,counts:item.manifest.counts,commit:run(['rev-parse','HEAD'])};
}
if(require.main===module){
 const [input,checkout]=process.argv.slice(2);
 if(!input||!checkout)throw Error('Usage: node publish_mirror.cjs public-mirror-directory dedicated-checkout');
 console.log(JSON.stringify(publish(input,checkout)));
}
module.exports={publish,checkedInput,safePath};

