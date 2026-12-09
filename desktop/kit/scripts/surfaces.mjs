// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs';
import path from 'node:path';
// Presentation only: retain registry keys, translation lookup keys, attribution and service URLs.
// Remove the promotional link label, without changing attribution elsewhere.
export function cleanNoticeText(text){return text.replace(/\s*Support Endcord on GitHub[.!]?/gi, "").trimEnd();}
export const displayExpression = '(s: string) => s.replace(/endcord/gi, "NexusCord").replace(/PandaVisits/g, "FoxVisits")';
export function patchTranslations(s){
 const fn=`\nexport const nexusLabel = (${displayExpression});\nconst nexusNoticeText = (s: string) => s.replace(/\\s*Support Endcord on GitHub[.!]?/gi, "").trimEnd();\n`;
 if(s.includes('export const nexusLabel'))return s;
 if(!s.includes('return res;')||!s.includes('if (lang === "en") return fallbackDescription;'))throw Error('Translation API changed');
 return s.replace('return res;', 'return /support endcord on github/i.test(key) ? nexusNoticeText(res) : /https?:|copyright|license|contributor|donat|support endcord|github/i.test(key) ? res : nexusLabel(res);').replace('if (lang === "en") return fallbackDescription;', 'if (lang === "en") return nexusLabel(fallbackDescription);').replace('return getPluginDescDict(lang)[pluginName] ?? getDict(lang)[fallbackDescription] ?? fallbackDescription;', 'return nexusLabel(getPluginDescDict(lang)[pluginName] ?? getDict(lang)[fallbackDescription] ?? fallbackDescription);')+fn;
}
export function patchCard(s){return s.replace('name={plugin.name}',`name={(${displayExpression})(plugin.name)}`);}
export function patchSearch(s){return s.replace('plugin.name.toLowerCase().includes(search)',`(${displayExpression})(plugin.name).toLowerCase().includes(search)`).replace('plugin.description.toLowerCase().includes(search)',`(${displayExpression})(plugin.description).toLowerCase().includes(search)`).replace(/\{!isFiltering && drawn >= plugins\.length && <EndOfListPanda\s*\/\s*>\}/g,'');}
export function patchIcons(s){
 // Replace the shared graphical logo and wordmark, not the imports that reference them.
 s=s.replace(/return <PixelArt className=\{className\} rows=\{LOGO_ROWS\}[^\n]*?\/>;/, 'return <svg className={className} width={width} height={width} viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19V5l14 14V5" stroke="#9ee2d7" strokeWidth="3" fill="none" strokeLinecap="round"/></svg>;');
 s=s.replace(/return <PixelArt className=\{className\} rows=\{asleep \? SLEEPING_PANDA_ROWS : PANDA_ROWS\}[^\n]*?\/>;/, 'return <svg className={className} width={width} height={width} viewBox="0 0 32 32" aria-hidden="true"><path d="M3 5l9 6 4-4 4 4 9-6-2 15-11 10L5 20z" fill="#e99353"/><path d="M5 20l11 10 11-10-11 4z" fill="#fff1d9"/><path d="M9 15h3m8 0h3" stroke="#252525" strokeWidth="2" strokeLinecap="round"/><circle cx="16" cy="23" r="2" fill="#252525"/></svg>;');
 return s.replace(/<span className=\{classes\(className, "ec-icon-smooth", "ec-wordmark"\)\}>Endcord<\/span>\s*<PixelArt[^\n]*?\/>/, '<span className={classes(className, "ec-wordmark")}>NexusCord</span>');
}
// Remove only the promotional card; keep contributor recognition and source-code access.
export function patchGeneralSettings(s){
 const card=/^[ \t]*<SpecialCard\s*\r?\n[ \t]*accent="honey"\s*\r?\n[ \t]*title=(?:\{t\("Support Endcord"\)\}|"Upstream credits")[\s\S]*?^[ \t]*\/>[ \t]*\r?\n/m;
 if(card.test(s))s=s.replace(card,'');
 else if(/title=(?:\{t\("Support Endcord"\)\}|"Upstream credits")/.test(s))throw Error('Support card layout changed; cannot safely remove it.');
 return s.replace('v{VERSION} �','v8.8.12 �').replace('text={t("View Source Code")}','text="NexusCord on GitHub"').replace(/openExternal\(REPO_URL\)/g,'openExternal('+JSON.stringify(projectRepo)+')').replace('IS_WINDOWS, REPO_URL','IS_WINDOWS');
}
// Keep the existing Theme Studio design model and callbacks; replace presentation only.
export function patchStudio(s){
 const section='<section className={Margins.bottom20}>';
 s=s.replaceAll(section,'<section className="nexus-studio-section">');
 const slider=(key,label,max,step,format)=>`<label className="nexus-studio-range"><span><strong>{t("${label}")}</strong><output>{${format}}</output></span><input className="nexus-range-input" type="range" min={0} max={${max}} step={${step}} value={design.${key}} onChange={event => change({ ...design, ${key}: Number(event.currentTarget.value) })} /></label>`;
 for(const [key,label,max,step,format] of [['radius','Corners',2,0.01,'`${Math.round(design.radius * 100)}%`'],['glass','Glass menus',24,1,'`${Math.round(design.glass)} px`']]){
   const target=new RegExp('<div className=\\{cl\\("label"\\)\\}>\\{t\\("'+label+'"\\)\\}\\s*</div>\\s*<Slider\\b[^]*?initialValue=\\{design\\.'+key+'\\}[^]*?/>');
   if(!target.test(s))throw Error('Theme Studio slider changed: '+key);
   s=s.replace(target,()=>slider(key,label,max,step,format));
 }
 return s.replace('showToast, Slider, TextInput','showToast, TextInput').replace('"endcord-studio.theme.css"','"nexuscord-studio.theme.css"');
}
// Replace upstream announcements, not source attribution or real upstream version constants.
export function patchReleaseNotes(s){
 const anchor='export const RELEASES: Release[] = [';
 const at=s.indexOf(anchor);
 if(at<0)throw Error('Release notes source changed');
 return s.slice(0,at)+`export const RELEASES: Release[] = [
  { version: "8.8.12", summary: "Signed NexusCord update channel.", highlights: [
    { Icon: SlidersIcon, title: "NexusCord Updates", description: "Check for publisher-signed Windows releases from Performance Center. Existing settings stay in place." },
    { Icon: SlidersIcon, title: "Faster navigation", description: "Core navigation styles shorten visual transitions. No plugin to enable, no extra message requests." },
    { Icon: SparkleIcon, title: "Owner recognition", description: "A built-in ID-checked profile section identifies the three project owners, independent of custom badges." },
    { Icon: SlidersIcon, title: "Shared custom badges", description: "Choose PNG, GIF or WebP files in NexusSharedBadges settings. Shared visibility still requires a published registry." },
    { Icon: AppsIcon, title: "Registry controls", description: "Check registry status and refresh shared badges from the file picker. Local badges stay private." },
    { Icon: SparkleIcon, title: "No forced Discord theme", description: "NexusCord no longer applies a default makeover to Discord. Theme Studio and custom CSS control your chosen appearance." },
    { Icon: AppsIcon, title: "Community controlled", description: "No paid subscription. Registry administrators approve badge artwork; users share the same registry address." },
    { Icon: EndcordMark, title: "Faster repeat installation", description: "Reuse verified build output when the source, toolchain and patch kit have not changed." }
  ] }
];
`;
}
export function patchReleaseModal(s){
 const before='release = RELEASES.find(({ version }) => compareVersions(version, VERSION) <= 0)';
 if(!s.includes(before))throw Error('Release modal selection changed');
 return s.replace(before,'release = RELEASES[0]').replace('title={t("What\'s new in Endcord {version}", { version: release.version })}', 'title={`What\'s new in NexusCord ${release.version}`}').replace('t("Endcord updated to {version}", { version: release.version })','`NexusCord updated to ${release.version}`').replace('if (lastSeen !== VERSION) await DataStore.set(LAST_SEEN_KEY, VERSION);','const current = RELEASES[0]?.version;\n    if (!current) return;\n    if (lastSeen !== current) await DataStore.set(LAST_SEEN_KEY, current);').replace('pickUnseenRelease(RELEASES, VERSION, lastSeen, justUpdated)','pickUnseenRelease(RELEASES, current, lastSeen, justUpdated)').replace('compareVersions, pickUnseenRelease','pickUnseenRelease');
}

