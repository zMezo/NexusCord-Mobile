import {createPrivateKey,createPublicKey,createHash,sign,verify} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
const key=createPrivateKey(process.env.NEXUS_UPDATE_KEY), pub=createPublicKey(key);
if(key.asymmetricKeyType!=='ec'||key.asymmetricKeyDetails.namedCurve!=='prime256v1')throw Error('Expected P-256 key');
const trust=JSON.parse(readFileSync('desktop/kit/scripts/update-trust.json','utf8'));if(trust.publicKey!==pub.export({type:'spki',format:'der'}).toString('base64'))throw Error('Publisher trust does not match signing key');
const data=readFileSync('release/NexusCord-PC.exe');if(data.length<2||data.length>80*1024*1024||data.subarray(0,2).toString()!=='MZ')throw Error('Invalid or oversized Windows installer');
const payload=Buffer.from(JSON.stringify({schema:1,platform:'windows-x64',version:'8.8.6',file:'NexusCord-PC.exe',size:data.length,sha256:createHash('sha256').update(data).digest('hex'),notes:'Startup-only signed automatic updates; no periodic polling. Optional Performance Center controls and improved update status on exit.'}));
const signature=sign('sha256',payload,key);if(!verify('sha256',payload,pub,signature))throw Error('Signature verification failed');writeFileSync('release/pc-update.json',JSON.stringify({payload:payload.toString('base64'),signature:signature.toString('base64')}));
console.log('Windows update manifest signed.');
