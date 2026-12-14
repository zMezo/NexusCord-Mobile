// SPDX-License-Identifier: GPL-3.0-or-later
if (location.origin !== 'https://discord.com') return;
const root = document.documentElement;
root.dataset.nexusWebCompact = String(compact);
root.dataset.nexusWebMotion = String(motion);
root.dataset.nexusPhone = String(!wide);
function ensure(tag, id) {
  let node = document.getElementById(id);
  if (!node) {
    node = document.createElement(tag);
    node.id = id;
    document.head.append(node);
  }
  return node;
}
const viewport = document.querySelector('meta[name=viewport]') || ensure('meta','nc-viewport');
viewport.name = 'viewport';
viewport.content = wide ? 'width=1080' : 'width=device-width, initial-scale=1';
ensure('style','nc-style').textContent = css + `
@media (max-width: 760px) {
  html[data-nexus-phone=true] :is(body,#app-mount,[class^="appMount_"],[class^="app_"],[class^="base_"]) { min-width:0!important }
  html[data-nexus-phone=true] [class^="content_"]:has(> [class^="sidebar_"]):has(> [class^="chat_"]) {
    display:flex!important; overflow-x:auto!important; scroll-snap-type:x mandatory;
  }
  html[data-nexus-phone=true] [class^="content_"]:has(> [class^="sidebar_"]) > :is([class^="sidebar_"],[class^="chat_"]) {
    flex:0 0 100%!important; min-width:0!important; scroll-snap-align:start;
  }
  html[data-nexus-phone=true] [class^="membersWrap_"] {display:none!important}
}`;
