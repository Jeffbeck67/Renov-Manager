-- Only the app server can read or change encrypted Gmail authorizations.
begin;
create table public.reception_gmail_connections (
 manager_id uuid primary key references auth.users(id) on delete cascade,
 email text not null check(length(email) between 3 and 254),
 encrypted_refresh_token text not null check(length(encrypted_refresh_token) between 32 and 16000),
 connected_at timestamptz not null default now()
);
alter table public.reception_gmail_connections enable row level security;
revoke all on table public.reception_gmail_connections from public, anon, authenticated, service_role;
grant select,insert,update,delete on table public.reception_gmail_connections to service_role;

alter table public.reception_manager_delivery
 add column transport text not null default 'resend' check(transport in ('resend','gmail'));
grant select(transport) on table public.reception_manager_delivery to authenticated;
alter table public.reception_manager_delivery
 drop constraint reception_manager_delivery_status_check,
 add constraint reception_manager_delivery_status_check check (status in ('queued','sending','accepted','retryable','rejected','uncertain'));

create function public.sign_reception_queue_gmail(
 p_reception uuid,p_hash text,p_outcome text,p_client text,p_manager text,
 p_client_strokes jsonb,p_manager_strokes jsonb,p_consent boolean,p_expected_manager_email text
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare signed uuid;
begin
 if not exists (
  select 1 from public.reception_gmail_connections c
  where c.manager_id=(select auth.uid()) and c.email=lower(btrim(p_expected_manager_email))
 ) then raise exception using errcode='22023', message='manager_gmail_not_connected'; end if;
 signed:=public.sign_reception_queue_manager_email(p_reception,p_hash,p_outcome,p_client,p_manager,
    p_client_strokes,p_manager_strokes,p_consent,p_expected_manager_email);
 if signed is not null then
  update public.reception_manager_delivery set transport='gmail' where reception_id=signed and manager_id=(select auth.uid());
 end if;
 return signed;
end
$$;
revoke all on function public.sign_reception_queue_gmail(uuid,text,text,text,text,jsonb,jsonb,boolean,text) from public, anon, authenticated;
grant execute on function public.sign_reception_queue_gmail(uuid,text,text,text,text,jsonb,jsonb,boolean,text) to authenticated;

-- Preserve Resend-only idempotent reclaim. Gmail jobs are never reclaimed
-- from "sending", because Gmail does not provide the same idempotency guarantee.
create or replace function public.claim_reception_manager_email(p_reception uuid,p_manager uuid,p_expected_recipient text)
returns table (job_id uuid, destination text, job_lease uuid)
language sql security definer set search_path = ''
as $$
 update public.reception_manager_delivery d
 set status='sending', attempts=d.attempts+1, lease=gen_random_uuid(),
     first_attempt_at=coalesce(d.first_attempt_at,now()), last_attempt_at=now()
 where d.reception_id=p_reception and d.manager_id=p_manager and d.recipient=p_expected_recipient and d.transport='resend'
   and (d.status in ('queued','retryable') or (d.status='sending' and d.last_attempt_at<now()-interval '2 minutes'))
   and d.attempts<8 and (d.first_attempt_at is null or d.first_attempt_at>now()-interval '23 hours')
   and exists (select 1 from public.memberships m where m.workspace_id=d.workspace_id
         and m.user_id=p_manager and m.active and m.role='manager')
   and exists (select 1 from auth.users u where u.id=p_manager and u.email_confirmed_at is not null
         and lower(btrim(u.email))=d.recipient)
 returning d.id,d.recipient,d.lease
$$;

create function public.claim_reception_gmail(p_reception uuid,p_manager uuid,p_expected_recipient text)
returns table (job_id uuid, destination text, job_lease uuid)
language sql security definer set search_path = ''
as $$
 update public.reception_manager_delivery d
 set status='sending', attempts=d.attempts+1, lease=gen_random_uuid(),
     first_attempt_at=coalesce(d.first_attempt_at,now()), last_attempt_at=now()
 where d.reception_id=p_reception and d.manager_id=p_manager and d.recipient=p_expected_recipient and d.transport='gmail'
   and d.status in ('queued','retryable') and d.attempts<8
   and exists (select 1 from public.memberships m where m.workspace_id=d.workspace_id
         and m.user_id=p_manager and m.active and m.role='manager')
   and exists (select 1 from auth.users u where u.id=p_manager and u.email_confirmed_at is not null
         and lower(btrim(u.email))=d.recipient)
   and exists (select 1 from public.reception_gmail_connections c where c.manager_id=p_manager and c.email=d.recipient)
 returning d.id,d.recipient,d.lease
$$;
revoke all on function public.claim_reception_gmail(uuid,uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.claim_reception_gmail(uuid,uuid,text) to service_role;

create or replace function public.finish_reception_manager_email(p_job uuid,p_lease uuid,p_status text,p_provider text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
 if p_status is null or p_status not in ('accepted','retryable','rejected','uncertain') or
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
commit;
