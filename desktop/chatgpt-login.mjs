/** "Continue with ChatGPT": the person signs in on OpenAI's own page and lets this app use their ChatGPT plan.
 *  Public client with PKCE, as described at developers.openai.com/siwc. The app never sees the password. */
import http from 'node:http';
import crypto from 'node:crypto';

const NEW_CLIENT='dynamic_agent_client',PLAN='chatgpt.tokens.use.direct',PATH='/auth/callback';
const SCOPES='openid profile email offline_access resource.invoke '+PLAN;
const ENDED=new Set(['invalid_grant','invalid_refresh_token','token_expired','refresh_token_expired','refresh_token_invalidated','refresh_token_reused']);
const b64=buf=>buf.toString('base64url'),random=()=>b64(crypto.randomBytes(32));
export class LoginError extends Error{constructor(reason,message=reason){super(message);this.reason=reason;}}

const page=(title,text)=>`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>Infinity Studio</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#12100d;color:#f6efe0;font:18px/1.8 'Segoe UI',sans-serif;text-align:center"><main><h1 style="color:#e3bd76;font-size:26px">${title}</h1><p>${text}</p></main></body></html>`;

/** Signature, issuer, audience, expiry and nonce. Returns the claims, or throws. */
export function verifyIdToken(token,{keys,issuer,clientId,nonce,now=Date.now()}){
  const parts=String(token||'').split('.');if(parts.length!==3)throw new LoginError('identity');
  let header,claims;try{header=JSON.parse(Buffer.from(parts[0],'base64url'));claims=JSON.parse(Buffer.from(parts[1],'base64url'));}catch{throw new LoginError('identity');}
  const kind={RS256:['RSA','sha256',{}],ES256:['EC','sha256',{dsaEncoding:'ieee-p1363'}]}[header.alg];if(!kind)throw new LoginError('identity');
  const jwk=keys.find(k=>k.kid===header.kid&&k.kty===kind[0]&&(!k.use||k.use==='sig'));if(!jwk)throw new LoginError('identity');
  const ok=crypto.verify(kind[1],Buffer.from(parts[0]+'.'+parts[1]),{key:crypto.createPublicKey({key:jwk,format:'jwk'}),...kind[2]},Buffer.from(parts[2],'base64url'));
  const aud=[].concat(claims.aud||[]),t=now/1000;
  if(!ok||claims.iss!==issuer||!aud.includes(clientId)||aud.length>1&&claims.azp!==clientId||!(claims.exp>t-60)||claims.nbf>t+300||!claims.sub||nonce!==undefined&&claims.nonce!==nonce)throw new LoginError('identity');
  return claims;
}

