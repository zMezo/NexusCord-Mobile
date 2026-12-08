// NexusCord mobile overlay. Preserve upstream source attribution and licenses.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import { pathToFileURL } from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
export const files = Object.freeze({
 'endcord-installer.apk':'NexusCord-Mobile.apk',
 'endcord-xposed.apk':'NexusCord-Loader.apk',
 'endcord.min.js':'nexuscord.min.js',
 'endcord-release.json':'nexuscord-release.json',
 'endcord-release.sig':'nexuscord-release.sig',
});
const packageIDs={'com.endcord.installer.next':'com.nexuscord.installer','com.endcord.next':'com.nexuscord.mobile','com.endcord.xposed':'com.nexuscord.loader'};
export function wireNames(s){
 for(const [from,to] of Object.entries(packageIDs)) s=s.replaceAll(from,to);
 for(const [from,to] of Object.entries(files)) s=s.replaceAll(from,to);
 return s;
}
function required(s,old,next,label){if(!s.includes(old))throw Error('Upstream changed: '+label);return s.replace(old,next);}
const preserve=/Endcord Classic|copyright|licen[cs]e|attribution|contributor|upstream|based on|fork of|https?:\/\/|discord\.gg\//i;
export function display(s){return preserve.test(s)?s:s.replace(/Endcord/g,'NexusCord');}
export function androidResources(s){return s.replace(/(<string\b[^>]*>)([\s\S]*?)(<\/string>)/g,(_,a,b,c)=>a+display(b)+c);}
export function patchI18n(s){
 const start=s.indexOf('export function t(text: string,');
 if(start<0)throw Error('Missing mobile translation hook');
 const end=s.indexOf('\n}',start);
 if(end<0)throw Error('Missing translation function end');
 const block=s.slice(start,end);
 return s.slice(0,start)+required(block,'return out;','return /Endcord Classic|copyright|licen[cs]e|attribution|contributor|upstream|based on|fork of|https?:\\/\\//i.test(text) ? out : out.replace(/Endcord/g, "NexusCord");','translation return')+s.slice(end);
}
export function patchTabs(s){
 return required(s,'? t("Community plugins") : name;','? t("Community plugins") : name.replace(/Endcord/g, "NexusCord");','settings section title')
 .replaceAll('useTitle: row.title,','useTitle: () => row.title().replace(/Endcord/g, "NexusCord"),')
 .replaceAll('title: row.title,','title: () => row.title().replace(/Endcord/g, "NexusCord"),')
 .replaceAll('row.render, row.title())','row.render, row.title().replace(/Endcord/g, "NexusCord"))');
}
export function patchSigner(s){
 // Change the allowlist as well as literal filenames; otherwise no renamed APK is signed.
 const start=s.indexOf('const PUBLISHED = '), end=s.indexOf(';',start);
 if(start<0||end<0)throw Error('Missing signed artifact allowlist');
 s=s.slice(0,start)+'const PUBLISHED = /^(nexuscord\\.min\\.js|NexusCord-(Mobile|Loader)\\.apk)$/'+s.slice(end);
 return wireNames(s);
}
export function patchPrivacyRestart(s){
 const ids='const nexusRestartOnly = new Set(["endcord.nexus-delete-for-me", "endcord.nexus-better-ignore"]);\n';
 const notice='function nexusPrivacyRestartNotice() { void Promise.all([import("@lib/ui/toasts"), import("@lib/api/assets")]).then(([{showToast},{findAssetId}])=>showToast("Restart Discord to apply this NexusCord plugin change.",findAssetId("InfoIcon"))).catch(()=>{}); }\n';
 s=required(s,'export async function enablePlugin(id: string, start: boolean) {',ids+notice+'export async function enablePlugin(id: string, start: boolean) {','mobile enable hook');
 s=required(s,'    if (start) await startPlugin(id);\n    pluginSettings[id]!.enabled = true;','    if (nexusRestartOnly.has(id)) { pluginSettings[id]!.enabled = true; nexusPrivacyRestartNotice(); return; }\n    if (start) await startPlugin(id);\n    pluginSettings[id]!.enabled = true;','mobile defer enable');
 s=required(s,'    pluginInstances.has(id) && stopPlugin(id);\n    pluginSettings[id]!.enabled = false;','    if (nexusRestartOnly.has(id)) { pluginSettings[id]!.enabled = false; nexusPrivacyRestartNotice(); return; }\n    pluginInstances.has(id) && stopPlugin(id);\n    pluginSettings[id]!.enabled = false;','mobile defer disable');
 return s;
}
export function patchAndroidSignedRelease(s){
 s=required(s,'import kotlinx.serialization.json.Json','import kotlinx.serialization.json.Json\nimport kotlinx.serialization.json.jsonObject\nimport kotlinx.serialization.json.jsonPrimitive\nimport kotlinx.coroutines.CancellationException\nimport kotlinx.coroutines.delay','signed release imports');
 s=required(s,'fun parse(manifest: ByteArray, signature: ByteArray): SignedRelease? = runCatching {','private fun parseChecked(manifest: ByteArray, signature: ByteArray): SignedRelease {','signed release checked parser');
 s=required(s,'if (!valid) return null','if (!valid) throw SecurityException("ECDSA verification failed: manifest " + manifest.size + " bytes, signature " + signature.size + " bytes")','signed release verification');
 s=required(s,'if (parsed.format != FORMAT) return null\n            SignedRelease(parsed.sequence, parsed.files)\n        }.getOrNull()','if (parsed.format != FORMAT) throw SecurityException("Unsupported signed release format")\n            return SignedRelease(parsed.sequence, parsed.files)\n        }\n\n        fun parse(manifest: ByteArray, signature: ByteArray): SignedRelease? = runCatching { parseChecked(manifest, signature) }.getOrNull()','signed release parse result');
 const start=s.indexOf("            val folder = fileUrl.substringBeforeLast('/')");
 const end=s.indexOf('\n        }\n',start);
 if(start<0||end<0)throw Error('Upstream changed: signed release fetch');
 const body=[
 "            val folder = fileUrl.substringBeforeLast('/')",
 '            var last: Exception? = null',
 '            for (attempt in 0..2) {',
 '                try {',
 '                    val source = if (attempt == 0) folder else {',
 '                        val repo = Regex("^https://raw\\\\.githubusercontent\\\\.com/([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)/main/release$").matchEntire(folder)?.groupValues?.get(1)',
 '                        if (repo == null) folder else {',
 '                            val ref = http.download("https://api.github.com/repos/$repo/commits/main", System.nanoTime().toString())',
 '                                ?: throw SecurityException("Could not resolve a consistent GitHub release revision")',
 '                            val sha = json.parseToJsonElement(ref.decodeToString()).jsonObject["sha"]?.jsonPrimitive?.content',
 '                            if (sha == null || !Regex("^[a-f0-9]{40}$").matches(sha)) throw SecurityException("Invalid GitHub revision")',
 '                            "https://raw.githubusercontent.com/$repo/$sha/release"',
 '                        }',
 '                    }',
 '                    val nonce = System.nanoTime().toString()',
 '                    val manifest = http.download("$source/$MANIFEST", nonce) ?: throw SecurityException("Signed manifest unavailable")',
 '                    val signature = http.download("$source/$SIGNATURE", nonce) ?: throw SecurityException("Release signature unavailable")',
 '                    val release = parseChecked(manifest, signature)',
 '                    if (release.sequence < acceptedSequence) throw SecurityException("The release is older than one already installed")',
 '                    return release',
 '                } catch (e: CancellationException) { throw e }',
 '                catch (e: Exception) { last = e; if (attempt < 2) delay(500L * (attempt + 1)) }',
 '            }',
 '            throw SecurityException("NexusCord signed release verification failed after 3 attempts: " + last?.message, last)'
 ].join('\n');
 s=s.slice(0,start)+body+s.slice(end);
 s=required(s,'private suspend fun HttpClient.download(url: String): ByteArray? =','private suspend fun HttpClient.download(url: String, nonce: String): ByteArray? =','signed release download nonce');
 s=required(s,'parameter("t", System.currentTimeMillis() / 60_000)','parameter("t", nonce)','signed release cache bust');
 return s;
}

