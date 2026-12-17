begin;
insert into auth.users(id,email) values
 ('10000000-0000-0000-0000-000000000001','manager@example.invalid'),
 ('10000000-0000-0000-0000-000000000002','artisan@example.invalid'),
 ('10000000-0000-0000-0000-000000000003','teammate@example.invalid'),
 ('10000000-0000-0000-0000-000000000004','outsider@example.invalid');
insert into public.workspaces values
 ('20000000-0000-0000-0000-000000000001','Équipe test'),
 ('20000000-0000-0000-0000-000000000002','Autre équipe');
insert into public.memberships values
 ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','manager',true),
 ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002','artisan',true),
 ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000003','artisan',true),
 ('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000004','manager',true);

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000001"}',true);
insert into public.personal_todos(title) values ('Tâche privée historique');
select public.save_independent_task(null, 'Nacelle', '20000000-0000-0000-0000-000000000001',
 '10000000-0000-0000-0000-000000000002','2026-12-22 08:00','2026-12-22 09:30');
do $$
begin
  if (select count(*) from public.independent_task_teammates()) <> 2 then raise exception 'directory scope'; end if;
  if (select count(*) from public.personal_todos) <> 2 then raise exception 'owner read'; end if;
  begin
    perform public.save_independent_task(null,'Autre équipe','20000000-0000-0000-0000-000000000002',
      '10000000-0000-0000-0000-000000000004',null,null);
    raise exception 'cross-workspace assignment allowed';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.save_independent_task(null,'Créneau inversé',null,null,'2026-12-22 08:00','2026-12-22 07:30');
    raise exception 'inverted slot allowed';
  exception when check_violation then null;
  end;
end $$;

select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000002"}',true);
do $$
declare target uuid;
begin
  select id into target from public.personal_todos where title = 'Nacelle';
  if target is null or (select count(*) from public.personal_todos) <> 1 then raise exception 'assignee read'; end if;
  if public.save_independent_task(target,'Edit interdit',null,null,null,null) is not null then raise exception 'assignee edit'; end if;
  begin
    update public.personal_todos set assignee_id=null where id=target;
    raise exception 'assignee can alter routing';
  exception when insufficient_privilege then null;
  end;
  delete from public.personal_todos where id=target;
  if found then raise exception 'assignee delete'; end if;
  update public.personal_todos set is_done=true where id=target;
  if not found then raise exception 'assignee cannot complete'; end if;
  perform public.save_independent_task(null,'Réserver départ','20000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',null,null);
end $$;

select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000003"}',true);
do $$ begin
  if exists (select 1 from public.personal_todos) then raise exception 'other teammate read'; end if;
end $$;

select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000001"}',true);
do $$
declare target uuid;
begin
  if (select count(*) from public.personal_todos) <> 3 then raise exception 'artisan to manager assignment'; end if;
  select id into target from public.personal_todos where title='Nacelle' and is_done;
  if target is null then raise exception 'completion not shared'; end if;
  if public.save_independent_task(target,'Nacelle personnelle',null,null,null,null) is null then raise exception 'owner edit'; end if;
end $$;

select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000002"}',true);
do $$ begin
  if exists (select 1 from public.personal_todos where title like 'Nacelle%') then raise exception 'removed assignee sees task'; end if;
end $$;

reset role;
update public.memberships set active=false where user_id='10000000-0000-0000-0000-000000000002';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"10000000-0000-0000-0000-000000000001"}',true);
do $$ begin
  if exists (select 1 from public.personal_todos where title='Réserver départ') then raise exception 'former teammate assignment leaked'; end if;
  if (select count(*) from public.independent_task_teammates()) <> 1 then raise exception 'disabled teammate in directory'; end if;
end $$;

reset role;
set local role anon;
select set_config('request.jwt.claims','{}',true);
do $$
begin
  begin
    perform public.independent_task_teammates();
    raise exception 'anonymous directory access';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.save_independent_task(null,'Accès anonyme',null,null,null,null);
    raise exception 'anonymous write';
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;
