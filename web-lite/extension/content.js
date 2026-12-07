/* SPDX-License-Identifier: GPL-3.0-or-later */
(() => {
 const root = document.documentElement;
 function apply(value){const p=NexusPrefs.normalize(value);const el=document.documentElement;if(!el)return;el.dataset.nexusWebCompact=String(p.compact);el.dataset.nexusWebMotion=String(p.lowMotion);}
 let revision=0;
 chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&Object.hasOwn(changes,NexusPrefs.key)){revision++;apply(changes[NexusPrefs.key].newValue);}});
 const start=revision;
 chrome.storage.local.get(NexusPrefs.key).then(data=>{if(revision===start)apply(data[NexusPrefs.key]);}).catch(()=>{});
})();
