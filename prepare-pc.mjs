import {createPrivateKey,createPublicKey} from 'node:crypto';
import {writeFileSync,readFileSync,mkdirSync,cpSync} from 'node:fs';
import {join} from 'node:path';
import {selectedBuild} from './desktop/kit/scripts/cache.mjs';
import {verifyDist} from './desktop/kit/scripts/nexus-install.mjs';
const root='desktop/kit', version='8.8.11';
if(process.argv[2]==='trust'){
 const key=createPrivateKey(process.env.NEXUS_UPDATE_KEY);if(key.asymmetricKeyType!=='ec'||key.asymmetricKeyDetails.namedCurve!=='prime256v1')throw Error('Expected P-256 signing key');
 const publicKey=createPublicKey(key).export({type:'spki',format:'der'}).toString('base64');
 writeFileSync(join(root,'scripts/update-trust.json'),JSON.stringify({repo:'zMezo/NexusCord-Mobile',publicKey}));
}else if(process.argv[2]==='embed'){
 const b=selectedBuild(root,false,d=>verifyDist(d,version));if(b.meta.release!==version)throw Error('Wrong build version');
 const dest=join(root,'prebuilt-'+version);mkdirSync(dest,{recursive:true});cpSync(b.dist,join(dest,'dist'),{recursive:true});writeFileSync(join(dest,'manifest.json'),JSON.stringify(b.meta));
}else throw Error('Expected trust or embed');
