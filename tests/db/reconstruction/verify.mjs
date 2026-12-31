import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { uuid_ossp } from '@electric-sql/pglite/contrib/uuid_ossp';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const pg=new PGlite({username:'postgres',extensions:{pgcrypto,'uuid-ossp':uuid_ossp}});
try{
const sql=await fs.readFile(new URL('../../../supabase/baselines/v41.schema.sql',import.meta.url),'utf8');
await pg.exec(await fs.readFile(new URL('../stubs.sql',import.meta.url),'utf8'));
await pg.exec("create role service_role nologin bypassrls; create role supabase_admin nologin;");
try{await pg.exec(sql);}catch(e){let p=Number(e.position)||0;console.error({code:e.code,msg:e.message,context:sql.slice(Math.max(0,p-100),p+180)});throw new Error('schema restore failed');}
await pg.exec(await fs.readFile(new URL('../../../supabase/migrations/20261231172244_voice_plan_idempotent.sql',import.meta.url),'utf8'));
const one=async(s,params=[]) => (await pg.query(s,params)).rows[0];
assert.deepEqual(await one("select (select count(*)::int from pg_tables where schemaname='public' and rowsecurity) public_tables, (select count(*)::int from pg_policies where schemaname in ('public','storage')) policies, (select count(*)::int from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private')) routines"),{public_tables:24,policies:70,routines:61});
const relations=(await pg.query(
  "select format('%I.%I',schemaname,tablename) qualified_name from pg_tables where schemaname in ('public','private') order by 1"
)).rows;
assert.equal(relations.length,26);
for (const {qualified_name} of relations) {
  assert.deepEqual(await one('select count(*)::int as rows from '+qualified_name),{rows:0},qualified_name);
}
console.log('Schema restore: 26 empty app tables (24 public RLS), 70 public/storage policies, 61 routines');
await pg.exec("insert into auth.users(id,email) values ('00000000-0000-4000-8000-000000000011','manager@example.test'), ('00000000-0000-4000-8000-000000000012','artisan@example.test'); insert into public.profiles(id,full_name) select id,email from auth.users; insert into public.workspaces(id,name) values ('00000000-0000-4000-8000-000000000001','Audit A'), ('00000000-0000-4000-8000-000000000002','Audit B'); insert into public.memberships(workspace_id,user_id,role) values ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000011','manager'),('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000011','manager'),('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000012','artisan'); insert into public.clients(id,workspace_id,name) values('00000000-0000-4000-8000-000000000088','00000000-0000-4000-8000-000000000002','Autre espace'); set role authenticated; select set_config('request.jwt.claims','{\"sub\":\"00000000-0000-4000-8000-000000000011\"}',false);");
const wid='00000000-0000-4000-8000-000000000001';
assert.deepEqual(await one(
  "select has_column_privilege('public.tasks','validated_at','UPDATE') as can_write_marker, has_column_privilege('public.tasks','validated_by','UPDATE') as can_write_validator, has_column_privilege('public.tasks','version','UPDATE') as can_write_version"
), {can_write_marker:true, can_write_validator:false, can_write_version:false});
const artisan=await one(
  "insert into public.artisans(workspace_id,name) values ($1,'Artisan sans compte') returning id,user_id,email",
  [wid]
);
assert.equal(artisan.user_id,null);
assert.equal(artisan.email,null);
const tasks=['Préparation du chantier','Carrelage et plâtre','Plomberie sanitaire','Électricité'].map(title=>({title,description:'Test'}));
const create=(name,client,cnew,items)=>one("select public.create_project_plan($1::uuid,$2,null,null,$3::uuid,$4,null,null,$5::jsonb) as id",[wid,name,client,cnew,JSON.stringify(items)]);
const p=await create('Salle de bain',null,'Client fictif',tasks);
assert.deepEqual(await one("select count(*)::int n from public.tasks where project_id=$1",[p.id]),{n:4});
assert.equal((await one("select c.name from public.projects p join public.clients c on p.client_id=c.id where p.id=$1",[p.id])).name,'Client fictif');
await assert.rejects(create('Échec atomique',null,'Client à annuler',[{title:''}]),/Intitulé de tâche invalide/);
assert.equal((await one("select count(*)::int n from public.clients where name='Client à annuler'")).n,0);
assert.equal((await one("select count(*)::int n from public.projects where name='Échec atomique'")).n,0);
await assert.rejects(create('Hors espace','00000000-0000-4000-8000-000000000088',null,[]),/projects_workspace_id_client_id_fkey/);
await assert.rejects(create('Doublon',null,' client fictif ',[]),/existe déjà/);
const task=(await one("select id from public.tasks where project_id=$1 limit 1",[p.id])).id;
await one("update public.tasks set status='done',validated_at=now() where id=$1",[task]);
const val=await one("select validated_by,version from public.tasks where id=$1",[task]);
assert.equal(val.validated_by,'00000000-0000-4000-8000-000000000011');
await one("update public.tasks set status='doing' where id=$1",[task]);
assert.deepEqual(await one("select status,validated_at,validated_by,version from public.tasks where id=$1",[task]),{status:'doing',validated_at:null,validated_by:null,version:val.version+1});
const lines=JSON.stringify(['1','2'].map(label=>({label,unit:'u',quantity:1,price:0.03,vat:20})));
assert.deepEqual(await one(
  "insert into public.detailed_quotes(workspace_id,project_id,reference,title,lines) values ($1,$2,'AUDIT-1','Devis fictif',$3::jsonb) returning total_ht::text,total_vat::text,total_ttc::text",
  [wid,p.id,lines]
),{total_ht:'0.06',total_vat:'0.02',total_ttc:'0.08'});
const voice={mode:'existing',project:p.id,rows:[{title:'Voice test',hours:16,priority:'high',artisan_id:artisan.id,start_date:'2027-01-04'}]};
const voiceKey='00000000-0000-4000-8000-000000000099';
const applyVoice=(plan)=>one("select public.apply_voice_plan($1::uuid,$2::uuid,$3::jsonb) as result",[wid,voiceKey,JSON.stringify(plan)]);
const voiceResult=await applyVoice(voice);assert.deepEqual(await applyVoice(voice),voiceResult);
assert.equal((await one("select count(*)::int n from public.tasks where project_id=$1 and title='Voice test' and estimated_minutes=960",[p.id])).n,1);
await assert.rejects(applyVoice({...voice,rows:[{title:'other'}]}),/Demande déjà utilisée/);
console.log('Voice plan atomic retry and conflict passed');
console.log('Column ACL, accountless artisan, and per-line quote totals passed');
console.log('Project RPC: four macro tasks, inline client, atomic rollback, no duplicate, isolated client binding; task validation/reopen trigger and version passed');
}finally{await pg.close();}
