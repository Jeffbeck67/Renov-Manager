-- Keep earlier signed snapshots intact. Photos are small JPEGs, copied into
-- the immutable snapshot on signature, never fetched via public URLs.
alter table public.reception_reservations add column photo_jpeg text
  check (photo_jpeg is null or (octet_length(photo_jpeg) between 32 and 96000
    and left(photo_jpeg,4)='/9j/' and right(encode(decode(photo_jpeg,'base64'),'hex'),4)='ffd9'));
grant update (photo_jpeg) on public.reception_reservations to authenticated;

create function private.limit_receipt_photos() returns trigger language plpgsql
set search_path='' as $$
begin
 if new.photo_jpeg is not null then
  perform 1 from public.project_receptions where id=new.reception_id and workspace_id=new.workspace_id for update;
  if (select count(*) from public.reception_reservations where reception_id=new.reception_id
      and workspace_id=new.workspace_id and id<>new.id and photo_jpeg is not null)>=6 then
    raise exception using errcode='22023',message='photo_limit';
  end if;
 end if;
 return new;
end$$;
revoke all on function private.limit_receipt_photos() from public,anon,authenticated;
create trigger limit_receipt_photos before insert or update of photo_jpeg on public.reception_reservations
 for each row execute function private.limit_receipt_photos();

-- The explicit button is a POST. Link prefetches and GET requests create nothing.
create function public.open_project_reception(p_workspace uuid,p_project uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
declare selected uuid; state text;
begin
 if not exists (select from public.memberships where user_id=auth.uid() and workspace_id=p_workspace
     and role='manager' and active) then raise insufficient_privilege;end if;
 perform pg_advisory_xact_lock(hashtextextended(p_workspace::text,0));
 select status into state from public.projects where id=p_project and workspace_id=p_workspace for update;
 if not found then raise insufficient_privilege;end if;
 select r.id into selected from public.project_receptions r
 left join public.reception_signed_records s on s.reception_id=r.id and s.workspace_id=r.workspace_id
 where r.workspace_id=p_workspace and r.project_id=p_project
 order by (s.reception_id is null and r.status='draft') desc, r.visit_date desc,s.signed_at desc nulls last,r.id limit 1;
 if selected is null then
   if state='archived' then raise exception using errcode='22023',message='archived';end if;
   insert into public.project_receptions(workspace_id,project_id,visit_date)
    values(p_workspace,p_project,(now() at time zone 'Europe/Paris')::date) returning id into selected;
 end if;
 return selected;
end$$;
revoke all on function public.open_project_reception(uuid,uuid) from public,anon;
grant execute on function public.open_project_reception(uuid,uuid) to authenticated;

-- The preview, signature and all later PDF exports use the same frozen data.
CREATE OR REPLACE FUNCTION public.reception_signing_preview(p_reception uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'data', payload,
    'hash', encode(sha256(convert_to(payload::text,'UTF8')),'hex')
  )
  from (
    select jsonb_build_object(
      'reception_id', r.id, 'workspace_id', r.workspace_id, 'project_id', r.project_id,
      'date', r.visit_date, 'status', r.status, 'notes', r.notes, 'version',r.version,
      'project', p.name, 'address', p.address, 'client', c.name, 'client_address', c.address,
      'company', w.name, 'company_details', concat_ws(' · ',w.address,w.registration),
      'works', coalesce((
        select jsonb_agg(t.title order by t.title,t.id)
        from public.tasks t
        where t.workspace_id = r.workspace_id and t.project_id = r.project_id and t.status='done'
      ),'[]'::jsonb),
      'reserves', coalesce((
        select jsonb_agg(jsonb_build_object('title',v.title,'description',v.description,'photo_jpeg',v.photo_jpeg,
            'due_date',v.due_date,'resolved_at',v.resolved_at) order by v.id)
        from public.reception_reservations v
        where v.reception_id = r.id and v.workspace_id = r.workspace_id and v.project_id = r.project_id
      ),'[]'::jsonb)
    ) payload
    from public.project_receptions r
    join public.projects p on p.id=r.project_id and p.workspace_id=r.workspace_id
    join public.workspaces w on w.id=r.workspace_id
    left join public.clients c on c.id=p.client_id and c.workspace_id=p.workspace_id
    where r.id=p_reception and exists (
      select 1 from public.memberships m where m.workspace_id=r.workspace_id and m.user_id=(select auth.uid())
        and m.active and m.role='manager'
    )
  ) source
$function$;

-- Closing the site is separate from signing. The existing guard also checks
-- that all tasks were completed and validated.
create function public.close_received_project(p_workspace uuid,p_reception uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
declare pid uuid;
begin
 if not exists(select from public.memberships where user_id=auth.uid() and workspace_id=p_workspace
    and active and role='manager') then raise insufficient_privilege;end if;
 perform pg_advisory_xact_lock(hashtextextended(p_workspace::text,0));
 select r.project_id into pid from public.project_receptions r join public.reception_signed_records s
   on s.reception_id=r.id and s.workspace_id=r.workspace_id
   where r.workspace_id=p_workspace and r.id=p_reception and s.outcome in ('accepted','reserved');
 if pid is null or exists(select from public.reception_reservations where workspace_id=p_workspace
   and project_id=pid and resolved_at is null) or exists(
    select from public.project_receptions other left join public.reception_signed_records sg
      on sg.reception_id=other.id and sg.workspace_id=p_workspace
    where other.workspace_id=p_workspace and other.project_id=pid and other.id<>p_reception
      and (sg.signed_at>(select signed_at from public.reception_signed_records where reception_id=p_reception)
        or (sg.reception_id is null and other.status='draft'))
   ) then raise exception using errcode='22023',message='not_ready';end if;
 update public.project_receptions set status='closed' where id=p_reception and workspace_id=p_workspace;
 if not found then raise insufficient_privilege;end if;
 update public.projects set status='closed' where id=pid and workspace_id=p_workspace and status<>'archived';
 if not found then raise insufficient_privilege;end if;
 return pid;
end$$;
revoke all on function public.close_received_project(uuid,uuid) from public,anon;
grant execute on function public.close_received_project(uuid,uuid) to authenticated;
