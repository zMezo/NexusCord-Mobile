// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs';
import path from 'node:path';
import { patchSurfaces } from './surfaces.mjs';
import { installCoreFeatures } from './core-features.mjs';
const read = p => fs.readFileSync(p, 'utf8');
function edit(p, fn) { const old = read(p), next = fn(old); if (old !== next) fs.writeFileSync(p, next); }
function replaceRequired(s, a, b) { if (s.includes(a)) return s.replace(a, b); if (s.includes(b)) return s; throw Error('Upstream changed; cannot apply Nexus branding: ' + a); }
function walkFiles(dir, exts = ['.ts', '.tsx']) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!e.isFile()) continue;
    const p = path.join(e.parentPath ?? e.path, e.name);
    if (exts.some(x => p.endsWith(x))) out.push(p);
  }
  return out;
}
// Do not rename internal identifiers, plugin names, URLs, patch matchers or translation keys.
export function renameVisibleBranding(srcDir) {
  const skip = /license|credits|copyright|contributor|supporter|github|community|website|donat|support endcord/i;
  for (const file of walkFiles(srcDir)) edit(file, s => s.replace(/(?<![\w.])t\(("(?:[^"\\]|\\.)*\bEndcord\b(?:[^"\\]|\\.)*")\)(?!\.replace)/g, (m, literal) => skip.test(literal) ? m : `t(${literal}).replace(/\\bEndcord\\b/g, "NexusCord")`));
}
export function patchSettingsRegistration(s) {
  s = replaceRequired(s, 'title: "Endcord",', 'title: "NexusCord",');
  s = replaceRequired(s, 'panelTitle: "Endcord Settings",', 'panelTitle: "NexusCord Settings",');
  s = replaceRequired(s, 't("Endcord Settings")', '"NexusCord Settings"');
  if (!s.includes('import { NexusDashboard')) s = 'import { NexusDashboard, NexusLogo } from "@components/NexusDashboard";\n' + s;
  // Preserve the original, wrapped native main tab. The optional dashboard is separate.
  s = replaceRequired(s, 'Component: EndcordTab,\n                Icon: EndcordLogoIcon', 'Component: EndcordTab,\n                Icon: NexusLogo');
  const marker = '            buildEntry({\n                key: "endcord_plugins",';
  if (!s.includes('key: "nexus_performance"')) s = replaceRequired(s, marker, '            buildEntry({ key: "nexus_performance", title: "Performance Center", Component: NexusDashboard, Icon: NexusLogo }),\n' + marker);
  s = s.replace(/^[ \t]*!IS_STANDALONE && PatchHelperTab && buildEntry\(\{\s*key: "endcord_patch_helper",[\s\S]*?^[ \t]*\}\),[ \t]*\r?\n/m, "");
  return s.replace("`Endcord ${gitHash}${additionalInfo}`", "`NexusCord v8.8.13 (${gitHash})${additionalInfo}`");
}
// This kit builds the Windows Discord runtime even when CI runs on Linux.
// Upstream folds process.platform into the bundle, so target Windows explicitly.
export function patchWindowsBuildTarget(s) {
  return replaceRequired(s, 'defines["process.platform"] = JSON.stringify(process.platform);', 'defines["process.platform"] = JSON.stringify("win32");');
}
export function patchTrayMemory(s) {
  s = replaceRequired(s, 'const FIRST_TRIM_DELAY = 60_000;', 'const FIRST_TRIM_DELAY = 2 * 60_000;');
  s = s.replace('const REPEAT_TRIM_INTERVAL = 10 * 60_000;\n', '');
  s = replaceRequired(s, 'async function trim(win: BrowserWindow) {',
    'async function trim(win: BrowserWindow, level: "critical" | "moderate" = "critical") {');
  s = replaceRequired(s, '        await dbg.sendCommand("Memory.simulatePressureNotification", { level: "critical" });',
    '        await dbg.sendCommand("Memory.simulatePressureNotification", { level });');
  s = replaceRequired(s, '        await dbg.sendCommand("HeapProfiler.collectGarbage");',
    '        if (level === "critical") await dbg.sendCommand("HeapProfiler.collectGarbage");');
  return replaceRequired(s, [
    '            if (!isOutOfSight()) return;',
    '            await trimAndMeasure(win, { workingSets: true });',
    '            if (isOutOfSight()) schedule(REPEAT_TRIM_INTERVAL);'
  ].join('\n'), [
    '            if (!isOutOfSight() || win.webContents.debugger.isAttached()) return;',
    '            // Run once per hidden period without forcing GC or evicting working-set pages.',
    '            await trim(win, "moderate");'
  ].join('\n'));
}

