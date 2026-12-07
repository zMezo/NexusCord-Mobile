// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
export function inventory(root) {
 const entries=[];
 function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const p=path.join(dir,entry.name);if(entry.isSymbolicLink())throw Error('Symlink in build: '+p);if(entry.isDirectory())walk(p);else if(entry.isFile()){const b=fs.readFileSync(p);entries.push({file:path.relative(root,p).split(path.sep).join('/'),size:b.length,sha256:createHash('sha256').update(b).digest('hex')});}else throw Error('Unexpected build entry: '+p);}}
 walk(root);return entries;
}
export function verifyInventory(root,expected){if(!Array.isArray(expected)||!expected.length||JSON.stringify(inventory(root))!==JSON.stringify(expected))throw Error('Cached build integrity check failed. Rebuild with option 1.');}
