begin;
insert into auth.users(id,email) values
 ('11000000-0000-0000-0000-000000000001','manager-a@example.invalid'),
 ('11000000-0000-0000-0000-000000000002','artisan-a@example.invalid'),
 ('11000000-0000-0000-0000-000000000003','manager-b@example.invalid'),
 ('11000000-0000-0000-0000-000000000004','member-a@example.invalid');
insert into public.workspaces(id,name) values
 ('22000000-0000-0000-0000-000000000001','Équipe A'),
 ('22000000-0000-0000-0000-000000000002','Équipe B');
insert into public.memberships(workspace_id,user_id,role,active) values
 ('22000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000001','manager',true),
 ('22000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000004','manager',true),
 ('22000000-0000-0000-0000-000000000002','11000000-0000-0000-0000-000000000003','manager',true);
insert into public.artisans(id,workspace_id,name,user_id,active) values
 ('33000000-0000-0000-0000-000000000001','22000000-0000-0000-0000-000000000001','Fiche sans compte',null,true),
 ('33000000-0000-0000-0000-000000000002','22000000-0000-0000-0000-000000000002','Fiche autre équipe',null,true),
 ('33000000-0000-0000-0000-000000000003','22000000-0000-0000-0000-000000000001','Fiche non active',null,false);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11000000-0000-0000-0000-000000000001"}',true);
do $$ begin
  if (select count(*) from public.independent_task_team()) <> 2 then raise exception 'directory not scoped'; end if;
  if not exists (select 1 from public.independent_task_team() where kind='artisan' and not has_access) then raise exception 'card without account not shown'; end if;
  begin
    perform public.save_independent_team_task(null,'Autre équipe','22000000-0000-0000-0000-000000000002',
      '33000000-0000-0000-0000-000000000002','artisan',null,null);
    raise exception 'cross-workspace card assignment allowed';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.save_independent_team_task(null,'Inactive','22000000-0000-0000-0000-000000000001',
      '33000000-0000-0000-0000-000000000003','artisan',null,null);
    raise exception 'inactive card assignment allowed';
  exception when invalid_parameter_value then null;
  end;
end $$;
select public.save_independent_team_task(null,'Cartouches de silicone','22000000-0000-0000-0000-000000000001',
 '33000000-0000-0000-0000-000000000001','artisan','2026-12-22 08:00','2026-12-22 09:00');

select set_config('request.jwt.claims','{"sub":"11000000-0000-0000-0000-000000000004"}',true);
do $$ begin
  if exists (select 1 from public.personal_todos) then raise exception 'another workspace manager sees unlinked assignment'; end if;
end $$;

reset role;
update public.artisans set user_id='11000000-0000-0000-0000-000000000002' where id='33000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11000000-0000-0000-0000-000000000002"}',true);
do $$ begin
 if exists (select 1 from public.personal_todos) then raise exception 'card link without membership granted access'; end if;
end $$;

reset role;
insert into public.memberships(workspace_id,user_id,role,active) values
 ('22000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000002','artisan',true);
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11000000-0000-0000-0000-000000000002"}',true);
do $$
declare target uuid;
begin
 select id into target from public.personal_todos where title='Cartouches de silicone';
 if target is null then raise exception 'linked artisan cannot see own assignment'; end if;
 update public.personal_todos set is_done=true where id=target;
 if not found then raise exception 'linked artisan cannot tick own assignment'; end if;
 delete from public.personal_todos where id=target;
 if found then raise exception 'linked artisan can delete another owner task'; end if;
 if public.save_independent_team_task(target,'Changer titre',null,null,null,null,null) is not null then
   raise exception 'assignee can edit creator fields';
 end if;
 perform public.save_independent_team_task(null,'Échelle','22000000-0000-0000-0000-000000000001',
  '11000000-0000-0000-0000-000000000004','account',null,null);
end $$;

reset role;
update public.memberships set active=false where user_id='11000000-0000-0000-0000-000000000002';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11000000-0000-0000-0000-000000000002"}',true);
do $$ begin
 if exists (select 1 from public.personal_todos where title='Cartouches de silicone') then raise exception 'deactivated membership still reads card assignment'; end if;
 if exists (select 1 from public.independent_task_team()) then raise exception 'deactivated membership reads directory'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
 begin
  perform public.independent_task_team();
  raise exception 'anonymous can read directory';
 exception when insufficient_privilege then null;
 end;
end $$;
rollback;
