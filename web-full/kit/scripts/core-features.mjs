// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs';
import path from 'node:path';
function replaceOnce(s, before, after, label) {
    if (s.includes(after)) return s;
    if (s.split(before).length !== 2) throw Error('Core integration changed: ' + label);
    return s.replace(before, after);
}
export function patchOwnerProfile(s) {
    s = replaceOnce(s, 'return <EndcordOnly><ProfileSections {...props} /></EndcordOnly>;', 'return <EndcordOnly><NexusOwnerSection userId={props.userId} /><ProfileSections {...props} /></EndcordOnly>;', 'profile section renderer');
    if (!s.includes('import { NexusOwnerSection }')) s = 'import { NexusOwnerSection } from "@components/NexusOwnerSection";\n' + s;
    return s;
}
export function requireProfileSections(s) {
    if (/\brequired\s*:\s*true\b/.test(s)) return s;
    if (/\brequired\s*:\s*false\b/.test(s)) throw Error('Unexpected profile API required setting');
    return replaceOnce(s, 'name: "ProfileSectionsAPI",', 'name: "ProfileSectionsAPI",\n    required: true,', 'profile section API');
}
export function patchCollectionOwner(s) {
    const before = 'return <ProfileCollections props={props} />;';
    const after = 'return <><ErrorBoundary noop><NexusOwnerPopout profile={props} /></ErrorBoundary><ProfileCollections props={props} /></>;';
    s = replaceOnce(s, before, after, 'compact profile collection renderer');
    if (!s.includes('import { NexusOwnerPopout }')) s = 'import { NexusOwnerPopout } from "@components/NexusOwnerSection";\n' + s;
    return s;
}
export function patchCollectionApi(s) {
    const tag = `find: '"UserProfileAccountPopout"',`;
    const at = s.indexOf(tag);
    if (at < 0) throw Error('Core integration changed: account popout');
    const before = 'Endcord.Api.ProfileCollections.renderProfileCollections(arguments[0])';
    const after = 'Endcord.Api.ProfileCollections.renderProfileCollections({...arguments[0],nexusAccountPopout:true})';
    const tail = s.slice(at);
    s = s.slice(0, at) + replaceOnce(tail, before, after, 'account popout context');
    if (!/\brequired\s*:\s*true\b/.test(s)) s = replaceOnce(s, 'name: "ProfileCollectionsAPI",', 'name: "ProfileCollectionsAPI",\n    required: true,', 'profile collection API');
    return s;
}
export function patchPluginTeam(s) {
    if(s.includes('<NexusTeam />')) return s;
    const anchor = '<div className={"vc-settings-modal-content"}>';
    return 'import { NexusTeam } from "@components/NexusTeam";\n' + replaceOnce(s, anchor, anchor + '\n<ErrorBoundary noop><NexusTeam /></ErrorBoundary>', 'plugin team credits');
}
export function patchGeneralTeam(s) {
    if(s.includes('<NexusTeam />')) return s;
    return 'import { NexusTeam } from "@components/NexusTeam";\nimport NexusTeamBoundary from "@components/ErrorBoundary";\n' + replaceOnce(s, '<Cards />', '<Cards />\n<NexusTeamBoundary noop><NexusTeam /></NexusTeamBoundary>', 'general team credits');
}
export function patchNavigationImport(s) {
    const statement = 'import "@components/NexusNavigation.css";';
    return s.includes(statement) ? s : statement + '\n' + s;
}
export function installCoreFeatures(src, root) {
    const edit = (rel, fn) => { const file = path.join(src, rel); const before = fs.readFileSync(file,'utf8'); const after = fn(before); if (before !== after) fs.writeFileSync(file,after); };
    edit('src/api/ProfileSections.tsx', patchOwnerProfile);
    edit('src/plugins/_api/profileSections.ts', requireProfileSections);
    edit('src/api/ProfileCollections.tsx', patchCollectionOwner);
    edit('src/plugins/_api/profileCollections.ts', patchCollectionApi);
    edit('src/components/settings/tabs/plugins/PluginModal.tsx', patchPluginTeam);
    edit('src/components/settings/tabs/endcord/index.tsx', patchGeneralTeam);
    edit('src/plugins/_core/settings.tsx', patchNavigationImport);
    for (const name of ['NexusOwnerSection.tsx','NexusOwnerIdentity.ts','NexusTeam.tsx','NexusNavigation.css']) fs.copyFileSync(path.join(root,'ui',name),path.join(src,'src/components',name));
}