export function patchGameFrameLimiter(s) {
  return replaceRequired(s,
    '        frameInterval = framesPerSecond ? 1000 / framesPerSecond : 0;',
    '        const interval = framesPerSecond ? 1000 / framesPerSecond : 0;\n        if (frameInterval === interval) return;\n        frameInterval = interval;');
}

export function patchGameMode(s) {
  if (s.includes("let wasActive = false;")) return s;
  s = replaceRequired(s,
    "// A game that was only tabbed out of for a moment shouldn't cost a cleanup\nconst TRIM_DELAY = 60_000;",
    'let wasActive = false;');
  s = s.replace('let trimTimer: ReturnType<typeof setTimeout> | undefined;\nlet trimmedThisGame = false;\n', '');
  const start = s.indexOf('    document.documentElement.toggleAttribute(ACTIVE_ATTRIBUTE, isActive);');
  const end = s.indexOf('\n}\n', start);
  if (start < 0 || end < 0) throw Error('Upstream Game Mode changed');
  s = s.slice(0, start) + `    if (isActive !== wasActive) {
        wasActive = isActive;
        document.documentElement.toggleAttribute(ACTIVE_ATTRIBUTE, isActive);
        pauseScriptAnimations(isActive);
    }
    setFrameRate(isActive ? settings.store.frameRate : 0);` + s.slice(end);
  return replaceRequired(s, '        clearTimeout(trimTimer);', '        wasActive = false;')
    .replace('caps how often Discord redraws, pauses its animations and gives cached memory back', 'caps how often Discord redraws and pauses its animations');
}

export function patchProductionSourceMaps(s) {
  s = replaceRequired(s, 'const sourcemap = watch ? "inline" : "external";', 'const sourcemap = watch ? "inline" : false;');
  return replaceRequired(s, 'const sourceMapFooter = s => watch ? "" : `//# sourceMappingURL=endcord://${s}.js.map`;', 'const sourceMapFooter = () => "";');
}

