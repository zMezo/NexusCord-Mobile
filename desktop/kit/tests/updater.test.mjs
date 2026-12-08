import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createRequire} from 'node:module';import {createHash,generateKeyPairSync,sign} from 'node:crypto';import {patchUpdatePreload,patchWindowsBuildTarget} from '../scripts/brand.mjs';
const require=createRequire(import.meta.url),ts=require('typescript');
const code=ts.transpileModule(fs.readFileSync(new URL('../ui/NexusUpdateVerify.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const mod={exports:{}};Function('require','exports','module',code)(require,mod.exports,mod);
const {readRelease,newer,verifyExe}=mod.exports;
const key=generateKeyPairSync('ec',{namedCurve:'prime256v1'});const pub=key.publicKey.export({type:'spki',format:'der'}).toString('base64');const exe=Buffer.from('MZtest');
const release={schema:1,platform:'windows-x64',file:'NexusCord-PC.exe',version:'8.8.1',size:exe.length,sha256:createHash('sha256').update(exe).digest('hex'),notes:'Test'};
function envelope(m=release,k=key.privateKey){const payload=Buffer.from(JSON.stringify(m));return Buffer.from(JSON.stringify({payload:payload.toString('base64'),signature:sign('sha256',payload,k).toString('base64')}));}
test('publisher signatures and exact bytes verified',()=>{const m=readRelease(envelope(),pub);assert.deepEqual(m,release);verifyExe(exe,m);assert.throws(()=>verifyExe(Buffer.from('MZfake'),m));});
test('untrusted key and tampered manifest fail closed',()=>{assert.throws(()=>readRelease(envelope(release,generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey),pub));const e=JSON.parse(envelope());e.payload=Buffer.from(JSON.stringify({...release,version:'9.0.0'})).toString('base64');assert.throws(()=>readRelease(Buffer.from(JSON.stringify(e)),pub));});
test('wrong platform, malicious path, malformed versions and oversize refused',()=>{for(const fields of [{platform:'android'},{file:'../evil.exe'},{version:'9.1'},{size:999999999},{sha256:'x'}])assert.throws(()=>readRelease(envelope({...release,...fields}),pub));});
test('monotonic semver',()=>{assert(newer('8.10.0','8.9.9'));assert(!newer('8.8.0','8.8.0'));assert(!newer('8.7.9','8.8.0'));});
test('preload only exposes fixed update methods',()=>{const input='if (isDiscordOrigin(window.origin)) {contextBridge.exposeInMainWorld("EndcordNative", EndcordNative);}';const out=patchUpdatePreload(input);assert.match(out,/NexusUpdates/);assert.match(out,/nexus:update:check/);assert.equal(patchUpdatePreload(out),out);assert.throws(()=>patchUpdatePreload('missing anchor'));});

test('Windows publisher preserves Windows-only handlers when compiling on Linux',()=>{const input='if (defines.IS_STANDALONE === "false") { defines["process.platform"] = JSON.stringify(process.platform); }';const out=patchWindowsBuildTarget(input);assert.match(out,/JSON\.stringify\("win32"\)/);assert(!out.includes('JSON.stringify(process.platform)'));assert.equal(patchWindowsBuildTarget(out),out);assert.throws(()=>patchWindowsBuildTarget('missing target declaration'));});

async function updaterHarness({delay=false,badBytes=false}={}){
 const events=new Map(),handlers=new Map(),spawns=[],writes=[],logs=[],requests=[];
 let resolveDownload;
 const gate=new Promise(resolve=>{resolveDownload=resolve;});
 const m={...release,version:'9.0.0'};
 const app={
  whenReady:()=>Promise.resolve(),
  getPath:()=>'/temp',
  on:(event,fn)=>{const list=events.get(event)??[];list.push(fn);events.set(event,list);},
  quit(){let prevented=false;for(const fn of events.get('before-quit')??[])fn({preventDefault(){prevented=true;}});if(!prevented)for(const fn of events.get('will-quit')??[])fn();return prevented;}
 };
 const src=ts.transpileModule(fs.readFileSync(new URL('../ui/NexusUpdateMain.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mockedRequire=n=>{
  if(n==='electron')return {app,ipcMain:{handle:(k,fn)=>handlers.set(k,fn)}};
  if(n==='node:child_process')return {spawn:(...args)=>{spawns.push(args);return {on(){},unref(){}};}};
  if(n==='node:fs/promises')return {mkdtemp:async()=>'/temp/update',writeFile:async(...args)=>{writes.push(args);},rm:async()=>{},mkdir:async()=>{},appendFile:async()=>{}};
  if(n==='./NexusUpdateVerify')return mod.exports;
  if(n==='./NexusUpdateTrust')return {updateTrust:{repo:'test/repo',publicKey:pub}};
  return require(n);
 };
 const fetchMock=async url=>{
  requests.push(url);
  if(url.endsWith('pc-update.json'))return new Response(envelope(m));
  if(delay)await gate;
  return new Response(badBytes?Buffer.from('MZfake'):exe);
 };
 const flush=async()=>{for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));};
 Function('require','exports','module','process','fetch','setInterval','console',src)(
  mockedRequire,{}, {exports:{}},{platform:'win32',env:{}},fetchMock,
  ()=>{throw Error('Periodic update checks are not allowed');}, {info:(...args)=>logs.push(args.join(' ')),warn:()=>{}}
 );
 await flush();
 return {app,spawns,writes,logs,resolveDownload,flush,handlers,requests};
}
test('startup stages a signed update without Performance Center or periodic polling',async()=>{
 const h=await updaterHarness();assert.equal(h.writes.length,1);assert.equal(h.requests.length,2);
 assert.equal(h.spawns.length,0);h.app.quit();assert.equal(h.spawns.length,1);assert.equal(h.requests.length,2);
 assert.deepEqual(h.spawns[0][1],['--update-on-exit']);assert.equal(h.spawns[0][2].windowsHide,true);
});
test('quit during startup download waits for verified staging, without another check',async()=>{
 const h=await updaterHarness({delay:true});assert.equal(h.writes.length,0);assert.equal(h.app.quit(),true);
 assert.equal(h.spawns.length,0);h.resolveDownload();await h.flush();
 assert.equal(h.writes.length,1);assert.equal(h.spawns.length,1);assert.equal(h.requests.length,2);
});
test('corrupted automatic download never executes',async()=>{
 const h=await updaterHarness({badBytes:true});assert.equal(h.writes.length,0);
 h.app.quit();assert.equal(h.spawns.length,0);assert(h.logs.some(s=>s.includes('failed')));assert.equal(h.requests.length,2);
});
test('Performance Center download shares the startup request',async()=>{
 const h=await updaterHarness({delay:true});
 const manual=h.handlers.get('nexus:update:install')({senderFrame:{url:'https://discord.com/channels/@me',parent:null}});
 h.resolveDownload();await manual;await h.flush();
 assert.equal(h.requests.length,2);assert.equal(h.writes.length,1);
});
