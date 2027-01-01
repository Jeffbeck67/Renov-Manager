-- Supplement to v41.schema.sql for isolated reconstruction ONLY.
-- Catalog state of 20261231150105 (no user data). Already present on the hosted database.
begin;
create table private.translation_requests (
  user_id uuid not null,
  workspace_id uuid not null,
  created_at timestamptz not null default now()
);
alter table private.translation_requests enable row level security;
revoke all on private.translation_requests from public, anon, authenticated, service_role;
create index translation_requests_user_time on private.translation_requests (user_id,created_at);
create index translation_requests_workspace_time on private.translation_requests (workspace_id,created_at);

CREATE OR REPLACE FUNCTION private.reserve_translation(w uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid();begin
if u is null or not exists(select 1 from public.memberships where workspace_id=w and user_id=u and active) then raise exception 'Accès refusé';end if;
perform pg_advisory_xact_lock(hashtextextended('translation:'||w::text,0));
if (select count(*) from private.translation_requests where user_id=u and created_at>now()-interval '1 minute')>=2 or (select count(*) from private.translation_requests where user_id=u and created_at>now()-interval '1 day')>=20 or (select count(*) from private.translation_requests where workspace_id=w and created_at>now()-interval '1 day')>=100 then raise exception 'Limite de traduction atteinte';end if;
insert into private.translation_requests(user_id,workspace_id) values(u,w);
end$function$;

CREATE OR REPLACE FUNCTION public.reserve_translation(p_workspace uuid)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$select private.reserve_translation(p_workspace)$function$;
revoke all on function private.reserve_translation(uuid), public.reserve_translation(uuid)
  from public, anon, authenticated, service_role;
grant execute on function private.reserve_translation(uuid), public.reserve_translation(uuid)
  to authenticated;
commit;
