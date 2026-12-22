import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import {chatgptLogin} from '../desktop/chatgpt-login.mjs';

const pair=crypto.generateKeyPairSync('rsa',{modulusLength:2048}),stranger=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
async function openai(change={}){
  const seen={refresh:0,revoked:[],authorize:null};let issuer,challenge,redirect;const live=new Set(['R0']);
  const sign=(claims,key=pair.privateKey)=>{const body=[{alg:'RS256',kid:'k1'},claims].map(x=>Buffer.from(JSON.stringify(x)).toString('base64url')).join('.');return body+'.'+crypto.sign('sha256',Buffer.from(body),key).toString('base64url');};
  const server=http.createServer(async(req,res)=>{
    let text='';for await(const c of req)text+=c;const f=new URLSearchParams(text),json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
    if(req.url==='/.well-known/openid-configuration')return json(200,{issuer,jwks_uri:change.jwks||issuer+'/keys',revocation_endpoint:issuer+'/revoke'});
    if(req.url==='/keys')return json(200,{keys:[{...pair.publicKey.export({format:'jwk'}),kid:'k1',use:'sig'}]});
    if(req.url==='/revoke'){seen.revoked.push(f.get('token'));return json(change.revoke||200,{});}
    if(req.url!=='/api/accounts/oauth/token')return json(404,{});
    const scope=change.scope??'openid email offline_access resource.invoke chatgpt.tokens.use.direct';
    if(f.get('grant_type')==='refresh_token'){
      seen.refresh++;await new Promise(r=>setTimeout(r,20));if(change.down)return json(503,{});
      if(!live.delete(f.get('refresh_token')))return json(400,{error:'invalid_grant'});
      const next='R'+seen.refresh;live.add(next);return json(200,{access_token:'A'+seen.refresh,refresh_token:next,expires_in:3600,scope});
    }
    assert.equal(crypto.createHash('sha256').update(f.get('code_verifier')).digest('base64url'),challenge);assert.equal(f.get('redirect_uri'),redirect);seen.client=f.get('client_id');
    json(200,{access_token:'A0',refresh_token:'R0',expires_in:3600,scope,id_token:sign({iss:issuer,aud:seen.client,sub:change.sub||'user-1',email:'someone@example.com',exp:Date.now()/1000+3600,nonce:change.nonce||seen.authorize.get('nonce')},change.forged?stranger.privateKey:undefined)});
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));issuer='http://127.0.0.1:'+server.address().port;
  const browser=async url=>{
    const u=new URL(url);seen.authorize=u.searchParams;challenge=u.searchParams.get('code_challenge');redirect=u.searchParams.get('redirect_uri');
    if(change.closed)return;
    const wrong=await fetch(redirect+'?code=x&state=nope');assert.equal(wrong.status,400);
    const q=new URLSearchParams(change.refuse?{error:'access_denied'}:{code:'C',client_id:change.client||'oaiapp_1'});q.set('state',u.searchParams.get('state'));
    setTimeout(()=>fetch(redirect+'?'+q).then(r=>r.text()),5);
  };
  return {server,seen,browser,get issuer(){return issuer;},change,live};
}
const memory=()=>{let v=null;return {read:async()=>v&&structuredClone(v),write:async x=>{v=structuredClone(x);},get value(){return v;}};};

test('a first sign-in registers this computer, checks the identity and keeps the plan permission',async t=>{
  const o=await openai();t.after(()=>o.server.close());const store=memory(),login=chatgptLogin({store,issuer:o.issuer});
  const got=await login.connect(o.browser);
  assert.deepEqual([got.connected,got.email,got.planUse,got.first],[true,'someone@example.com',true,true]);
  const a=o.seen.authorize;assert.equal(a.get('client_id'),'dynamic_agent_client');assert.equal(a.get('agent_name_hint'),'Azure IPTV Studio');assert.match(a.get('ext_agent_host_id'),/^urn:uuid:/);assert.match(a.get('redirect_uri'),/^http:\/\/127\.0\.0\.1:\d+\/auth\/callback$/);
  assert.equal(o.seen.client,'oaiapp_1');assert.equal(await login.token(),'A0');
  assert.doesNotMatch(JSON.stringify(await login.status()),/A0|R0|eyJ/);
  await login.connect(o.browser);const b=o.seen.authorize;
  assert.equal(b.get('client_id'),'oaiapp_1');assert.equal(b.get('agent_name_hint'),null);assert.ok(b.get('id_token_hint'));assert.equal(b.get('ext_agent_host_id'),a.get('ext_agent_host_id'));
});
test('a forged, replayed or misdirected answer is refused and nothing is saved',async t=>{
  for(const change of [{forged:true},{nonce:'old'},{client:'dynamic_agent_client'},{jwks:'https://example.com/keys'}]){
    const o=await openai(change);t.after(()=>o.server.close());const store=memory(),login=chatgptLogin({store,issuer:o.issuer});
    await assert.rejects(login.connect(o.browser));assert.equal((await login.status()).connected,false);assert.equal(store.value.account,undefined);
  }
});
test('refusing, cancelling and another account each say so',async t=>{
  const no=await openai({refuse:true});t.after(()=>no.server.close());await assert.rejects(chatgptLogin({store:memory(),issuer:no.issuer}).connect(no.browser),{reason:'declined'});
  const wait=await openai({closed:true});t.after(()=>wait.server.close());const login=chatgptLogin({store:memory(),issuer:wait.issuer}),job=login.connect(wait.browser);setTimeout(()=>login.cancel(),60);await assert.rejects(job,{reason:'cancelled'});
  const o=await openai();t.after(()=>o.server.close());const same=chatgptLogin({store:memory(),issuer:o.issuer});await same.connect(o.browser);o.change.sub='user-2';await assert.rejects(same.connect(o.browser),{reason:'account'});assert.equal(await same.token(),'A0');
  o.change.client='oaiapp_2';const other=await same.connect(o.browser,{other:true});assert.equal(other.first,true);assert.equal(o.seen.client,'oaiapp_2');
});
test('one refresh serves everybody, a lost session asks to sign in, a weak connection does not',async t=>{
  const o=await openai();t.after(()=>o.server.close());let now=Date.now();const login=chatgptLogin({store:memory(),issuer:o.issuer,clock:()=>now});await login.connect(o.browser);now+=3500000;
  assert.deepEqual(await Promise.all([login.token(),login.token(),login.token()]),['A1','A1','A1']);assert.equal(o.seen.refresh,1);
  now+=3600000;o.change.down=true;await assert.rejects(login.token(),{reason:'service'});assert.equal((await login.status()).connected,true);
  o.change.down=false;o.live.clear();await assert.rejects(login.token(),{reason:'signin'});const s=await login.status();assert.deepEqual([s.connected,s.known],[false,true]);
});
test('an account without the plan permission is never used, and leaving ends the session',async t=>{
  const o=await openai({scope:'openid email offline_access'});t.after(()=>o.server.close());const store=memory(),login=chatgptLogin({store,issuer:o.issuer});await login.connect(o.browser);await assert.rejects(login.token(),{reason:'plan-off'});
  assert.deepEqual(await login.disconnect(),{confirmed:true});assert.deepEqual(o.seen.revoked,['R0']);assert.doesNotMatch(JSON.stringify(store.value),/A0|R0|idToken/);
  const p=await openai({revoke:500});t.after(()=>p.server.close());const two=chatgptLogin({store:memory(),issuer:p.issuer});await two.connect(p.browser);assert.deepEqual(await two.disconnect(),{confirmed:false});assert.equal((await two.status()).connected,false);
});
