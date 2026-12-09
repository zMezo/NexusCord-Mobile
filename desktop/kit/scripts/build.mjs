// SPDX-License-Identifier: GPL-3.0-or-later
import { backupSettings, listBackups, restoreSettings } from './settings-backup.mjs';
import { createInterface } from 'node:readline/promises';
import { cacheBuild, selectedBuild, matchingBuild } from './cache.mjs';
import { inventory, verifyInventory } from './integrity.mjs';
import { createHash } from 'node:crypto';
import { brand } from './brand.mjs';
import { nexusInstall, verifyDist } from './nexus-install.mjs';
import { prepareReplacement } from './replace-mods.mjs';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, appendFileSync, cpSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const work = join(root, 'upstream');
const src = join(work, 'Endcord');
const win = process.platform === 'win32';
const action = process.argv[2] ?? 'build';
const RELEASE = '8.8.12';
const verifyRelease = dir => verifyDist(dir, RELEASE);
function run(bin, args, cwd = root, capture = false) {
    const result = spawnSync(bin, args, { cwd, windowsHide: true, shell: win && bin === 'pnpm', encoding: 'utf8', stdio: ['ignore','pipe','pipe'], maxBuffer: 64*1024*1024 });
    appendFileSync(join(root,'build-details.log'), `\n${bin} ${args.join(' ')}\n${result.stdout || ''}\n${result.stderr || ''}\n`);
    if (result.error || result.status !== 0) throw new Error(`${bin} operation failed (${result.error?.code ?? result.status}). See build-details.log in the setup folder for the original diagnostic.`);
    if (!capture) console.log(`  ${bin} ${args[0]}: complete`);
    return result.stdout?.trim();
}
function check() {
    if (Number(process.versions.node.split('.')[0]) < 22) throw new Error('Install Node.js 22 or newer.');
    run('git', ['--version']); run('pnpm', ['--version']);
}
function clone(url, dir) {
    if (!existsSync(dir)) run('git', ['clone','--depth','1',url,dir], work);
    if (!existsSync(join(dir,'.git'))) throw new Error(`Not a Git checkout: ${dir}`);
    const remote = run('git',['remote','get-url','origin'],dir,true);
    if (remote.toLowerCase().replace(/\.git$/,'') !== url.toLowerCase().replace(/\.git$/,'')) throw new Error(`Unexpected remote: ${remote}`);
}
function names(dir) {
    const map = new Map();
    for (const item of readdirSync(dir,{withFileTypes:true})) {
        if (item.name.startsWith('_') || item.name.startsWith('.') || item.name === 'index.ts') continue;
        const entry = item.isDirectory() ? ['index.ts','index.tsx'].map(x=>join(dir,item.name,x)).find(existsSync) : /\.tsx?$/.test(item.name) ? join(dir,item.name) : undefined;
        if (!entry) continue;
        const name = readFileSync(entry,'utf8').match(/definePlugin\(\{\s*name\s*:\s*['"`]([^'"`]+)['"`]/)?.[1];
        if (name) map.set(name.toLowerCase(),name);
    }
    return map;
}
function source() { mkdirSync(work,{recursive:true}); clone('https://github.com/Endcord/Endcord.git',src); }
function build(update=false) {
    writeFileSync(join(root,'build-details.log'),'NexusCord build details\n');
    console.log('Preparing source checkout...');
    source();
    if(update) {
        run('git',['fetch','--depth','1','origin','HEAD'],src);
        // Only the dedicated managed checkout is reset; user settings and verified caches live outside it.
        run('git',['reset','--hard','FETCH_HEAD'],src);
    }
    // Start every build from clean tracked source, preserving node_modules and untracked user plugins.
    run('git',['restore','--source=HEAD','--staged','--worktree','--','.'],src);
    const local = join(root,'plugins'), target = join(src,'src','userplugins');
    mkdirSync(target,{recursive:true});
    const own = names(local), built = names(join(src,'src','plugins'));
    if (own.size !== 27) throw new Error('Custom plugin pack incomplete.');
    for (const [key,name] of own) if (built.has(key)) throw new Error(`Upstream plugin name collision: ${name}`);
    for (const entry of readdirSync(local,{withFileTypes:true})) {
        if (!entry.isDirectory()) continue;
        const to = join(target,entry.name);
        // Only overwrite our own previously copied files, never arbitrary user plugins.
        if (existsSync(to) && !existsSync(join(to,'.nexus-owned'))) throw new Error(`User plugin folder collision: ${to}`);
        mkdirSync(to,{recursive:true}); cpSync(join(local,entry.name,'index.ts'),join(to,'index.ts'));
        writeFileSync(join(to,'.nexus-owned'),'NexusCord custom plugin\n');
    }
    const commit = run('git',['rev-parse','HEAD'],src,true);
    const pnpmVersion = run('pnpm',['--version'],src,true);
    const fingerprint = createHash('sha256').update(JSON.stringify({release:RELEASE,commit,node:process.version,pnpm:pnpmVersion,files:['scripts','plugins','ui'].map(d=>[d,inventory(join(root,d))]),userplugins:inventory(target)})).digest('hex');
    const cached = matchingBuild(root,fingerprint,verifyRelease);
    if(cached){console.log('Using matching verified NexusCord build '+cached.id.slice(0,12));return;}
    brand(src,root);
    cpSync(join(root,'ui','NexusDashboard.css'),join(src,'src','components','NexusDashboard.css'));
    rmSync(join(src,'dist'),{recursive:true,force:true});
    console.log('Preparing build dependencies...');
    run('pnpm',['install','--frozen-lockfile'],src);
    console.log('Compiling NexusCord (this may take several minutes)...');
    run('pnpm',['build','--disable-updater'],src);
    verifyRelease(join(src,'dist'));
    const id=cacheBuild(root,join(src,'dist'),{commit,release:RELEASE,fingerprint,upstreamPluginsDetected:built.size,customPlugins:[...own.values()],updaterDisabled:true},verifyRelease);
    console.log('Verified build: '+id.slice(0,12));
    console.log('\nNexusCord build complete. Close Discord before installing.');
}
function audit() {
    source();
    const base = names(join(src,'src','plugins'));
    const report = { note:'Name-only inventory of recognized definePlugin entries, not a code or behavior comparison. Platform-specific plugins may not load on Windows. Missing plugins are not imported automatically.', endcordDetected:base.size, sources:{} };
    for (const [name,url] of [['Vencord','https://github.com/Vendicated/Vencord.git'],['Equicord','https://github.com/Equicord/Equicord.git']]) {
        const dest = join(work,name); clone(url,dest);
        const list = names(join(dest,'src','plugins'));
        report.sources[name] = {commit:run('git',['rev-parse','HEAD'],dest,true),detected:list.size,missingByName:[...list].filter(([k])=>!base.has(k)).map(([,n])=>n).sort()};
    }
    writeFileSync(join(root,'plugin-audit.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify(report,null,2));
}
try {
    if (action === 'scan-mods') { await prepareReplacement({scanOnly:true}); }
    else {
    if(['build','update','audit','doctor'].includes(action)) check();
    if (action === 'import-prebuilt') {
        const dir=join(root,'prebuilt-'+RELEASE), dist=join(dir,'dist');
        const manifest=JSON.parse(readFileSync(join(dir,'manifest.json'),'utf8'));
        if(manifest.release!==RELEASE||!/^[a-f0-9]{40}$/.test(manifest.commit))throw Error('Wrong embedded build version');
        verifyInventory(dist,manifest.files); verifyRelease(dist);
        cacheBuild(root,dist,{release:RELEASE,commit:manifest.commit,fingerprint:manifest.fingerprint,updaterDisabled:true},verifyRelease);
        console.log('Embedded publisher build verified. No Git or pnpm download needed.');
    } else if (action === 'build' || action === 'update') build(action==='update');
    else if(action==='doctor') { console.log('Node, Git and pnpm available.'); try { const b=selectedBuild(root,false,verifyDist); console.log('Verified cache: '+b.id.slice(0,12)+' / '+b.meta.commit); } catch(e) {console.log('Cache: '+e.message);} await prepareReplacement({scanOnly:true}); }
    else if (action === 'audit') audit();
    else if (action === 'install' || action === 'rollback' || action === 'install-update') {
        const b=selectedBuild(root,action==='rollback',verifyDist);
        console.log('Installing verified build '+b.id.slice(0,12)+' ('+b.meta.commit+')');
        await nexusInstall(b.dist,false,action==='install-update');
    } else if (action === 'backup-settings' || action === 'restore-settings' || action === 'eco-on' || action === 'eco-off') {
        if(!win||!process.env.APPDATA)throw Error('Windows only.');
        const home=join(process.env.APPDATA,'NexusCord'), data=join(home,'data'), base=join(home,'backups');
        if(action.startsWith('eco-')){mkdirSync(data,{recursive:true});const marker=join(data,'nexus-eco-mode');if(action==='eco-on')writeFileSync(marker,'Background efficiency enabled');else rmSync(marker,{force:true});console.log('Background efficiency '+(action==='eco-on'?'enabled':'disabled')+'. Restart Discord. Experimental: revert if notifications or voice are affected.');}
        else {
            const proc=run('tasklist.exe',['/FO','CSV','/NH'],root,true);if(/^"Discord\.exe"/im.test(proc))throw Error('Close Discord completely first.');
            if(action==='backup-settings')console.log('Local settings backup: '+backupSettings(data,base));
            else {const backups=listBackups(base);if(!backups.length)throw Error('No settings backups available.');console.log(backups.map((x,i)=>`${i+1}: ${x}`).join('\n'));const rl=createInterface({input:process.stdin,output:process.stdout});try{const choice=await rl.question('Backup number to restore (Enter cancels): ');if(!choice.trim())throw Error('Cancelled.');const id=backups[Number(choice)-1];if(!id)throw Error('Invalid backup number');if(!/^y(es)?$/i.test(await rl.question('Restore local mod settings and themes? [y/N] ')))throw Error('Cancelled.');console.log(restoreSettings(data,base,id));}finally{rl.close();}}
        }
    } else if (action === 'uninstall') {
        await nexusInstall(join(src,'dist'),true);
    } else throw new Error('Unknown action.');
    }
} catch (err) { console.error('\nNexusCord: '+err.message); process.exitCode=1; }
