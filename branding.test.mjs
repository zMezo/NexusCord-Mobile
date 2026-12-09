import test from 'node:test';
import assert from 'node:assert/strict';
import {wireNames,androidResources,patchI18n,patchTabs,patchSigner,patchPrivacyRestart} from './apply.mjs';
test('three package IDs change; Discord and classic packages preserved',()=>{
 assert.equal(wireNames('com.endcord.installer.next com.endcord.next com.endcord.xposed com.discord com.endcord.installer'), 'com.nexuscord.installer com.nexuscord.mobile com.nexuscord.loader com.discord com.endcord.installer');
});
test('release names consistent',()=>assert.equal(wireNames('endcord-installer.apk endcord-xposed.apk endcord.min.js endcord-release.json endcord-release.sig'),'NexusCord-Mobile.apk NexusCord-Loader.apk nexuscord.min.js nexuscord-release.json nexuscord-release.sig'));
test('Android labels change without rewriting resource names or attribution',()=>assert.equal(androidResources('<string name="app_name">Endcord Installer</string><string name="endcord">Endcord</string><string name="credits">Based on Endcord</string>'),'<string name="app_name">NexusCord Installer</string><string name="endcord">NexusCord</string><string name="credits">Based on Endcord</string>'));
test('translation hook changes output not keys',()=>{const p=patchI18n('export function t(text: string, vars?: any): string {\n let out=text;\n return out;\n}\n');assert.match(p,/out\.replace\(\/Endcord\/g, "NexusCord"\)/);assert.match(p,/copyright/);});
test('settings display names change but row keys unchanged',()=>{const p=patchTabs('const title = name === "Bunny" ? t("Community plugins") : name;\n useTitle: row.title,\n title: row.title,\n key: row.key,');assert.match(p,/name\.replace/);assert.match(p,/row\.title\(\)\.replace/);assert.match(p,/key: row.key/);});
test('signed manifest includes renamed files',()=>{const p=patchSigner('const PUBLISHED = /^(endcord\\.min\\.js|endcord-installer\\.apk)$/;\nwrite("endcord-release.json");\n');const rx=p.match(/const PUBLISHED = (\/.*\/);/)[1];const re=Function('return '+rx)();for(const x of ['NexusCord-Mobile.apk','NexusCord-Loader.apk','nexuscord.min.js'])assert(re.test(x));assert(!re.test('endcord-installer.apk'));assert.match(p,/nexuscord-release\.json/);});

test('privacy plugin toggles defer changes until restart without changing other plugins',()=>{
 const src='export async function enablePlugin(id: string, start: boolean) {\n    if (start) await startPlugin(id);\n    pluginSettings[id]!.enabled = true;\n}\nexport function disablePlugin(id: string) {\n    pluginInstances.has(id) && stopPlugin(id);\n    pluginSettings[id]!.enabled = false;\n}';
 const p=patchPrivacyRestart(src);assert.match(p,/endcord.nexus-delete-for-me/);assert.match(p,/endcord.nexus-better-ignore/);assert.match(p,/nexusRestartOnly.has\(id\)/);assert.match(p,/if \(start\) await startPlugin\(id\)/);assert.throws(()=>patchPrivacyRestart('unexpected upstream'));
});

test('mobile settings point to CatUnion and the NexusCord repository', async () => {
 const {patchCommunityLinks}=await import('./apply.mjs');
 const source='export const DISCORD_SERVER = "https://discord.gg/endcord";\nexport const GITHUB = "https://github.com/Endcord/endcord-mobile/tree/next";';
 const output=patchCommunityLinks(source,'zMezo/NexusCord-Mobile');
 assert.match(output,/discord\.gg\/catunion/);
 assert.match(output,/github\.com\/zMezo\/NexusCord-Mobile/);
});
