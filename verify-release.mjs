import {createHash,createPublicKey,verify} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const [dir,keyPath]=process.argv.slice(2);
const bytes=readFileSync(join(dir,'nexuscord-release.json'));
const key=createPublicKey({key:Buffer.from(readFileSync(keyPath,'utf8').trim(),'base64'),type:'spki',format:'der'});
if(!verify('sha256',bytes,key,readFileSync(join(dir,'nexuscord-release.sig'))))throw Error('Invalid release signature');
const m=JSON.parse(bytes),expected=['NexusCord-Loader.apk','NexusCord-Mobile.apk','nexuscord.min.js'];
if(m.format!==1||!Number.isSafeInteger(m.sequence)||JSON.stringify(Object.keys(m.files).sort())!==JSON.stringify(expected.sort()))throw Error('Unexpected release manifest');
for(const f of expected){const data=readFileSync(join(dir,f));if(m.files[f].size!==data.length||m.files[f].sha256!==createHash('sha256').update(data).digest('hex'))throw Error('Manifest mismatch: '+f);}
console.log('All three renamed payloads are signed and verified.');
