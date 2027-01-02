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
await pg.exec(await fs.readFile(new URL('../../../supabase/baselines/v41.translation.sql',import.meta.url),'utf8'));
await pg.exec(await fs.readFile(new URL('../../../supabase/migrations/20261231172244_voice_plan_idempotent.sql',import.meta.url),'utf8'));
const one=async(s,params=[]) => (await pg.query(s,params)).rows[0];
assert.deepEqual(await one("select (select count(*)::int from pg_tables where schemaname='public' and rowsecurity) public_tables, (select count(*)::int from pg_policies where schemaname in ('public','storage')) policies, (select count(*)::int from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private')) routines"),{public_tables:24,policies:70,routines:63});
await pg.exec(await fs.readFile(new URL('../../../supabase/migrations/20270101160213_material_checklists.sql',import.meta.url),'utf8'));
await pg.exec(await fs.readFile(new URL('../../../supabase/migrations/20270101210753_mobile_reception.sql',import.meta.url),'utf8'));
const relations=(await pg.query(
  "select format('%I.%I',schemaname,tablename) qualified_name from pg_tables where schemaname in ('public','private') order by 1"
)).rows;
assert.equal(relations.length,28);
for (const {qualified_name} of relations) {
  assert.deepEqual(await one('select count(*)::int as rows from '+qualified_name),{rows:0},qualified_name);
}
console.log('Schema restored with translation quotas and voice assistant. After checklists: 28 empty tables.');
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
const freshPlan=(plan)=>one("select public.apply_voice_plan($1,gen_random_uuid(),$2::jsonb) as result",[wid,JSON.stringify(plan)]);
await assert.rejects(freshPlan({mode:'new',draft:{name:'Rollback vocal'},rows:[{title:'Travaux'},{title:''}]}),/Tâche invalide/);
assert.equal((await one("select count(*)::int n from public.projects where name='Rollback vocal'")).n,0);
const newPlan=await freshPlan({mode:'new',draft:{name:'Plan vocal'},rows:[{title:'Travaux'}]});
assert.equal(newPlan.result.count,1);
const independent=await freshPlan({mode:'independent',rows:[{title:'Courses',artisan_id:artisan.id}]});
assert.equal(independent.result.count,1);
assert.equal((await one("select count(*)::int n from public.personal_todos where title='Courses' and assignee_artisan_id=$1",[artisan.id])).n,1);
for (const quota of ['reserve_translation','reserve_ai_request']) {
  const reserve=()=>one('select public.'+quota+'($1)',[wid]);
  await reserve(); await reserve();
  await assert.rejects(reserve(),/Limite/);
}
console.log('New project, atomic rollback, independent task and per-minute quotas passed');
const visit=async project=>(await one("select public.open_project_reception($1,$2) id",[wid,project])).id;
const receipt=await visit(p.id);
assert.equal(await visit(p.id),receipt);
const preview=async id=>(await one("select public.reception_signing_preview($1) doc",[id])).doc;
const before=await preview(receipt);
const stroke=JSON.stringify([[[0,0],[0.4,0.6]]]);
const sign=(id,hash,outcome)=>one("select public.record_reception_signature($1,$2,$3,'Client','Manager',$4::jsonb,$4::jsonb,true) id",[id,hash,outcome,stroke]);
const closePV=id=>one("select public.close_received_project($1,$2) id",[wid,id]);
const jpeg=Buffer.from([255,216,255,...Array(26).fill(0),255,217]).toString('base64');
const reserve=await one("insert into public.reception_reservations(workspace_id,project_id,reception_id,title,photo_jpeg) values ($1,$2,$3,'Joint',$4) returning id",[wid,p.id,receipt,jpeg]);
const after=await preview(receipt);
assert.equal(after.data.reserves[0].photo_jpeg,jpeg);
await assert.rejects(sign(receipt,before.hash,'accepted'),/reception_changed/);
await assert.rejects(sign(receipt,after.hash,'accepted'),/inconsistent/);
assert.equal((await sign(receipt,after.hash,'reserved')).id,receipt);
assert.equal((await sign(receipt,after.hash,'reserved')).id,null);
assert.equal(await visit(p.id),receipt);
await assert.rejects(closePV(receipt),/not_ready/);
await one("update public.reception_reservations set resolved_at=now() where id=$1",[reserve.id]);
await assert.rejects(closePV(receipt),/validées/);
assert.equal((await one("select snapshot from public.reception_signed_records where reception_id=$1",[receipt])).snapshot.reserves[0].resolved_at,null);
const done=await create("PV terminé",null,null,[{title:'Plomberie'}]);
await one("update public.tasks set status='done' where project_id=$1",[done.id]);
await one("update public.tasks set validated_at=now() where project_id=$1",[done.id]);
const ready=await visit(done.id),doc=await preview(ready);
assert.deepEqual(doc.data.works,['Plomberie']);
await sign(ready,doc.hash,'accepted');
assert.equal((await closePV(ready)).id,done.id);
assert.equal((await one("select status from public.projects where id=$1",[done.id])).status,'closed');
const shots=await create('Pièces jointes',null,null,[{title:'Test'}]);
const photoVisit=await visit(shots.id);
const addShot=photo=>one("insert into public.reception_reservations(workspace_id,project_id,reception_id,title,photo_jpeg) values ($1,$2,$3,'Image',$4)",[wid,shots.id,photoVisit,photo]);
await assert.rejects(addShot('abc'),/check constraint/);
for(let i=0;i<6;i++)await addShot(jpeg);
await assert.rejects(addShot(jpeg),/photo_limit/);
await addShot(null);
const refused=await visit(newPlan.result.project);
await sign(refused,(await preview(refused)).hash,'refused');
await assert.rejects(closePV(refused),/not_ready/);
console.log('Receipt reuse, stale preview, reservations, photos, signed snapshot, refusal and explicit closure passed');
const table='public.material_checklist_items';
const add=(key,label)=>one('insert into '+table+'(workspace_id,list_key,label) values ($1,$2,$3) returning id,version,checked',[wid,key,label]);
for(const key of ['protection','hapsheim','garage1','garage2','garage3']) await add(key,'Bâche');
const truck=await add('truck','Bâche');
assert.equal(truck.checked,false);
await assert.rejects(add('truck',' bâche '),/duplicate key/);
await assert.rejects(add('unknown','Bâche'),/check constraint/);
assert.deepEqual(await one('update '+table+' set checked=true where id=$1 and version=1 returning version,checked',[truck.id]),{version:2,checked:true});
assert.equal(await one('update '+table+' set checked=false where id=$1 and version=1 returning id',[truck.id]),undefined);
assert.equal((await one('select count(*)::int n from '+table+' where checked')).n,1);
assert.equal((await one('select count(*)::int n from '+table+' where workspace_id<>$1',[wid])).n,0);
await pg.exec("reset role; update public.memberships set active=false where workspace_id='00000000-0000-4000-8000-000000000001' and role='manager'; set role authenticated");
assert.equal((await one('select count(*)::int n from '+table)).n,0);
await assert.rejects(add('garage1','Interdit'),/row-level security/);
await pg.exec("reset role; update public.memberships set active=true where workspace_id='00000000-0000-4000-8000-000000000001' and role='manager'; set role authenticated");
assert.deepEqual(await one('delete from '+table+' where id=$1 and version=2 returning id',[truck.id]),{id:truck.id});
await pg.exec("select set_config('request.jwt.claims','{\"sub\":\"00000000-0000-4000-8000-000000000012\"}',false)");
assert.equal((await one('select count(*)::int n from '+table)).n,0);
await assert.rejects(add('truck','Nouveau'),/row-level security/);
assert.equal(await one('delete from '+table+' returning id'),undefined);
await assert.rejects(visit(p.id));
assert.equal(await preview(receipt),null);
await assert.rejects(closePV(receipt));
await assert.rejects(freshPlan(voice),/Accès refusé/);
await one('select public.reserve_translation($1)',[wid]);
await assert.rejects(one("select public.reserve_translation('00000000-0000-4000-8000-000000000002')"),/Accès refusé/);
console.log('Six separate lists, duplicates, stale version, inactive manager, deletion and artisan restrictions passed');
console.log('Column ACL, accountless artisan, and per-line quote totals passed');
console.log('Project RPC: four macro tasks, inline client, atomic rollback, no duplicate, isolated client binding; task validation/reopen trigger and version passed');
}finally{await pg.close();}
