import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { patchSettingsRegistration } from '../scripts/brand.mjs';
const require=createRequire(import.meta.url);
const ts=require(process.env.TYPESCRIPT_PATH || 'typescript');
const source=fs.readFileSync(new URL('../ui/NexusDashboard.tsx',import.meta.url),'utf8');
function compile(s){const result=ts.transpileModule(s,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true},reportDiagnostics:true});assert.deepEqual(result.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error),[]);return result.outputText;}
test('dashboard can import before Discord React resolves',()=>{
 const notReady=new Proxy({}, {get(){throw Error('Discord React is not ready');}});
 const m={exports:{}};
 vm.runInNewContext(compile(source),{module:m,exports:m.exports,require:n=>{
 if(n==='./settings/tabs/plugins/NexusPluginPreview')return {hasNexusPreview:()=>false,NexusPluginPreview:()=>null};if(n==='./NexusUpdatePanel')return {NexusUpdatePanel:()=>null};if(n==='./NexusTeam')return {NexusTeam:()=>null};
 if(n==='@webpack/common')return {React:notReady};
 if(n==='@components/ErrorBoundary')return {__esModule:true,default:()=>null};
 if(n==='@api/DataStore'||n==='@api/PluginProfiles'||n==='@api/Settings'||n==='~plugins'||n.endsWith('.css'))return {};
 throw Error(n);
 }});
 assert.equal(typeof m.exports.NexusDashboard,'function');assert.equal(typeof m.exports.NexusLogo,'function');
});
test('main entry uses upstream component, optional dashboard separate, plugin patch literals unchanged',()=>{
 const fixture=`const layout = [
            buildEntry({
                key: "endcord_main",
                title: "Endcord",
                panelTitle: "Endcord Settings",
                Component: EndcordTab,
                Icon: EndcordLogoIcon
            }),
            buildEntry({
                key: "endcord_plugins",
                title: "Plugins",
                Component: PluginsTab,
                Icon: PluginsTabIcon
            })];
const section = { useTitle: () => t("Endcord Settings") };
const internal={name:"Endcord",find:"Endcord",replacement:"Endcord"};`;
 const s=patchSettingsRegistration(fixture);
 assert.match(s,/key: "endcord_main",\s*title: "NexusCord",\s*panelTitle: "NexusCord Settings",\s*Component: EndcordTab/);
 assert.match(s,/key: "nexus_performance", title: "Performance Center", Component: NexusDashboard/);
 assert.ok(s.includes('const internal={name:"Endcord",find:"Endcord",replacement:"Endcord"}'));
 assert.match(s,/key: "endcord_plugins"/);compile(s);assert.equal(patchSettingsRegistration(s),s);
});

test('dashboard opens without localStorage or native API in renderer',()=>{
 const m={exports:{}};
 const React={createElement:(type,props,...children)=>({type,props,children}),useState:init=>[typeof init==='function'?init():init,()=>{}],useRef:x=>({current:x}),useMemo:fn=>fn(),useEffect:()=>{}};
 const doc={documentElement:{dataset:{nexusMinimal:"1"}}};
 const ctx={module:m,exports:m.exports,document:doc,require:n=>{
 if(n==='./settings/tabs/plugins/NexusPluginPreview')return {hasNexusPreview:()=>false,NexusPluginPreview:()=>null};if(n==='./NexusUpdatePanel')return {NexusUpdatePanel:()=>null};if(n==='./NexusTeam')return {NexusTeam:()=>null};
 if(n==='@webpack/common')return {React};
 if(n==='@components/ErrorBoundary')return {__esModule:true,default:()=>null};
 if(n==='@api/DataStore')return {get:()=>Promise.reject(Error('storage unavailable')),set:()=>Promise.reject(Error('storage unavailable'))};
 if(n==='@api/Settings')return {Settings:{plugins:{}}};
 if(n==='~plugins')return {__esModule:true,default:{HideEndcord:{}}};
 if(n==='@api/PluginProfiles'||n.endsWith('.css'))return {};
 throw Error(n);
 }};
 vm.runInNewContext(compile(source),ctx);
 const outer=m.exports.NexusDashboard();const inner=outer.children[0];
 const rendered=inner.type();assert.equal(rendered.props.className,'nexus-dashboard');assert.equal(doc.documentElement.dataset.nexusMinimal,undefined);
 assert.equal(m.exports.nexusDisplayName('HideEndcord'),'HideNexusCord');
});

test('Patch Helper is removed from settings navigation, other tabs remain',()=>{
 const input=`const entries=[
            buildEntry({
                key: "endcord_main",
                title: "Endcord",
                panelTitle: "Endcord Settings",
                Component: EndcordTab,
                Icon: EndcordLogoIcon
            }),
            buildEntry({
                key: "endcord_plugins",
                title: "Plugins",
                Component: PluginsTab,
                Icon: PluginsTabIcon
            }),
            !IS_STANDALONE && PatchHelperTab && buildEntry({
                key: "endcord_patch_helper",
                title: "Patch Helper",
                Component: PatchHelperTab,
                Icon: PatchHelperTabIcon
            }),
            ...this.customEntries.map(buildEntry),
 ];const section = { useTitle: () => t("Endcord Settings") };`;
 const out=patchSettingsRegistration(input);assert(!out.includes('endcord_patch_helper'));assert(out.includes('endcord_plugins'));assert(out.includes('customEntries.map'));compile(out);
});

 test('frame measurement safely handles missing animation APIs',()=>{
 const m={exports:{}},updates=[];
 const React={createElement:(type,props,...children)=>({type,props,children}),useState:init=>[typeof init==='function'?init():init,x=>updates.push(x)],useRef:x=>({current:x}),useMemo:fn=>fn(),useEffect:()=>{}};
 vm.runInNewContext(compile(source),{module:m,exports:m.exports,document:{documentElement:{dataset:{}}},require:n=>{if(n==='./settings/tabs/plugins/NexusPluginPreview')return {hasNexusPreview:()=>false,NexusPluginPreview:()=>null};if(n==='./NexusUpdatePanel')return {NexusUpdatePanel:()=>null};if(n==='./NexusTeam')return {NexusTeam:()=>null};
 if(n==='@webpack/common')return {React};if(n==='@components/ErrorBoundary')return {__esModule:true,default:()=>null};if(n==='@api/DataStore')return {get:async()=>undefined,set:async()=>{}};if(n==='@api/Settings')return {Settings:{plugins:{}}};if(n==='~plugins')return {__esModule:true,default:{}};return {};}});
 const view=m.exports.NexusDashboard().children[0].type();
 function find(n){if(!n||typeof n!=='object')return;if(Array.isArray(n)){for(const c of n){const b=find(c);if(b)return b;}return;}if(n.type==='button'&&n.children.includes('Measure frames'))return n;return find(n.children);}
 const button=find(view);assert(button);assert.doesNotThrow(()=>button.props.onClick());assert(updates.includes('Frame sampling is unavailable in this renderer.'));
 });
