
// SPDX-License-Identifier: GPL-3.0-or-later
import { get as readStored, set as writeStored } from "@api/DataStore";
import { applyPluginSet } from "@api/PluginProfiles";
import { Settings } from "@api/Settings";
import { React } from "@webpack/common";
import ErrorBoundary from "@components/ErrorBoundary";
import type { IconProps } from "@utils/types";
import { hasNexusPreview, NexusPluginPreview } from "./settings/tabs/plugins/NexusPluginPreview";
import plugins from "~plugins";
import "./NexusDashboard.css";
import { NexusTeam } from "./NexusTeam";
import { NexusUpdatePanel } from "./NexusUpdatePanel";

type NativeStats = { usedMb:number; freedMb:number; trims:number };
type NativeApi = {
  native?: { getMemoryStats?:()=>Promise<NativeStats>; trimMemory?:()=>Promise<number> };
  settings?: { openFolder?:()=>Promise<void> };
  themes?: { openFolder?:()=>Promise<void> };
};
const nativeApi = (): NativeApi => { try { return typeof EndcordNative === "undefined" ? {} : EndcordNative as unknown as NativeApi; } catch { return {}; } };
const safeClipboard = async (text:string) => {
  try {
    if (navigator?.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; }
  } catch {}
  return false;
};

