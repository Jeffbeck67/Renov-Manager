import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { managerEmail } from './reception-email.ts';
import { receptionId } from './reception.ts';

export const gmailSend = 'https://www.googleapis.com/auth/gmail.send';
const tokenUrl='https://oauth2.googleapis.com/token';
export const oauthCookie='renov_pv_gmail_state';
const age=600;

export function gmailConfig(address:string|null|undefined,env:Readonly<Record<string,string|undefined>>=process.env) {
 const recipient=managerEmail(address),key=env.RENOV_PV_GMAIL_KEY??'';
 if(env.VERCEL_ENV!=='preview'||env.RENOV_PV_MAIL_ENABLED!=='gmail-manager-only'||!recipient||
    !/^[\x21-\x7e]+$/.test(recipient)||recipient!==managerEmail(env.RENOV_PV_TEST_MANAGER_EMAIL)||
    !/^[a-f0-9]{64}$/i.test(key)||!env.RENOV_PV_GOOGLE_CLIENT_ID||!env.RENOV_PV_GOOGLE_CLIENT_SECRET||!env.SUPABASE_SERVICE_ROLE_KEY)return null;
 try{
  const callback=new URL(env.RENOV_PV_GOOGLE_REDIRECT_URI??'');
  if(callback.protocol!=='https:'||callback.pathname!=='/api/reception-gmail'||callback.search||callback.hash||callback.username||callback.password)return null;
  return {recipient,key:Buffer.from(key,'hex'),callback,serviceKey:env.SUPABASE_SERVICE_ROLE_KEY,
   clientId:env.RENOV_PV_GOOGLE_CLIENT_ID,clientSecret:env.RENOV_PV_GOOGLE_CLIENT_SECRET};
 }catch{return null;}
}
export type GmailConfig=NonNullable<ReturnType<typeof gmailConfig>>;

