import {generateKeyPairSync} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {homedir} from 'node:os';
const {privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const dest=join(homedir(),'NexusCord-update-v88-private.pem');
writeFileSync(dest,privateKey.export({type:'pkcs8',format:'pem'}),{flag:'wx',mode:0o600});
console.log('New release signing key saved outside repository: '+dest+'\nKeep a secure backup. Add only to GitHub Actions secret NEXUS_UPDATE_KEY. Never upload or share the PEM.');
