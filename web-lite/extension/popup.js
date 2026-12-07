/* SPDX-License-Identifier: GPL-3.0-or-later */
const $=id=>document.getElementById(id);
const status=message=>{$('status').textContent=message;};
let current={...NexusPrefs.defaults};
let saving=Promise.resolve();
const keys=['compact','lowMotion'];
for(const key of keys)$(key).disabled=true;
chrome.storage.local.get(NexusPrefs.key).then(data=>{current=NexusPrefs.normalize(data[NexusPrefs.key]);for(const key of keys){$(key).checked=current[key];$(key).disabled=false;}}).catch(()=>status('Storage unavailable.'));
for(const key of keys)$(key).addEventListener('change',()=>{current[key]=$(key).checked;const next={...current};saving=saving.catch(()=>{}).then(()=>chrome.storage.local.set({[NexusPrefs.key]:next})).then(()=>status('Saved. Open Discord tabs update automatically.')).catch(()=>status('Could not save settings.'));});
$('clean').addEventListener('click',()=>{try{$('link').value=NexusPrefs.scrub($('link').value);$('link').select();status('Cleaned link selected. Press Ctrl+C to copy.');}catch{status('Enter a valid HTTP or HTTPS URL.');}});
$('draft').addEventListener('input',()=>{const n=NexusPrefs.counts($('draft').value);$('counts').textContent=`${n.words} words · ${n.characters} characters · ${n.units} UTF-16 units`;});
