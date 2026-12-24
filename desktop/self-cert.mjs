// A certificate for this computer's address on the home network. Browsers open a microphone only on an https page,
// and no public authority signs a private address, so the room signs its own and the guest accepts it once.
import {generateKeyPairSync,randomBytes,sign,X509Certificate} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
const tlv=(tag,...parts)=>{const body=Buffer.concat(parts),n=body.length,size=n<128?[n]:n<256?[0x81,n]:[0x82,n>>8,n&255];return Buffer.concat([Buffer.from([tag,...size]),body]);};
const seq=(...p)=>tlv(0x30,...p),oid=(...b)=>tlv(6,Buffer.from(b)),octets=b=>tlv(4,b),yes=tlv(1,Buffer.from([255]));
const ecdsaSha256=seq(oid(0x2a,0x86,0x48,0xce,0x3d,4,3,2));
const name=text=>seq(tlv(0x31,seq(oid(0x55,4,3),tlv(12,Buffer.from(text)))));
const utc=ms=>tlv(0x17,Buffer.from(new Date(ms).toISOString().replace(/[-:T]/g,'').slice(2,14)+'Z'));
export function selfSigned(ip,now=Date.now(),days=390){
 const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'}),who=name('Infinity Studio Watch Party'),serial=randomBytes(16);serial[0]=serial[0]&0x7f|1;
 const extensions=tlv(0xa3,seq(
  seq(oid(0x55,0x1d,0x13),yes,octets(seq())),
  seq(oid(0x55,0x1d,0x0f),yes,octets(tlv(3,Buffer.from([7,0x80])))),
  seq(oid(0x55,0x1d,0x25),octets(seq(oid(0x2b,6,1,5,5,7,3,1)))),
  seq(oid(0x55,0x1d,0x11),octets(seq(tlv(0x87,Buffer.from(ip.split('.').map(Number)))))) ));
 const body=seq(tlv(0xa0,tlv(2,Buffer.from([2]))),tlv(2,serial),ecdsaSha256,who,seq(utc(now-86400000),utc(now+days*86400000)),who,publicKey.export({type:'spki',format:'der'}),extensions);
 const der=seq(body,ecdsaSha256,tlv(3,Buffer.from([0]),sign('sha256',body,privateKey)));
 return {key:privateKey.export({type:'pkcs8',format:'pem'}),cert:'-----BEGIN CERTIFICATE-----\n'+der.toString('base64').match(/.{1,64}/g).join('\n')+'\n-----END CERTIFICATE-----\n'};
}
/** The same certificate again for the same address, so that a guest accepts it once and not at every room. */
export async function keptCertificate(file,ip){
 try{const kept=JSON.parse(await readFile(file,'utf8')),x=new X509Certificate(kept.cert);if(x.checkIP(ip)&&Date.parse(x.validTo)>Date.now()+7*86400000)return kept;}catch{}
 const made=selfSigned(ip);await writeFile(file,JSON.stringify(made),{mode:0o600}).catch(()=>{});return made;
}
