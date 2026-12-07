// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validImage } from './validate.mjs';
const file = fileURLToPath(new URL('./badges.json', import.meta.url));
const [action, id, name, input] = process.argv.slice(2);
const fail = msg => { throw Error(msg); };
try {
    const registry = JSON.parse(fs.readFileSync(file,'utf8'));
    if (registry.version !== 1 || !registry.users || typeof registry.users !== 'object' || Array.isArray(registry.users)) fail('Invalid registry');
    if (action === 'list') { for (const [uid, badges] of Object.entries(registry.users)) console.log(`${uid}: ${badges.map(b=>b.name).join(', ')}`); process.exit(0); }
    if (!/^\d{17,20}$/.test(id ?? '')) fail('Use a verified Discord user ID (17–20 digits).');
    const list = registry.users[id] ?? [];
    if (action === 'add') {
        if (!name || name.trim() !== name || name.length > 40 || /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202E\u2060-\u206F\uFEFF]/.test(name)) fail('Badge name must be 1–40 printable characters.');
        if (!input || !fs.statSync(input).isFile() || fs.statSync(input).size > 49152) fail('Use a PNG, GIF or WebP file up to 48 KiB.');
        const type = path.extname(input).toLowerCase().slice(1);
        const image = `data:image/${type};base64,${fs.readFileSync(input).toString('base64')}`;
        if (!validImage(image)) fail('Invalid image header or dimensions (maximum 128 × 128).');
        const existing = list.findIndex(b=>b.name===name);
        if (existing >= 0) list[existing] = {name,image};
        else { if(list.length>=3) fail('Maximum three badges per person. Remove one first.'); list.push({name,image}); }
        registry.users[id]=list;
    } else if (action === 'remove') {
        if (name) registry.users[id]=list.filter(b=>b.name!==name); else delete registry.users[id];
        if (!registry.users[id]?.length) delete registry.users[id];
    } else fail('Usage: node manage.mjs add USER_ID "Badge name" icon.png | remove USER_ID ["Badge name"] | list');
    if (Object.keys(registry.users).length>1000) fail('Registry user limit reached.');
    const text = JSON.stringify(registry,null,2)+'\n';
    if (Buffer.byteLength(text)>4*1024*1024) fail('Registry exceeds 4 MiB. Use smaller artwork or a smaller community.');
    const tmp=file+'.tmp';fs.writeFileSync(tmp,text,{mode:0o600});fs.renameSync(tmp,file);
    console.log('Registry updated locally. Review and publish badges.json to your public repository.');
} catch(e) { console.error(e.message);process.exitCode=1; }
