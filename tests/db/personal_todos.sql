begin;
insert into auth.users(id,email) values
 ('04f793ff-f6a7-477b-9088-f63f520b581f','todo-one@example.invalid'),
 ('8ec2bbee-b5bf-47fd-aa6b-921cf888b1b8','todo-two@example.invalid');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"04f793ff-f6a7-477b-9088-f63f520b581f"}',true);
insert into public.personal_todos(title) values ('Acheter du silicone');
do $$
begin
  if (select count(*) from public.personal_todos where title = 'Acheter du silicone' and not is_done) <> 1 then
    raise exception 'expected one unticked personal todo';
  end if;
  update public.personal_todos set is_done=true;
  if (select count(*) from public.personal_todos where is_done) <> 1 then
    raise exception 'completion did not persist';
  end if;
  update public.personal_todos set is_done=false;
  if exists (select 1 from public.personal_todos where is_done) then
    raise exception 'reopening did not persist';
  end if;
  begin
    insert into public.personal_todos(user_id,title) values ('8ec2bbee-b5bf-47fd-aa6b-921cf888b1b8','Not my list');
    raise exception 'a caller must not provide the owner id';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.personal_todos(title) values ('   ');
    raise exception 'blank title should be rejected';
  exception when check_violation then null;
  end;
end $$;

select set_config('request.jwt.claims','{"sub":"8ec2bbee-b5bf-47fd-aa6b-921cf888b1b8"}',true);
do $$
begin
  if exists (select 1 from public.personal_todos) then
    raise exception 'other user can see the list';
  end if;
  update public.personal_todos set is_done=true;
  if found then raise exception 'other user can update the list'; end if;
  delete from public.personal_todos;
  if found then raise exception 'other user can delete the list'; end if;
  insert into public.personal_todos(title) values ('Récupérer du matériel');
  if (select count(*) from public.personal_todos where title = 'Récupérer du matériel') <> 1 then
    raise exception 'the second user should be able to create a personal item';
  end if;
end $$;

select set_config('request.jwt.claims','{"sub":"04f793ff-f6a7-477b-9088-f63f520b581f"}',true);
do $$
begin
  if exists (select 1 from public.personal_todos where title = 'Récupérer du matériel') then
    raise exception 'first user can see the second list';
  end if;
  delete from public.personal_todos where title = 'Acheter du silicone';
  if not found then raise exception 'owner should be able to delete their own item'; end if;
end $$;

reset role;
set local role anon;
select set_config('request.jwt.claims','{}',true);
do $$
begin
  begin
    perform 1 from public.personal_todos;
    raise exception 'anonymous user can access the table';
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;
