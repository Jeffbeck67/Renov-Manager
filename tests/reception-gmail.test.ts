import assert from 'node:assert/strict';
import test from 'node:test';
import { beginGoogleOAuth, consumeGoogleState, exchangeGoogleCode, gmailConfig, gmailSend, sealSecret, unsealSecret, sendGmailReceptionPdf, refreshGoogleToken } from '../lib/reception-gmail.ts';

const recipient='manager@example.invalid',manager='manager-test';
const env={VERCEL_ENV:'preview',RENOV_PV_MAIL_ENABLED:'gmail-manager-only',RENOV_PV_TEST_MANAGER_EMAIL:recipient,
 RENOV_PV_GMAIL_KEY:'ab'.repeat(32),RENOV_PV_GOOGLE_CLIENT_ID:'synthetic-google-app',RENOV_PV_GOOGLE_CLIENT_SECRET:'fixture-secret',
 RENOV_PV_GOOGLE_REDIRECT_URI:'https://preview.example.invalid/api/reception-gmail',SUPABASE_SERVICE_ROLE_KEY:'fixture-db'};
const config=gmailConfig(recipient,env)!;

test('OAuth preview only, without Inbox access, PKCE and manager-bound state',()=>{
 assert.equal(gmailConfig(recipient,{...env,VERCEL_ENV:'production'}),null);
 assert.equal(gmailConfig('client@example.invalid',env),null);
 assert.equal(gmailConfig(recipient,{...env,RENOV_PV_GOOGLE_REDIRECT_URI:'https://preview.example.invalid/other'}),null);
 const init=beginGoogleOAuth(config,manager), u=new URL(init.url);
 assert.equal(u.searchParams.get('scope'),'openid email '+gmailSend);
 assert.equal(u.searchParams.get('code_challenge_method'),'S256');
 assert.ok(consumeGoogleState(config,manager,init.cookie,u.searchParams.get('state')!));
 assert.equal(consumeGoogleState(config,'different',init.cookie,u.searchParams.get('state')!),null);
 assert.equal(consumeGoogleState(config,manager,init.cookie,'x'.repeat(43)),null);
 const cipher=sealSecret('provider-refresh-secret',config.key,'managerA');
 assert.equal(unsealSecret(cipher,config.key,'managerA'),'provider-refresh-secret');
 assert.equal(unsealSecret(cipher,config.key,'managerB'),null);
});
test('OAuth only keeps a credential for the verified matching manager email',async()=>{
 const token=Response.json({access_token:'access',refresh_token:'refresh',scope:gmailSend});
 const mocked=(email:string,verified:boolean):typeof fetch=>async(url,request)=>{
  if(String(url).includes('oauth2.googleapis.com/token')){
   const params=request?.body as URLSearchParams;
   assert.equal(params.get('grant_type'),'authorization_code');
   assert.equal(params.get('code_verifier'),'fixture-verifier');
   return token.clone();
  }
  assert.equal(url,'https://openidconnect.googleapis.com/v1/userinfo');
  return Response.json({email,email_verified:verified});
 };
 assert.equal(await exchangeGoogleCode(config,'fixture-code','fixture-verifier',mocked(recipient,true)),'refresh');
 assert.equal(await exchangeGoogleCode(config,'fixture-code','fixture-verifier',mocked(recipient,false)),null);
 assert.equal(await exchangeGoogleCode(config,'fixture-code','fixture-verifier',mocked('client@example.invalid',true)),null);
 const invalid:typeof fetch=async()=>Response.json({error:'invalid_grant'},{status:400});
 assert.deepEqual(await refreshGoogleToken(config,'expired',invalid),{access:null,reconnect:true});
});
test('Gmail receives the PDF only for the manager; ambiguous response is never retryable',async()=>{
 const pdf=new TextEncoder().encode('%PDF-fixture');
 const job='10000000-0000-0000-0000-000000000001',receipt='20000000-0000-0000-0000-000000000001';
 const ok:typeof fetch=async (url,req)=>{
  assert.equal(url,'https://gmail.googleapis.com/gmail/v1/users/me/messages/send');
  const raw=Buffer.from(JSON.parse(String(req?.body)).raw,'base64url').toString('utf8');
  assert.match(raw,/^To: <manager@example\.invalid>\r$/m);
  assert.doesNotMatch(raw,/^(Cc|Bcc):/mi);
  assert.match(raw,/Content-Type: application\/pdf/);
  assert.ok(raw.includes(Buffer.from(pdf).toString('base64')));
  return Response.json({id:'simulated'});
 };
 const serverError:typeof fetch=async()=>Response.json({error:'unavailable'},{status:503});
 const unauthorized:typeof fetch=async()=>Response.json({error:'unauthorized'},{status:401});
 assert.equal((await sendGmailReceptionPdf(recipient,'token',job,receipt,pdf,ok)).status,'accepted');
 assert.equal((await sendGmailReceptionPdf(recipient,'token',job,receipt,pdf,serverError)).status,'uncertain');
 assert.equal((await sendGmailReceptionPdf(recipient,'token',job,receipt,pdf,unauthorized)).status,'retryable');
});
