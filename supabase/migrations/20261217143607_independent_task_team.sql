-- Let active workspace members choose an active artisan card before it has
-- a linked account. Never grant workspace access or invite an outside user.
begin;

alter table public.personal_todos
 add column assignee_artisan_id uuid references public.artisans(id) on delete set null,
 add constraint independent_task_single_assignee check (assignee_id is null or assignee_artisan_id is null);

create index independent_task_card_idx on public.personal_todos(assignee_artisan_id,is_done,created_at desc,id)
 where assignee_artisan_id is not null;

create function public.independent_task_team()
returns table (workspace_id uuid,workspace_name text,target_id uuid,kind text,user_id uuid,display_name text,role text,has_access boolean)
language sql stable security definer set search_path=''
as $$
  select m.workspace_id,w.name,m.user_id,'account'::text,m.user_id,
         coalesce(nullif(btrim(p.full_name),''),'Membre de l’équipe'),m.role,true
  from public.memberships mine
  join public.memberships m on m.workspace_id=mine.workspace_id and m.active and m.role in ('artisan','manager')
  join public.workspaces w on w.id=m.workspace_id
  left join public.profiles p on p.id=m.user_id
  where mine.user_id=(select auth.uid()) and mine.active and mine.role in ('artisan','manager')
    and m.user_id<>mine.user_id
  union all
  select a.workspace_id,w.name,a.id,'artisan'::text,a.user_id,a.name,'artisan'::text,
         exists(select 1 from public.memberships m where m.workspace_id=a.workspace_id and m.user_id=a.user_id
           and m.active and m.role in ('artisan','manager'))
  from public.memberships mine
  join public.artisans a on a.workspace_id=mine.workspace_id and a.active
  join public.workspaces w on w.id=a.workspace_id
  where mine.user_id=(select auth.uid()) and mine.active and mine.role in ('artisan','manager')
    and a.user_id is distinct from mine.user_id
  order by 2,6,3
$$;
revoke all on function public.independent_task_team() from public,anon,authenticated;
grant execute on function public.independent_task_team() to authenticated;

create function public.is_independent_task_card_recipient(p_workspace uuid,p_creator uuid,p_card uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select exists (select 1 from public.artisans a where a.id=p_card and a.workspace_id=p_workspace and a.active
   and a.user_id=(select auth.uid())
   and public.is_independent_task_recipient(p_workspace,p_creator,a.user_id))
$$;
revoke all on function public.is_independent_task_card_recipient(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.is_independent_task_card_recipient(uuid,uuid,uuid) to authenticated;

create policy independent_task_card_select on public.personal_todos
 for select to authenticated using (assignee_artisan_id is not null
   and public.is_independent_task_card_recipient(workspace_id,user_id,assignee_artisan_id));
create policy independent_task_card_toggle on public.personal_todos
 for update to authenticated using (assignee_artisan_id is not null
   and public.is_independent_task_card_recipient(workspace_id,user_id,assignee_artisan_id))
 with check (assignee_artisan_id is not null
   and public.is_independent_task_card_recipient(workspace_id,user_id,assignee_artisan_id));

create function public.save_independent_team_task(
 p_id uuid,p_title text,p_workspace uuid,p_target uuid,p_kind text,
 p_start timestamp without time zone,p_end timestamp without time zone
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare caller uuid:=auth.uid(); saved uuid; account uuid; card uuid;
begin
 if caller is null then raise insufficient_privilege; end if;
 if p_target is null then
  if p_workspace is not null or p_kind is not null then
   raise exception using errcode='22023',message='invalid_assignee';
  end if;
 elsif p_workspace is null or p_kind is null or not exists (
   select 1 from public.independent_task_team() t
   where t.workspace_id=p_workspace and t.target_id=p_target and t.kind=p_kind
 ) then raise exception using errcode='22023',message='invalid_assignee';
 elsif p_kind='account' then account:=p_target;
 elsif p_kind='artisan' then card:=p_target;
 else raise exception using errcode='22023',message='invalid_assignee';
 end if;
 if p_id is null then
  insert into public.personal_todos(user_id,title,workspace_id,assignee_id,assignee_artisan_id,starts_at,ends_at)
    values(caller,btrim(p_title),p_workspace,account,card,p_start,p_end) returning id into saved;
 else
  update public.personal_todos set title=btrim(p_title),workspace_id=p_workspace,assignee_id=account,
    assignee_artisan_id=card,starts_at=p_start,ends_at=p_end
  where id=p_id and user_id=caller returning id into saved;
 end if;
 return saved;
end;
$$;
revoke all on function public.save_independent_team_task(uuid,text,uuid,uuid,text,timestamp,timestamp) from public,anon,authenticated;
grant execute on function public.save_independent_team_task(uuid,text,uuid,uuid,text,timestamp,timestamp) to authenticated;

commit;
