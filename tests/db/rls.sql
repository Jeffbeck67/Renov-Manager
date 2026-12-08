-- Tests des règles de sécurité : toute assertion fausse arrête le script
\set ON_ERROR_STOP on
set client_min_messages = notice;

insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a', 'chef@a.test'),
 ('00000000-0000-0000-0000-00000000000b', 'ouvrier@a.test'),
 ('00000000-0000-0000-0000-00000000000c', 'chef@b.test');

create function public.t_as(p uuid) returns void language sql as
$$ select set_config('request.jwt.claims', json_build_object('sub', p)::text, false) $$;
create function public.t_ok(cond boolean, label text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'ÉCHEC : %', label; end if; raise notice 'ok - %', label; end $$;
create function public.t_denied(q text, label text) returns void language plpgsql as $$
declare n bigint;
begin
  begin execute q; get diagnostics n = row_count;
  exception when others then raise notice 'ok - % (refusé)', label; return; end;
  if n > 0 then raise exception 'ÉCHEC : % (autorisé)', label; end if;
  raise notice 'ok - % (aucune ligne)', label;
end $$;
grant execute on function public.t_as(uuid), public.t_ok(boolean, text), public.t_denied(text, text) to authenticated;

set role authenticated;
select t_as('00000000-0000-0000-0000-00000000000a');
select create_company('Entreprise A');
insert into invitations (email, role) values ('ouvrier@a.test', 'worker');
select token as tok from invitations \gset
select t_as('00000000-0000-0000-0000-00000000000c');
select t_denied(format('select accept_invitation(%L)', :'tok'), 'invitation volée par une autre adresse');
select create_company('Entreprise B');
select t_as('00000000-0000-0000-0000-00000000000b');
select accept_invitation(:'tok');

select t_as('00000000-0000-0000-0000-00000000000a');
insert into projects (name) values ('Villa A') returning id as pa \gset
insert into tasks (project_id, title, assignee_id) values (:'pa', 'Assignée', '00000000-0000-0000-0000-00000000000b') returning id as t1 \gset
insert into tasks (project_id, title) values (:'pa', 'Libre') returning id as t2 \gset
insert into task_materials (task_id, label) values (:'t1', 'Casque') returning id as m1 \gset
insert into quotes (project_id, number) values (:'pa', 'D-1');
select t_ok((select count(*) = 2 from tasks), 'le manager lit ses tâches');
select t_denied(format('insert into tasks (project_id, title, assignee_id) values (%L, %L, %L)', :'pa', 'x', '00000000-0000-0000-0000-00000000000c'), 'affectation à un membre d''une autre entreprise');

select t_as('00000000-0000-0000-0000-00000000000b');
select t_ok((select count(*) = 1 from projects), 'l''ouvrier voit le chantier');
select t_ok((select count(*) = 0 from quotes), 'l''ouvrier ne voit pas les devis');
update tasks set status = 'en_cours' where id = :'t1';
select t_ok((select status = 'en_cours' from tasks where id = :'t1'), 'l''ouvrier change le statut de sa tâche');
update task_materials set checked = true where id = :'m1';
select t_ok((select checked from task_materials where id = :'m1'), 'l''ouvrier pointe son matériel');
select t_denied(format('update tasks set title = %L where id = %L', 'pirate', :'t1'), 'l''ouvrier renomme une tâche');
select t_denied(format('update tasks set status = %L where id = %L', 'terminee', :'t2'), 'l''ouvrier modifie la tâche d''un autre');
select t_denied('insert into projects (name) values (''x'')', 'l''ouvrier crée un chantier');
select t_denied('update profiles set role = ''manager''', 'l''ouvrier se promeut');
select t_denied('select set_member_role(''00000000-0000-0000-0000-00000000000a'', ''worker'')', 'l''ouvrier change un rôle');

select t_as('00000000-0000-0000-0000-00000000000c');
select t_ok((select count(*) = 0 from projects), 'B ne voit pas les chantiers de A');
select t_ok((select count(*) = 0 from tasks) and (select count(*) = 0 from task_materials), 'B ne voit ni tâches ni matériel de A');
select t_ok((select count(*) = 1 from profiles), 'B ne voit pas les membres de A');
select t_denied(format('insert into tasks (project_id, title) values (%L, %L)', :'pa', 'x'), 'B ajoute une tâche chez A');
select t_denied(format('insert into task_materials (task_id, label) values (%L, %L)', :'t1', 'x'), 'B ajoute du matériel chez A');
select t_denied(format('delete from projects where id = %L', :'pa'), 'B supprime un chantier de A');
select company_id as cb from profiles where id = auth.uid() \gset
select t_as('00000000-0000-0000-0000-00000000000a');
select company_id as ca from profiles where id = auth.uid() \gset
insert into storage.objects (bucket_id, name) values ('chantier', :'ca' || '/p/photo.jpg');
select t_denied(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'chantier', :'cb' || '/p/x.jpg'), 'A écrit dans le dossier de B');
select t_as('00000000-0000-0000-0000-00000000000c');
select t_ok((select count(*) = 0 from storage.objects), 'B ne voit pas les fichiers de A');

select t_as('00000000-0000-0000-0000-00000000000a');
select remove_member('00000000-0000-0000-0000-00000000000b');
select t_ok((select assignee_id is null from tasks where id = :'t1'), 'retrait d''un membre : tâches désaffectées');
select t_as('00000000-0000-0000-0000-00000000000b');
select t_ok((select count(*) = 0 from projects), 'le membre retiré n''a plus accès');
