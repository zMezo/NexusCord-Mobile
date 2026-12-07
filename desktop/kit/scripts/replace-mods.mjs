// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
const mods = ['Vencord','Equicord','Endcord','NexusCord'];
const channels = ['Discord'];
function stat(p) { try { return fs.lstatSync(p); } catch(e) { if(e.code==='ENOENT') return null; throw e; } }
function regular(p) { const s=stat(p); return s?.isFile() && !s.isSymbolicLink(); }
function dir(p) { const s=stat(p); return s?.isDirectory() && !s.isSymbolicLink(); }
function readExact(fd, len, pos) { const b=Buffer.alloc(len); if(fs.readSync(fd,b,0,len,pos)!==len) throw Error('Truncated ASAR'); return b; }
// Inspect ASAR metadata and tiny entry files only; never execute an old shim.
function inspectArchive(p) {
  if (!regular(p)) throw Error('Not a regular ASAR: '+p);
  const fd=fs.openSync(p,'r');
  try {
    const size=fs.fstatSync(fd).size, b=readExact(fd,16,0);
    const h=b.readUInt32LE(4), n=b.readUInt32LE(12), start=8+h;
    if(b.readUInt32LE(0)!==4 || h<8 || h>32*1024*1024 || n>h-8 || start>size) throw Error('Invalid ASAR header');
    const files=JSON.parse(readExact(fd,n,16).toString('utf8')).files;
    if(!files || typeof files!=='object') throw Error('Invalid ASAR inventory');
    const get=(name)=>{
      const e=files[name]; if(!e || e.unpacked || !/^\d+$/.test(String(e.offset)) || !Number.isSafeInteger(e.size) || e.size<0 || e.size>65536) return '';
      const off=Number(e.offset); if(!Number.isSafeInteger(off)||start+off+e.size>size) throw Error('Invalid ASAR entry');
      return readExact(fd,e.size,start+off).toString('utf8');
    };
    return {count:Object.keys(files).length, pkg:get('package.json'), js:get('index.js'),size,files};
  } finally { fs.closeSync(fd); }
}
function inspect(p) {
  if (regular(p)) return inspectArchive(p);
  if (dir(p)) {
    const read=name=>{const f=path.join(p,name);return regular(f)&&fs.statSync(f).size<=65536?fs.readFileSync(f,'utf8'):'';};
    return {count:fs.readdirSync(p).length,pkg:read('package.json'),js:read('index.js'),size:0};
  }
  throw Error('Unexpected shim type: '+p);
}
function identify(info) {
  if(info.count>12 || info.js.length>65536) return null;
  let pkg; try {pkg=JSON.parse(info.pkg);} catch {return null;}
  if(pkg.main!=='index.js' && pkg.main!=='./index.js') return null;
  // Look for a recognizable mod patcher path or named patcher require.
  const js=info.js.replace(/\\\\/g,'/').replace(/\\/g,'/');
  if (pkg.name==='discord' && /^\/\/ NexusCord local loader\r?\n/.test(info.js) && /require\(patcher\)/.test(info.js) && /NexusCord[/\\]/i.test(js)) return 'NexusCord';
  const found=mods.filter(m=>new RegExp('(?:^|[^a-z0-9])'+m+'(?:data)?(?:[/\\\\]|[^a-z0-9]|$)','i').test(js));
  const named=mods.find(m=>String(pkg.name).toLowerCase()===m.toLowerCase());
  if(!/\brequire\s*\(/.test(js) || !/patcher|\.asar|dist[/]/i.test(js)) return null;
  return found.length===1?found[0]:found.length===0&&named?named:null;
}
function original(p) {
  const i=inspectArchive(p); let pkg; try {pkg=JSON.parse(i.pkg);} catch {return false;}
  if (typeof pkg.main!=='string' || identify(i) || mods.some(m=>String(pkg.name).toLowerCase()===m.toLowerCase())) return false;
  // Discord bootstrap archives may have only two top-level entries.
  const main=pkg.main.replace(/^\.\//,'').replace(/\\/g,'/');
  const entry=main.split('/').reduce((tree,key)=>tree?.files?.[key],{files:i.files});
  const bootstrap=/^app_bootstrap\/(?:index|main)\.js$/i.test(main) && entry && Number.isSafeInteger(entry.size) && entry.size>0;
  return (i.size>1024*1024 && i.count>2) || (i.size>=100000 && !!bootstrap);
}
export function scanResources(resources) {
  if(!dir(resources)) throw Error('Unsafe resources path: '+resources);
  const a=path.join(resources,'app.asar'), b=path.join(resources,'_app.asar'), d=path.join(resources,'app');
  const result={resources, moves:[], mods:[], warning:null};
  try {
    const hasA=!!stat(a), hasB=!!stat(b), hasD=!!stat(d);
    if(hasB) {
      if(!original(b)) throw Error('Unverified original _app.asar');
      if(hasA) {
        const mod=identify(inspect(a)); if(!mod) throw Error('Unknown active app.asar shim');
        result.moves.push({from:a,kind:'park'}); result.mods.push(mod);
      }
      if(hasD) {
        const mod=identify(inspect(d)); if(!mod) throw Error('Unknown app directory');
        result.moves.unshift({from:d,kind:'park'}); result.mods.push(mod);
      }
      if(!hasA && !hasD) throw Error('Original backup exists but no recognizable active loader');
      result.moves.push({from:b,to:a,kind:'restore'});
    } else {
      if(!hasA || !original(a)) throw Error('Unverified app.asar or missing original backup');
      if(hasD) {
        const mod=identify(inspect(d)); if(!mod) throw Error('Unknown app directory');
        result.moves.push({from:d,kind:'park'}); result.mods.push(mod);
      }
    }
  } catch(e) {result.moves=[];result.mods=[];result.warning=e.message;}
  return result;
}
export function scanWindows(local) {
  const results=[];
  for(const channel of channels) {
    const base=path.join(local,channel); if(!stat(base)) continue;
    if(!dir(base)) throw Error('Unsafe Discord path: '+base);
    for(const item of fs.readdirSync(base,{withFileTypes:true})) {
      if(!/^app-\d+(?:\.\d+)+$/.test(item.name)) continue;
      const version=path.join(base,item.name); if(!dir(version)) throw Error('Unsafe version directory: '+version);
      const resources=path.join(version,'resources'); if(!stat(resources)) continue;
      results.push({...scanResources(resources),channel,version:item.name});
    }
  }
  return results;
}
export function detach(plans, log=console.log) {
  const journal=[];
  try {
    for(const plan of plans) {
      if(plan.warning) throw Error(plan.warning);
      // Check again before modification, and ensure the plan is unchanged.
      const fresh=scanResources(plan.resources);
      if(fresh.warning || JSON.stringify(fresh.moves)!==JSON.stringify(plan.moves)) throw Error('Installation changed since scan: '+plan.resources);
      for(const move of plan.moves) {
        const to=move.kind==='park'?path.join(plan.resources,'nexus-old-'+path.basename(move.from)+'-'+randomUUID()):move.to;
        if(stat(to)) throw Error('Destination already exists: '+to);
        fs.renameSync(move.from,to); journal.push({from:move.from,to});
        log(`${move.kind==='park'?'Saved old injection':'Restored original'}: ${to}`);
      }
    }
    return journal;
  } catch(e) {
    const errors=[];
    for(const m of journal.reverse()) {try {if(stat(m.from)) throw Error('rollback destination occupied');fs.renameSync(m.to,m.from);} catch(err){errors.push(`${m.to} -> ${m.from}: ${err.message}`);}}
    throw Error(e.message+(errors.length?'\nRollback incomplete:\n'+errors.join('\n'):'\nCompleted changes rolled back.'));
  }
}
function assertClosed() {
  const r=spawnSync('tasklist.exe',['/FO','CSV','/NH'],{encoding:'utf8',windowsHide:true});
  if(r.error || r.status!==0) throw Error('Could not check running Discord processes.');
  if(/^"Discord\.exe"/im.test(r.stdout)) throw Error('Close Discord completely, including its system tray icon, then retry.');
}
export async function prepareReplacement({scanOnly=false}={}) {
  if(process.platform!=='win32') throw Error('Automatic replacement supports Windows desktop only.');
  if(!process.env.LOCALAPPDATA) throw Error('LOCALAPPDATA is unavailable.');
  if(!scanOnly) assertClosed();
  const plans=scanWindows(process.env.LOCALAPPDATA);
  for(const p of plans) console.log(`${p.channel} ${p.version}: ${p.warning?'MANUAL CHECK - '+p.warning:p.mods.length?p.mods.join(', ')+' detected':'clean'}`);
  if(!plans.length) console.log('No Discord Stable installations detected.');
  if(scanOnly) return;
  const conflicts=plans.filter(p=>p.mods.length), unknown=plans.filter(p=>p.warning);
  if(unknown.length) throw Error('Unknown or incomplete installation detected. Repair/uninstall it manually first; no changes made.');
  if(!conflicts.length) return;
  const rl=createInterface({input:process.stdin,output:process.stdout});
  let answer; try {answer=await rl.question('Remove recognized injections from listed Discord Stable versions? [y/N] ');} finally {rl.close();}
  if(!/^y(?:es)?$/i.test(answer.trim())) throw Error('Installation cancelled; no changes made.');
  assertClosed(); detach(conflicts);
  console.log('Old injections removed. Settings and mod folders were not deleted. Discord Stable is ready for NexusCord.');
}
