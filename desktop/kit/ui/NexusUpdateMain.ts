// SPDX-License-Identifier: GPL-3.0-or-later
import { app, ipcMain } from "electron";
import { spawn } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { readRelease, newer, verifyExe, MAX_EXE } from "./NexusUpdateVerify";
import { updateTrust } from "./NexusUpdateTrust";
const CURRENT="8.8.5";
const base=`https://raw.githubusercontent.com/${updateTrust.repo}/main/release/`;
let pending:Promise<string>|undefined;
let staged:string|undefined;
let quitting=false;
async function bytes(name:string,max:number){
 const r=await fetch(base+name,{redirect:"error",signal:AbortSignal.timeout(90000),cache:"no-store"});
 if(!r.ok||!r.body)throw Error(`Update server returned ${r.status}`);
 const reader=r.body.getReader();const chunks:Buffer[]=[];let size=0;
 try{while(true){const x=await reader.read();if(x.done)break;size+=x.value.byteLength;if(size>max)throw Error("Update exceeds download limit");chunks.push(Buffer.from(x.value));}}finally{await reader.cancel().catch(()=>{});}
 return Buffer.concat(chunks,size);
}
function authorize(event:Electron.IpcMainInvokeEvent){const f=event.senderFrame;if(!f||f.parent||!/^https:\/\/(?:discord\.com|canary\.discord\.com|ptb\.discord\.com)(?:\/|$)/i.test(f.url))throw Error("Untrusted update request");}
async function release(){if(!updateTrust.publicKey)throw Error("This setup has no trusted release key. Install the signed publisher build once.");return readRelease(await bytes("pc-update.json",32768),updateTrust.publicKey);}
async function stageUpdate(){
 if(staged)return "Verified update downloaded. Fully exit Discord to install automatically.";
 const m=await release();
 if(!newer(m.version,CURRENT))return "Already up to date.";
 const data=await bytes(m.file,Math.min(MAX_EXE,m.size));verifyExe(data,m);
 const dir=await mkdtemp(join(app.getPath("temp"),"NexusCord-update-"));
 try{
  const exe=join(dir,m.file);
  await writeFile(exe,data,{flag:"wx",mode:0o700});
  if(quitting)throw Error("Discord is exiting.");
  staged=exe;
  return "Verified update downloaded. Fully exit Discord to install automatically.";
 }catch(error){await rm(dir,{recursive:true,force:true});throw error;}
}
function queueUpdate(){
 return pending??=stageUpdate().finally(()=>{pending=undefined;});
}
if(process.platform==="win32"){
 ipcMain.handle("nexus:update:check",async event=>{authorize(event);const m=await release();return {current:CURRENT,latest:m.version,available:newer(m.version,CURRENT),notes:m.notes};});
 ipcMain.handle("nexus:update:install",event=>{authorize(event);return queueUpdate();});
 if(updateTrust.publicKey)void app.whenReady().then(()=>{
  const check=()=>{if(!quitting&&!staged)void queueUpdate().catch(error=>console.warn("[NexusCord] Update check failed:",error));};
  check();
  const timer=setInterval(check,30*60*1000);
  timer.unref();
  app.once("will-quit",()=>clearInterval(timer));
 });
 app.on("will-quit",()=>{
  quitting=true;
  if(!staged)return;
  const installer=spawn(staged,["--update-on-exit"],{detached:true,stdio:"ignore",windowsHide:true});
  installer.on("error",error=>console.warn("[NexusCord] Could not start the updater:",error));
  installer.unref();
  staged=undefined;
 });
}
