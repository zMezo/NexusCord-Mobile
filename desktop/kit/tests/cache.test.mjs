import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {cacheBuild,selectedBuild,runtimeFor} from '../scripts/cache.mjs';
function setup(t){const root=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-cache-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));const dist=path.join(root,'dist');fs.mkdirSync(dist);const file=path.join(dist,'renderer.js');fs.writeFileSync(file,'one');return {root,dist,file};}
test('failed validation preserves last successful build',t=>{const {root,dist,file}=setup(t);const first=cacheBuild(root,dist,{commit:'first'});fs.writeFileSync(file,'two');assert.throws(()=>cacheBuild(root,dist,{},()=>{throw Error('bad build')}));assert.equal(selectedBuild(root).id,first);});
test('previous build survives update and duplicate publication',t=>{const {root,dist,file}=setup(t);const first=cacheBuild(root,dist,{});fs.writeFileSync(file,'two');const second=cacheBuild(root,dist,{});assert.notEqual(first,second);cacheBuild(root,dist,{});assert.equal(selectedBuild(root,true).id,first);assert.equal(selectedBuild(root).id,second);});
test('corruption rejects selected build',t=>{const {root,dist}=setup(t);cacheBuild(root,dist,{});const build=selectedBuild(root);fs.writeFileSync(path.join(build.dist,'renderer.js'),'changed');assert.throws(()=>selectedBuild(root));});
test('runtime reuse avoids duplicate payload and repairs tampering',t=>{const {root,dist}=setup(t);const first=runtimeFor(root,dist);assert.equal(runtimeFor(root,dist),first);fs.writeFileSync(path.join(first,'renderer.js'),'changed');assert.equal(runtimeFor(root,dist),first);assert.equal(fs.readFileSync(path.join(first,"renderer.js"),"utf8"),"one");});
test('manifest path traversal blocked',t=>{const {root}=setup(t);fs.writeFileSync(path.join(root,'cache-state.json'),JSON.stringify({current:'../outside'}));assert.throws(()=>selectedBuild(root),/Invalid build identifier/);});

test("rebuild repairs corrupted content-addressed cache",t=>{const {root,dist}=setup(t);const id=cacheBuild(root,dist,{});fs.writeFileSync(path.join(selectedBuild(root).dist,"renderer.js"),"broken");assert.equal(cacheBuild(root,dist,{}),id);assert.equal(fs.readFileSync(path.join(selectedBuild(root).dist,"renderer.js"),"utf8"),"one");});

import {matchingBuild} from '../scripts/cache.mjs';
test('reuse requires exact fingerprint and verified payload',t=>{const {root,dist}=setup(t);cacheBuild(root,dist,{fingerprint:'kit-a'});assert.equal(matchingBuild(root,'kit-b'),null);assert.equal(matchingBuild(root,'kit-a').meta.fingerprint,'kit-a');assert.equal(matchingBuild(root,'kit-a',()=>{throw Error('version mismatch')}),null);fs.writeFileSync(path.join(selectedBuild(root).dist,'renderer.js'),'corrupt');assert.equal(matchingBuild(root,'kit-a'),null);});
