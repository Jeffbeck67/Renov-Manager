import assert from 'node:assert/strict';
import test from 'node:test';
import { managerEmail,receptionMailConfig,sendManagerReceptionPdf } from '../lib/reception-email.ts';

const recipient='manager@example.invalid';
const env={VERCEL_ENV:'preview',RENOV_PV_MAIL_ENABLED:'manager-only',RENOV_PV_TEST_MANAGER_EMAIL:recipient,
 RENOV_PV_MAIL_FROM:'Renov Manager <pv@example.invalid>',RESEND_API_KEY:'synthetic-mail',SUPABASE_SERVICE_ROLE_KEY:'synthetic-db'};
const ids=['10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001'] as const;
const pdf=new TextEncoder().encode('%PDF-fixture');

test('only the exact opted-in verified manager can be selected in preview',()=>{
 assert.equal(managerEmail(' Manager@EXAMPLE.INVALID '),recipient);
 for (const x of ['client@example.invalid','manager@example.invalid,client@example.invalid','manager@example.invalid\nBCC:client@example.invalid']) {
  assert.equal(receptionMailConfig(x,env),null);
 }
 assert.equal(receptionMailConfig(recipient,{...env,VERCEL_ENV:'production'}),null);
 assert.equal(receptionMailConfig(recipient,{...env,VERCEL_ENV:undefined}),null);
 assert.equal(receptionMailConfig(recipient,{...env,RESEND_API_KEY:undefined}),null);
 assert.equal(receptionMailConfig(recipient,env)?.recipient,recipient);
});
test('transport sends one PDF to manager, never cc/bcc, with fixed retry key',async()=>{
 const config=receptionMailConfig(recipient,env)!;
 let key='';
 let rounds=0;
 const transport:typeof fetch=async (url,request)=>{
  assert.equal(url,'https://api.resend.com/emails');
  const headers=new Headers(request?.headers);
  if(!key)key=headers.get('Idempotency-Key')!;
  assert.equal(headers.get('Idempotency-Key'),key);
  const body=JSON.parse(String(request?.body));
  assert.deepEqual(body.to,[recipient]);
  assert.ok(!body.cc&&!body.bcc);
  assert.equal(Buffer.from(body.attachments[0].content,'base64').toString(),'%PDF-fixture');
  return ++rounds===1 ? Response.json({name:'concurrent_idempotent_requests'},{status:409}) : Response.json({id:'msg-fixture'});
 };
 assert.deepEqual(await sendManagerReceptionPdf(config,...ids,pdf,transport),{status:'retryable',provider:null});
 assert.deepEqual(await sendManagerReceptionPdf(config,...ids,pdf,transport),{status:'accepted',provider:'msg-fixture'});
});
test('payload conflicts are not retried and a timeout is not marked accepted',async()=>{
 const config=receptionMailConfig(recipient,env)!;
 const conflict:typeof fetch=async()=>Response.json({name:'invalid_idempotent_request'},{status:409});
 const timeout:typeof fetch=async()=>{throw new Error('test timeout');};
 assert.equal((await sendManagerReceptionPdf(config,...ids,pdf,conflict)).status,'rejected');
 assert.equal((await sendManagerReceptionPdf(config,...ids,pdf,timeout)).status,'retryable');
});
