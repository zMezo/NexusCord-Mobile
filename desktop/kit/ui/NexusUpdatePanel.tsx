// SPDX-License-Identifier: GPL-3.0-or-later
import { React } from "@webpack/common";
type Info={current:string;latest:string;available:boolean;notes:string;status?:string;staged?:boolean};
type Bridge={check:()=>Promise<Info>;install:()=>Promise<string>};
function bridge():Bridge|undefined {return (globalThis as typeof globalThis & {NexusUpdates?:Bridge}).NexusUpdates;}
export function NexusUpdatePanel(){
 const [info,setInfo]=React.useState<Info|null>(null),[status,setStatus]=React.useState("Check for a signed NexusCord release."),[busy,setBusy]=React.useState(false);
 async function check(){setBusy(true);try{const api=bridge();if(!api)throw Error("Update interface unavailable");const v=await api.check();setInfo(v);setStatus(v.staged?"Verified update downloaded. Fully exit Discord to install automatically.":v.available?"A verified update is available. "+(v.status??""):"You are up to date.");}catch(e){setInfo(null);setStatus(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 async function install(){setBusy(true);try{const api=bridge();if(!api)throw Error("Update interface unavailable");setStatus(await api.install());}catch(e){setStatus(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 React.useEffect(()=>{void check();},[]);
 return <section><h2>NexusCord Updates</h2><p>Installed version: 8.8.9</p>{info&&<><p>Latest verified version: {info.latest}</p><p>{info.notes}</p></>}<div className="nexus-chip-row"><button disabled={busy} onClick={check}>Check for updates</button><button disabled={busy||!info?.available||info?.staged} onClick={install}>Download update</button></div><p role="status">{status}</p><small>Updates download automatically only at launch or when requested here, then install when Discord fully exits. The buttons are optional.</small></section>;
}