export const projectRepo = "https://github.com/zMezo/NexusCord-Mobile";
export const communityInvite = "https://discord.gg/catunion";

export function patchSupportLinks(source) {
 const oldInvite = 'const ENDCORD_INVITE_CODE = "endcord";';
 const oldOpen = "openInviteModal(ENDCORD_INVITE_CODE, ENDCORD_GUILD_ID)";
 if (!source.includes(oldInvite) || !source.includes(oldOpen)) {
  throw new Error("Upstream support invite changed");
 }
 return source
  .replace(oldInvite, 'const NEXUS_INVITE_CODE = "' + communityInvite.split("/").pop() + '";')
  .replace(oldOpen, "openInviteModal(NEXUS_INVITE_CODE)")
  .replace(/^[ \t]*if \(GuildStore\.getGuild\(ENDCORD_GUILD_ID\)\) return;\r?\n/m, "")
  .replace("Forms, GuildStore, Parser", "Forms, Parser")
  .replace(/^[ \t]*promptStar\(\);\r?\n/m, "")
  .replace(/\/\/ Asks for a GitHub star[\s\S]*?(?=function RunSnippetModal)/, "")
  .replace(/^import \{ popNotice, showNotice \} from "@api\/Notices";\r?\n/m, "")
  .replace(/^[ \t]*const STAR_PROMPT_DELAY.*\r?\n/m, "")
  .replace("ENDCORD_GUILD_ID, REPO_URL, SUPPORT_CHANNEL_ID", "ENDCORD_GUILD_ID, SUPPORT_CHANNEL_ID")
  .replace("join the Endcord server", "join the NexusCord community")
  .replace("open the Endcord server invite", "open the NexusCord community invite")
  .replaceAll("endcord-debug", "nexuscord-debug")
  .replaceAll("endcord-plugins", "nexuscord-plugins")
  .replaceAll("Endcord Desktop", "NexusCord Desktop")
  .replace("Endcord DevBuild", "NexusCord DevBuild")
  .replace(/(\n\s*)Endcord:/, "$1NexusCord:")
  .replace(/https:\/\/github\.com\/Endcord\/Endcord\/commit\/\$\{gitHash\}/g, projectRepo)
  .replace('t("Please do not private message Endcord plugin developers for support!")', '"Please use the NexusCord community for support."')
  .replace('t("Instead, use the Endcord support channel:")', '"NexusCord community:"')
  .replace(/Parser\.parse\(.https:\/\/discord\.com\/channels\/[^)]+\)/, 'Parser.parse(' + JSON.stringify(communityInvite) + ')')
  .replace(/^[ \t]*\{!ChannelStore\.getChannel\(SUPPORT_CHANNEL_ID\).*\r?\n/m, "")
  .replace("Button, ChannelStore, ConfirmModal", "Button, ConfirmModal");
}

