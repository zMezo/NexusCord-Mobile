// SPDX-License-Identifier: GPL-3.0-or-later
import { React } from "@webpack/common";
type Info={current:string;latest:string;available:boolean;notes:string;status?:string;staged?:boolean};
type Bridge={check:()=>Promise<Info>;install:()=>Promise<string>};
function bridge():Bridge|undefined {return (globalThis as typeof globalThis & {NexusUpdates?:Bridge}).NexusUpdates;}
export function NexusUpdatePanel(){
 const [info,setInfo]=React.useState<Info|null>(null);
 const [busy,setBusy]=React.useState("");
 const [error,setError]=React.useState("");
 async function refresh(download=false){
   setBusy(download?"Downloading and verifying…":"Checking for updates…");
   setError("");
   try{
     const api=bridge();
     if(!api)throw Error("Update interface unavailable. Reopen Discord and try again.");
     if(download)await api.install();
     setInfo(await api.check());
   }catch(e){setError(e instanceof Error?e.message:String(e));}
   finally{setBusy("");}
 }
 React.useEffect(()=>{void refresh();},[]);
 return <section aria-busy={!!busy}>
   <h2>NexusCord Updates</h2>
   <p role="status"><strong>{busy||error||(info?.staged?"Ready to install":info?.available?"Update available":info?"Up to date":"Checking for updates…")}</strong></p>
   <p>Installed version: {info?.current??"8.8.10"}{info&&<> · Latest verified version: {info.latest}</>}</p>
   {info?.notes&&<p>{info.notes}</p>}
   {info?.staged?<p>Right-click Discord in the Windows system tray and choose Quit Discord. Allow the installer to finish, then reopen Discord and check the installed version.</p>:
   <small>Updates download at launch or on request and install when Discord fully exits.</small>}
   <div className="nexus-chip-row">
     <button disabled={!!busy} onClick={()=>refresh()}>{error?"Retry check":"Check for updates"}</button>
     {info?.available&&!info.staged&&<button disabled={!!busy} onClick={()=>refresh(true)}>Download update</button>}
   </div>
 </section>;
}
