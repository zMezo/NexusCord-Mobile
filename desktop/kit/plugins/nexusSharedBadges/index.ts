// SPDX-License-Identifier: GPL-3.0-or-later
import { addProfileBadge, removeProfileBadge, BadgePosition, type ProfileBadge } from "@api/Badges";
import { definePluginSettings } from "@api/Settings";
import definePlugin, { OptionType } from "@utils/types";
import { React, UserStore } from "@webpack/common";

// Set this to the operator's public registry before distributing a configured build.
const DEFAULT_REGISTRY = "";
const MAX_JSON = 4 * 1024 * 1024;
const MAX_B64 = 65536;
const ID = /^\d{17,20}$/;
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
export function registryUrl(raw: string): string | null {
    try {
        const url = new URL(raw.trim());
        if (url.protocol !== "https:" || url.hostname !== "raw.githubusercontent.com" || url.port || url.username || url.password || url.search || url.hash) return null;
        if (!/^\/[\w.-]+\/[\w.-]+\/[\w.-]+(?:\/[\w.-]+)*\/badges\.json$/.test(url.pathname)) return null;
        return url.href;
    } catch { return null; }
}
// Decode only the header; all images are bounded and raster-only.
function header64(s: string): number[] {
    const bytes: number[] = [];
    let acc = 0, bits = 0;
    for (const c of s.slice(0, 96)) {
        if (c === "=") break;
        acc = (acc << 6) | alphabet.indexOf(c); bits += 6;
        if (bits >= 8) { bits -= 8; bytes.push((acc >>> bits) & 255); }
    }
    return bytes;
}
export function validImage(s: unknown): s is string {
    if (typeof s !== "string") return false;
    const m = /^data:image\/(png|gif|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(s);
    if (!m || m[2].length > MAX_B64 || m[2].length % 4) return false;
    const b = header64(m[2]), str = (i: number, n: number) => String.fromCharCode(...b.slice(i, i + n));
    const le16 = (i: number) => b[i] + b[i + 1] * 256;
    const le24 = (i: number) => le16(i) + b[i + 2] * 65536;
    const be32 = (i: number) => b[i] * 16777216 + b[i+1] * 65536 + b[i+2] * 256 + b[i+3];
    let w = 0, h = 0;
    if (m[1] === "png" && b.length >= 24 && b.slice(0, 8).join() === "137,80,78,71,13,10,26,10" && str(12,4) === "IHDR") { w = be32(16); h = be32(20); }
    else if (m[1] === "gif" && b.length >= 13 && /^(GIF87a|GIF89a)$/.test(str(0,6))) { w = le16(6); h = le16(8); }
    else if (m[1] === "webp" && b.length >= 30 && str(0,4) === "RIFF" && str(8,4) === "WEBP") {
        if (str(12,4) === "VP8X") { w = 1+le24(24); h = 1+le24(27); }
        else if (str(12,4) === "VP8 " && b[23] === 157 && b[24] === 1 && b[25] === 42) { w = le16(26)&16383; h = le16(28)&16383; }
        else if (str(12,4) === "VP8L" && b[20] === 47) { w = 1+b[21]+((b[22]&63)<<8); h = 1+(b[22]>>6)+(b[23]<<2)+((b[24]&15)<<10); }
    }
    return Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0 && w <= 128 && h <= 128;
}
type Badge = { name: string; image: string };
type Registry = Map<string, Badge[]>;
export function parseRegistry(raw: unknown): Registry {
    if (!raw || typeof raw !== "object") throw Error("Invalid registry");
    const { version, users } = raw as { version?: unknown; users?: unknown };
    if (version !== 1 || !users || typeof users !== "object" || Array.isArray(users)) throw Error("Invalid registry format");
    const out: Registry = new Map();
    for (const [id, list] of Object.entries(users).slice(0, 1000)) {
        if (!ID.test(id) || !Array.isArray(list)) continue;
        const badges: Badge[] = [];
        for (const item of list.slice(0, 3)) {
            if (!item || typeof item !== "object" || typeof item.name !== "string" || !validImage(item.image)) continue;
            const name = item.name.replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202E\u2060-\u206F\uFEFF]/g, "").trim();
            if (name.length > 40 || !name) continue;
            badges.push({ name, image: item.image });
        }
        if (badges.length) out.set(id, badges);
    }
    return out;
}
export function cleanName(label:string){return label.replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202E\u2060-\u206F\uFEFF]/g, "").trim().slice(0,40);}
export async function fileBadge(file: { name: string; size: number; arrayBuffer: () => Promise<ArrayBuffer> }, label: string): Promise<Badge> {
    const type = file.name.split(".").pop()?.toLowerCase();
    if (!type || !["png", "gif", "webp"].includes(type) || file.size > 49152 || file.size <= 0) throw Error("Choose a PNG, GIF or WebP up to 48 KiB.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length !== file.size || bytes.length > 49152) throw Error("Invalid file size.");
    let encoded = "";
    for (let i = 0; i < bytes.length; i += 3) {
        const a = bytes[i], b = bytes[i+1] ?? 0, c = bytes[i+2] ?? 0;
        encoded += alphabet[a >> 2] + alphabet[((a & 3) << 4) | (b >> 4)] + (i+1 < bytes.length ? alphabet[((b & 15) << 2) | (c >> 6)] : "=") + (i+2 < bytes.length ? alphabet[c & 63] : "=");
    }
    const image = `data:image/${type};base64,${encoded}`;
    if (!validImage(image)) throw Error("Invalid image or dimensions above 128 × 128.");
    const name = cleanName(label.trim() || file.name.replace(/\.[^.]+$/, ""));
    if (!name) throw Error("Enter a badge name.");
    return {name,image};
}
function currentId(): string | undefined { try { const id = UserStore?.getCurrentUser()?.id; return id && ID.test(id) ? id : undefined; } catch { return undefined; } }
let localRaw: string | undefined;
let localCache: Registry = new Map();
function readLocal(): Registry {
    const raw = settings.store.localBadges || '{"version":1,"users":{}}';
    if (raw !== localRaw) { localRaw=raw; try { localCache=parseRegistry(JSON.parse(raw)); } catch { localCache=new Map(); } }
    return localCache;
}
function writeLocal(id: string, badges: Badge[]) {
    const map = new Map(readLocal()); if (badges.length) map.set(id,badges); else map.delete(id);
    settings.store.localBadges = JSON.stringify({version:1,users:Object.fromEntries(map)});
}
function BadgePicker() {
    const h = React.createElement;
    const id = currentId();
    const [label,setLabel] = React.useState("");
    const [notice,setNotice] = React.useState("");
    const [busy,setBusy] = React.useState(false);
    const [,refreshView] = React.useState(0);
    const [sharing,setSharing] = React.useState(false);
    const [syncBusy,setSyncBusy] = React.useState(false);
    const [syncStatus,setSyncStatus] = React.useState(registryStatus);
    async function syncNow(){if(syncBusy)return;setSyncBusy(true);try{await refresh();}finally{setSyncStatus(registryStatus);setSyncBusy(false);}}
    const [editing,setEditing] = React.useState<string | null>(null);
    const [newName,setNewName] = React.useState("");
    function rename(oldName:string){try{if(!id||currentId()!==id)throw Error("Account changed.");const name=cleanName(newName);if(!name)throw Error("Enter a badge name.");const list=readLocal().get(id)??[];if(name!==oldName&&list.some(b=>b.name===name))throw Error("That name is already used.");writeLocal(id,list.map(b=>b.name===oldName?{...b,name}:b));setEditing(null);refreshView(n=>n+1);setNotice("Badge renamed. Reopen your profile.");}catch(e){setNotice(e instanceof Error?e.message:"Could not rename badge.");}}
    const badges = id ? readLocal().get(id) ?? [] : [];
    async function choose(e: any) {
        const file = e.currentTarget.files?.[0]; e.currentTarget.value = "";
        if (!file || !id || busy) return;
        setBusy(true);
        try {
            const badge = await fileBadge(file,label);
            if(currentId() !== id) throw Error("Account changed; choose again.");
            const existing = readLocal().get(id) ?? [];
            const next = [...existing.filter(b=>b.name !== badge.name),badge];
            if(next.length > 3) throw Error("Remove a badge first (maximum 3).");
            writeLocal(id,next); refreshView(n=>n+1); setNotice("Saved locally. Reopen your profile to see it.");
        } catch(e) { setNotice(e instanceof Error ? e.message : "Could not save image."); }
        finally { setBusy(false); }
    }
    const btn = {padding:"7px 12px",borderRadius:6,background:"var(--background-modifier-accent)",color:"var(--text-normal)",cursor:"pointer"};
    return h("div",{style:{display:"grid",gap:10,padding:"12px 0"}},
        h("strong",null,"Your custom badges"),
        h("p",null,"Choose an image from your PC. PNG, GIF or WebP • 128 × 128 maximum • 48 KiB maximum. Local badges are only visible to you until published in the shared registry."),
        h("input",{type:"text",value:label,maxLength:40,placeholder:"Badge name (optional)",onChange:(e:any)=>setLabel(e.currentTarget.value),style:{padding:8,background:"var(--background-tertiary)",color:"var(--text-normal)",borderRadius:6}}),
        h("input",{type:"file",accept:"image/png,image/gif,image/webp,.png,.gif,.webp",disabled:!id||busy,onChange:choose,"aria-label":"Choose badge image"}),
        ...badges.map((b,i)=>h("div",{key:i,style:{display:"flex",alignItems:"center",gap:10}},h("img",{src:b.image,width:32,height:32,style:{objectFit:"contain"},alt:b.name}),h("span",{style:{flex:1}},b.name),h("button",{style:btn,disabled:busy,onClick:()=>{setEditing(b.name);setNewName(b.name);}},"Rename"),h("button",{style:btn,disabled:busy,onClick:()=>{if(!id||currentId()!==id)return;writeLocal(id,(readLocal().get(id)??[]).filter(x=>x.name!==b.name));refreshView(n=>n+1);setNotice("Removed local badge.");}},"Remove"))),
        editing!==null&&h("div",{style:{display:"flex",gap:8}},h("input",{value:newName,maxLength:40,"aria-label":"New badge name",onChange:(e:any)=>setNewName(e.currentTarget.value)}),h("button",{style:btn,onClick:()=>rename(editing)},"Save name"),h("button",{style:btn,onClick:()=>setEditing(null)},"Cancel")),
        h("div",{style:{display:"grid",gap:8,padding:12,border:"1px solid var(--background-modifier-accent)",borderRadius:8}},h("strong",null,"Shared registry"),h("span",null,syncStatus),h("button",{style:btn,disabled:syncBusy||!registryUrl(settings.store.registry),onClick:syncNow},syncBusy?"Refreshing…":"Refresh now")),
        h("div",{role:"status"},notice || (!id ? "Sign in to Discord first." : `${badges.length}/3 local badges`)),
        h("button",{style:btn,disabled:!badges.length,onClick:()=>setSharing(v=>!v)},sharing?"Hide sharing data":"Export for sharing"),
        sharing&&h("div",null,h("p",null,"Send this entry to your registry administrator. It contains your Discord ID and selected badge images; it is not published automatically."),h("textarea",{readOnly:true,value:JSON.stringify({version:1,users:{[id ?? ""]:badges}},null,2),rows:5,onFocus:(e:any)=>e.currentTarget.select(),style:{width:"100%",background:"var(--background-tertiary)",color:"var(--text-normal)"}})));
}
const settings = definePluginSettings({
    picker: {type: OptionType.COMPONENT, description:"Choose a badge file", component: BadgePicker},
    localBadges: {type: OptionType.STRING, default:'{"version":1,"users":{}}', hidden:true},
    registry: { type: OptionType.STRING, description: "Optional shared registry URL. Other users see published badges only. Restart to apply.", default: DEFAULT_REGISTRY, restartNeeded: true }
});
function visibleBadges(id: string): Badge[] {
    if (!active) return [];
    const shared = loadedUrl===registryUrl(settings.store.registry) ? registry.get(id) ?? [] : [];
    if (id !== currentId()) return shared;
    const local = readLocal().get(id) ?? [];
    return [...local,...shared.filter(b=>!local.some(x=>x.name===b.name))].slice(0,3);
}
let registry: Registry = new Map();
let timer: ReturnType<typeof setInterval> | undefined;
let first: ReturnType<typeof setTimeout> | undefined;
let controller: AbortController | undefined;
let active = false;
let loadedUrl: string | null = null;
let registryStatus = "Local-only mode. No shared registry loaded.";
async function refresh() {
    const url = registryUrl(settings.store.registry);
    if (!active) { registryStatus="Enable the plugin before refreshing."; return; }
    if (!url) { registryStatus="No valid shared registry URL. Local badges still work."; return; }
    if (controller) { registryStatus="A refresh is already running."; return; }
    registryStatus="Checking shared registry…";
    if(loadedUrl!==url) registry.clear();
    const current = new AbortController(); controller = current;
    const deadline = setTimeout(() => current.abort(), 15000);
    try {
        const r = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", cache: "no-cache", signal: current.signal });
        if (!r.ok || !r.body || Number(r.headers.get("content-length")) > MAX_JSON) throw Error("Registry unavailable or too large.");
        const reader = r.body.getReader(), decoder = new TextDecoder();
        let text = "", size = 0;
        try {
            for (;;) {
                const { done, value } = await reader.read();
                if (done) break;
                size += value.byteLength;
                if (size > MAX_JSON) { await reader.cancel(); throw Error("Registry too large."); }
                text += decoder.decode(value, { stream: true });
            }
            text += decoder.decode();
        } finally { reader.releaseLock(); }
        const next = parseRegistry(JSON.parse(text));
        if (active && !current.signal.aborted && registryUrl(settings.store.registry)===url) { registry = next; loadedUrl=url; registryStatus=`Synced ${next.size} users. Reopen profiles to see updates.`; }
    } catch { if(active)registryStatus="Could not refresh. Check the URL and connection; last valid data for this registry is retained."; }
    finally { clearTimeout(deadline); if (controller === current) controller = undefined; }
}
const profileBadge: ProfileBadge = {
    id: "nexuscord_shared_badges",
    position: BadgePosition.END,
    shouldShow: ({ userId }) => visibleBadges(userId).length > 0,
    getBadges: ({ userId }) => visibleBadges(userId).map((b, i) => ({
        id: `nexuscord_custom_${i}`, iconSrc: b.image,
        description: `NexusCord custom badge: ${b.name}`, title: b.name,
        eyebrow: "Community badge", body: "NexusCord · not an official Discord badge",
        details: { label: "NexusCord custom badge", text: "Custom NexusCord artwork, not a Discord award or staff credential.", notice: "Local artwork is private until published in a shared registry." },
    }))
};
export default definePlugin({
    name: "NexusSharedBadges",
    description: "Choose your own PNG, GIF or WebP badge file; optionally show badges published in a shared registry.",
    authors: [{ name: "NexusCord contributors", id: 0n }],
    dependencies: ["BadgeAPI"],
    enabledByDefault: false,
    requiresRestart: false,
    settings,
    start() { active = true; addProfileBadge(profileBadge); if (registryUrl(settings.store.registry)) { first = setTimeout(refresh, 8000); timer = setInterval(refresh, 15 * 60 * 1000); } },
    stop() { active = false; clearTimeout(first); clearInterval(timer); controller?.abort(); controller = undefined; registry.clear(); loadedUrl=null; registryStatus="Plugin stopped."; removeProfileBadge(profileBadge); }
});
