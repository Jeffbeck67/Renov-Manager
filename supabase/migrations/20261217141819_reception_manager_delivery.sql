-- First release: the only destination is the signing manager's confirmed account.
-- No client address is read and no old PV is queued.
begin;
create table public.reception_manager_delivery (
  id uuid primary key default gen_random_uuid(),
  reception_id uuid not null unique references public.reception_signed_records(reception_id) on delete restrict,
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  manager_id uuid not null,
  recipient text not null check (char_length(recipient) between 3 and 254 and recipient !~ '[[:space:][:cntrl:]]'),
  status text not null default 'queued' check (status in ('queued','sending','accepted','retryable','rejected')),
  attempts integer not null default 0 check (attempts between 0 and 8),
  first_attempt_at timestamptz,
  last_attempt_at timestamptz,
  accepted_at timestamptz,
  provider_id text,
  lease uuid,
  created_at timestamptz not null default now()
);
create index reception_manager_delivery_manager_idx on public.reception_manager_delivery(workspace_id,manager_id);
alter table public.reception_manager_delivery enable row level security;
revoke all on table public.reception_manager_delivery from public, anon, authenticated;
grant select(reception_id,recipient,status,attempts,first_attempt_at,last_attempt_at,accepted_at)
  on table public.reception_manager_delivery to authenticated;
create policy reception_manager_delivery_reader on public.reception_manager_delivery for select to authenticated
  using (manager_id=(select auth.uid()) and exists (
    select 1 from public.memberships m where m.workspace_id=reception_manager_delivery.workspace_id
      and m.user_id=(select auth.uid()) and m.active and m.role='manager'
  ));

create function public.sign_reception_queue_manager_email(
 p_reception uuid,p_hash text,p_outcome text,p_client text,p_manager text,
 p_client_strokes jsonb,p_manager_strokes jsonb,p_consent boolean,p_expected_manager_email text
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare address text; signed uuid;
begin
 select lower(btrim(u.email)) into address from auth.users u
   where u.id=(select auth.uid()) and u.email_confirmed_at is not null;
 if address is null or char_length(address) not between 3 and 254
   or address !~ '^[^@[:space:][:cntrl:]]+@[^@[:space:][:cntrl:]]+\.[^@[:space:][:cntrl:]]+$'
   or address is distinct from lower(btrim(p_expected_manager_email)) then
   raise exception using errcode='22023', message='manager_address_changed';
 end if;
 signed:=public.record_reception_signature(p_reception,p_hash,p_outcome,p_client,p_manager,p_client_strokes,p_manager_strokes,p_consent);
 if signed is not null then
   insert into public.reception_manager_delivery(reception_id,workspace_id,manager_id,recipient)
     select r.reception_id,r.workspace_id,r.signed_by,address from public.reception_signed_records r
     where r.reception_id=signed and r.signed_by=(select auth.uid());
 end if;
 return signed;
end
$$;
revoke all on function public.sign_reception_queue_manager_email(uuid,text,text,text,text,jsonb,jsonb,boolean,text) from public, anon, authenticated;
grant execute on function public.sign_reception_queue_manager_email(uuid,text,text,text,text,jsonb,jsonb,boolean,text) to authenticated;

-- Only the app server can claim an attempt or acknowledge the provider response.
-- The unique job ID becomes the provider idempotency key.
create function public.claim_reception_manager_email(p_reception uuid,p_manager uuid,p_expected_recipient text)
returns table (job_id uuid, destination text, job_lease uuid)
language sql security definer set search_path = ''
as $$
 update public.reception_manager_delivery d
 set status='sending', attempts=d.attempts+1, lease=gen_random_uuid(),
     first_attempt_at=coalesce(d.first_attempt_at,now()), last_attempt_at=now()
 where d.reception_id=p_reception and d.manager_id=p_manager and d.recipient=p_expected_recipient
   and (d.status in ('queued','retryable') or (d.status='sending' and d.last_attempt_at<now()-interval '2 minutes'))
   and d.attempts<8 and (d.first_attempt_at is null or d.first_attempt_at>now()-interval '23 hours')
   and exists (select 1 from public.memberships m where m.workspace_id=d.workspace_id
         and m.user_id=p_manager and m.active and m.role='manager')
   and exists (select 1 from auth.users u where u.id=p_manager and u.email_confirmed_at is not null
         and lower(btrim(u.email))=d.recipient)
 returning d.id,d.recipient,d.lease
$$;
revoke all on function public.claim_reception_manager_email(uuid,uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.claim_reception_manager_email(uuid,uuid,text) to service_role;

create function public.finish_reception_manager_email(p_job uuid,p_lease uuid,p_status text,p_provider text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
 if p_status is null or p_status not in ('accepted','retryable','rejected') or
   (p_status='accepted' and (p_provider is null or char_length(p_provider) not between 1 and 200)) then
   raise invalid_parameter_value;
 end if;
 update public.reception_manager_delivery
 set status=p_status, lease=null,
     provider_id=case when p_status='accepted' then p_provider else null end,
     accepted_at=case when p_status='accepted' then now() else null end
 where id=p_job and lease=p_lease and status='sending';
 return found;
end
$$;
revoke all on function public.finish_reception_manager_email(uuid,uuid,text,text) from public, anon, authenticated, service_role;
grant execute on function public.finish_reception_manager_email(uuid,uuid,text,text) to service_role;
commit;
