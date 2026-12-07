// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {patchSurfaces} from './kit/scripts/surfaces.mjs';
import {installCoreFeatures} from './kit/scripts/core-features.mjs';
const root=path.dirname(fileURLToPath(import.meta.url));
const src=path.join(root,'upstream-web');
const kit=path.join(root,'kit');
const {version}=JSON.parse(fs.readFileSync(path.join(root,'version.json'),'utf8'));
if(!/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(version)||version.split('.').some(n=>Number(n)>65535))throw Error('Invalid browser version');
function run(cmd,args,cwd=root){const r=spawnSync(cmd,args,{cwd,stdio:'inherit',shell:process.platform==='win32'&&cmd==='pnpm'});if(r.error||r.status!==0)throw Error(`${cmd} failed (${r.error?.message??r.status})`);}
function edit(rel,fn){const f=path.join(src,rel);const s=fs.readFileSync(f,'utf8');fs.writeFileSync(f,fn(s));}
function required(s,a,b){if(!s.includes(a))throw Error('Upstream integration changed: '+a);return s.replace(a,b);}
try {
 if(Number(process.versions.node.split('.')[0])<22)throw Error('Node.js 22+ required');
 if(fs.existsSync(src))throw Error('Move the previous upstream-web folder out of this kit before building again. This prevents accidental destruction of source files.');
 run('git',['clone','--depth','1','https://github.com/Endcord/Endcord.git',src]);
 const target=path.join(src,'src/userplugins');fs.mkdirSync(target,{recursive:true});
 for(const dir of fs.readdirSync(path.join(kit,'plugins'))){const dest=path.join(target,dir);if(fs.existsSync(dest))throw Error('Plugin collision: '+dir);fs.cpSync(path.join(kit,'plugins',dir),dest,{recursive:true});}
 edit('src/plugins/_core/settings.tsx',s=>{s=required(s,'title: "Endcord",','title: "NexusCord",');s=required(s,'panelTitle: "Endcord Settings",','panelTitle: "NexusCord Settings",');s=required(s,'Component: EndcordTab,\n                Icon: EndcordLogoIcon','Component: EndcordTab,\n                Icon: NexusLogo');s=required(s,'            buildEntry({\n                key: "endcord_plugins",','            buildEntry({ key: "nexus_performance", title: "Performance Center", Component: NexusDashboard, Icon: NexusLogo }),\n            buildEntry({\n                key: "endcord_plugins",');s=required(s,'value: "top" },','value: "top", default: true },').replace('value: "aboveNitro", default: true','value: "aboveNitro"');return 'import { NexusDashboard, NexusLogo } from "@components/NexusDashboard";\n'+s.replace('t("Endcord Settings")','"NexusCord Settings"').replace('`Endcord ${gitHash}${additionalInfo}`','`NexusCord Web v'+version+' (${gitHash})${additionalInfo}`');});
 edit('src/api/Settings.ts',s=>s.replace('pandaVisits: true,','pandaVisits: false,').replace('autoUpdate: true,','autoUpdate: false,').replace('autoUpdateNotification: true,','autoUpdateNotification: false,').replace('settings.welcomePending = true;','settings.welcomePending = false;'));
 installCoreFeatures(src,kit);
 for(const f of ['NexusDashboard.tsx','NexusDashboard.css'])fs.writeFileSync(path.join(src,'src/components',f),fs.readFileSync(path.join(kit,'ui',f),'utf8').replaceAll('8.8.0',version));
 console.log(patchSurfaces(src).join('\n'));
 for(const f of ['src/components/settings/tabs/endcord/index.tsx','src/plugins/endcordToolbox/ControlCenter.tsx','src/components/whatsNew/releases.ts'])edit(f,s=>s.replaceAll('8.8.0',version));
 run('pnpm',['install','--frozen-lockfile'],src);
 run('pnpm',['buildWeb'],src);
 const built=path.join(src,'dist/chromium-unpacked'),out=path.join(root,'NexusCord-Web');
 if(fs.existsSync(out))throw Error('Move the existing NexusCord-Web output first.');
 fs.cpSync(built,out,{recursive:true});
 const mf=path.join(out,'manifest.json'),manifest=JSON.parse(fs.readFileSync(mf,'utf8'));
 if(manifest.manifest_version!==3)throw Error('Unexpected manifest format.');
 Object.assign(manifest,{name:'NexusCord Web',short_name:'NexusCord',version,description:'NexusCord browser client with plugins, themes and performance controls.',homepage_url:'https://github.com/zMezo/NexusCord-Mobile'});
 delete manifest.update_url;delete manifest.key;
 fs.writeFileSync(mf,JSON.stringify(manifest,null,2)+'\n');
 fs.copyFileSync(path.join(root,'icons/128.png'),path.join(out,'icon.png'));
 for(const size of [16,48,128])fs.copyFileSync(path.join(root,'icons',size+'.png'),path.join(out,'icon-'+size+'.png'));
 manifest.icons={'16':'icon-16.png','48':'icon-48.png','128':'icon-128.png'};
 fs.writeFileSync(mf,JSON.stringify(manifest,null,2)+'\n');
 const bundle=fs.readFileSync(path.join(out,'dist/Endcord.js'),'utf8');
 const custom=fs.readdirSync(path.join(kit,'plugins')).map(d=>{const code=fs.readFileSync(path.join(kit,'plugins',d,'index.ts'),'utf8');return code.match(/definePlugin\(\{\s*name\s*:\s*['"]([^'"]+)['"]/)?.[1];});
 if(custom.length!==25||custom.some(n=>!n||!bundle.includes(n)))throw Error('Browser bundle missing custom plugins: '+custom.filter(n=>!n||!bundle.includes(n)).join(', '));
 for(const label of ['NexusCord Settings','Performance Center'])if(!bundle.includes(label))throw Error('Missing settings UI: '+label);
 for(const script of manifest.content_scripts??[])for(const file of [...(script.js??[]),...(script.css??[])])if(!fs.existsSync(path.join(out,file)))throw Error('Missing manifest file: '+file);
 fs.writeFileSync(path.join(out,'NEXUS-PLUGINS.json'),JSON.stringify({version,custom},null,2));
 fs.copyFileSync(path.join(root,'LICENSE'),path.join(out,'LICENSE'));
 fs.writeFileSync(path.join(out,'CREDITS.txt'),'NexusCord Web, GPL-3.0-or-later. Based on Endcord with Vencord and Equicord contributions. Original authors retained. Corresponding modified source: this build kit plus upstream-web checkout.\n');
 console.log('Build complete. Load unpacked: '+out);
} catch(e){console.error('NexusCord Web: '+e.message);process.exitCode=1;}