function NexusFox({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 96 96" aria-hidden="true" fill="none"><path d="M17 56 10 22l25 14 13-16 13 16 25-14-7 34c-2 9-8 17-17 22l-14 8-14-8c-9-5-15-13-17-22Z" fill="currentColor" opacity=".18"/><path d="M17 56 10 22l25 14 13-16 13 16 25-14-7 34c-2 9-8 17-17 22l-14 8-14-8c-9-5-15-13-17-22Z" stroke="currentColor" strokeWidth="4" strokeLinejoin="round"/><path d="m32 56 16 11 16-11" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/><circle cx="34" cy="46" r="3" fill="currentColor"/><circle cx="62" cy="46" r="3" fill="currentColor"/></svg>;
}

export function NexusLogo({width=20,height=20,className}:IconProps){return <svg width={width} height={height} className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 19V5l16 14V5M4 12h3m10 0h3" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>;}

// The preload context does not necessarily expose window.localStorage.
const sessionPrefs = new Map<string, string>();
const changedPrefs = new Set<string>();
const prefStore = {
 getItem(key:string) { return sessionPrefs.get(key) ?? null; },
 setItem(key:string,value:string) { changedPrefs.add(key); sessionPrefs.set(key,value); void Promise.resolve().then(()=>writeStored(key,value)).catch(()=>{}); },
 removeItem(key:string) { this.setItem(key, ""); }
};
const prefKeys = ["nexus-favorites","nexus-performance-profile","nexus-compact","nexus-frame-baseline"];
function applyAppearance(){
 if(typeof document === "undefined" || !document.documentElement) return;
 document.documentElement.dataset.nexusPerf=prefStore.getItem("nexus-performance-profile")||"balanced";
 document.documentElement.dataset.nexusCompact=prefStore.getItem("nexus-compact")||"0";
 delete document.documentElement.dataset.nexusMinimal;
}
let loadPromise:Promise<void>|undefined;
function loadPreferences(){return loadPromise ??= Promise.all(prefKeys.map(async key=>{
 try{const value=await readStored<string>(key);if(typeof value==="string"&&!changedPrefs.has(key)) sessionPrefs.set(key,value);}catch{}
})).then(()=>applyAppearance());}
export function nexusDisplayName(s:string){return s.replace(/endcord/gi,"NexusCord").replace(/PandaVisits/g,"FoxVisits");}
function DashboardInner(){
 const [favorites,setFavorites]=React.useState<string[]>(()=>{try{const a=JSON.parse(prefStore.getItem("nexus-favorites")||"[]");return Array.isArray(a)?a.filter(n=>typeof n==="string").slice(0,1000):[];}catch{return [];}});
 const [memory,setMemory]=React.useState<NativeStats|null>(null);
 const [memBusy,setMemBusy]=React.useState(false);
 const [tab,setTab]=React.useState("overview");
 const [result,setResult]=React.useState("Not measured");
 const [busy,setBusy]=React.useState(false);
 const [filter,setFilter]=React.useState("");
 const [notice,setNotice]=React.useState("");
 const [diagnosticText,setDiagnosticText]=React.useState("");
 const [inventoryRevision,refreshInventory]=React.useState(0);
 const [mode,setMode]=React.useState(()=>prefStore.getItem("nexus-performance-profile")||"balanced");
 const [scope,setScope]=React.useState("all");
 const [preview,setPreview]=React.useState("");
 const [latest,setLatest]=React.useState<number|null>(null);
 const [baseline,setBaseline]=React.useState<number|null>(()=>{try{const v=Number(prefStore.getItem("nexus-frame-baseline"));return v>0&&Number.isFinite(v)?v:null;}catch{return null;}});
 const [limit,setLimit]=React.useState(40);
 const [compact,setCompact]=React.useState(()=>prefStore.getItem("nexus-compact") === "1");
 const [trimEnabled,setTrimEnabled]=React.useState(()=>Settings?.nexusBackgroundMemoryTrim!==false);
 const cancel=React.useRef<null|(()=>void)>(null);
 React.useEffect(()=>()=>cancel.current?.(),[]);
 React.useEffect(()=>{let alive=true;void loadPreferences().then(()=>{if(!alive)return;setMode(prefStore.getItem("nexus-performance-profile")||"balanced");setCompact(prefStore.getItem("nexus-compact")==="1");const b=Number(prefStore.getItem("nexus-frame-baseline"));setBaseline(b>0&&Number.isFinite(b)?b:null);try{const a=JSON.parse(prefStore.getItem("nexus-favorites")||"[]");if(Array.isArray(a))setFavorites(a.filter(x=>typeof x==="string"));}catch{}});return()=>{alive=false;};},[]);
 const inventory=React.useMemo(()=>Object.keys(plugins ?? {}).sort((a,b)=>a.localeCompare(b)).map(name=>({
   name,
   searchText:[name,nexusDisplayName(name),plugins[name]?.description].join(" ").toLowerCase()
 })),[inventoryRevision]);
 const all=React.useMemo(()=>inventory.map(entry=>entry.name),[inventory]);
 const enabledKey=all.filter(name=>Settings?.plugins?.[name]?.enabled).join("\n");
 const active=React.useMemo(()=>enabledKey ? enabledKey.split("\n") : [],[enabledKey]);
 const activeSet=React.useMemo(()=>new Set(active),[active]);
 const visible=React.useMemo(()=>{
   if(tab!=="plugins")return [];
   const words=filter.toLowerCase().split(/\s+/).filter(Boolean);
   const saved=new Set(favorites);
   const pinned:string[]=[], remaining:string[]=[];
   for(const {name,searchText} of inventory){
     if(scope==="previews"&&!hasNexusPreview(name))continue;
     if(scope==="nexus"&&!name.startsWith("Nexus"))continue;
     if(scope==="favorites"&&!saved.has(name))continue;
     if(scope==="disabled"&&activeSet.has(name))continue;
     if(scope==="enabled"&&!activeSet.has(name))continue;
     if(!words.every(word=>searchText.includes(word)))continue;
     (saved.has(name)?pinned:remaining).push(name);
   }
   return pinned.concat(remaining);
 },[tab,scope,inventory,favorites,activeSet,filter]);
 const starts=globalThis.performance?.getEntriesByName?.("endcord:renderer:start") ?? [];
 const ends=globalThis.performance?.getEntriesByName?.("endcord:renderer:end") ?? [];
 const startup=starts.length&&ends.length?Math.max(0,ends[0].startTime-starts[0].startTime):null;
 const heap=(globalThis.performance as (Performance & {memory?:{usedJSHeapSize:number}})|undefined)?.memory?.usedJSHeapSize;

 function sample(){
   if(cancel.current||busy)return;
   if(typeof requestAnimationFrame!=="function"||typeof cancelAnimationFrame!=="function"||typeof setTimeout!=="function"||typeof document==="undefined") {setResult("Frame sampling is unavailable in this renderer.");return;}
   if(document.hidden){setResult("Keep Discord visible to measure frame cadence.");return;}
   setBusy(true);setResult("Sampling.");let last=0,frame=0;const times:number[]=[];let timer:ReturnType<typeof setTimeout>|undefined;let ended=false;
   const end=(show:boolean)=>{if(ended)return;ended=true;cancelAnimationFrame(frame);if(timer!==undefined)clearTimeout(timer);cancel.current=null;if(!show)return;setBusy(false);if(times.length<2||document.hidden){setResult("Sample incomplete; keep Discord visible.");return;}const avg=times.reduce((a,b)=>a+b,0)/times.length;const sorted=[...times].sort((a,b)=>a-b);setLatest(avg);setResult(`${(1000/avg).toFixed(1)} fps cadence � ${avg.toFixed(1)} ms mean � ${sorted[Math.ceil(sorted.length*.95)-1].toFixed(1)} ms p95 � ${sorted.filter(n=>n>50).length} gaps >50 ms`);};
   cancel.current=()=>end(false);const tick=(t:number)=>{if(ended)return;if(document.hidden)return end(true);if(last&&t>last)times.push(t-last);last=t;frame=requestAnimationFrame(tick);};timer=setTimeout(()=>end(true),2000);frame=requestAnimationFrame(tick);
 }

 function profile(next:string){prefStore.setItem("nexus-performance-profile",next);document.documentElement.dataset.nexusPerf=next;setMode(next);setNotice("Profile applied. Restart Discord only if you want a fully clean redraw.");}
 function toggleCompact(){const next=!compact;setCompact(next);try{prefStore.setItem("nexus-compact",next?"1":"0");}catch{}document.documentElement.dataset.nexusCompact=next?"1":"0";}
 function star(n:string){const a=favorites.includes(n)?favorites.filter(x=>x!==n):[...favorites,n];setFavorites(a);try{prefStore.setItem("nexus-favorites",JSON.stringify(a));}catch{}}
 async function measureMemory(trimNow=false){if(memBusy)return;setMemBusy(true);try{const api=nativeApi().native;if(trimNow && api?.trimMemory){const freed=await api.trimMemory();setNotice(`Memory trim reported ${freed} MiB freed. A trim can briefly cause stutter.`);}if(api?.getMemoryStats)setMemory(await api.getMemoryStats());else setNotice("Native memory statistics unavailable in this build.");}catch{setNotice("Native memory statistics unavailable.");}finally{setMemBusy(false);}}
 function enablePack(names:string[]){try{const r=applyPluginSet(names,{exact:false});refreshInventory(n=>n+1);setNotice(`${r.turnedOn} enabled. ${r.restartNeeded?"Restart Discord to finish.":"Ready to use."}`);}catch{setNotice("Pack could not be applied. Use the Plugins tab to check individual plugins.");}}
 async function snapshot(){const snapshot={version:"8.8.13",workingSetMiB:memory?.usedMb??null,profile:mode,pluginCount:all.length,enabled:active.length,rendererHeapMiB:heap===undefined?null:Math.round(heap/1048576),frameMeanMs:latest};const text=JSON.stringify(snapshot,null,2);setDiagnosticText(text);setNotice(await safeClipboard(text)?"Diagnostics copied (no account or message data).":"Clipboard unavailable. Select the diagnostic text below to copy it manually.");}
 async function openFolder(which: 'settings'|'themes'){try{const api=nativeApi();if(which==='settings'&&api.settings?.openFolder) await api.settings.openFolder(); else if(which==='themes'&&api.themes?.openFolder) await api.themes.openFolder(); else setNotice(`${which[0].toUpperCase()+which.slice(1)} folder unavailable.`);}catch{setNotice(`${which[0].toUpperCase()+which.slice(1)} folder unavailable.`);}}
 const pluginCounts={enabled:active.length,total:all.length,nexus:all.filter(n=>n.startsWith('Nexus')).length};
 return <div className="nexus-dashboard">
   <header className="nexus-hero">
     <div className="nexus-brand-lockup"><div className="nexus-logo-wrap"><NexusLogo width={34} height={34}/></div><div><h1>NexusCord</h1><p>Custom control center / v8.8.13</p></div></div>
     <div className="nexus-mascot"><NexusFox /><div><strong>Nexus Fox</strong><small>Performance and customization</small></div></div>
   </header>
   <nav className="nexus-tabs" aria-label="Control center sections">{[["overview","Overview"],["plugins","Plugins"],["updates","Updates"],["about","About"]].map(([key,label])=><button key={key} aria-pressed={tab===key} onClick={()=>setTab(key)}>{label}</button>)}</nav>
   {tab==="overview" && <>
     <div className="nexus-metrics">
       <article><small>Enabled plugins</small><strong>{pluginCounts.enabled} / {pluginCounts.total}</strong></article>
       <article><small>Nexus plugins</small><strong>{pluginCounts.nexus}</strong></article>
       <article><small>JS heap</small><strong>{heap===undefined?"Unavailable":`${(heap/1048576).toFixed(1)} MiB`}</strong></article>
       <article><small>Working set sum</small><strong>{memory?`${memory.usedMb} MiB`:"Not sampled"}</strong></article>
     </div>
     <section>
       <h2>Appearance & performance</h2>
       <p>Core navigation acceleration is always active. It shortens interface transitions without prefetching messages. Use a performance profile or sample frame cadence when needed.</p>
       <div className="nexus-chip-row"><button aria-pressed={mode==="balanced"} onClick={()=>profile("balanced")}>Balanced</button><button aria-pressed={mode==="low"} onClick={()=>profile("low")}>Low motion</button><button aria-pressed={mode==="minimal"} onClick={()=>profile("minimal")}>Minimal effects</button><button onClick={sample} disabled={busy}>Measure frames</button></div>
       <p role="status">{result}</p>
       <div className="nexus-chip-row"><button disabled={latest===null} onClick={()=>{if(latest!==null){setBaseline(latest);try{prefStore.setItem("nexus-frame-baseline",String(latest));}catch{}}}}>Set baseline</button><button onClick={snapshot}>Copy diagnostics</button><button disabled={memBusy} onClick={()=>measureMemory()}>Measure app memory</button><button disabled={memBusy} onClick={()=>measureMemory(true)}>Trim memory once</button><button onClick={()=>{setBaseline(null);try{prefStore.removeItem("nexus-frame-baseline");}catch{}}}>Clear baseline</button></div>
       {baseline!==null&&latest!==null&&<p>Baseline {baseline.toFixed(1)} ms / current {latest.toFixed(1)} ms / change {((latest-baseline)/baseline*100).toFixed(1)}%. Compare under the same workload.</p>}
       <p>Renderer bundle startup: {startup===null?"Unavailable":`${startup.toFixed(1)} ms`}</p>
       <div className="nexus-chip-row"><button onClick={()=>{Settings.nexusBackgroundMemoryTrim=!trimEnabled;setTrimEnabled(!trimEnabled);setNotice("Background memory trim changed. Restart Discord.");}} aria-pressed={trimEnabled}>{trimEnabled?"Disable background memory trim":"Enable background memory trim"}</button><button aria-pressed={compact} onClick={toggleCompact}>{compact?"Disable compact reading":"Enable compact reading"}</button></div>
       <small>JS heap is not total RAM. Frame cadence is not GPU FPS. Bundle timing is not full Discord launch time.</small>
       {memory&&<p>Native trim count: {memory.trims} � cumulative reported freed: {memory.freedMb} MiB.</p>}
     </section>
   </>}
   {tab==="plugins" && <section>
     <h2>Plugin inventory</h2>
     <p>Browse installed plugins and save your favorites.</p><div className="nexus-chip-row"><button onClick={()=>refreshInventory(n=>n+1)}>Refresh inventory</button><button onClick={()=>{setFilter("");setScope("all");setLimit(40);}}>Clear filters</button></div>
     <div className="nexus-chip-row">{["enabled","all","disabled","nexus","favorites","previews"].map(s=><button key={s} aria-pressed={scope===s} onClick={()=>{setScope(s);setLimit(40);}}>{s}</button>)}</div>
     <div className="nexus-chip-row"><button onClick={()=>enablePack(["NexusDraftLens","NexusTextBudget","NexusTextDelta","NexusChecklist"])}>Writing toolkit</button><button onClick={()=>enablePack(["NexusFramePulse","NexusReadingLane"])}>Performance toolkit</button><button onClick={()=>enablePack(["NexusJsonCheck","NexusNumberStats","NexusDuration","NexusLineFilter"])}>Utility toolkit</button></div>
     <input aria-label="Filter plugins" type="search" placeholder="Search names and descriptions" value={filter} onChange={e=>{setFilter(e.target.value);setLimit(40);}}/>
     <p role="status">{visible.length ? `${Math.min(limit,visible.length)} of ${visible.length} plugins` :
       scope==="favorites"&&!favorites.length ? "Select a star in All to save your first favorite." : "No matches. Clear filters or try fewer words."}</p>
     <div className="nexus-list" key={scope+":"+filter}>
       {visible.slice(0,limit).map(n=><article key={n}>
         <div>
           <span><strong>{nexusDisplayName(n)}</strong>
             <small className="nexus-desc">{plugins[n]?.description}</small>
           </span>
           <small className={activeSet.has(n)?"nexus-on":""}>{activeSet.has(n)?"Enabled":"Disabled"}</small>
           {hasNexusPreview(n)&&<button aria-expanded={preview===n} onClick={()=>setPreview(preview===n?"":n)}>{preview===n?"Close":"Preview"}</button>}
           <button aria-label={`${favorites.includes(n)?"Unfavorite":"Favorite"} ${n}`} aria-pressed={favorites.includes(n)} onClick={()=>star(n)}>{favorites.includes(n)?"★":"☆"}</button>
         </div>
         {preview===n&&<NexusPluginPreview name={n}/>}
       </article>)}
     </div>
     {visible.length>limit&&<button onClick={()=>setLimit(n=>n+40)}>Show 40 more</button>}
   </section>}
   {tab==="updates" && <ErrorBoundary noop><NexusUpdatePanel /></ErrorBoundary>}
   {tab==="about" && <section>
     <h2>Files & credits</h2>
     <ErrorBoundary noop><NexusTeam /></ErrorBoundary>
     <p>Use Updates to check for signed NexusCord releases. The installer remains available for repair and uninstall. Automatic upstream replacement is disabled.</p>
     <div className="nexus-chip-row"><button onClick={()=>openFolder('settings')}>Open settings folder</button><button onClick={()=>openFolder('themes')}>Open themes folder</button></div>
     <p>GPL-3.0-or-later. Not affiliated with Discord.</p>
   </section>}
   {diagnosticText&&<section><h2>Diagnostic report</h2><textarea aria-label="Diagnostic report" className="nexus-diagnostic-text" readOnly value={diagnosticText} rows={8} onFocus={e=>e.currentTarget.select()}/><button onClick={()=>setDiagnosticText("")}>Close report</button></section>}<p role="status" aria-live="polite">{notice}</p>
 </div>;
}
export function NexusDashboard(){ return <ErrorBoundary message="NexusCord performance center could not open. The other settings pages are still available."><DashboardInner /></ErrorBoundary>; }
if(typeof document!=="undefined") {const restore=()=>{applyAppearance();void loadPreferences();};if(document.documentElement)restore();else document.addEventListener("DOMContentLoaded",restore,{once:true});}