/** `store` keeps one encrypted record; `fetchImpl` is the app's own network. */
export function chatgptLogin({store,fetchImpl=fetch,issuer='https://auth.openai.com',resource='https://api.openai.com/v1',appName='Infinity Studio',clock=Date.now,wait=300000}){
  let record=null,loading,attempt=null,refreshing=null;
  const load=()=>loading??=store.read().catch(()=>null).then(r=>{record=r&&typeof r==='object'?r:{};});
  const save=()=>store.write(record);
  const known=url=>{const u=new URL(url),home=new URL(issuer);if(u.origin!==home.origin&&!(u.protocol==='https:'&&/(?:^|\.)openai\.com$/.test(u.hostname)))throw new LoginError('service');return u.href;};
  async function answer(url,options={}){
    let r;try{r=await fetchImpl(url,{redirect:'error',...options,signal:AbortSignal.any([AbortSignal.timeout(20000),...(options.signal?[options.signal]:[])])});}
    catch(error){if(options.signal?.aborted)throw new LoginError('cancelled');throw new LoginError('offline');}
    const text=await r.text();let data=null;try{data=JSON.parse(text);}catch{}
    return {ok:r.ok,status:r.status,data};
  }
  const form=fields=>({method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},body:new URLSearchParams(fields).toString()});
  async function discovery(signal){const d=await answer(issuer+'/.well-known/openid-configuration',{signal});if(!d.ok||!d.data)throw new LoginError('service');return d.data;}
  const code=d=>String(d?.error?.code||d?.error||d?.code||'');
  function keep(tokens){
    Object.assign(record.account,{accessToken:tokens.access_token,expiresAt:clock()+Math.max(60,Number(tokens.expires_in)||3600)*1000,
      ...(tokens.refresh_token?{refreshToken:tokens.refresh_token}:{}),...(tokens.id_token?{idToken:tokens.id_token}:{}),...(typeof tokens.scope==='string'?{scopes:tokens.scope.split(' ').filter(Boolean)}:{})});
  }

  function listen(state){
    let settle,fail;const arrived=new Promise((ok,bad)=>{settle=ok;fail=bad;});arrived.catch(()=>{});
    const server=http.createServer((req,res)=>{
      const u=new URL(req.url,'http://127.0.0.1'),say=(status,title,text)=>{res.writeHead(status,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer',Connection:'close'});res.end(page(title,text));};
      if(req.method!=='GET'||u.pathname!==PATH)return say(404,'404','');
      const got=u.searchParams.get('state')||'';
      if(got.length!==state.length||!crypto.timingSafeEqual(Buffer.from(got),Buffer.from(state)))return say(400,'هذا الرابط غير صالح','عد إلى التطبيق وابدأ تسجيل الدخول من جديد.');
      const refused=u.searchParams.get('error');
      if(refused)say(200,'لم يكتمل تسجيل الدخول','يمكنك إغلاق هذه الصفحة والعودة إلى التطبيق.');else say(200,'عدت إلى التطبيق','يمكنك إغلاق هذه الصفحة. يكمل التطبيق تسجيل الدخول.');
      refused?fail(new LoginError(refused==='access_denied'?'declined':'service')):settle({code:u.searchParams.get('code')||'',clientId:u.searchParams.get('client_id')||''});
    });
    return new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',()=>ok({server,arrived,fail,uri:'http://127.0.0.1:'+server.address().port+PATH}));});
  }

  /** `other`: sign in with a different ChatGPT account, as a new registration. */
  async function connect(openBrowser,{other=false}={}){
    if(attempt)return attempt.done;
    const stop=new AbortController();attempt={stop};
    return attempt.done=(async()=>{
      let door,timer;
      try{
        await load();
        if(!record.hostId){record.hostId='urn:uuid:'+crypto.randomUUID();await save();}
        const old=!other&&record.account?.clientId?record.account:null,state=random(),nonce=random(),verifier=random();
        door=await listen(state);stop.signal.addEventListener('abort',()=>door.fail(new LoginError('cancelled')),{once:true});if(stop.signal.aborted)throw new LoginError('cancelled');
        timer=setTimeout(()=>door.fail(new LoginError('timeout')),wait);
        const url=new URL(issuer+'/api/accounts/authorize');
        for(const [k,v] of Object.entries({client_id:old?.clientId||NEW_CLIENT,...(old?{}:{agent_name_hint:appName}),ext_agent_host_id:record.hostId,...(old?.idToken?{id_token_hint:old.idToken}:{}),...(old?.email?{login_hint:old.email}:{}),
          response_type:'code',redirect_uri:door.uri,scope:SCOPES,resource,state,nonce,code_challenge_method:'S256',code_challenge:b64(crypto.createHash('sha256').update(verifier).digest())}))url.searchParams.set(k,v);
        await openBrowser(url.href);
        const back=await door.arrived;clearTimeout(timer);
        if(!back.code||old&&back.clientId&&back.clientId!==old.clientId)throw new LoginError('service');
        const clientId=old?.clientId||back.clientId;if(!/^[\w.-]{4,200}$/.test(clientId)||clientId===NEW_CLIENT)throw new LoginError('service');
        const got=await answer(issuer+'/api/accounts/oauth/token',{...form({grant_type:'authorization_code',client_id:clientId,code:back.code,code_verifier:verifier,redirect_uri:door.uri,resource}),signal:stop.signal});
        if(!got.ok||!got.data?.access_token||!got.data.id_token)throw new LoginError('service');
        const config=await discovery(stop.signal),keys=await answer(known(config.jwks_uri),{signal:stop.signal});
        const claims=verifyIdToken(got.data.id_token,{keys:keys.data?.keys||[],issuer,clientId,nonce,now:clock()});
        if(old&&claims.sub!==old.sub)throw new LoginError('account');
        const first=record.account?.clientId!==clientId;
        record.account={clientId,sub:claims.sub,email:String(claims.email||'').slice(0,200),scopes:[]};keep(got.data);await save();
        return {...view(),first};
      }finally{clearTimeout(timer);door?.server.close();door?.server.closeAllConnections?.();attempt=null;}
    })();
  }
  const planUse=()=>Boolean(record?.account?.scopes?.includes(PLAN));
  function view(){const a=record?.account;return {connected:Boolean(a?.refreshToken||a?.accessToken),email:a?.email||'',known:Boolean(a?.clientId),planUse:planUse(),pending:Boolean(attempt)};}
  async function forget(){const {clientId,sub,email}=record.account||{};record.account=clientId?{clientId,sub,email,scopes:[]}:undefined;await save();}

  /** A token that is good for the next minutes. Only one refresh runs at a time: each one replaces the last. */
  async function token(force=false){
    await load();const a=record.account;
    if(!a?.accessToken&&!a?.refreshToken)throw new LoginError('signin');
    if(!planUse())throw new LoginError('plan-off');
    if(!force&&a.accessToken&&a.expiresAt-clock()>120000)return a.accessToken;
    return refreshing??=(async()=>{
      if(!a.refreshToken)throw new LoginError('signin');
      const got=await answer(issuer+'/api/accounts/oauth/token',form({grant_type:'refresh_token',client_id:a.clientId,refresh_token:a.refreshToken,resource}));
      if(got.ok&&got.data?.access_token){if(record.account!==a)throw new LoginError('signin');keep(got.data);await save();if(!planUse())throw new LoginError('plan-off');return a.accessToken;}
      if(ENDED.has(code(got.data))){if(record.account===a)await forget();throw new LoginError('signin');}
      throw new LoginError('service');
    })().finally(()=>{refreshing=null;});
  }
  /** Returns whether OpenAI confirmed that the session ended; the tokens leave this computer either way. */
  async function disconnect(){
    await load();attempt?.stop.abort();await refreshing?.catch(()=>{});
    const a=record.account;let confirmed=!a?.refreshToken;
    if(a?.refreshToken)try{const url=known((await discovery()).revocation_endpoint);for(let i=0;i<2&&!confirmed;i++)confirmed=(await answer(url,form({token:a.refreshToken,token_type_hint:'refresh_token',client_id:a.clientId}))).ok;}catch{}
    if(record.account)await forget();return {confirmed};
  }
  return {connect,cancel:()=>attempt?.stop.abort(),token,disconnect,async status(){await load();return view();}};
}