function trackedText(root,dirs){
 const result=[];
 function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory()){if(!['.git','node_modules','build','dist','.gradle'].includes(e.name))walk(p);}else if(e.isFile()&&/\.(?:kt|java|kts|xml|mjs|js|tsx?|json|pro|properties|aidl)$/.test(e.name))result.push(p);}}
 for(const d of dirs)walk(path.join(root,d));return result;
}
export function apply(root,releaseRepo){
 if(!/^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9_.-]+$/.test(releaseRepo||''))throw Error('A public release repository owner/name is required.');
 const plugins=path.join(root,'bundle','src','plugins');
 for(const f of ['api.ts','common.ts'])if(!fs.existsSync(path.join(plugins,f))&&!fs.existsSync(path.join(plugins,f+'x')))throw Error('Mobile plugin API not found: '+f);
 const target=path.join(plugins,'nexusTeam');if(fs.existsSync(target))throw Error('Plugin already exists; use fresh source');
 fs.cpSync(path.join(here,'overlay','nexusTeam'),target,{recursive:true});
 for(const name of ['nexusDeleteForMe','nexusBetterIgnore']) {
  const dest=path.join(plugins,name); if(fs.existsSync(dest))throw Error('Plugin already exists: '+name);
  fs.cpSync(path.join(here,'overlay',name),dest,{recursive:true});
 }
 const report=[];
 function edit(rel,fn){const p=path.join(root,rel);const old=fs.readFileSync(p,'utf8'),next=fn(old);if(next!==old){fs.writeFileSync(p,next);report.push(rel);}}
 // The wire names and package IDs are shared by installer, loader and bundle. Keep namespaces, class names,
 // original Discord target package, signing algorithm, and legacy Classic package unchanged.
 for(const p of trackedText(root,['android/installer','android/loader','bundle/src','bundle/scripts'])){
  const rel=path.relative(root,p);edit(rel,s=>wireNames(s).replaceAll("https://raw.githubusercontent.com/Endcord/endcord-mobile/builds-next/", `https://raw.githubusercontent.com/${releaseRepo}/main/release/`));
 }
 const installer='android/installer/app/build.gradle.kts', loader='android/loader/app/build.gradle.kts';
 edit(installer,s=>{
  for(const [old,next] of [['"MOD_NAME", "\\"Endcord\\""','"MOD_NAME", "\\"NexusCord\\""'],['"MANAGER_NAME", "\\"EndcordInstaller\\""','"MANAGER_NAME", "\\"NexusCordInstaller\\""']])s=required(s,old,next,'installer labels');
  s=required(s,'"REPO", "\\"Endcord/endcord-mobile\\""',`"REPO", "\\"${releaseRepo}\\""`,'installer repo');
  if(!s.includes('applicationId = "com.nexuscord.installer"')||!s.includes('com.nexuscord.mobile'))throw Error('Installer package ID patch missing');return s;
 });
 edit(loader,s=>{if(!s.includes('applicationId = "com.nexuscord.loader"'))throw Error('Loader package ID patch missing');return s;});
 // User-visible Android resource values, not resource IDs or attribution.
 for(const p of trackedText(root,['android/installer/app/src','android/loader/app/src'])){
  const rel=path.relative(root,p);
  if(/[/\\]res[/\\]values[^/\\]*[/\\].*\.xml$/.test(rel))edit(rel,androidResources);
 }
 edit('android/loader/app/src/main/AndroidManifest.xml',s=>s.replace('Endcord for the current Discord Android app: loads the Endcord bundle and its plugins into Discord. Based on Revenge.','NexusCord for the current Discord Android app: loads the NexusCord bundle and its plugins into Discord. Based on Revenge.'));
 edit('android/installer/app/src/main/java/app/revenge/manager/installer/util/SignedRelease.kt',patchAndroidSignedRelease);
 edit('bundle/src/core/i18n/index.ts',patchI18n);
 edit('bundle/src/lib/addons/plugins/index.ts',patchPrivacyRestart);
 edit('bundle/src/lib/ui/settings/patches/tabs.tsx',patchTabs);
 edit('bundle/scripts/sign-release.mjs',patchSigner);
 // Build produces endcord.js by default, which is also the base for the minified output.
 edit('bundle/scripts/build.mjs',s=>required(s,'outfile: "dist/endcord.js"','outfile: "dist/nexuscord.js"','bundle output filename'));
 const app=fs.readFileSync(path.join(root,'android/installer/app/src/main/res/values/strings.xml'),'utf8');
 if(!app.includes('>NexusCord Installer<'))throw Error('Installer app label was not renamed');
 const mod=fs.readFileSync(path.join(root,'android/loader/app/src/main/res/values/strings.xml'),'utf8');
 if(!mod.includes('>NexusCord Xposed<'))throw Error('Loader app label was not renamed');
 console.log('NexusCord branding applied to '+new Set(report).size+' files.');
 fs.writeFileSync(path.join(root,'NEXUSCORD-BRANDING.txt'),[...new Set(report)].sort().join('\n')+'\n');
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){apply(path.resolve(process.argv[2]||'.'),process.argv[3]);}
