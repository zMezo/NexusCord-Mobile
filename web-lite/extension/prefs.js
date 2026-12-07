/* SPDX-License-Identifier: GPL-3.0-or-later */
const NexusPrefs = Object.freeze({
 key: 'nexusWebPreferences',
 defaults: Object.freeze({compact:false, lowMotion:false}),
 normalize(value) { return {compact:value?.compact === true,lowMotion:value?.lowMotion === true}; },
 scrub(value) {const url = new URL(value.trim()); if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error('Use a normal HTTP or HTTPS URL.'); const keys=[...url.searchParams.keys()]; for(const key of keys)if(/^utm_/i.test(key)||['fbclid','gclid','dclid','msclkid','igshid','mc_cid','mc_eid'].includes(key.toLowerCase()))url.searchParams.delete(key); return url.href;},
 counts(value) {return {words:value.trim()?value.trim().split(/\s+/u).length:0,characters:[...value].length,units:value.length};}
});
