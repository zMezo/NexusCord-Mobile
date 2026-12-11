// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs';
import path from 'node:path';
import { runtimeFor } from './cache.mjs';
import { randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { scanWindows, scanResources, detach } from './replace-mods.mjs';
const payload = ['patcher.js','preload.js','renderer.js','renderer.css'];
const exists = p => fs.existsSync(p);
export function verifyDist(dist, expectedRelease) {
  for (const name of payload) {
    const p=path.join(dist,name);
    if(!exists(p) || !fs.lstatSync(p).isFile() || !fs.statSync(p).size) throw Error('Missing local build file: '+name);
  }
  const js=fs.readFileSync(path.join(dist,'renderer.js'),'utf8');
  const hasDashboard = text => {
    if (!expectedRelease) return /(?:Custom )?control center \/ v(?:7|8)(?:\b|\.)/i.test(text);
    return Array.from(text.matchAll(/control center \/ v(\d+(?:\.\d+)+)/gi)).some(m=>m[1]===expectedRelease);
  };
  const checkCore = ['8.8.1','8.8.4','8.8.5','8.8.6','8.8.7','8.8.8','8.8.9','8.8.10','8.8.11','8.8.12','8.8.13','8.8.14'].includes(expectedRelease);
  const markers = ['1516829061727649953','1050356793219493968','588018851812212779','nexus-owner-identity','nexus-owner-popout','nexusAccountPopout','nexus-team-person'];
  const remaining = new Set(checkCore ? markers : []);
  const collect = text => { for (const marker of remaining) if(text.includes(marker))remaining.delete(marker); };
  collect(js);
  let branded=js.includes('NexusCord Settings'), dashboard=hasDashboard(js);
  for(const e of fs.readdirSync(dist,{recursive:true,withFileTypes:true})) {
    if(branded&&dashboard&&!remaining.size)break;
    if(!e.isFile()||!e.name.endsWith('.js'))continue;
    const content=fs.readFileSync(path.join(e.parentPath??e.path,e.name),'utf8');
    branded ||= content.includes('NexusCord Settings'); dashboard ||= hasDashboard(content); collect(content);
  }
  const missing=[];
  if(!branded)missing.push('NexusCord settings label');
  if(remaining.size)missing.push('core owner identity renderer / team: '+[...remaining].join(', '));
  if(checkCore){const css=fs.readFileSync(path.join(dist,'renderer.css'),'utf8');if(!css.includes('nexus-owner-identity')||!css.includes('sidebarList_')||!css.includes('guilds_'))missing.push('core navigation stylesheet');}
  if(checkCore && (!fs.readFileSync(path.join(dist,'patcher.js'),'utf8').includes('nexus:update:install') || !fs.readFileSync(path.join(dist,'preload.js'),'utf8').includes('NexusUpdates')))missing.push('signed update bridge');
  if(!dashboard)missing.push('NexusCord dashboard marker'+(expectedRelease?' for v'+expectedRelease:''));
  if(!/Updater Disabled:\s*true/.test(js))missing.push('updater-disabled marker');
  if(missing.length)throw Error('Build verification failed: '+missing.join(', ')+'. Rebuild with option 1.');
}
function safeDir(p) { const s=fs.lstatSync(p); if(!s.isDirectory() || s.isSymbolicLink()) throw Error('Unsafe directory: '+p); }
function assertClosed(){const r=spawnSync('tasklist.exe',['/FO','CSV','/NH'],{encoding:'utf8',windowsHide:true});if(r.error||r.status!==0)throw Error('Cannot check Discord processes');if(/^"Discord\.exe"/im.test(r.stdout))throw Error('Close Discord completely, including the tray icon.');}
export function installLoader(resources, runtime, data){
  const plan=scanResources(resources);
  if(plan.warning||plan.mods.length) throw Error('Expected clean Discord resources: '+resources);
  const a=path.join(resources,'app.asar'), b=path.join(resources,'_app.asar'), d=path.join(resources,'app');
  const tmp=path.join(resources,'nexus-stage-'+randomUUID());
  const loader=`// NexusCord local loader\nconst fs = require('fs');\nconst path = require('path');\nconst patcher = ${JSON.stringify(path.join(runtime,'patcher.js'))};\nprocess.env.ENDCORD_USER_DATA_DIR = ${JSON.stringify(data)};\nprocess.env.DISABLE_UPDATER_AUTO_PATCHING = '1';\nif (fs.existsSync(path.join(process.env.ENDCORD_USER_DATA_DIR, 'nexus-eco-mode'))) process.env.NEXUS_ECO_MODE = '1';\nif (fs.existsSync(patcher)) { require(patcher); } else { const original = path.join(__dirname,'..','_app.asar'); const pkg = require(path.join(original,'package.json')); require.main.filename = path.join(original,pkg.main); require('electron').app.setAppPath(original); require(require.main.filename); }\n`;
  let moved=false;
  try {
    fs.mkdirSync(tmp);fs.writeFileSync(path.join(tmp,'package.json'),JSON.stringify({name:'discord',main:'index.js'}));fs.writeFileSync(path.join(tmp,'index.js'),loader);
    fs.renameSync(a,b); moved=true;fs.renameSync(tmp,d);
  } catch(e){if(moved&&!exists(a))fs.renameSync(b,a);fs.rmSync(tmp,{recursive:true,force:true});throw e;}
  return ()=>{fs.renameSync(d,tmp);try{fs.renameSync(b,a);}catch(e){fs.renameSync(tmp,d);throw e;}fs.rmSync(tmp,{recursive:true,force:true});};
}
export function newestStable(plans){return plans.filter(p=>p.channel==='Discord').sort((a,b)=>{const x=a.version.slice(4).split('.').map(Number),y=b.version.slice(4).split('.').map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(y[i]||0)-(x[i]||0);if(d)return d;}return 0;})[0];}
async function ask(q){const r=createInterface({input:process.stdin,output:process.stdout});try{return (await r.question(q)).trim();}finally{r.close();}}
export async function nexusInstall(dist,uninstall=false,automatic=false){
  if(process.platform!=='win32'||!process.env.LOCALAPPDATA||!process.env.APPDATA)throw Error('Windows desktop only.');
  assertClosed(); const plans=scanWindows(process.env.LOCALAPPDATA);
  console.log('\nNexusCord Installer v8.8.14\n');
  if(uninstall){const own=plans.filter(p=>p.channel==='Discord'&&p.mods.includes('NexusCord')&&!p.warning&&p.mods.every(m=>m==='NexusCord'));if(!own.length)throw Error('No recognized NexusCord injection in Discord Stable.');if(!/^y(es)?$/i.test(await ask('Remove NexusCord from Discord Stable? [y/N] ')))return;assertClosed();detach(own);console.log('NexusCord removed. Settings retained.');return;}
  verifyDist(dist);
  const target=newestStable(plans);
  if(!target)throw Error('Discord Stable not found. Install the regular Discord desktop app first. PTB and Canary are not supported by this installer.');
  if(target.warning)throw Error('Unknown Discord Stable layout: '+target.warning+'. Nothing changed.');
  const selected=[target];
  console.log('Discord Stable '+target.version+': '+(target.mods.length ? (target.mods.every(m=>m==='NexusCord')?'NexusCord installed':'existing client mod detected'):'clean'));
  console.log('Installing to Discord Stable only.');
  if(automatic){
    if(!target.mods.length||!target.mods.every(m=>m==='NexusCord'))throw Error('Automatic updates require an existing NexusCord-only installation.');
  }else if(!/^y(es)?$/i.test(await ask('Install NexusCord? [y/N] ')))return;
  assertClosed();
  const home=path.join(process.env.APPDATA,'NexusCord');fs.mkdirSync(home,{recursive:true});safeDir(home);
  const data=path.join(home,'data');fs.mkdirSync(data,{recursive:true});safeDir(data);
  // Copy the entire dist, including lazy plugin chunks and locale assets.
  const runtime=runtimeFor(home,dist,verifyDist);
  assertClosed();
  let journal=[];const undo=[];
  try{journal=detach(selected.filter(p=>p.mods.length));for(const p of selected){undo.push(installLoader(p.resources,runtime,data));console.log('Installed NexusCord: '+p.channel+' '+p.version);}}
  catch(e){const errors=[];for(const fn of undo.reverse())try{fn();}catch(err){errors.push(err.message);}for(const m of journal.reverse())try{if(exists(m.from))throw Error('Rollback destination occupied: '+m.from);fs.renameSync(m.to,m.from);}catch(err){errors.push(err.message);}throw Error(e.message+(errors.length?'\nRollback incomplete: '+errors.join('; '):'\nChanges rolled back.'));}
  console.log('Done. Open Discord manually. NexusCord Settings > Plugins.');
}
