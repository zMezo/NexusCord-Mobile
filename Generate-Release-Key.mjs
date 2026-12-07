import {generateKeyPairSync} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {homedir} from 'node:os';
const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const dest=join(homedir(),'NexusCord-mobile-release-private.pem');
writeFileSync(dest,privateKey.export({type:'pkcs8',format:'pem'}),{flag:'wx',mode:0o600});
console.log('Private key saved OUTSIDE project: '+dest+'\nKeep it private and back it up. Add its contents only as GitHub Actions secret NEXUS_RELEASE_KEY.');
console.log('Public key: '+publicKey.export({type:'spki',format:'der'}).toString('base64'));
