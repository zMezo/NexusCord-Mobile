// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash, createPublicKey, verify } from "node:crypto";
export const MAX_EXE = 80 * 1024 * 1024;
export type Release = { schema:1; platform:"windows-x64"; version:string; file:"NexusCord-PC.exe"; size:number; sha256:string; notes:string };
export function newer(a:string,b:string){
 const parts=(s:string)=>{if(!/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/.test(s))throw Error("Invalid release version");return s.split('.').map(Number);};
 const x=parts(a),y=parts(b);for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i];return false;
}
export function readRelease(raw:Buffer, publicKey:string):Release {
 if(raw.length>32768)throw Error("Manifest too large");
 const e=JSON.parse(raw.toString("utf8"));
 if(!e||typeof e.payload!=="string"||typeof e.signature!=="string"||e.payload.length>24000||e.signature.length>256)throw Error("Invalid signed envelope");
 const key=createPublicKey({key:Buffer.from(publicKey,"base64"),format:"der",type:"spki"});
 if(key.asymmetricKeyType!=="ec"||key.asymmetricKeyDetails?.namedCurve!=="prime256v1")throw Error("Invalid update key");
 const bytes=Buffer.from(e.payload,"base64");
 if(!verify("sha256",bytes,key,Buffer.from(e.signature,"base64")))throw Error("Update signature invalid");
 const m=JSON.parse(bytes.toString("utf8"));
 if(m.schema!==1||m.platform!=="windows-x64"||m.file!=="NexusCord-PC.exe"||!Number.isSafeInteger(m.size)||m.size<2||m.size>MAX_EXE||typeof m.sha256!=="string"||!/^[a-f0-9]{64}$/.test(m.sha256)||typeof m.notes!=="string"||m.notes.length>2000)throw Error("Invalid release metadata");
 newer(m.version,"0.0.0");return m;
}
export function verifyExe(data:Buffer,m:Release){if(data.length!==m.size||data.subarray(0,2).toString()!=="MZ"||createHash("sha256").update(data).digest("hex")!==m.sha256)throw Error("Installer integrity check failed");}
