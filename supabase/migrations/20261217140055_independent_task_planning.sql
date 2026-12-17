-- Backwards compatible: existing rows remain personal and are not rewritten.
begin;

alter table public.personal_todos
  add column workspace_id uuid references public.workspaces(id) on delete set null,
  add column assignee_id uuid references auth.users(id) on delete set null,
  add column starts_at timestamp without time zone,
  add column ends_at timestamp without time zone,
  add constraint personal_todos_plan_check check (
    (starts_at is null and ends_at is null)
    or (starts_at is not null and ends_at is not null and ends_at > starts_at
        and ends_at - starts_at <= interval '30 days'
        and starts_at >= timestamp '2000-01-01' and ends_at < timestamp '2100-01-01')
  );

create index personal_todos_assignee_order_idx
  on public.personal_todos (assignee_id, is_done, created_at desc, id)
  where assignee_id is not null;

-- A directory limited to active teammates. No email, phone or auth metadata.
create function public.independent_task_teammates()
returns table (workspace_id uuid, workspace_name text, user_id uuid, display_name text, role text)
language sql stable security definer set search_path = ''
as $$
  select m.workspace_id, w.name, m.user_id,
         coalesce(nullif(btrim(p.full_name), ''), 'Membre de l’équipe'), m.role
  from public.memberships mine
  join public.memberships m on m.workspace_id = mine.workspace_id and m.active
  join public.workspaces w on w.id = m.workspace_id
  left join public.profiles p on p.id = m.user_id
  where mine.user_id = (select auth.uid()) and mine.active and mine.role in ('artisan', 'manager')
    and m.user_id <> mine.user_id and m.role in ('artisan', 'manager')
  order by w.name, p.full_name, m.user_id, m.workspace_id
$$;
revoke all on function public.independent_task_teammates() from public, anon, authenticated;
grant execute on function public.independent_task_teammates() to authenticated;

-- Only the explicitly assigned member can see the shared task, and only while
-- both they and the creator are still active in the specified workspace.
create function public.is_independent_task_recipient(p_workspace uuid, p_creator uuid, p_recipient uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce(p_recipient = (select auth.uid()), false)
    and exists (
      select 1 from public.memberships mine
      join public.memberships creator on creator.workspace_id = mine.workspace_id
      where mine.workspace_id = p_workspace and mine.user_id = (select auth.uid())
        and creator.user_id = p_creator
        and mine.active and mine.role in ('artisan', 'manager')
        and creator.active and creator.role in ('artisan', 'manager')
    )
$$;
revoke all on function public.is_independent_task_recipient(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.is_independent_task_recipient(uuid,uuid,uuid) to authenticated;

create policy independent_task_recipient_select on public.personal_todos
  for select to authenticated using (
    assignee_id = (select auth.uid()) and public.is_independent_task_recipient(workspace_id, user_id, assignee_id)
  );
-- The only directly updatable column remains is_done. Assignments and plans
-- are editable exclusively by the original creator through the validated RPC.
create policy independent_task_recipient_toggle on public.personal_todos
  for update to authenticated using (
    assignee_id = (select auth.uid()) and public.is_independent_task_recipient(workspace_id, user_id, assignee_id)
  ) with check (
    assignee_id = (select auth.uid()) and public.is_independent_task_recipient(workspace_id, user_id, assignee_id)
  );

create function public.save_independent_task(
  p_id uuid, p_title text, p_workspace uuid, p_assignee uuid,
  p_start timestamp without time zone, p_end timestamp without time zone
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  saved uuid;
begin
  if caller is null then raise insufficient_privilege; end if;
  if (p_workspace is null) <> (p_assignee is null) or (
    p_assignee is not null and not exists (
      select 1 from public.independent_task_teammates() t
      where t.workspace_id = p_workspace and t.user_id = p_assignee
    )
  ) then
    raise exception using errcode = '22023', message = 'invalid_assignee';
  end if;
  if p_id is null then
    insert into public.personal_todos (user_id,title,workspace_id,assignee_id,starts_at,ends_at)
      values (caller,btrim(p_title),p_workspace,p_assignee,p_start,p_end)
      returning id into saved;
  else
    update public.personal_todos
      set title=btrim(p_title), workspace_id=p_workspace, assignee_id=p_assignee,
          starts_at=p_start, ends_at=p_end
      where id=p_id and user_id=caller
      returning id into saved;
  end if;
  return saved;
end;
$$;
revoke all on function public.save_independent_task(uuid,text,uuid,uuid,timestamp,timestamp) from public, anon, authenticated;
grant execute on function public.save_independent_task(uuid,text,uuid,uuid,timestamp,timestamp) to authenticated;

commit;
