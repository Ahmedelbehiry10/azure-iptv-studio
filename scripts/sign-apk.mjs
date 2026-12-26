// Signs an Android package with the one lasting key of the person, so that every new version installs over the old one.
// The key is made once, in the folder of the release key on this computer. It goes into no repository and to no server.
// node scripts/sign-apk.mjs in.apk out.apk [key.pem]          node scripts/sign-apk.mjs --who some.apk
import {createHash,createPublicKey,createSign,createVerify,generateKeyPairSync,randomBytes,X509Certificate} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';import {homedir} from 'node:os';import {dirname,join} from 'node:path';
const V2=0x7109871a,RSA=0x0103,MAGIC='APK Sig Block 42',MB=1<<20;
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b;},u64=n=>{const b=Buffer.alloc(8);b.writeBigUInt64LE(BigInt(n));return b;},len=b=>Buffer.concat([u32(b.length),b]);
/** The three parts of the package around the place of the signature. */
export function parts(apk){
 let end=apk.length-22;while(end>=0&&!(apk.readUInt32LE(end)===0x06054b50&&end+22+apk.readUInt16LE(end+20)===apk.length))end--;if(end<0)throw Error('not a package');
 const dir=apk.readUInt32LE(end+16);let start=dir,block=null;if(apk.toString('latin1',dir-16,dir)===MAGIC){const size=Number(apk.readBigUInt64LE(dir-24));start=dir-size-8;block=apk.subarray(start+8,dir-24);}
 return {files:apk.subarray(0,start),block,dir:apk.subarray(dir,end),end:apk.subarray(end)};
}
/** The digest of Android: of each megabyte by itself, and then of all of those. The end names the place where the signature begins. */
export function digest({files,dir,end}){
 const tail=Buffer.from(end);tail.writeUInt32LE(files.length,16);const all=[];
 for(const part of [files,dir,tail])for(let at=0;at<part.length;at+=MB){const c=part.subarray(at,at+MB);all.push(createHash('sha256').update(Buffer.concat([Buffer.from([0xa5]),u32(c.length)])).update(c).digest());}
 return createHash('sha256').update(Buffer.concat([Buffer.from([0x5a]),u32(all.length)])).update(Buffer.concat(all)).digest();
}
export function sign(apk,key,cert){
 const p=parts(apk);if(p.files.length%4096){const pad=Buffer.alloc(4096-p.files.length%4096);p.files=Buffer.concat([p.files,pad]);}
 const signed=Buffer.concat([len(len(Buffer.concat([u32(RSA),len(digest(p))]))),len(len(cert)),len(Buffer.alloc(0))]),name=createSign('sha256').update(signed).sign(key),pub=createPublicKey(key).export({type:'spki',format:'der'});
 const value=len(len(Buffer.concat([len(signed),len(len(Buffer.concat([u32(RSA),len(name)]))),len(pub)]))),pair=Buffer.concat([u64(value.length+4),u32(V2),value]),size=pair.length+24,block=Buffer.concat([u64(size),pair,u64(size),Buffer.from(MAGIC,'latin1')]);
 const end=Buffer.from(p.end);end.writeUInt32LE(p.files.length+block.length,16);return Buffer.concat([p.files,block,p.dir,end]);
}
/** Who signed a package, and whether it is whole. */
export function who(apk){
 const p=parts(apk);let b=null;for(let at=0;p.block&&at<p.block.length;){const n=Number(p.block.readBigUInt64LE(at));if(p.block.readUInt32LE(at+8)===V2)b=p.block.subarray(at+12,at+8+n);at+=8+n;}if(!b)return null;
 const take=x=>{const n=x.b.readUInt32LE(x.at);x.at+=4+n;return {b:x.b.subarray(x.at-n,x.at),at:0};},signer=take(take({b,at:0})),signed=take(signer),names=take(signer),pub=take(signer),first=take(names),digests=take(signed),d=take(digests),cert=take(take(signed)).b,x=new X509Certificate(cert);
 const right=first.b.readUInt32LE(0)===RSA&&createVerify('sha256').update(signed.b).verify(x.publicKey,first.b.subarray(8))&&d.b.subarray(8).equals(digest(p))&&pub.b.equals(x.publicKey.export({type:'spki',format:'der'}));
 return {cert:createHash('sha256').update(cert).digest('hex'),name:x.subject,right};
}
/** A plain certificate for the key, good for fifty years. */
function certify(key){
 const tlv=(t,...x)=>{const b=Buffer.concat(x),n=b.length;return Buffer.concat([Buffer.from(n<128?[t,n]:n<256?[t,0x81,n]:[t,0x82,n>>8,n&255]),b]);},algo=tlv(0x30,Buffer.from('06092a864886f70d01010b0500','hex')),name=tlv(0x30,tlv(0x31,tlv(0x30,Buffer.from('0603550403','hex'),tlv(0x0c,Buffer.from('Infinity Studio')))));
 const serial=randomBytes(12);serial[0]=serial[0]&127|1;const body=tlv(0x30,tlv(0xa0,Buffer.from('020102','hex')),tlv(2,serial),algo,name,tlv(0x30,tlv(0x18,Buffer.from('20260101000000Z')),tlv(0x18,Buffer.from('20760101000000Z'))),name,createPublicKey(key).export({type:'spki',format:'der'}));
 return tlv(0x30,body,algo,tlv(3,Buffer.from([0]),createSign('sha256').update(body).sign(key)));
}
const [,me,a,b,at=join(homedir(),'.azure-release','infinity-android-key.pem')]=process.argv;
if(me?.replaceAll('\\','/').endsWith('/sign-apk.mjs')&&a){
 if(a==='--who')console.log(who(readFileSync(b)));
 else{
  if(!existsSync(at)){mkdirSync(dirname(at),{recursive:true});const {privateKey}=generateKeyPairSync('rsa',{modulusLength:3072});writeFileSync(at,privateKey.export({type:'pkcs8',format:'pem'})+'-----BEGIN CERTIFICATE-----\n'+certify(privateKey).toString('base64').match(/.{1,64}/g).join('\n')+'\n-----END CERTIFICATE-----\n',{flag:'wx',mode:0o600});}
  const pem=readFileSync(at,'utf8'),out=sign(readFileSync(a),pem,new X509Certificate(pem.slice(pem.indexOf('-----BEGIN CERTIFICATE'))).raw);if(!who(out)?.right)throw Error('the signature is not right');writeFileSync(b,out);console.log(who(out));
 }
}
