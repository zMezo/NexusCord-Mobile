// SPDX-License-Identifier: GPL-3.0-or-later
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const script = readFileSync(new URL('mobile.js',import.meta.url),'utf8');
const run = new Function('location','document','css','compact','motion','wide',script);
const nodes = new Map();
const document = {
  documentElement:{dataset:{}},
  head:{append(node){nodes.set(node.id,node)}},
  getElementById:id=>nodes.get(id),
  createElement:tag=>({tag}),
  querySelector:()=>nodes.get('nc-viewport')
};
const local = {origin:'https://discord.com'};
run({origin:'https://discord.com.example.org'},document,'',true,true,false);
assert.equal(nodes.size,0);
run(local,document,'/*navigation*/',true,false,false);
assert.equal(document.documentElement.dataset.nexusWebCompact,'true');
assert.equal(document.documentElement.dataset.nexusWebMotion,'false');
assert.match(nodes.get('nc-viewport').content,/device-width/);
assert.match(nodes.get('nc-style').textContent,/navigation/);
run(local,document,'',false,true,true);
assert.equal(nodes.size,2);
assert.equal(document.documentElement.dataset.nexusPhone,'false');
assert.equal(document.documentElement.dataset.nexusWebCompact,'false');
assert.equal(document.documentElement.dataset.nexusWebMotion,'true');
assert.match(nodes.get('nc-viewport').content,/1080/);
console.log('Passed origin, layout and preferences checks');
