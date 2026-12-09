import {test} from 'node:test';
import assert from 'node:assert/strict';
import {patchTranslations,patchSearch,patchCard,patchIcons,patchGeneralSettings,patchStudio,patchReleaseNotes,patchReleaseModal} from '../scripts/surfaces.mjs';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require(process.env.TYPESCRIPT_PATH||'typescript');
function syntax(s){assert.equal(ts.transpileModule(s,{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.ESNext},reportDiagnostics:true}).diagnostics.filter(x=>x.category===ts.DiagnosticCategory.Error).length,0);}
test('plugin cards change visible labels and retain plugin IDs',()=>{const src='const c=<AddonCard name={plugin.name} key={plugin.name} description={tPluginDesc(plugin.name, plugin.description)} />;';const s=patchCard(src);assert.notEqual(s,src);assert.match(s,/key=\{plugin.name\}/);syntax(s);});
test('plugin search uses display branding and removes end popup',()=>{const s=patchSearch('const f=plugin.name.toLowerCase().includes(search)||plugin.description.toLowerCase().includes(search);const el=<div>{!isFiltering && drawn >= plugins.length && <EndOfListPanda />}</div>;');assert(!s.includes('<EndOfListPanda'));assert(s.includes('NexusCord'));syntax(s);});
test('translation helper keeps lookup keys and rebrands descriptions',()=>{const s=patchTranslations('function t(key:string){let res=key;return res;}function desc(lang:string,pluginName:string,fallbackDescription:string){if (lang === "en") return fallbackDescription;return getPluginDescDict(lang)[pluginName] ?? getDict(lang)[fallbackDescription] ?? fallbackDescription;}');assert(s.includes('nexusLabel(fallbackDescription)'));assert(s.includes('[pluginName]'));syntax(s);});
test('minimal interface and render plugin do not target user decorations or profile effects',()=>{for(const f of ['../ui/NexusDashboard.css','../plugins/nexusRenderGovernor/index.ts']){const s=readFileSync(new URL(f,import.meta.url),'utf8');assert(!/\[class[^\]]*(?:profileEffects?|avatarDecoration|profileBanner)/i.test(s));}});

test('general settings remove promotional card only',()=>{const input=`const page=<>
    <SpecialCard accent="bamboo" title={t("Contributions")} />
    <SpecialCard
        accent="honey"
        title={t("Support Endcord")}
        actions={<button>Donate</button>}
    />
    <Action text={t("View Source Code")} />
</>;`;const result=patchGeneralSettings(input);assert(!result.includes('Donate'));assert(!result.includes('Support Endcord'));assert(result.includes('Contributions'));assert(result.includes('NexusCord on GitHub'));syntax(result);assert.equal(patchGeneralSettings(result),result);});
test('mascot and performance spacing is scoped to dashboard',()=>{const css=readFileSync(new URL('../ui/NexusDashboard.css',import.meta.url),'utf8');assert.match(css,/\.nexus-dashboard > \.nexus-hero \{ margin-bottom: 16px/);assert.match(css,/\.nexus-mascot > div \{ display: flex; flex-direction: column; gap: 6px/);});

test('Theme Studio uses controlled sliders and preserves actions',()=>{
 const s=patchStudio(`const view=<><section className={Margins.bottom20}>
 <div className={cl("label")}>{t("Corners")}</div><Slider initialValue={design.radius} asValueChanges={radius=>change({...design,radius})}/>
 <div className={cl("label")}>{t("Glass menus")}</div><Slider initialValue={design.glass} asValueChanges={glass=>change({...design,glass})}/>
 <Button onClick={exportFile}>Export</Button><ColorField value={design.accent}/><Choices value={design.font}/></section></>;`);
 assert.match(s,/value=\{design.radius\}/);assert.match(s,/value=\{design.glass\}/);assert(!s.includes('initialValue'));assert.match(s,/onClick=\{exportFile\}/);assert.match(s,/<ColorField/);assert.match(s,/<Choices/);syntax(s);
});
test("What's New shows NexusCord release and no upstream advertisement",()=>{
 const s=patchReleaseNotes('/* Copyright Endcord */\nexport const RELEASES: Release[] = [{version:"4.1.1",summary:"Endcord GitHub releases"}];');
 assert.match(s,/version: "8.8.12"/);assert(!s.includes('4.1.1'));assert(!s.includes('GitHub releases'));assert.match(s,/Copyright Endcord/);syntax(s);
 const modal=patchReleaseModal(`function open(release = RELEASES.find(({ version }) => compareVersions(version, VERSION) <= 0)){return <Modal title={t("What's new in Endcord {version}", { version: release.version })}/>;}`);
 assert.match(modal,/release = RELEASES\[0\]/);assert.match(modal,/new in NexusCord/);syntax(modal);
});
test('automatic Discord-wide theme CSS is removed, not merely switched off',()=>{
 const css=readFileSync(new URL('../ui/NexusDashboard.css',import.meta.url),'utf8');
 assert(!css.includes('data-nexus-minimal'));for(const name of ['peopleColumn_','nowPlayingColumn_','membersWrap_','sidebarList_','privateChannels_','chatContent_','channelTextArea_','guilds_'])assert(!css.includes(name),name);
 const dash=readFileSync(new URL('../ui/NexusDashboard.tsx',import.meta.url),'utf8');assert(!dash.includes('nexus-minimal-ui'));assert(!dash.includes('Minimal UI:'));
});

import vm from 'node:vm';
test('actual patched translation removes exact promotional phrase and keeps source credits',()=>{const s=patchTranslations('export function t(key:string){let res=key;return res;}function desc(lang:string,pluginName:string,fallbackDescription:string){if (lang === "en") return fallbackDescription;return getPluginDescDict(lang)[pluginName] ?? getDict(lang)[fallbackDescription] ?? fallbackDescription;}');const m={exports:{}};vm.runInNewContext(ts.transpileModule(s,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module:m,exports:m.exports});assert.equal(m.exports.t('Support Endcord on GitHub'),'');assert.equal(m.exports.t('NexusCord is free and open source. Support Endcord on GitHub'),'NexusCord is free and open source.');assert.equal(m.exports.t('Endcord copyright and license'),'Endcord copyright and license');assert.equal(m.exports.t('Endcord Settings'),'NexusCord Settings');});
