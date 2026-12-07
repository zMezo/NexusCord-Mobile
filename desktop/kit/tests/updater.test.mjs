import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createRequire} from 'node:module';import {createHash,generateKeyPairSync,sign} from 'node:crypto';import {patchUpdatePreload} from '../scripts/brand.mjs';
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