export function brand(src, root) {
  edit(path.join(src, 'scripts/build/build.mjs'), s => patchProductionSourceMaps(patchWindowsBuildTarget(s)));
  edit(path.join(src, 'src/main/memoryTrim.ts'), patchTrayMemory);
  edit(path.join(src, 'src/utils/frameLimiter.ts'), patchGameFrameLimiter);
  edit(path.join(src, 'src/plugins/gameMode.desktop/index.ts'), patchGameMode);
  const settingsCore = path.join(src, 'src/plugins/_core/settings.tsx');
  edit(settingsCore, patchSettingsRegistration);

  const patcher = path.join(src, 'src/main/patcher.ts');
  edit(patcher, s => {
    s = replaceRequired(s, 'process.env.DATA_DIR = join(app.getPath("userData"), "..", "Endcord");', 'process.env.DATA_DIR = DATA_DIR;').replaceAll('[Endcord]', '[NexusCord]');
    for (const feature of ['UseEcoQoSForBackgroundProcess', 'IntensiveWakeUpThrottling']) {
      const line = `disabledFeatures.add("${feature}");`;
      s = replaceRequired(s, line, `if (process.env.NEXUS_ECO_MODE !== "1") ${line}`);
    }
    return replaceRequired(s, "!settings.disableBackgroundMemoryTrim", "settings.nexusBackgroundMemoryTrim !== false");
  });

  edit(path.join(src, "src/main/index.ts"), s => replaceRequired(s,
    "!RendererSettings.store.disableBackgroundMemoryTrim", "RendererSettings.store.nexusBackgroundMemoryTrim !== false"));

  const ipc = path.join(src, 'src/main/ipcMain.ts');

  const settingsApi = path.join(src, 'src/api/Settings.ts');
  edit(settingsApi, s => replaceRequired(
    replaceRequired(s, "disableBackgroundMemoryTrim: boolean;", "nexusBackgroundMemoryTrim: boolean;"),
    "disableBackgroundMemoryTrim: false,", "nexusBackgroundMemoryTrim: true,")
    .replace('pandaVisits: true,', 'pandaVisits: false,')
    .replace('hideContributorBadge: false,', 'hideContributorBadge: true,')
    .replace('autoUpdate: true,', 'autoUpdate: false,')
    .replace('autoUpdateNotification: true,', 'autoUpdateNotification: false,')
    .replace('settings.welcomePending = true;', 'settings.welcomePending = false;'));

  installCoreFeatures(src, root);
  const trust=JSON.parse(read(path.join(root,'scripts/update-trust.json')));
  if(trust.repo!=="zMezo/NexusCord-Mobile"||typeof trust.publicKey!=="string"||trust.publicKey.length>300)throw Error("Invalid publisher trust configuration");
  for(const f of ['NexusUpdateMain.ts','NexusUpdateVerify.ts']) fs.copyFileSync(path.join(root,'ui',f),path.join(src,'src/main',f));
  fs.writeFileSync(path.join(src,'src/main/NexusUpdateTrust.ts'),'export const updateTrust = '+JSON.stringify(trust)+';\n');
  fs.copyFileSync(path.join(root,'ui/NexusUpdatePanel.tsx'),path.join(src,'src/components/NexusUpdatePanel.tsx'));
  edit(ipc,s=>'import "./NexusUpdateMain";\n'+s);
  edit(path.join(src,'src/preload.ts'),s=>patchUpdatePreload(s));
  edit(path.join(src, "src/components/settings/tabs/endcord/index.tsx"), s => replaceRequired(s,
    '{ key: "disableBackgroundMemoryTrim", title: t("Keep caches while Discord is minimized or in the tray"), description: t("By default Endcord frees cached memory a minute after the window is hidden"), restartRequired: true }',
    '{ key: "nexusBackgroundMemoryTrim", title: "Free cached memory in the tray", description: "Gives Chromium a chance to release cached memory after two minutes in the tray.", restartRequired: true }'));
  edit(path.join(src, "src/components/settings/tabs/diagnostics/index.tsx"), s => s.replace(
    ", pauses its animations and gives cached memory back.", " and pauses its animations."));
  const report = patchSurfaces(src);
  fs.writeFileSync(path.join(root, 'interface-patch-report.txt'), report.join('\n'));
  console.log('NexusCord interface patches applied.');
  // Core and optional plugin patch definitions are deliberately left untouched.
  fs.copyFileSync(path.join(root, 'ui/NexusDashboard.tsx'), path.join(src, 'src/components/NexusDashboard.tsx'));
}

export function patchUpdatePreload(s){
 const anchor='contextBridge.exposeInMainWorld("EndcordNative", EndcordNative);';
 const expose=anchor+'\n        contextBridge.exposeInMainWorld("NexusUpdates", { check: () => nexusUpdateIpc.invoke("nexus:update:check"), install: () => nexusUpdateIpc.invoke("nexus:update:install") });';
 return s.includes('"NexusUpdates"')?s:'import { ipcRenderer as nexusUpdateIpc } from "electron/renderer";\n'+replaceRequired(s,anchor,expose);
}