export function sealSecret(value:string,key:Buffer,context:string) {
 const iv=randomBytes(12);
 const cipher=createCipheriv('aes-256-gcm',key,iv);
 cipher.setAAD(Buffer.from(context));
 const enc=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);
 return Buffer.concat([iv,cipher.getAuthTag(),enc]).toString('base64url');
}
export function unsealSecret(raw:string,key:Buffer,context:string) {
 if(!raw||raw.length>16000||! /^[A-Za-z0-9_-]+$/.test(raw))return null;
 try{
  const b=Buffer.from(raw,'base64url');
  if(b.length<=28)return null;
  const cipher=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));
  cipher.setAAD(Buffer.from(context));cipher.setAuthTag(b.subarray(12,28));
  return Buffer.concat([cipher.update(b.subarray(28)),cipher.final()]).toString('utf8');
 }catch{return null;}
}
const purpose=(manager:string)=>'gmail-state:'+manager;
export function beginGoogleOAuth(config:GmailConfig,manager:string) {
 const state=randomBytes(32).toString('base64url'),verifier=randomBytes(48).toString('base64url');
 const auth=new URL('https://accounts.google.com/o/oauth2/v2/auth');
 auth.search=new URLSearchParams({response_type:'code',client_id:config.clientId,redirect_uri:config.callback.toString(),
   scope:'openid email '+gmailSend,access_type:'offline',prompt:'consent',login_hint:config.recipient,
   state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'}).toString();
 return {url:auth.toString(), cookie:sealSecret(JSON.stringify({state,verifier,expires:Date.now()+age*1000}),config.key,purpose(manager)), maxAge:age};
}
export function consumeGoogleState(config:GmailConfig,manager:string,cookie:string,state:string) {
 try{
  const raw=unsealSecret(cookie,config.key,purpose(manager));if(!raw)return null;
  const data=JSON.parse(raw);
  if(!/^[A-Za-z0-9_-]{43}$/.test(state)||typeof data.state!=='string'||state.length!==data.state.length||
     !timingSafeEqual(Buffer.from(state),Buffer.from(data.state))||Date.now()>data.expires||
     !/^[A-Za-z0-9_-]{64}$/.test(data.verifier))return null;
  return data.verifier as string;
 }catch{return null;}
}
async function requestToken(config:GmailConfig,params:Record<string,string>,transport:typeof fetch) {
 const r=await transport(tokenUrl,{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),cache:'no-store',
  body:new URLSearchParams({client_id:config.clientId,client_secret:config.clientSecret,...params})});
 const body=await r.json().catch(()=>null);
 if(!r.ok||typeof body?.access_token!=='string')return {data:null,invalid:body?.error==='invalid_grant'};
 return {data:body as {access_token:string;refresh_token?:string;scope?:string},invalid:false};
}
export async function exchangeGoogleCode(config:GmailConfig,code:string,verifier:string,transport:typeof fetch=fetch) {
 if(!code||code.length>1024)return null;
 const token=await requestToken(config,{code,code_verifier:verifier,grant_type:'authorization_code',redirect_uri:config.callback.toString()},transport);
 if(!token.data?.refresh_token||!token.data.scope?.split(' ').includes(gmailSend))return null;
 const r=await transport('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+token.data.access_token},redirect:'error',signal:AbortSignal.timeout(8000),cache:'no-store'});
 const identity=await r.json().catch(()=>null);
 if(!r.ok||identity?.email_verified!==true||managerEmail(identity.email)!==config.recipient)return null;
 return token.data.refresh_token;
}
export async function refreshGoogleToken(config:GmailConfig,refresh:string,transport:typeof fetch=fetch) {
 try{
  const result=await requestToken(config,{refresh_token:refresh,grant_type:'refresh_token'},transport);
  return {access:result.data?.access_token??null,reconnect:result.invalid};
 }catch{return {access:null,reconnect:false};}
}
const wrap=(b:Buffer)=>b.toString('base64').match(/.{1,76}/g)?.join('\r\n')??'';
export async function sendGmailReceptionPdf(recipient:string,access:string,job:string,receipt:string,pdf:Uint8Array,transport:typeof fetch=fetch) {
 const bad={status:'rejected',provider:null} as const;
 if(!receptionId.test(job)||!receptionId.test(receipt)||managerEmail(recipient)!==recipient||!/^[\x21-\x7e]+$/.test(recipient)||
    !access||pdf.length<5||pdf.length>7_000_000)return bad;
 const boundary='renov-pv-'+job;
 const content=[
  'From: <'+recipient+'>','To: <'+recipient+'>','Subject: Renov Manager - =?UTF-8?B?'+Buffer.from('Réception des travaux signée').toString('base64')+'?=',
  'Message-ID: <'+job+'@renovmanager.invalid>',
  'MIME-Version: 1.0','Content-Type: multipart/mixed; boundary="'+boundary+'"','',
  '--'+boundary,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',
  wrap(Buffer.from('Bonjour,\n\nLe document signé de réception des travaux est en pièce jointe. Cette copie est destinée uniquement au compte manager.\n\nRenov Manager')),
  '--'+boundary,'Content-Type: application/pdf','Content-Transfer-Encoding: base64',
  'Content-Disposition: attachment; filename="Reception-des-travaux-'+receipt+'.pdf"','',wrap(Buffer.from(pdf)),
  '--'+boundary+'--','',
 ].join('\r\n');
 try{
  const r=await transport('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{method:'POST',redirect:'error',
   signal:AbortSignal.timeout(8500),headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},
   body:JSON.stringify({raw:Buffer.from(content).toString('base64url')})});
  const result=await r.json().catch(()=>null);
  if(r.ok&&typeof result?.id==='string'&&result.id.length>0&&result.id.length<=200)return {status:'accepted',provider:result.id} as const;
  if(r.status===401||r.status===429)return {status:'retryable',provider:null} as const;
  if([400,403,404,413].includes(r.status))return bad;
  // Gmail doesn't promise de-duplication after an ambiguous response.
  return {status:'uncertain',provider:null} as const;
 }catch{return {status:'uncertain',provider:null} as const;}
}
