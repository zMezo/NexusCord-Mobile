import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const root=process.argv[2];
if(!root) throw Error('Usage: node apply.mjs <mobile checkout>');
const plugins=path.join(root,'bundle','src','plugins');
for(const f of ['api.ts','common.ts']) if(!fs.existsSync(path.join(plugins,f)) && !fs.existsSync(path.join(plugins,f+'x'))) throw Error('Mobile plugin API not found: '+f);
const target=path.join(plugins,'nexusTeam');
if(fs.existsSync(target)) throw Error('Plugin directory already exists. Use a fresh checkout.');
fs.cpSync(path.join(here,'overlay','nexusTeam'),target,{recursive:true});
const file=path.join(root,'android','installer','app','build.gradle.kts');
let s=fs.readFileSync(file,'utf8');
for(const [old,next] of [['"MOD_NAME", "\\"Endcord\\""','"MOD_NAME", "\\"NexusCord\\""'],['"MANAGER_NAME", "\\"EndcordInstaller\\""','"MANAGER_NAME", "\\"NexusCordInstaller\\""']]){
 if(!s.includes(old)) throw Error('Installer branding anchor changed: '+old);
 s=s.replace(old,next);
}
fs.writeFileSync(file,s);
console.log('Applied NexusCord mobile team plugin and installer display labels.');
