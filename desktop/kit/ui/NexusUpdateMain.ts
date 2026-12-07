// SPDX-License-Identifier: GPL-3.0-or-later
import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { readRelease, newer, verifyExe, MAX_EXE } from "./NexusUpdateVerify";
import { updateTrust } from "./NexusUpdateTrust";
const CURRENT="8.8.0";
const base=`https://raw.githubusercontent.com/${updateTrust.repo}/main/release/`;
let busy=false;
async function bytes(name:string,max:number){
 const r=await fetch(base+name,{redirect:"error",signal:AbortSignal.timeout(90000),cache:"no-store"});
 if(!r.ok||!r.body)throw Error(`Update server returned ${r.status}`);
 const reader=r.body.getReader();const chunks:Buffer[]=[];let size=0;
 try{while(true){const x=await reader.read();if(x.done)break;size+=x.value.byteLength;if(size>max)throw Error("Update exceeds download limit");chunks.push(Buffer.from(x.value));}}finally{await reader.cancel().catch(()=>{});}
 return Buffer.concat(chunks,size);
}
function authorize(event:Electron.IpcMainInvokeEvent){const f=event.senderFrame;if(!f||f.parent||!/^https:\/\/(?:discord\.com|canary\.discord\.com|ptb\.discord\.com)(?:\/|$)/i.test(f.url))throw Error("Untrusted update request");}
async function release(){if(!updateTrust.publicKey)throw Error("This setup has no trusted release key. Install the signed publisher build once.");return readRelease(await bytes("pc-update.json",32768),updateTrust.publicKey);}
if(process.platform==="win32"){
 ipcMain.handle("nexus:update:check",async event=>{authorize(event);const m=await release();return {current:CURRENT,latest:m.version,available:newer(m.version,CURRENT),notes:m.notes};});
 ipcMain.handle("nexus:update:install",async event=>{
  authorize(event);if(busy)throw Error("Update already in progress");busy=true;let dir:string|undefined;let launched=false;
  try{const m=await release();if(!newer(m.version,CURRENT))return "Already up to date.";
   const win=BrowserWindow.fromWebContents(event.sender);if(!win)throw Error("Discord window unavailable");
   const answer=await dialog.showMessageBox(win,{type:"question",title:"NexusCord update",message:`Install verified NexusCord ${m.version}?`,detail:"Discord will close and the NexusCord installer will open. Settings and themes are retained.",buttons:["Cancel","Download update"],defaultId:0,cancelId:0,noLink:true});
   if(answer.response!==1)return "Update cancelled.";
   const data=await bytes(m.file,Math.min(MAX_EXE,m.size));verifyExe(data,m);
   dir=await mkdtemp(join(app.getPath("temp"),"NexusCord-update-"));const exe=join(dir,m.file);await writeFile(exe,data,{flag:"wx",mode:0o700});
   const error=await shell.openPath(exe);if(error)throw Error(error);launched=true;app.quit();return "Verified installer opened.";
  }finally{busy=false;if(dir&&!launched)await rm(dir,{recursive:true,force:true}).catch(()=>{});}
 });
}
