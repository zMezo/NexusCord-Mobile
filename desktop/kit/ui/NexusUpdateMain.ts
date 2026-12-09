// SPDX-License-Identifier: GPL-3.0-or-later
import { app, ipcMain } from "electron";
import { spawn } from "node:child_process";
import { mkdtemp, writeFile, rm, mkdir, appendFile } from "node:fs/promises";
import { join } from "node:path";
import { readRelease, newer, verifyExe, MAX_EXE } from "./NexusUpdateVerify";
import { updateTrust } from "./NexusUpdateTrust";
const CURRENT="8.8.11";
const base=`https://raw.githubusercontent.com/${updateTrust.repo}/main/release/`;
let pending:Promise<string>|undefined;
let staged:string|undefined;
let quitting=false;
let waitingForQuit=false;
let allowQuit=false;
let status="Automatic update check pending.";
function report(message:string){
 status=message;
 console.info("[NexusCord updater]",message);
 const local=process.env.LOCALAPPDATA;
 if(local){
  const dir=join(local,"NexusCordBuild","v7");
  void mkdir(dir,{recursive:true}).then(()=>appendFile(join(dir,"auto-check.log"),new Date().toISOString()+" "+message+"\n")).catch(()=>{});
 }
}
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
 if(!newer(m.version,CURRENT)){report("Already up to date.");return status;}
 report("Downloading verified update "+m.version+".");
 const data=await bytes(m.file,Math.min(MAX_EXE,m.size));verifyExe(data,m);
 const dir=await mkdtemp(join(app.getPath("temp"),"NexusCord-update-"));
 try{
  const exe=join(dir,m.file);
  await writeFile(exe,data,{flag:"wx",mode:0o700});
  if(quitting)throw Error("Discord is exiting.");
  staged=exe;
  report("Verified update "+m.version+" downloaded. Fully exit Discord to install automatically.");
  return status;
 }catch(error){await rm(dir,{recursive:true,force:true});throw error;}
}
function queueUpdate(){
 return pending??=stageUpdate().catch(error=>{report("Update failed: "+(error instanceof Error?error.message:String(error)));throw error;}).finally(()=>{pending=undefined;});
}
if(process.platform==="win32"){
 ipcMain.handle("nexus:update:check",async event=>{authorize(event);const m=await release();return {current:CURRENT,latest:m.version,available:newer(m.version,CURRENT),notes:m.notes,status,staged:!!staged};});
 ipcMain.handle("nexus:update:install",event=>{authorize(event);return queueUpdate();});
 if(updateTrust.publicKey)void app.whenReady().then(()=>{
  if(!quitting)void queueUpdate().catch(()=>{});
 });
 // No periodic polling. If the user quits during an existing download, give
 // it a short chance to finish; never start another check just because of quit.
 app.on("before-quit",event=>{
  if(allowQuit||staged)return;
  if(waitingForQuit){event.preventDefault();return;}
  if(!pending)return;
  event.preventDefault();
  waitingForQuit=true;
  let deadline:ReturnType<typeof setTimeout>|undefined;
  void Promise.race([pending.catch(()=>{}),new Promise<void>(resolve=>{deadline=setTimeout(resolve,20000);})]).finally(()=>{
   if(deadline!==undefined)clearTimeout(deadline);
   waitingForQuit=false;
   allowQuit=true;
   app.quit();
  });
 });
 app.on("will-quit",()=>{
  quitting=true;
  if(!staged)return;
  const installer=spawn(staged,["--update-on-exit"],{detached:true,stdio:"ignore",windowsHide:true});
  installer.on("error",error=>report("Could not start the updater: "+error.message));
  installer.unref();
  staged=undefined;
 });
}