export function patchSurfaces(src){
 const report=[];
 function apply(rel,fn,required=false){const f=path.join(src,rel);if(!fs.existsSync(f)){if(required)throw Error('Missing interface source: '+rel);report.push('not found: '+rel);return;}const old=fs.readFileSync(f,'utf8'),next=fn(old);if(next!==old){fs.writeFileSync(f,next);report.push('patched: '+rel);}else if(required)throw Error('Interface changed: '+rel);else report.push('no matching presentation: '+rel);}
 apply('src/plugins/_core/supportHelper.tsx',patchSupportLinks,true);
 fs.copyFileSync(new URL("../ui/NexusPluginPreview.tsx",import.meta.url),path.join(src,"src/components/settings/tabs/plugins/NexusPluginPreview.tsx"));
 apply('src/components/settings/tabs/plugins/PluginPreview.tsx',s=>s
  .replace('<figure className={cl("preview")}>','<figure className={cl("preview")} style={{ position: "relative" }}>')
  .replace('        </figure>','            <span aria-label="NexusCord" style={{ position: "absolute", top: 0, right: 0, background: "#182535", color: "#9ee2d7", minWidth: "23%", textAlign: "right", padding: "4px 12px", borderBottomLeftRadius: 6, fontWeight: 700, zIndex: 1 }}>NC · NexusCord</span>\n        </figure>'),true);
 apply('src/components/settings/tabs/plugins/PluginModal.tsx',s=>s
  .replace('import { PluginPreview }','import { NexusPluginPreview, hasNexusPreview } from "./NexusPluginPreview";\nimport { PluginPreview }')
  .replace('<div className={cl("header")}>','<div className={cl("header")}><span aria-label="NexusCord" style={{ color: "#9ee2d7", fontWeight: 700 }}>NC</span>')
  .replace('{!pluginMeta.userPlugin && (\n                    <ErrorBoundary noop>\n                        <PluginPreview', '{hasNexusPreview(plugin.name) ? <NexusPluginPreview key={plugin.name} name={plugin.name} /> : !pluginMeta.userPlugin && (\n                    <ErrorBoundary noop>\n                        <PluginPreview'),true);

 apply('src/components/settings/tabs/plugins/PluginModal.tsx',s=>s
  .replace(/\{!pluginMeta\.userPlugin && \([\s\S]*?vc-settings-modal-links[\s\S]*?<\/div>\s*\)\}/,'')
  .replace(/^import \{ GithubButton \} from "[^"]+";\r?\n/m,'')
  .replace('Devs, REPO_URL','Devs'));
 apply('src/utils/constants.ts',s=>s.replace('https://github.com/Endcord/Endcord',projectRepo),true);
 apply('src/plugins/newPluginsManager/NewPluginsModal.tsx',s=>s.replace(/ <Link[^\n]*Support Endcord on GitHub[^\n]*<\/Link>/,'').replace(/^import \{ Link \} from "[^"]+";\r?\n/m, line => (s.match(/<Link\b/g)?.length === 1 ? '' : line)));
 apply('src/plugins/endcordToolbox/menu.tsx',s=>s.replace('https://github.com/Endcord/Endcord/releases',projectRepo+'/releases'));
 apply('src/components/settings/DonateButton.tsx',s=>s.replace('https://github.com/Endcord/Endcord',projectRepo));
 apply('src/components/settings/tabs/sync/CloudTab.tsx',s=>s.replace(/\{t\(", and the"\)\}\{" "\}<Link href="https:\/\/github\.com\/Endcord\/Endcord">[^\n]*?<\/Link>\{" "\}\{t\("is AGPL 3\.0 licensed so you can host it yourself\."\)\}/, '.'));
 apply('src/main/monacoWin.html',s=>s.replace('<title>Endcord QuickCSS Editor</title>','<title>NexusCord QuickCSS Editor</title>'),true);
 apply('browser/monacoWin.html',s=>s.replace('<title>Endcord QuickCSS Editor</title>','<title>NexusCord QuickCSS Editor</title>'),true);
 apply('src/main/ipcMain.ts',s=>s.replace('Endcord QuickCSS Editor','NexusCord QuickCSS Editor'),true);
 apply('browser/EndcordNativeStub.ts',s=>s.replace('https://github.com/Endcord/Endcord',projectRepo),true);
 apply('src/main/utils/extensions.ts',s=>s.replace(' ~ Endcord (https://github.com/Endcord/Endcord)',' ~ NexusCord ('+projectRepo+')'));
 apply('src/components/shortcuts/index.tsx',s=>s.replace('title: "Endcord",','title: "NexusCord",'));
 apply('src/plugins/keyboardNavigation/commands.tsx',s=>s.replace('label: "Open Endcord tab"','label: "Open NexusCord tab"').replaceAll('registrar: "Endcord"','registrar: "NexusCord"'));
 apply('src/main/updater/http.ts',s=>s.replace('https://github.com/Endcord/Endcord',projectRepo));
 apply('src/utils/i18n/index.ts',patchTranslations,true);
 apply('src/components/EndcordIcons.tsx',patchIcons,true);
 apply('src/components/settings/tabs/plugins/PluginCard.tsx',patchCard,true);
 apply('src/components/settings/tabs/plugins/index.tsx',patchSearch,true);
 apply('src/components/settings/tabs/plugins/PluginModal.tsx',s=>s.replace(/>\{plugin\.name\}</g,`>{(${displayExpression})(plugin.name)}<`).replace(/title=\{plugin\.name\}/g,`title={(${displayExpression})(plugin.name)}`));
 apply('src/components/settings/tabs/diagnostics/index.tsx',s=>s.replace(/>\{row\.name\}</g,`>{(${displayExpression})(row.name)}<`).replace(/>\{name\}</g,`>{(${displayExpression})(name)}<`));
 apply('src/plugins/endcordToolbox/index.tsx',s=>s.replace('tooltip={isShown ? null : "Endcord"}', 'tooltip={isShown ? null : "NexusCord"}'),true);
 apply('src/plugins/endcordToolbox/ControlCenter.tsx',s=>s.replace('>{VERSION}</button>','>8.8.12</button>'));
 apply('src/components/settings/tabs/endcord/index.tsx',patchGeneralSettings,true);
 apply('src/plugins/themeStudio/StudioTab.tsx',patchStudio,true);
 apply('src/components/whatsNew/releases.ts',patchReleaseNotes,true);
 apply('src/components/whatsNew/index.tsx',patchReleaseModal,true);
 apply('src/plugins/themeStudio/design.ts',s=>s.replace('name: "Endcord", design: { accent: "#3d74e0", background: "#10182a", radius: 1, glass: 10, font: "geometric" }','name: "NexusCord", design: { accent: "#287f76", background: "#191c20", radius: 0.85, glass: 0, flat: true, font: "system" }'),true);
 // Suppress the end-of-list popup at its source, including calls from other lists.
 apply('src/components/delight/index.tsx',s=>s.replace(/peek\(t\("you made it to the end! ??"\)\);/g,'/* NexusCord: no end-of-list popup */'));
 // Recolor the shared pixel-art mascot into a fox; internal exported names stay stable.
 apply('src/components/settings/SpecialCard.tsx',s=>s.replace(/export const PANDA_ROWS = \[[\s\S]*?\];/,`export const PANDA_ROWS = ${JSON.stringify(['.kk...........kk.','.kKk.........kKk.','.kWWk.......kWWk.','.kWWWkkkkkkkWWWk.','.kWWWWWWWWWWWWWk.','kWWWWWWWWWWWWWWWk','kWWKWWWWWWWWWKWWk','kWWKWWWWWWWWWKWWk','kWWWWWWWWWWWWWWWk','.kWWPPWWWWWPPWWk.','..kPPPPP PPPPPk..'.replace(' ','P'),'...kPPPPKPPPPk...','....kPPKKKPPk....','.....kkPPPkk.....','.......kkk.......','.................'])};`).replace(/export const PANDA_PALETTE = \{[^\n]*\};/,'export const PANDA_PALETTE = { K: "#282828", k: "#9C532C", W: "#E99353", w: "#BB713F", E: "#FFF1D9", P: "#FFF1D9" };').replace(/export const SLEEPING_PANDA_ROWS = [^\n]*;/,'export const SLEEPING_PANDA_ROWS = PANDA_ROWS;'));
 return report;
}
