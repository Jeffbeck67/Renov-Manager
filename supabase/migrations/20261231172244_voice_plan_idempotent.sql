create table if not exists private.voice_creations (workspace_id uuid not null,user_id uuid not null,request_id uuid not null,fingerprint text not null,result jsonb not null,created_at timestamptz not null default now(),primary key(workspace_id,user_id,request_id));
alter table private.voice_creations enable row level security;
revoke all on private.voice_creations from public,anon,authenticated;
grant select,insert on private.voice_creations to authenticated;
create policy voice_read on private.voice_creations for select to authenticated using (user_id=auth.uid() and private.is_manager(workspace_id));
create policy voice_insert on private.voice_creations for insert to authenticated with check (user_id=auth.uid() and private.is_manager(workspace_id));
CREATE OR REPLACE FUNCTION public.apply_voice_plan(p_workspace uuid, p_request uuid, p_plan jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); fp text; prior private.voice_creations%rowtype; mode text:=p_plan->>'mode'; p uuid; r jsonb; t public.task_templates%rowtype; a uuid; q numeric; h numeric; d date; e date; pri text; ttl text; n int:=0; result jsonb; starts timestamp; ends timestamp; tid uuid;begin
if u is null or not private.is_manager(p_workspace) then raise exception 'Accès refusé';end if;
if p_request is null or jsonb_typeof(p_plan) is distinct from 'object' or length(p_plan::text)>150000 or mode is null or mode not in ('new','existing','independent') or jsonb_typeof(p_plan->'rows') is distinct from 'array' or jsonb_array_length(p_plan->'rows')>50 or (mode<>'new' and jsonb_array_length(p_plan->'rows')=0) then raise exception 'Plan invalide';end if;
fp:=encode(sha256(convert_to(p_plan::text,'UTF8')),'hex');
perform pg_advisory_xact_lock(hashtextextended(p_workspace::text,0));
select * into prior from private.voice_creations where workspace_id=p_workspace and user_id=u and request_id=p_request;
if found then if prior.fingerprint<>fp then raise exception 'Demande déjà utilisée avec un autre contenu';end if;return prior.result;end if;
if mode='new' then
if length(coalesce(p_plan#>>'{draft,name}','')) not between 1 and 250 or length(coalesce(p_plan#>>'{draft,address}',''))>500 or length(coalesce(p_plan#>>'{draft,description}',''))>2000 then raise exception 'Chantier invalide';end if;
p:=public.save_project_with_client(p_workspace,null,p_plan#>>'{draft,name}',nullif(p_plan#>>'{draft,address}',''),nullif(p_plan#>>'{draft,description}',''),'preparation',nullif(p_plan#>>'{draft,client_id}','')::uuid,nullif(p_plan#>>'{draft,new_client_name}',''),null,null);
elsif mode='existing' then
p:=(p_plan->>'project')::uuid;
perform 1 from public.projects where id=p and workspace_id=p_workspace and status in ('preparation','in_progress') for update;
if not found then raise exception 'Chantier indisponible';end if;
end if;
for r in select value from jsonb_array_elements(p_plan->'rows') loop
ttl:=nullif(btrim(r->>'title'),'');a:=nullif(r->>'artisan_id','')::uuid;
if ttl is null or length(ttl)>250 or length(coalesce(r->>'notes',''))>1000 then raise exception 'Tâche invalide';end if;
if a is not null and not exists(select 1 from public.artisans where id=a and workspace_id=p_workspace and active) then raise exception 'Artisan indisponible';end if;
if mode='independent' then
starts:=nullif(r->>'independent_start','')::timestamp;ends:=nullif(r->>'independent_end','')::timestamp;
if length(ttl)>200 then raise exception 'Intitulé trop long';end if;
tid:=public.save_independent_team_task(null,ttl,case when a is null then null else p_workspace end,a,case when a is null then null else 'artisan' end,starts,ends);
if tid is null then raise exception 'Tâche indépendante non créée';end if;
else
q:=nullif(r->>'quantity','')::numeric;h:=nullif(r->>'hours','')::numeric;d:=nullif(r->>'start_date','')::date;e:=nullif(r->>'end_date','')::date;pri:=coalesce(r->>'priority','normal');
if h is not null and (h<=0 or h>100000 or h*60<.001) then raise exception 'Durée invalide';end if;
if pri not in ('low','normal','high','urgent') or (d is not null and e is not null and d>e) then raise exception 'Dates ou priorité invalides';end if;
if nullif(r->>'template_id','') is not null then
select * into t from public.task_templates where workspace_id=p_workspace and id=(r->>'template_id')::uuid and active and version=(r->>'version')::int;
if not found then raise exception 'Modèle modifié ou indisponible';end if;
if q is not null then
tid:=public.create_typed_task_v2(p_workspace,t.id,t.version,p,a,ttl,r->>'notes',pri,d,e,q,coalesce((r->>'generate')::boolean,false),h,1,0);
else
insert into public.tasks(workspace_id,project_id,artisan_id,title,description,priority,start_date,end_date,estimated_minutes,template_id,work_unit) values(p_workspace,p,a,ttl,coalesce(nullif(r->>'notes',''),t.description),pri,d,e,round(h*60,3),t.id,t.unit) returning id into tid;
end if;
else
if q is not null then raise exception 'Quantité sans modèle';end if;
insert into public.tasks(workspace_id,project_id,artisan_id,title,description,priority,start_date,end_date,estimated_minutes) values(p_workspace,p,a,ttl,nullif(r->>'notes',''),pri,d,e,round(h*60,3)) returning id into tid;
end if;
end if;
n:=n+1;
end loop;
result:=jsonb_build_object('project',p,'count',n,'mode',mode);
insert into private.voice_creations(workspace_id,user_id,request_id,fingerprint,result) values(p_workspace,u,p_request,fp,result);
return result;end$function$
;
revoke all on function public.apply_voice_plan(uuid,uuid,jsonb) from public,anon;
grant execute on function public.apply_voice_plan(uuid,uuid,jsonb) to authenticated;
