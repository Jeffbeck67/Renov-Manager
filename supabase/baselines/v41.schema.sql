-- Renov Manager V4.1: application-schema snapshot, 2026-12-20.
-- Derived from the PostgreSQL 17 application catalog; no table rows, accounts,
-- credentials, managed schemas, storage configuration or migration history.
-- Fresh, isolated Supabase only. NOT a migration for existing databases.
-- Uses Supabase Auth/Storage relations and the app-owned policies below.
-- Apply with a local postgres role. See docs/diagnostic-reconstruction-v41.md.
BEGIN;
SET LOCAL search_path TO public, extensions, pg_catalog;
SET LOCAL check_function_bodies = false;
CREATE SCHEMA IF NOT EXISTS private;
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;

CREATE TABLE private.artisan_invitations (
  workspace_id uuid NOT NULL,
  artisan_id uuid NOT NULL,
  email text NOT NULL,
  role text NOT NULL,
  expires_at timestamp with time zone NOT NULL,
  token uuid,
  status text DEFAULT 'pending'::text NOT NULL
);

CREATE TABLE public.ai_request_log (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workspace_id uuid NOT NULL,
  user_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.artisans (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workspace_id uuid NOT NULL,
  name text NOT NULL,
  user_id uuid,
  phone text,
  email text,
  active boolean DEFAULT true NOT NULL
);

CREATE TABLE public.clients (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workspace_id uuid NOT NULL,
  name text NOT NULL,
  email text,
  phone text,
  address text
);

CREATE TABLE public.detailed_quotes (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workspace_id uuid NOT NULL,
  project_id uuid NOT NULL,
  reference text NOT NULL,
  title text NOT NULL,
  issued_on date DEFAULT CURRENT_DATE NOT NULL,
  valid_until date,
  status text DEFAULT 'draft'::text NOT NULL,
  issuer text DEFAULT ''::text NOT NULL,
  customer text DEFAULT ''::text NOT NULL,
  notes text,
  lines jsonb DEFAULT '[]'::jsonb NOT NULL,
  total_ht numeric(14,2) DEFAULT 0 NOT NULL,
  total_vat numeric(14,2) DEFAULT 0 NOT NULL,
  total_ttc numeric(14,2) DEFAULT 0 NOT NULL,
  version integer DEFAULT 1 NOT NULL
);

CREATE TABLE public.material_requests (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workspace_id uuid NOT NULL,
  project_id uuid NOT NULL,
  task_id uuid NOT NULL,
  author_id uuid NOT NULL,
  name text NOT NULL,
  quantity numeric(12,3) NOT NULL,
  unit text NOT NULL,
  notes text,
  status text DEFAULT 'pending'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.materials (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workspace_id uuid NOT NULL,
  project_id uuid NOT NULL,
  task_id uuid,
  name text NOT NULL,
  quantity numeric(12,3) NOT NULL,
  unit text DEFAULT 'pièce'::text NOT NULL,
  supplier text,
  reference text,
  needed_on date,
  ordered_on date,
  expected_on date,
  received_quantity numeric(12,3) DEFAULT 0 NOT NULL,
  status text DEFAULT 'needed'::text NOT NULL,
  notes text,
  version integer DEFAULT 1 NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.memberships (
  workspace_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role text NOT NULL,
  active boolean DEFAULT true NOT NULL
);

CREATE TABLE public.personal_todos (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid DEFAULT auth.uid() NOT NULL,
  title text NOT NULL,
  is_done boolean DEFAULT false NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  workspace_id uuid,
  assignee_id uuid,
  starts_at timestamp without time zone,
  ends_at timestamp without time zone,
  assignee_artisan_id uuid
);

CREATE TABLE public.profiles (
  id uuid NOT NULL,
  full_name text DEFAULT ''::text NOT NULL
);

CREATE TABLE public.project_finance (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workspace_id uuid NOT NULL,
  project_id uuid NOT NULL,
  kind text NOT NULL,
  label text NOT NULL,
  amount numeric(14,2) NOT NULL,
  entry_date date DEFAULT CURRENT_DATE NOT NULL,
  status text DEFAULT 'draft'::text NOT NULL,
  reference text,
  notes text,
  version integer DEFAULT 1 NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.project_receptions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workspace_id uuid NOT NULL,
  project_id uuid NOT NULL,
  visit_date date DEFAULT CURRENT_DATE NOT NULL,
  status text DEFAULT 'draft'::text NOT NULL,
  notes text,
  version integer DEFAULT 1 NOT NULL
);

CREATE TABLE public.projects (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workspace_id uuid NOT NULL,
  client_id uuid,
  name text NOT NULL,
  address text,
  description text,
  status text DEFAULT 'preparation'::text NOT NULL
);

CREATE TABLE public.reception_gmail_connections (
  manager_id uuid NOT NULL,
  email text NOT NULL,
  encrypted_refresh_token text NOT NULL,
  connected_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.reception_manager_delivery (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  reception_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  manager_id uuid NOT NULL,
  recipient text NOT NULL,
  status text DEFAULT 'queued'::text NOT NULL,
  attempts integer DEFAULT 0 NOT NULL,
  first_attempt_at timestamp with time zone,
  last_attempt_at timestamp with time zone,
  accepted_at timestamp with time zone,
  provider_id text,
  lease uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  transport text DEFAULT 'resend'::text NOT NULL
);

CREATE TABLE public.reception_reservations (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workspace_id uuid NOT NULL,
  project_id uuid NOT NULL,
  reception_id uuid NOT NULL,
  title text NOT NULL,
  description text,
  due_date date,
  resolved_at timestamp with time zone,
  version integer DEFAULT 1 NOT NULL
);

CREATE TABLE public.reception_signed_records (
  reception_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  signed_by uuid NOT NULL,
  signed_at timestamp with time zone DEFAULT now() NOT NULL,
  outcome text NOT NULL,
  signatory_client text NOT NULL,
  signatory_manager text NOT NULL,
  client_signature jsonb NOT NULL,
  manager_signature jsonb NOT NULL,
  snapshot jsonb NOT NULL,
  content_hash text NOT NULL
);

CREATE TABLE public.task_dependencies (
  workspace_id uuid NOT NULL,
  predecessor_id uuid NOT NULL,
  successor_id uuid NOT NULL
);

CREATE TABLE public.task_events (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workspace_id uuid NOT NULL,
  task_id uuid NOT NULL,
  actor_id uuid,
  old_values jsonb,
  new_values jsonb,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.task_quality_checks (
  workspace_id uuid NOT NULL,
  task_id uuid NOT NULL,
  check_index integer NOT NULL,
  checked_by uuid NOT NULL,
  checked_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.task_reports (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workspace_id uuid NOT NULL,
  task_id uuid NOT NULL,
  author_id uuid NOT NULL,
  body text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.task_templates (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workspace_id uuid NOT NULL,
  name text NOT NULL,
  category text NOT NULL,
  unit text NOT NULL,
  minutes_per_unit numeric(12,4) NOT NULL,
  description text,
  active boolean DEFAULT true NOT NULL,
  version integer DEFAULT 1 NOT NULL,
  tools text[] DEFAULT '{}'::text[] NOT NULL,
  procedure_steps jsonb DEFAULT '[]'::jsonb NOT NULL,
  quality_checks text[] DEFAULT '{}'::text[] NOT NULL
);

CREATE TABLE public.tasks (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workspace_id uuid NOT NULL,
  project_id uuid NOT NULL,
  artisan_id uuid,
  title text NOT NULL,
  description text,
  status text DEFAULT 'todo'::text NOT NULL,
  priority text DEFAULT 'normal'::text NOT NULL,
  validated_at timestamp with time zone,
  validated_by uuid,
  version integer DEFAULT 1 NOT NULL,
  start_date date,
  end_date date,
  template_id uuid,
  work_quantity numeric(12,3),
  estimated_minutes numeric(14,3),
  work_unit text,
  technical_snapshot jsonb,
  crew_size integer DEFAULT 1 NOT NULL,
  wait_hours numeric(10,2) DEFAULT 0 NOT NULL
);

CREATE TABLE public.template_materials (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workspace_id uuid NOT NULL,
  template_id uuid NOT NULL,
  name text NOT NULL,
  unit text NOT NULL,
  coefficient numeric(12,6) NOT NULL,
  round_up boolean DEFAULT false NOT NULL,
  supplier text,
  reference text
);

CREATE TABLE public.workspaces (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  address text,
  registration text,
  email text,
  phone text,
  settings_version integer DEFAULT 1 NOT NULL
);

CREATE OR REPLACE FUNCTION private.accept_artisan_invite_token(t uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid();e text;i private.artisan_invitations%rowtype;w uuid;begin
if u is null then raise exception 'Connexion requise';end if;
select lower(trim(email)) into e from auth.users where id=u and email_confirmed_at is not null;
if e is null then raise exception 'Confirmez votre adresse e-mail';end if;
select workspace_id into w from private.artisan_invitations where token=t and status='pending';
if w is null then raise exception 'Invitation invalide, annulée ou déjà utilisée';end if;
perform pg_advisory_xact_lock(hashtextextended(w::text,0));
select * into i from private.artisan_invitations where token=t and workspace_id=w and expires_at>now() and status='pending';
if not found then raise exception 'Invitation invalide ou expirée';end if;
if i.email<>e then raise exception 'Connectez-vous avec l’adresse e-mail invitée';end if;
if not exists(select 1 from public.artisans a where a.workspace_id=w and a.id=i.artisan_id and a.user_id is null and a.active and lower(trim(a.email))=e) then raise exception 'Invitation devenue invalide';end if;
if exists(select 1 from public.artisans where workspace_id=w and user_id=u) then raise exception 'Ce compte est déjà lié à une fiche';end if;
insert into public.profiles(id) values(u) on conflict do nothing;
insert into public.memberships(workspace_id,user_id,role,active) values(w,u,i.role,true) on conflict(workspace_id,user_id) do update set role=case when memberships.role='manager' then 'manager' else excluded.role end,active=true;
update public.artisans set user_id=u where workspace_id=w and id=i.artisan_id;
update private.artisan_invitations set status='accepted',token=null where token=t;
return (select role from public.memberships where workspace_id=w and user_id=u);
end$function$;

CREATE OR REPLACE FUNCTION private.accept_artisan_invites()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid();e text;i record;n integer:=0;begin
select lower(email) into e from auth.users where id=u and email_confirmed_at is not null;
if e is null then return 0;end if;
for i in select * from private.artisan_invitations where email=e and expires_at>now() and token is null and status='pending' order by workspace_id loop
perform pg_advisory_xact_lock(hashtextextended(i.workspace_id::text,0));
if not exists(select 1 from private.artisan_invitations x join public.artisans a on a.workspace_id=x.workspace_id and a.id=x.artisan_id where x.workspace_id=i.workspace_id and x.artisan_id=i.artisan_id and x.email=e and x.role=i.role and x.expires_at>now() and x.token is null and x.status='pending' and a.user_id is null and a.active and lower(trim(a.email))=e) then continue;end if;
if exists(select 1 from public.artisans where workspace_id=i.workspace_id and user_id=u) then continue;end if;
insert into public.profiles(id) values(u) on conflict do nothing;
insert into public.memberships(workspace_id,user_id,role,active) values(i.workspace_id,u,i.role,true) on conflict(workspace_id,user_id) do update set role=case when memberships.role='manager' then 'manager' else excluded.role end,active=true;
update public.artisans set user_id=u where workspace_id=i.workspace_id and id=i.artisan_id;
update private.artisan_invitations set status='accepted',token=null where workspace_id=i.workspace_id and artisan_id=i.artisan_id;n:=n+1;end loop;return n;end$function$;

CREATE OR REPLACE FUNCTION private.advance_assignment(w uuid, t uuid, v integer, s text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$begin
 if auth.uid() is null or s not in ('doing','done') then raise exception 'Accès refusé';end if;
 update public.tasks set status=s where workspace_id=w and id=t and version=v and validated_at is null and private.owns_assignment(workspace_id,artisan_id) and ((status='todo' and s='doing') or (status='doing' and s='done'));
 if not found then raise exception 'Transition interdite ou tâche modifiée';end if;
end$function$;

CREATE OR REPLACE FUNCTION private.artisan_invite_link(w uuid, a uuid)
 RETURNS uuid
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
select i.token from private.artisan_invitations i join public.artisans x on x.workspace_id=i.workspace_id and x.id=i.artisan_id where i.workspace_id=w and i.artisan_id=a and auth.uid() is not null and private.is_manager(w) and x.active and x.user_id is null and lower(trim(x.email))=i.email and i.status='pending' and i.expires_at>now()$function$;

CREATE OR REPLACE FUNCTION private.can_access_task_photo(path text, writing boolean)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select exists(select 1 from public.tasks t where t.workspace_id::text=split_part(path,'/',1) and t.id::text=split_part(path,'/',2) and (private.is_manager(t.workspace_id) or private.owns_assignment(t.workspace_id,t.artisan_id)) and (not writing or t.validated_at is null) and auth.uid() is not null)
$function$;

CREATE OR REPLACE FUNCTION private.cancel_artisan_invite(w uuid, a uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin perform pg_advisory_xact_lock(hashtextextended(w::text,0));if auth.uid() is null or not private.is_manager(w) then raise exception 'Accès refusé';end if;update private.artisan_invitations set status='cancelled',token=null where workspace_id=w and artisan_id=a and status='pending';end$function$;

CREATE OR REPLACE FUNCTION private.check_dependency()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare p uuid;s uuid;pe date;ss date;
begin
 perform pg_advisory_xact_lock(hashtextextended(new.workspace_id::text,0));
 select project_id,end_date into p,pe from public.tasks where workspace_id=new.workspace_id and id=new.predecessor_id;
 select project_id,start_date into s,ss from public.tasks where workspace_id=new.workspace_id and id=new.successor_id;
 if p is null or s is null or p<>s then raise exception 'Les tâches doivent appartenir au même chantier.';end if;
 if exists(with recursive reach(id) as (select new.successor_id union select d.successor_id from public.task_dependencies d join reach r on d.predecessor_id=r.id where d.workspace_id=new.workspace_id) select 1 from reach where id=new.predecessor_id) then raise exception 'Dépendance circulaire interdite.';end if;
 if pe is not null and ss is not null and ss<=pe then raise exception 'La tâche suivante doit commencer après la fin de la précédente.';end if;
 return new;
end$function$;

CREATE OR REPLACE FUNCTION private.check_schedule()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 perform pg_advisory_xact_lock(hashtextextended(new.workspace_id::text,0));
 if exists(select 1 from public.task_dependencies d join public.tasks t on t.workspace_id=d.workspace_id and t.id=d.predecessor_id where d.workspace_id=new.workspace_id and d.successor_id=new.id and new.start_date<=t.end_date) or exists(select 1 from public.task_dependencies d join public.tasks t on t.workspace_id=d.workspace_id and t.id=d.successor_id where d.workspace_id=new.workspace_id and d.predecessor_id=new.id and t.start_date<=new.end_date) then raise exception 'Dates incompatibles avec une dépendance.';end if;
 return new;
end$function$;

CREATE OR REPLACE FUNCTION private.edit_artisan(w uuid, a uuid, n text, e text, p text, enabled boolean, manager boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid;oldrole text;oldactive boolean;begin
perform pg_advisory_xact_lock(hashtextextended(w::text,0));
if auth.uid() is null or not private.is_manager(w) then raise exception 'Accès refusé';end if;
select user_id into uid from public.artisans where workspace_id=w and id=a for update;
if not found then raise exception 'Artisan introuvable';end if;
if nullif(trim(n),'') is null then raise exception 'Nom obligatoire';end if;
if manager and uid is null then raise exception 'Invitez d’abord cette personne avec le rôle Manager.';end if;
if uid is not null then
select role,active into oldrole,oldactive from public.memberships where workspace_id=w and user_id=uid;
if oldrole='manager' and oldactive and not manager and not exists(select 1 from public.memberships where workspace_id=w and role='manager' and active and user_id<>uid) then raise exception 'Impossible de retirer le dernier Manager.';end if;
insert into public.profiles(id,full_name) values(uid,trim(n)) on conflict(id) do nothing;
insert into public.memberships(workspace_id,user_id,role,active) values(w,uid,case when manager then 'manager' else 'artisan' end,case when manager then true else enabled end) on conflict(workspace_id,user_id) do update set role=excluded.role,active=excluded.active;
end if;
update public.artisans set name=trim(n),email=nullif(trim(e),''),phone=nullif(trim(p),''),active=enabled where workspace_id=w and id=a;end$function$;

CREATE OR REPLACE FUNCTION private.guard_reception()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$begin
 perform pg_advisory_xact_lock(hashtextextended(new.workspace_id::text,0));
 if new.status in ('accepted','closed') and exists(select 1 from public.reception_reservations r where r.workspace_id=new.workspace_id and r.reception_id=new.id and r.resolved_at is null) then raise exception 'Des réserves restent à lever.';end if;
 if new.status='closed' and exists(select 1 from public.tasks t where t.workspace_id=new.workspace_id and t.project_id=new.project_id and (t.status<>'done' or t.validated_at is null)) then raise exception 'Toutes les tâches doivent être terminées et validées.';end if;
 return new;end$function$;

CREATE OR REPLACE FUNCTION private.guard_reservation()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$begin
 perform pg_advisory_xact_lock(hashtextextended(new.workspace_id::text,0));
 if exists(select 1 from public.project_receptions r where r.workspace_id=new.workspace_id and r.id=new.reception_id and r.status in ('accepted','closed')) then raise exception 'Rouvrez la réception avant de modifier les réserves.';end if;
 return new;end$function$;

CREATE OR REPLACE FUNCTION private.invalidate_artisan_invite()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
if lower(trim(new.email)) is distinct from lower(trim(old.email)) or (old.active and not new.active) then update private.artisan_invitations set status='cancelled',token=null where workspace_id=new.workspace_id and artisan_id=new.id and status='pending';end if;
return new;end$function$;

CREATE OR REPLACE FUNCTION private.is_manager(w uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$select exists(select 1 from public.memberships where workspace_id=w and user_id=auth.uid() and role='manager' and active)$function$;

CREATE OR REPLACE FUNCTION private.list_artisan_invite_status(w uuid)
 RETURNS TABLE(artisan_id uuid, role text, expires_at timestamp with time zone, status text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
select i.artisan_id,i.role,i.expires_at,case when i.status='pending' and i.expires_at<=now() then 'expired' else i.status end from private.artisan_invitations i where i.workspace_id=w and auth.uid() is not null and private.is_manager(w)$function$;

CREATE OR REPLACE FUNCTION private.list_artisan_invites(w uuid)
 RETURNS TABLE(artisan_id uuid, role text, expires_at timestamp with time zone)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$select i.artisan_id,i.role,i.expires_at from private.artisan_invitations i join public.artisans a on a.workspace_id=i.workspace_id and a.id=i.artisan_id where i.workspace_id=w and private.is_manager(w) and a.user_id is null and a.active and lower(trim(a.email))=i.email$function$;

CREATE OR REPLACE FUNCTION private.log_task()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$begin insert into public.task_events(workspace_id,task_id,actor_id,old_values,new_values) values(new.workspace_id,new.id,auth.uid(),case when tg_op='UPDATE' then to_jsonb(old) else null end,to_jsonb(new)); return new; end$function$;

CREATE OR REPLACE FUNCTION private.material_version()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$begin new.version=old.version+1;return new;end$function$;

CREATE OR REPLACE FUNCTION private.owns_assignment(w uuid, a uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$select exists(select 1 from public.artisans x join public.memberships m on m.workspace_id=x.workspace_id and m.user_id=x.user_id where x.workspace_id=w and x.id=a and x.user_id=auth.uid() and x.active and m.active)$function$;

CREATE OR REPLACE FUNCTION private.prepare_artisan_invite(w uuid, a uuid, r text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare e text;begin
perform pg_advisory_xact_lock(hashtextextended(w::text,0));
if auth.uid() is null or not private.is_manager(w) then raise exception 'Accès refusé';end if;
if r is null or r not in ('manager','artisan') then raise exception 'Rôle invalide';end if;
select lower(trim(email)) into e from public.artisans where workspace_id=w and id=a and user_id is null and active;
if e is null or e='' then raise exception 'Une fiche active sans compte et avec email est requise';end if;
if exists(select 1 from public.artisans where workspace_id=w and id<>a and lower(trim(email))=e) then raise exception 'Adresse utilisée sur une autre fiche';end if;
insert into private.artisan_invitations(workspace_id,artisan_id,email,role,expires_at,token,status) values(w,a,e,r,now()+interval '7 days',gen_random_uuid(),'pending') on conflict(workspace_id,artisan_id) do update set email=excluded.email,role=excluded.role,expires_at=excluded.expires_at,token=excluded.token,status='pending';
end$function$;

CREATE OR REPLACE FUNCTION private.quote_totals()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare l jsonb;q numeric;p numeric;v numeric;h numeric;begin
if jsonb_typeof(new.lines) is distinct from 'array' or jsonb_array_length(new.lines)>200 then raise exception 'Liste de prestations invalide';end if;
new.total_ht:=0;new.total_vat:=0;
for l in select value from jsonb_array_elements(new.lines) loop
q:=(l->>'quantity')::numeric;p:=(l->>'price')::numeric;v:=(l->>'vat')::numeric;
if coalesce(length(trim(l->>'label')),0) not between 1 and 500 or coalesce(length(trim(l->>'unit')),0) not between 1 and 30 or q is null or p is null or v is null or q<=0 or q>1000000 or p<0 or p>10000000 or v<0 or v>100 or q<>round(q,3) or p<>round(p,2) or v<>round(v,2) then raise exception 'Ligne de devis invalide';end if;
h:=round(q*p,2);new.total_ht:=new.total_ht+h;new.total_vat:=new.total_vat+round(h*v/100,2);
end loop;
new.total_ttc:=new.total_ht+new.total_vat;
if new.status<>'draft' and jsonb_array_length(new.lines)=0 then raise exception 'Devis vide';end if;
if tg_op='UPDATE' then new.version:=old.version+1;end if;
return new;end$function$;

CREATE OR REPLACE FUNCTION private.record_version()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$begin new.version=old.version+1;return new;end$function$;

CREATE OR REPLACE FUNCTION private.snapshot_task_technical()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if new.template_id is not null then
 select jsonb_build_object('tools',t.tools,'steps',t.procedure_steps,'checks',t.quality_checks,'name',t.name) into new.technical_snapshot from public.task_templates t where t.workspace_id=new.workspace_id and t.id=new.template_id;
 end if;
 return new;
end$function$;

CREATE OR REPLACE FUNCTION private.task_estimated_end()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare days integer; d date;begin
if new.start_date is not null and new.end_date is null and new.estimated_minutes is not null then
 days:=greatest(1,ceil(new.estimated_minutes/(480*new.crew_size)+new.wait_hours/8)::integer);
 if days>3660 then raise exception 'Durée planifiée trop longue';end if;
 d:=new.start_date;
 while extract(isodow from d)>5 loop d:=d+1;end loop;
 while days>1 loop d:=d+1;if extract(isodow from d)<=5 then days:=days-1;end if;end loop;
 new.end_date:=d;
end if;return new;end$function$;

CREATE OR REPLACE FUNCTION private.task_version()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
new.version:=old.version+1;
if new.status<>'done' or new.validated_at is null then new.validated_at:=null;new.validated_by:=null;
elsif new.validated_at is distinct from old.validated_at then new.validated_at:=now();new.validated_by:=auth.uid();
end if;
return new;end$function$;

CREATE OR REPLACE FUNCTION private.workspace_settings_version()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$begin new.settings_version=old.settings_version+1;if nullif(trim(new.name),'') is null or length(new.name)>200 or length(coalesce(new.address,''))>1000 or length(coalesce(new.registration,''))>500 or length(coalesce(new.email,''))>254 or length(coalesce(new.phone,''))>100 then raise exception 'Coordonnées invalides';end if;return new;end$function$;

CREATE OR REPLACE FUNCTION public.accept_artisan_invite_token(p_token uuid)
 RETURNS text
 LANGUAGE sql
 SET search_path TO ''
AS $function$select private.accept_artisan_invite_token(p_token)$function$;

CREATE OR REPLACE FUNCTION public.accept_artisan_invites()
 RETURNS integer
 LANGUAGE sql
 SET search_path TO ''
AS $function$select private.accept_artisan_invites()$function$;

CREATE OR REPLACE FUNCTION public.artisan_advance_task(p_workspace uuid, p_task uuid, p_version integer, p_status text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$begin
 if p_status not in ('doing','done') then raise exception 'Statut invalide';end if;
 -- use restricted internal function for write, not broad artisan update policy
 perform private.advance_assignment(p_workspace,p_task,p_version,p_status);
end$function$;

CREATE OR REPLACE FUNCTION public.artisan_invite_link(p_workspace uuid, p_artisan uuid)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO ''
AS $function$select private.artisan_invite_link(p_workspace,p_artisan)$function$;

CREATE OR REPLACE FUNCTION public.cancel_artisan_invite(p_workspace uuid, p_artisan uuid)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$select private.cancel_artisan_invite(p_workspace,p_artisan)$function$;

CREATE OR REPLACE FUNCTION public.claim_reception_gmail(p_reception uuid, p_manager uuid, p_expected_recipient text)
 RETURNS TABLE(job_id uuid, destination text, job_lease uuid)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.claim_reception_manager_email(p_reception uuid, p_manager uuid, p_expected_recipient text)
 RETURNS TABLE(job_id uuid, destination text, job_lease uuid)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.create_ai_plan(p_workspace uuid, p_project uuid, p_rows jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r jsonb;n integer:=0;begin
if not private.is_manager(p_workspace) then raise exception 'Accès refusé';end if;
if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 50 then raise exception 'Plan invalide';end if;
if not exists(select 1 from public.projects where workspace_id=p_workspace and id=p_project and status in ('preparation','in_progress')) then raise exception 'Chantier indisponible';end if;
for r in select value from jsonb_array_elements(p_rows) loop
perform public.create_typed_task_v2(p_workspace,(r->>'template_id')::uuid,(r->>'version')::integer,p_project,null,r->>'title',r->>'notes','normal',null,null,(r->>'quantity')::numeric,coalesce((r->>'generate')::boolean,true),null,1,0);
n:=n+1;end loop;return n;
end$function$;

CREATE OR REPLACE FUNCTION public.create_invited_artisan(p_workspace uuid, p_name text, p_email text, p_role text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare a uuid;e text:=lower(trim(p_email));begin
if auth.uid() is null or not private.is_manager(p_workspace) then raise exception 'Accès refusé';end if;
if nullif(trim(p_name),'') is null or length(trim(p_name))>200 or e is null or length(e)>254 or e !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then raise exception 'Nom et adresse e-mail valides requis';end if;
perform pg_advisory_xact_lock(hashtextextended(p_workspace::text,0));
if exists(select 1 from public.artisans where workspace_id=p_workspace and lower(trim(email))=e) then raise exception 'Cette adresse figure déjà dans l’annuaire. Ouvrez la fiche existante.';end if;
insert into public.artisans(workspace_id,name,email) values(p_workspace,trim(p_name),e) returning id into a;
perform private.prepare_artisan_invite(p_workspace,a,p_role);return a;
end$function$;

CREATE OR REPLACE FUNCTION public.create_invited_collaborator(p_workspace uuid, p_name text, p_email text, p_phone text, p_role text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare a uuid;begin
if length(coalesce(trim(p_phone),''))>100 then raise exception 'Numéro de téléphone trop long';end if;
a:=public.create_invited_artisan(p_workspace,p_name,p_email,p_role);
update public.artisans set phone=nullif(trim(p_phone),'') where workspace_id=p_workspace and id=a;
if not found then raise exception 'Impossible d’enregistrer le collaborateur';end if;
return a;end$function$;

CREATE OR REPLACE FUNCTION public.create_project_plan(p_workspace uuid, p_name text, p_address text, p_description text, p_client uuid, p_new_client_name text, p_new_client_email text, p_new_client_phone text, p_tasks jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare p uuid;r jsonb;t public.task_templates%rowtype;q numeric;ttl text;tid uuid;begin
if auth.uid() is null or not private.is_manager(p_workspace) then raise exception 'Accès refusé';end if;
if p_tasks is null or jsonb_typeof(p_tasks)<>'array' or jsonb_array_length(p_tasks)>80 then raise exception 'Liste de tâches invalide';end if;
perform pg_advisory_xact_lock(hashtextextended(p_workspace::text,0));
p:=public.save_project_with_client(p_workspace,null,p_name,p_address,p_description,'preparation',p_client,p_new_client_name,p_new_client_email,p_new_client_phone);
for r in select value from jsonb_array_elements(p_tasks) loop
ttl:=nullif(trim(r->>'title'),'');
if ttl is null or length(ttl)>250 then raise exception 'Intitulé de tâche invalide';end if;
q:=nullif(r->>'quantity','')::numeric;
if nullif(r->>'template_id','') is not null then
select * into t from public.task_templates where workspace_id=p_workspace and id=(r->>'template_id')::uuid and active and version=(r->>'version')::integer;
if not found then raise exception 'Modèle modifié ou indisponible. Rechargez le formulaire.';end if;
if q is not null then
tid:=public.create_typed_task_v2(p_workspace,t.id,t.version,p,null,ttl,null,'normal',null,null,q,coalesce((r->>'generate')::boolean,false),null,1,0);
else
insert into public.tasks(workspace_id,project_id,title,description,template_id,work_unit) values(p_workspace,p,ttl,concat('Phase : ',t.category,'. Métré et durée à préciser.'),t.id,t.unit) returning id into tid;
end if;
else
if q is not null then raise exception 'Quantité réservée aux tâches types';end if;
insert into public.tasks(workspace_id,project_id,title,description) values(p_workspace,p,ttl,nullif(left(r->>'description',2000),'')) returning id into tid;
end if;
end loop;
return p;end$function$;

CREATE OR REPLACE FUNCTION public.create_typed_task(p_workspace uuid, p_template uuid, p_template_version integer, p_project uuid, p_artisan uuid, p_title text, p_description text, p_priority text, p_start date, p_end date, p_quantity numeric, p_generate boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare t public.task_templates%rowtype; tid uuid;begin
if not private.is_manager(p_workspace) then raise exception 'Accès refusé';end if;
perform pg_advisory_xact_lock(hashtextextended(p_workspace::text,0));
select * into t from public.task_templates where workspace_id=p_workspace and id=p_template and active and version=p_template_version;
if not found then raise exception 'Modèle modifié ou indisponible. Rechargez le formulaire.';end if;
if p_quantity is null or p_quantity<=0 or p_quantity>1000000 then raise exception 'Quantité de travaux invalide';end if;
insert into public.tasks(workspace_id,project_id,artisan_id,title,description,priority,start_date,end_date,template_id,work_quantity,estimated_minutes,work_unit) values(p_workspace,p_project,p_artisan,coalesce(nullif(trim(p_title),''),t.name),coalesce(nullif(p_description,''),t.description),p_priority,p_start,p_end,t.id,p_quantity,round(t.minutes_per_unit*p_quantity,3),t.unit) returning id into tid;
if p_generate then insert into public.materials(workspace_id,project_id,task_id,name,quantity,unit,supplier,reference,needed_on) select p_workspace,p_project,tid,m.name,case when m.round_up then ceil(m.coefficient*p_quantity) else ceil(m.coefficient*p_quantity*1000)/1000 end,m.unit,m.supplier,m.reference,p_start from public.template_materials m where m.workspace_id=p_workspace and m.template_id=t.id;end if;
return tid;end$function$;

CREATE OR REPLACE FUNCTION public.create_typed_task_v2(p_workspace uuid, p_template uuid, p_template_version integer, p_project uuid, p_artisan uuid, p_title text, p_description text, p_priority text, p_start date, p_end date, p_quantity numeric, p_generate boolean, p_hours numeric, p_crew integer, p_wait numeric)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare t public.task_templates%rowtype;tid uuid;begin
if not private.is_manager(p_workspace) then raise exception 'Accès refusé';end if;
perform pg_advisory_xact_lock(hashtextextended(p_workspace::text,0));
select * into t from public.task_templates where workspace_id=p_workspace and id=p_template and active and version=p_template_version;
if not found then raise exception 'Modèle modifié ou indisponible. Rechargez le formulaire.';end if;
if p_quantity is null or p_quantity<=0 or p_quantity>1000000 or p_quantity<>round(p_quantity,3) then raise exception 'Quantité de travaux invalide';end if;
if p_hours is not null and (p_hours<=0 or p_hours>1000000) then raise exception 'Durée invalide';end if;
insert into public.tasks(workspace_id,project_id,artisan_id,title,description,priority,start_date,end_date,template_id,work_quantity,estimated_minutes,work_unit,crew_size,wait_hours) values(p_workspace,p_project,p_artisan,coalesce(nullif(trim(p_title),''),t.name),coalesce(nullif(p_description,''),t.description),p_priority,p_start,p_end,t.id,p_quantity,round(coalesce(p_hours*60,t.minutes_per_unit*p_quantity),3),t.unit,p_crew,p_wait) returning id into tid;
if p_generate then insert into public.materials(workspace_id,project_id,task_id,name,quantity,unit,supplier,reference,needed_on) select p_workspace,p_project,tid,m.name,case when m.round_up then ceil(m.coefficient*p_quantity) else ceil(m.coefficient*p_quantity*1000)/1000 end,m.unit,m.supplier,m.reference,p_start from public.template_materials m where m.workspace_id=p_workspace and m.template_id=t.id;end if;
return tid;end$function$;

CREATE OR REPLACE FUNCTION public.decide_material_request(p_workspace uuid, p_id uuid, p_approve boolean)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r public.material_requests%rowtype;
begin
if not private.is_manager(p_workspace) then raise exception 'Accès refusé';end if;
update public.material_requests set status=case when p_approve then 'approved' else 'rejected' end where workspace_id=p_workspace and id=p_id and status='pending' returning * into r;
if not found then raise exception 'Demande déjà traitée ou introuvable';end if;
if p_approve then insert into public.materials(workspace_id,project_id,task_id,name,quantity,unit,notes) values(r.workspace_id,r.project_id,r.task_id,r.name,r.quantity,r.unit,r.notes);end if;
end$function$;

CREATE OR REPLACE FUNCTION public.edit_artisan(p_workspace uuid, p_artisan uuid, p_name text, p_email text, p_phone text, p_active boolean, p_manager boolean)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$select private.edit_artisan(p_workspace,p_artisan,p_name,p_email,p_phone,p_active,p_manager)$function$;

CREATE OR REPLACE FUNCTION public.finish_reception_manager_email(p_job uuid, p_lease uuid, p_status text, p_provider text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.independent_task_team()
 RETURNS TABLE(workspace_id uuid, workspace_name text, target_id uuid, kind text, user_id uuid, display_name text, role text, has_access boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.independent_task_teammates()
 RETURNS TABLE(workspace_id uuid, workspace_name text, user_id uuid, display_name text, role text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select m.workspace_id, w.name, m.user_id,
         coalesce(nullif(btrim(p.full_name), ''), 'Membre de l’équipe'), m.role
  from public.memberships mine
  join public.memberships m on m.workspace_id = mine.workspace_id and m.active
  join public.workspaces w on w.id = m.workspace_id
  left join public.profiles p on p.id = m.user_id
  where mine.user_id = (select auth.uid()) and mine.active and mine.role in ('artisan', 'manager')
    and m.user_id <> mine.user_id and m.role in ('artisan', 'manager')
  order by w.name, p.full_name, m.user_id, m.workspace_id
$function$;

CREATE OR REPLACE FUNCTION public.is_independent_task_card_recipient(p_workspace uuid, p_creator uuid, p_card uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists (select 1 from public.artisans a where a.id=p_card and a.workspace_id=p_workspace and a.active
   and a.user_id=(select auth.uid())
   and public.is_independent_task_recipient(p_workspace,p_creator,a.user_id))
$function$;

CREATE OR REPLACE FUNCTION public.is_independent_task_recipient(p_workspace uuid, p_creator uuid, p_recipient uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(p_recipient = (select auth.uid()), false)
    and exists (
      select 1 from public.memberships mine
      join public.memberships creator on creator.workspace_id = mine.workspace_id
      where mine.workspace_id = p_workspace and mine.user_id = (select auth.uid())
        and creator.user_id = p_creator
        and mine.active and mine.role in ('artisan', 'manager')
        and creator.active and creator.role in ('artisan', 'manager')
    )
$function$;

CREATE OR REPLACE FUNCTION public.list_artisan_invite_status(p_workspace uuid)
 RETURNS TABLE(artisan_id uuid, role text, expires_at timestamp with time zone, status text)
 LANGUAGE sql
 SET search_path TO ''
AS $function$select * from private.list_artisan_invite_status(p_workspace)$function$;

CREATE OR REPLACE FUNCTION public.list_artisan_invites(p_workspace uuid)
 RETURNS TABLE(artisan_id uuid, role text, expires_at timestamp with time zone)
 LANGUAGE sql
 SET search_path TO ''
AS $function$select * from private.list_artisan_invites(p_workspace)$function$;

CREATE OR REPLACE FUNCTION public.prepare_artisan_invite(p_workspace uuid, p_artisan uuid, p_role text)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$select private.prepare_artisan_invite(p_workspace,p_artisan,p_role)$function$;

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
      'reserves', coalesce((
        select jsonb_agg(jsonb_build_object('title',v.title,'description',v.description,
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

CREATE OR REPLACE FUNCTION public.reception_strokes_valid(strokes jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare stroke jsonb; point jsonb; n integer:=0; displaced boolean:=false; first_point jsonb;
begin
  if strokes is null or jsonb_typeof(strokes) <> 'array' or octet_length(strokes::text) > 45000
    or jsonb_array_length(strokes) not between 1 and 60 then return false; end if;
  for stroke in select value from jsonb_array_elements(strokes) loop
    if jsonb_typeof(stroke) <> 'array' or jsonb_array_length(stroke) < 2 then return false; end if;
    for point in select value from jsonb_array_elements(stroke) loop
      if jsonb_typeof(point) <> 'array' or jsonb_array_length(point) <> 2
        or jsonb_typeof(point->0) <> 'number' or jsonb_typeof(point->1) <> 'number'
        or (point->>0)::numeric not between 0 and 1 or (point->>1)::numeric not between 0 and 1 then
        return false;
      end if;
      if first_point is null then first_point:=point; elsif point <> first_point then displaced:=true; end if;
      n:=n+1;
    end loop;
  end loop;
  return n between 2 and 2000 and displaced;
exception when data_exception then return false;
end
$function$;

CREATE OR REPLACE FUNCTION public.record_reception_signature(p_reception uuid, p_hash text, p_outcome text, p_client text, p_manager text, p_client_strokes jsonb, p_manager_strokes jsonb, p_consent boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare preview jsonb; sid uuid; space uuid;
begin
  preview:=public.reception_signing_preview(p_reception);
  if preview is null then raise insufficient_privilege; end if;
  if p_hash is distinct from preview->>'hash' then
    raise exception using errcode='40001', message='reception_changed';
  end if;
  if not coalesce(p_consent,false) or p_outcome is null or p_outcome not in ('accepted','reserved','refused')
    or p_client is null or char_length(btrim(p_client)) not between 1 and 150
    or p_manager is null or char_length(btrim(p_manager)) not between 1 and 150
    or not public.reception_strokes_valid(p_client_strokes) or not public.reception_strokes_valid(p_manager_strokes) then
    raise exception using errcode='22023', message='reception_invalid';
  end if;
  if (p_outcome='reserved' and not exists (
    select 1 from jsonb_array_elements(preview#>'{data,reserves}') v where v->>'resolved_at' is null
  )) or (p_outcome='accepted' and exists (
    select 1 from jsonb_array_elements(preview#>'{data,reserves}') v where v->>'resolved_at' is null
  )) then
    raise exception using errcode='22023', message='reception_outcome_inconsistent';
  end if;
  space:=(preview#>>'{data,workspace_id}')::uuid;
  insert into public.reception_signed_records(reception_id,workspace_id,signed_by,outcome,signatory_client,
       signatory_manager,client_signature,manager_signature,snapshot,content_hash)
  values(p_reception,space,auth.uid(),p_outcome,btrim(p_client),btrim(p_manager),p_client_strokes,p_manager_strokes,
       preview->'data',encode(sha256(convert_to(jsonb_build_object('document',preview->'data','outcome',p_outcome,
          'client',btrim(p_client),'manager',btrim(p_manager),'client_signature',p_client_strokes,
          'manager_signature',p_manager_strokes)::text,'UTF8')),'hex'))
  on conflict (reception_id) do nothing returning reception_id into sid;
  return sid;
end
$function$;

CREATE OR REPLACE FUNCTION public.reserve_ai_request(p_workspace uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
if not private.is_manager(p_workspace) then raise exception 'Accès refusé';end if;
perform pg_advisory_xact_lock(hashtextextended('ai:'||p_workspace::text,0));
if (select count(*) from public.ai_request_log where workspace_id=p_workspace and created_at>now()-interval '1 minute')>=2 or (select count(*) from public.ai_request_log where workspace_id=p_workspace and created_at>now()-interval '24 hours')>=20 then raise exception 'Limite IA atteinte (2/minute, 20/jour).';end if;
insert into public.ai_request_log(workspace_id,user_id) values(p_workspace,auth.uid());
end$function$;

CREATE OR REPLACE FUNCTION public.save_independent_task(p_id uuid, p_title text, p_workspace uuid, p_assignee uuid, p_start timestamp without time zone, p_end timestamp without time zone)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.save_independent_team_task(p_id uuid, p_title text, p_workspace uuid, p_target uuid, p_kind text, p_start timestamp without time zone, p_end timestamp without time zone)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.save_project_with_client(p_workspace uuid, p_project uuid, p_name text, p_address text, p_description text, p_status text, p_client uuid, p_new_client_name text, p_new_client_email text, p_new_client_phone text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare c uuid:=p_client;v uuid;n text:=nullif(trim(p_new_client_name),'');e text:=nullif(lower(trim(p_new_client_email)),'');begin
if auth.uid() is null or not private.is_manager(p_workspace) then raise exception 'Accès refusé';end if;
if nullif(trim(p_name),'') is null then raise exception 'Nom du chantier obligatoire';end if;
if n is not null then
if c is not null then raise exception 'Choisissez un client existant ou un nouveau client';end if;
if length(n)>200 or length(coalesce(e,''))>254 or length(coalesce(p_new_client_phone,''))>100 then raise exception 'Coordonnées du client invalides';end if;
perform pg_advisory_xact_lock(hashtextextended(p_workspace::text,0));
if exists(select 1 from public.clients where workspace_id=p_workspace and ((e is not null and lower(trim(email))=e) or lower(trim(name))=lower(n))) then raise exception 'Un client correspondant existe déjà. Sélectionnez-le dans la liste.';end if;
insert into public.clients(workspace_id,name,email,phone) values(p_workspace,n,e,nullif(trim(p_new_client_phone),'')) returning id into c;
end if;
if p_project is null then insert into public.projects(workspace_id,name,address,description,client_id) values(p_workspace,trim(p_name),p_address,p_description,c) returning id into v;
else update public.projects set name=trim(p_name),address=p_address,description=p_description,client_id=c,status=p_status where workspace_id=p_workspace and id=p_project returning id into v;end if;
if v is null then raise exception 'Chantier inaccessible';end if;
return v;end$function$;

CREATE OR REPLACE FUNCTION public.save_task_planning(p_workspace uuid, p_task uuid, p_version integer, p_start date, p_end date, p_predecessors uuid[])
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if not private.is_manager(p_workspace) then raise exception 'Accès refusé';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_workspace::text,0));
 if not exists(select 1 from public.tasks where workspace_id=p_workspace and id=p_task and version=p_version) then raise exception 'La tâche a été modifiée. Rechargez le planning.';end if;
 delete from public.task_dependencies where workspace_id=p_workspace and successor_id=p_task and not (predecessor_id=any(coalesce(p_predecessors,array[]::uuid[])));
 update public.tasks set start_date=p_start,end_date=p_end where workspace_id=p_workspace and id=p_task and version=p_version;
 if not found then raise exception 'La tâche a été modifiée.';end if;
 insert into public.task_dependencies(workspace_id,predecessor_id,successor_id) select p_workspace,x,p_task from (select distinct unnest(coalesce(p_predecessors,array[]::uuid[])) x) s where not exists(select 1 from public.task_dependencies d where d.workspace_id=p_workspace and d.predecessor_id=x and d.successor_id=p_task);
end$function$;

CREATE OR REPLACE FUNCTION public.save_task_template(p_workspace uuid, p_id uuid, p_version integer, p_name text, p_category text, p_unit text, p_minutes numeric, p_description text, p_active boolean, p_materials jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare tid uuid;begin
if not private.is_manager(p_workspace) then raise exception 'Accès refusé';end if;
perform pg_advisory_xact_lock(hashtextextended(p_workspace::text,0));
if jsonb_typeof(p_materials)<>'array' or jsonb_array_length(p_materials)>100 then raise exception 'Liste de matériel invalide';end if;
if p_id is null then insert into public.task_templates(workspace_id,name,category,unit,minutes_per_unit,description,active) values(p_workspace,p_name,p_category,p_unit,p_minutes,p_description,p_active) returning id into tid;
else update public.task_templates set name=p_name,category=p_category,unit=p_unit,minutes_per_unit=p_minutes,description=p_description,active=p_active,version=version+1 where workspace_id=p_workspace and id=p_id and version=p_version returning id into tid;if tid is null then raise exception 'Modèle modifié ou introuvable';end if;end if;
delete from public.template_materials where workspace_id=p_workspace and template_id=tid;
insert into public.template_materials(workspace_id,template_id,name,unit,coefficient,round_up,supplier,reference) select p_workspace,tid,x.name,x.unit,x.coefficient,coalesce(x.round_up,false),x.supplier,x.reference from jsonb_to_recordset(p_materials) as x(name text,unit text,coefficient numeric,round_up boolean,supplier text,reference text);
return tid;end$function$;

CREATE OR REPLACE FUNCTION public.save_template_technical(p_workspace uuid, p_id uuid, p_version integer, p_tools text[], p_steps jsonb, p_checks text[])
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if not private.is_manager(p_workspace) then raise exception 'Accès refusé';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_workspace::text,0));
 if jsonb_typeof(p_steps) is distinct from 'array' or jsonb_array_length(p_steps)>100 or cardinality(p_tools)>100 or cardinality(p_checks)>100 then raise exception 'Procédure invalide';end if;
 update public.task_templates set tools=coalesce(p_tools,'{}'),procedure_steps=p_steps,quality_checks=coalesce(p_checks,'{}'),version=version+1 where workspace_id=p_workspace and id=p_id and version=p_version;
 if not found then raise exception 'Modèle modifié ou introuvable';end if;
end$function$;

CREATE OR REPLACE FUNCTION public.sign_reception_queue_gmail(p_reception uuid, p_hash text, p_outcome text, p_client text, p_manager text, p_client_strokes jsonb, p_manager_strokes jsonb, p_consent boolean, p_expected_manager_email text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.sign_reception_queue_manager_email(p_reception uuid, p_hash text, p_outcome text, p_client text, p_manager text, p_client_strokes jsonb, p_manager_strokes jsonb, p_consent boolean, p_expected_manager_email text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

ALTER TABLE ONLY private.artisan_invitations ADD CONSTRAINT artisan_invitations_pkey PRIMARY KEY (workspace_id, artisan_id);
ALTER TABLE ONLY private.artisan_invitations ADD CONSTRAINT artisan_invitations_role_check CHECK (role = ANY (ARRAY['manager'::text, 'artisan'::text]));
ALTER TABLE ONLY private.artisan_invitations ADD CONSTRAINT artisan_invitations_status_check CHECK (status = ANY (ARRAY['pending'::text, 'accepted'::text, 'cancelled'::text]));
ALTER TABLE ONLY private.artisan_invitations ADD CONSTRAINT artisan_invitations_token_key UNIQUE (token);
ALTER TABLE ONLY public.ai_request_log ADD CONSTRAINT ai_request_log_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.artisans ADD CONSTRAINT artisans_name_check CHECK (length(TRIM(BOTH FROM name)) > 0);
ALTER TABLE ONLY public.artisans ADD CONSTRAINT artisans_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.artisans ADD CONSTRAINT artisans_workspace_id_id_key UNIQUE (workspace_id, id);
ALTER TABLE ONLY public.artisans ADD CONSTRAINT artisans_workspace_id_user_id_key UNIQUE (workspace_id, user_id);
ALTER TABLE ONLY public.clients ADD CONSTRAINT clients_name_check CHECK (length(TRIM(BOTH FROM name)) > 0);
ALTER TABLE ONLY public.clients ADD CONSTRAINT clients_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.clients ADD CONSTRAINT clients_workspace_id_id_key UNIQUE (workspace_id, id);
ALTER TABLE ONLY public.detailed_quotes ADD CONSTRAINT detailed_quotes_check CHECK (valid_until IS NULL OR valid_until >= issued_on);
ALTER TABLE ONLY public.detailed_quotes ADD CONSTRAINT detailed_quotes_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.detailed_quotes ADD CONSTRAINT detailed_quotes_reference_check CHECK (length(TRIM(BOTH FROM reference)) >= 1 AND length(TRIM(BOTH FROM reference)) <= 100);
ALTER TABLE ONLY public.detailed_quotes ADD CONSTRAINT detailed_quotes_status_check CHECK (status = ANY (ARRAY['draft'::text, 'sent'::text, 'accepted'::text, 'rejected'::text, 'cancelled'::text]));
ALTER TABLE ONLY public.detailed_quotes ADD CONSTRAINT detailed_quotes_title_check CHECK (length(TRIM(BOTH FROM title)) >= 1 AND length(TRIM(BOTH FROM title)) <= 250);
ALTER TABLE ONLY public.detailed_quotes ADD CONSTRAINT detailed_quotes_workspace_id_reference_key UNIQUE (workspace_id, reference);
ALTER TABLE ONLY public.material_requests ADD CONSTRAINT material_requests_name_check CHECK (length(TRIM(BOTH FROM name)) >= 1 AND length(TRIM(BOTH FROM name)) <= 250);
ALTER TABLE ONLY public.material_requests ADD CONSTRAINT material_requests_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.material_requests ADD CONSTRAINT material_requests_quantity_check CHECK (quantity > 0::numeric);
ALTER TABLE ONLY public.material_requests ADD CONSTRAINT material_requests_status_check CHECK (status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text]));
ALTER TABLE ONLY public.material_requests ADD CONSTRAINT material_requests_unit_check CHECK (length(TRIM(BOTH FROM unit)) >= 1 AND length(TRIM(BOTH FROM unit)) <= 30);
ALTER TABLE ONLY public.materials ADD CONSTRAINT materials_check CHECK (received_quantity <= quantity);
ALTER TABLE ONLY public.materials ADD CONSTRAINT materials_check1 CHECK ((status = 'received'::text) = (received_quantity = quantity));
ALTER TABLE ONLY public.materials ADD CONSTRAINT materials_check2 CHECK (status <> 'needed'::text OR received_quantity = 0::numeric);
ALTER TABLE ONLY public.materials ADD CONSTRAINT materials_name_check CHECK (length(TRIM(BOTH FROM name)) >= 1 AND length(TRIM(BOTH FROM name)) <= 250);
ALTER TABLE ONLY public.materials ADD CONSTRAINT materials_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.materials ADD CONSTRAINT materials_quantity_check CHECK (quantity > 0::numeric);
ALTER TABLE ONLY public.materials ADD CONSTRAINT materials_received_quantity_check CHECK (received_quantity >= 0::numeric);
ALTER TABLE ONLY public.materials ADD CONSTRAINT materials_status_check CHECK (status = ANY (ARRAY['needed'::text, 'ordered'::text, 'received'::text]));
ALTER TABLE ONLY public.materials ADD CONSTRAINT materials_unit_check CHECK (length(TRIM(BOTH FROM unit)) >= 1 AND length(TRIM(BOTH FROM unit)) <= 30);
ALTER TABLE ONLY public.memberships ADD CONSTRAINT memberships_pkey PRIMARY KEY (workspace_id, user_id);
ALTER TABLE ONLY public.memberships ADD CONSTRAINT memberships_role_check CHECK (role = ANY (ARRAY['manager'::text, 'artisan'::text]));
ALTER TABLE ONLY public.personal_todos ADD CONSTRAINT independent_task_single_assignee CHECK (assignee_id IS NULL OR assignee_artisan_id IS NULL);
ALTER TABLE ONLY public.personal_todos ADD CONSTRAINT personal_todos_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.personal_todos ADD CONSTRAINT personal_todos_plan_check CHECK (starts_at IS NULL AND ends_at IS NULL OR starts_at IS NOT NULL AND ends_at IS NOT NULL AND ends_at > starts_at AND (ends_at - starts_at) <= '30 days'::interval AND starts_at >= '2000-01-01 00:00:00'::timestamp without time zone AND ends_at < '2100-01-01 00:00:00'::timestamp without time zone);
ALTER TABLE ONLY public.personal_todos ADD CONSTRAINT personal_todos_title_check CHECK (char_length(btrim(title)) >= 1 AND char_length(btrim(title)) <= 200);
ALTER TABLE ONLY public.profiles ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.project_finance ADD CONSTRAINT project_finance_amount_check CHECK (amount >= 0::numeric);
ALTER TABLE ONLY public.project_finance ADD CONSTRAINT project_finance_kind_check CHECK (kind = ANY (ARRAY['budget'::text, 'quote'::text, 'expense'::text, 'income'::text]));
ALTER TABLE ONLY public.project_finance ADD CONSTRAINT project_finance_label_check CHECK (length(TRIM(BOTH FROM label)) >= 1 AND length(TRIM(BOTH FROM label)) <= 250);
ALTER TABLE ONLY public.project_finance ADD CONSTRAINT project_finance_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.project_finance ADD CONSTRAINT project_finance_status_check CHECK (status = ANY (ARRAY['draft'::text, 'confirmed'::text, 'paid'::text, 'cancelled'::text]));
ALTER TABLE ONLY public.project_receptions ADD CONSTRAINT project_receptions_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.project_receptions ADD CONSTRAINT project_receptions_status_check CHECK (status = ANY (ARRAY['draft'::text, 'accepted'::text, 'reserved'::text, 'closed'::text]));
ALTER TABLE ONLY public.project_receptions ADD CONSTRAINT project_receptions_workspace_id_project_id_id_key UNIQUE (workspace_id, project_id, id);
ALTER TABLE ONLY public.projects ADD CONSTRAINT projects_name_check CHECK (length(TRIM(BOTH FROM name)) > 0);
ALTER TABLE ONLY public.projects ADD CONSTRAINT projects_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.projects ADD CONSTRAINT projects_status_check CHECK (status = ANY (ARRAY['preparation'::text, 'in_progress'::text, 'closed'::text, 'archived'::text]));
ALTER TABLE ONLY public.projects ADD CONSTRAINT projects_workspace_id_id_key UNIQUE (workspace_id, id);
ALTER TABLE ONLY public.reception_gmail_connections ADD CONSTRAINT reception_gmail_connections_email_check CHECK (length(email) >= 3 AND length(email) <= 254);
ALTER TABLE ONLY public.reception_gmail_connections ADD CONSTRAINT reception_gmail_connections_encrypted_refresh_token_check CHECK (length(encrypted_refresh_token) >= 32 AND length(encrypted_refresh_token) <= 16000);
ALTER TABLE ONLY public.reception_gmail_connections ADD CONSTRAINT reception_gmail_connections_pkey PRIMARY KEY (manager_id);
ALTER TABLE ONLY public.reception_manager_delivery ADD CONSTRAINT reception_manager_delivery_attempts_check CHECK (attempts >= 0 AND attempts <= 8);
ALTER TABLE ONLY public.reception_manager_delivery ADD CONSTRAINT reception_manager_delivery_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.reception_manager_delivery ADD CONSTRAINT reception_manager_delivery_reception_id_key UNIQUE (reception_id);
ALTER TABLE ONLY public.reception_manager_delivery ADD CONSTRAINT reception_manager_delivery_recipient_check CHECK (char_length(recipient) >= 3 AND char_length(recipient) <= 254 AND recipient !~ '[[:space:][:cntrl:]]'::text);
ALTER TABLE ONLY public.reception_manager_delivery ADD CONSTRAINT reception_manager_delivery_status_check CHECK (status = ANY (ARRAY['queued'::text, 'sending'::text, 'accepted'::text, 'retryable'::text, 'rejected'::text, 'uncertain'::text]));
ALTER TABLE ONLY public.reception_manager_delivery ADD CONSTRAINT reception_manager_delivery_transport_check CHECK (transport = ANY (ARRAY['resend'::text, 'gmail'::text]));
ALTER TABLE ONLY public.reception_reservations ADD CONSTRAINT reception_reservations_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.reception_reservations ADD CONSTRAINT reception_reservations_title_check CHECK (length(TRIM(BOTH FROM title)) >= 1 AND length(TRIM(BOTH FROM title)) <= 250);
ALTER TABLE ONLY public.reception_signed_records ADD CONSTRAINT reception_signed_records_content_hash_check CHECK (content_hash ~ '^[0-9a-f]{64}$'::text);
ALTER TABLE ONLY public.reception_signed_records ADD CONSTRAINT reception_signed_records_outcome_check CHECK (outcome = ANY (ARRAY['accepted'::text, 'reserved'::text, 'refused'::text]));
ALTER TABLE ONLY public.reception_signed_records ADD CONSTRAINT reception_signed_records_pkey PRIMARY KEY (reception_id);
ALTER TABLE ONLY public.reception_signed_records ADD CONSTRAINT reception_signed_records_signatory_client_check CHECK (char_length(btrim(signatory_client)) >= 1 AND char_length(btrim(signatory_client)) <= 150);
ALTER TABLE ONLY public.reception_signed_records ADD CONSTRAINT reception_signed_records_signatory_manager_check CHECK (char_length(btrim(signatory_manager)) >= 1 AND char_length(btrim(signatory_manager)) <= 150);
ALTER TABLE ONLY public.task_dependencies ADD CONSTRAINT task_dependencies_check CHECK (predecessor_id <> successor_id);
ALTER TABLE ONLY public.task_dependencies ADD CONSTRAINT task_dependencies_pkey PRIMARY KEY (workspace_id, predecessor_id, successor_id);
ALTER TABLE ONLY public.task_events ADD CONSTRAINT task_events_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.task_quality_checks ADD CONSTRAINT task_quality_checks_check_index_check CHECK (check_index >= 0);
ALTER TABLE ONLY public.task_quality_checks ADD CONSTRAINT task_quality_checks_pkey PRIMARY KEY (workspace_id, task_id, check_index);
ALTER TABLE ONLY public.task_reports ADD CONSTRAINT task_reports_body_check CHECK (length(TRIM(BOTH FROM body)) >= 1 AND length(TRIM(BOTH FROM body)) <= 4000);
ALTER TABLE ONLY public.task_reports ADD CONSTRAINT task_reports_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.task_templates ADD CONSTRAINT task_templates_minutes_per_unit_check CHECK (minutes_per_unit > 0::numeric);
ALTER TABLE ONLY public.task_templates ADD CONSTRAINT task_templates_name_check CHECK (length(TRIM(BOTH FROM name)) >= 1 AND length(TRIM(BOTH FROM name)) <= 250);
ALTER TABLE ONLY public.task_templates ADD CONSTRAINT task_templates_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.task_templates ADD CONSTRAINT task_templates_workspace_id_id_key UNIQUE (workspace_id, id);
ALTER TABLE ONLY public.task_templates ADD CONSTRAINT task_templates_workspace_id_name_key UNIQUE (workspace_id, name);
ALTER TABLE ONLY public.tasks ADD CONSTRAINT tasks_check CHECK ((validated_at IS NULL) = (validated_by IS NULL));
ALTER TABLE ONLY public.tasks ADD CONSTRAINT tasks_check1 CHECK (validated_at IS NULL OR status = 'done'::text);
ALTER TABLE ONLY public.tasks ADD CONSTRAINT tasks_crew_size_check CHECK (crew_size >= 1 AND crew_size <= 100);
ALTER TABLE ONLY public.tasks ADD CONSTRAINT tasks_dates_order CHECK (start_date IS NULL OR end_date IS NULL OR end_date >= start_date);
ALTER TABLE ONLY public.tasks ADD CONSTRAINT tasks_estimated_minutes_check CHECK (estimated_minutes > 0::numeric);
ALTER TABLE ONLY public.tasks ADD CONSTRAINT tasks_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.tasks ADD CONSTRAINT tasks_priority_check CHECK (priority = ANY (ARRAY['low'::text, 'normal'::text, 'high'::text, 'urgent'::text]));
ALTER TABLE ONLY public.tasks ADD CONSTRAINT tasks_status_check CHECK (status = ANY (ARRAY['todo'::text, 'doing'::text, 'done'::text]));
ALTER TABLE ONLY public.tasks ADD CONSTRAINT tasks_title_check CHECK (length(TRIM(BOTH FROM title)) > 0);
ALTER TABLE ONLY public.tasks ADD CONSTRAINT tasks_wait_hours_check CHECK (wait_hours >= 0::numeric);
ALTER TABLE ONLY public.tasks ADD CONSTRAINT tasks_work_quantity_check CHECK (work_quantity > 0::numeric);
ALTER TABLE ONLY public.tasks ADD CONSTRAINT tasks_workspace_id_id_key UNIQUE (workspace_id, id);
ALTER TABLE ONLY public.tasks ADD CONSTRAINT tasks_workspace_project_id_unique UNIQUE (workspace_id, project_id, id);
ALTER TABLE ONLY public.template_materials ADD CONSTRAINT template_materials_coefficient_check CHECK (coefficient > 0::numeric);
ALTER TABLE ONLY public.template_materials ADD CONSTRAINT template_materials_name_check CHECK (length(TRIM(BOTH FROM name)) >= 1 AND length(TRIM(BOTH FROM name)) <= 250);
ALTER TABLE ONLY public.template_materials ADD CONSTRAINT template_materials_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.template_materials ADD CONSTRAINT template_materials_unit_check CHECK (length(TRIM(BOTH FROM unit)) >= 1 AND length(TRIM(BOTH FROM unit)) <= 30);
ALTER TABLE ONLY public.workspaces ADD CONSTRAINT workspaces_pkey PRIMARY KEY (id);
ALTER TABLE ONLY private.artisan_invitations ADD CONSTRAINT artisan_invitations_workspace_id_artisan_id_fkey FOREIGN KEY (workspace_id, artisan_id) REFERENCES artisans(workspace_id, id);
ALTER TABLE ONLY public.ai_request_log ADD CONSTRAINT ai_request_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id);
ALTER TABLE ONLY public.ai_request_log ADD CONSTRAINT ai_request_log_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES workspaces(id);
ALTER TABLE ONLY public.artisans ADD CONSTRAINT artisans_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id);
ALTER TABLE ONLY public.artisans ADD CONSTRAINT artisans_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES workspaces(id);
ALTER TABLE ONLY public.clients ADD CONSTRAINT clients_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES workspaces(id);
ALTER TABLE ONLY public.detailed_quotes ADD CONSTRAINT detailed_quotes_workspace_id_project_id_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES projects(workspace_id, id);
ALTER TABLE ONLY public.material_requests ADD CONSTRAINT material_requests_author_id_fkey FOREIGN KEY (author_id) REFERENCES profiles(id);
ALTER TABLE ONLY public.material_requests ADD CONSTRAINT material_requests_workspace_id_project_id_task_id_fkey FOREIGN KEY (workspace_id, project_id, task_id) REFERENCES tasks(workspace_id, project_id, id);
ALTER TABLE ONLY public.materials ADD CONSTRAINT materials_workspace_id_project_id_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES projects(workspace_id, id);
ALTER TABLE ONLY public.materials ADD CONSTRAINT materials_workspace_id_project_id_task_id_fkey FOREIGN KEY (workspace_id, project_id, task_id) REFERENCES tasks(workspace_id, project_id, id);
ALTER TABLE ONLY public.memberships ADD CONSTRAINT memberships_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.memberships ADD CONSTRAINT memberships_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.personal_todos ADD CONSTRAINT personal_todos_assignee_artisan_id_fkey FOREIGN KEY (assignee_artisan_id) REFERENCES artisans(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.personal_todos ADD CONSTRAINT personal_todos_assignee_id_fkey FOREIGN KEY (assignee_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.personal_todos ADD CONSTRAINT personal_todos_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.personal_todos ADD CONSTRAINT personal_todos_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.project_finance ADD CONSTRAINT project_finance_workspace_id_project_id_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES projects(workspace_id, id);
ALTER TABLE ONLY public.project_receptions ADD CONSTRAINT project_receptions_workspace_id_project_id_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES projects(workspace_id, id);
ALTER TABLE ONLY public.projects ADD CONSTRAINT projects_workspace_id_client_id_fkey FOREIGN KEY (workspace_id, client_id) REFERENCES clients(workspace_id, id);
ALTER TABLE ONLY public.projects ADD CONSTRAINT projects_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES workspaces(id);
ALTER TABLE ONLY public.reception_gmail_connections ADD CONSTRAINT reception_gmail_connections_manager_id_fkey FOREIGN KEY (manager_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.reception_manager_delivery ADD CONSTRAINT reception_manager_delivery_reception_id_fkey FOREIGN KEY (reception_id) REFERENCES reception_signed_records(reception_id) ON DELETE RESTRICT;
ALTER TABLE ONLY public.reception_manager_delivery ADD CONSTRAINT reception_manager_delivery_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE RESTRICT;
ALTER TABLE ONLY public.reception_reservations ADD CONSTRAINT reception_reservations_workspace_id_project_id_reception_i_fkey FOREIGN KEY (workspace_id, project_id, reception_id) REFERENCES project_receptions(workspace_id, project_id, id);
ALTER TABLE ONLY public.reception_signed_records ADD CONSTRAINT reception_signed_records_reception_id_fkey FOREIGN KEY (reception_id) REFERENCES project_receptions(id) ON DELETE RESTRICT;
ALTER TABLE ONLY public.reception_signed_records ADD CONSTRAINT reception_signed_records_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE RESTRICT;
ALTER TABLE ONLY public.task_dependencies ADD CONSTRAINT task_dependencies_workspace_id_predecessor_id_fkey FOREIGN KEY (workspace_id, predecessor_id) REFERENCES tasks(workspace_id, id);
ALTER TABLE ONLY public.task_dependencies ADD CONSTRAINT task_dependencies_workspace_id_successor_id_fkey FOREIGN KEY (workspace_id, successor_id) REFERENCES tasks(workspace_id, id);
ALTER TABLE ONLY public.task_events ADD CONSTRAINT task_events_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES profiles(id);
ALTER TABLE ONLY public.task_events ADD CONSTRAINT task_events_workspace_id_task_id_fkey FOREIGN KEY (workspace_id, task_id) REFERENCES tasks(workspace_id, id);
ALTER TABLE ONLY public.task_quality_checks ADD CONSTRAINT task_quality_checks_checked_by_fkey FOREIGN KEY (checked_by) REFERENCES profiles(id);
ALTER TABLE ONLY public.task_quality_checks ADD CONSTRAINT task_quality_checks_workspace_id_task_id_fkey FOREIGN KEY (workspace_id, task_id) REFERENCES tasks(workspace_id, id);
ALTER TABLE ONLY public.task_reports ADD CONSTRAINT task_reports_author_id_fkey FOREIGN KEY (author_id) REFERENCES profiles(id);
ALTER TABLE ONLY public.task_reports ADD CONSTRAINT task_reports_workspace_id_task_id_fkey FOREIGN KEY (workspace_id, task_id) REFERENCES tasks(workspace_id, id);
ALTER TABLE ONLY public.task_templates ADD CONSTRAINT task_templates_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES workspaces(id);
ALTER TABLE ONLY public.tasks ADD CONSTRAINT tasks_validated_by_fkey FOREIGN KEY (validated_by) REFERENCES profiles(id);
ALTER TABLE ONLY public.tasks ADD CONSTRAINT tasks_workspace_id_artisan_id_fkey FOREIGN KEY (workspace_id, artisan_id) REFERENCES artisans(workspace_id, id);
ALTER TABLE ONLY public.tasks ADD CONSTRAINT tasks_workspace_id_project_id_fkey FOREIGN KEY (workspace_id, project_id) REFERENCES projects(workspace_id, id);
ALTER TABLE ONLY public.tasks ADD CONSTRAINT tasks_workspace_id_template_id_fkey FOREIGN KEY (workspace_id, template_id) REFERENCES task_templates(workspace_id, id);
ALTER TABLE ONLY public.template_materials ADD CONSTRAINT template_materials_workspace_id_template_id_fkey FOREIGN KEY (workspace_id, template_id) REFERENCES task_templates(workspace_id, id) ON DELETE CASCADE;

CREATE INDEX ai_request_log_rate_idx ON public.ai_request_log USING btree (workspace_id, created_at);
CREATE INDEX dependency_successor_idx ON public.task_dependencies USING btree (workspace_id, successor_id);
CREATE INDEX detailed_quotes_project_idx ON public.detailed_quotes USING btree (workspace_id, project_id);
CREATE INDEX independent_task_card_idx ON public.personal_todos USING btree (assignee_artisan_id, is_done, created_at DESC, id) WHERE (assignee_artisan_id IS NOT NULL);
CREATE INDEX material_requests_task_idx ON public.material_requests USING btree (workspace_id, task_id);
CREATE INDEX materials_project_idx ON public.materials USING btree (workspace_id, project_id);
CREATE INDEX materials_task_idx ON public.materials USING btree (workspace_id, task_id);
CREATE INDEX personal_todos_assignee_order_idx ON public.personal_todos USING btree (assignee_id, is_done, created_at DESC, id) WHERE (assignee_id IS NOT NULL);
CREATE INDEX personal_todos_owner_order_idx ON public.personal_todos USING btree (user_id, is_done, created_at DESC, id);
CREATE INDEX project_finance_workspace_id_project_id_idx ON public.project_finance USING btree (workspace_id, project_id);
CREATE INDEX project_receptions_workspace_id_project_id_idx ON public.project_receptions USING btree (workspace_id, project_id);
CREATE INDEX reception_manager_delivery_manager_idx ON public.reception_manager_delivery USING btree (workspace_id, manager_id);
CREATE INDEX reception_reservations_workspace_id_project_id_idx ON public.reception_reservations USING btree (workspace_id, project_id);
CREATE INDEX reception_signed_records_workspace_idx ON public.reception_signed_records USING btree (workspace_id);
CREATE INDEX task_reports_task_idx ON public.task_reports USING btree (workspace_id, task_id, created_at);

CREATE TRIGGER check_dependency BEFORE INSERT ON task_dependencies FOR EACH ROW EXECUTE FUNCTION private.check_dependency();
CREATE TRIGGER check_schedule BEFORE UPDATE OF start_date, end_date ON tasks FOR EACH ROW EXECUTE FUNCTION private.check_schedule();
CREATE TRIGGER finance_version BEFORE UPDATE ON project_finance FOR EACH ROW EXECUTE FUNCTION private.record_version();
CREATE TRIGGER guard_reception BEFORE INSERT OR UPDATE ON project_receptions FOR EACH ROW EXECUTE FUNCTION private.guard_reception();
CREATE TRIGGER guard_reservation BEFORE INSERT OR UPDATE ON reception_reservations FOR EACH ROW EXECUTE FUNCTION private.guard_reservation();
CREATE TRIGGER invalidate_artisan_invite AFTER UPDATE OF email, active ON artisans FOR EACH ROW EXECUTE FUNCTION private.invalidate_artisan_invite();
CREATE TRIGGER material_version BEFORE UPDATE ON materials FOR EACH ROW EXECUTE FUNCTION private.material_version();
CREATE TRIGGER quote_totals BEFORE INSERT OR UPDATE ON detailed_quotes FOR EACH ROW EXECUTE FUNCTION private.quote_totals();
CREATE TRIGGER reception_version BEFORE UPDATE ON project_receptions FOR EACH ROW EXECUTE FUNCTION private.record_version();
CREATE TRIGGER reservation_version BEFORE UPDATE ON reception_reservations FOR EACH ROW EXECUTE FUNCTION private.record_version();
CREATE TRIGGER snapshot_task_technical BEFORE INSERT ON tasks FOR EACH ROW EXECUTE FUNCTION private.snapshot_task_technical();
CREATE TRIGGER task_estimated_end BEFORE INSERT ON tasks FOR EACH ROW EXECUTE FUNCTION private.task_estimated_end();
CREATE TRIGGER task_history AFTER INSERT OR UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION private.log_task();
CREATE TRIGGER task_version BEFORE UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION private.task_version();
CREATE TRIGGER workspace_settings_version BEFORE UPDATE ON workspaces FOR EACH ROW EXECUTE FUNCTION private.workspace_settings_version();

ALTER TABLE public.ai_request_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.artisans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.detailed_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_todos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_finance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_receptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reception_gmail_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reception_manager_delivery ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reception_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reception_signed_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_dependencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_quality_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
CREATE POLICY ai_log_insert ON public.ai_request_log AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((private.is_manager(workspace_id) AND (user_id = auth.uid())));
CREATE POLICY ai_log_read ON public.ai_request_log AS PERMISSIVE FOR SELECT TO authenticated USING (private.is_manager(workspace_id));
CREATE POLICY artisan_self_read ON public.artisans AS PERMISSIVE FOR SELECT TO authenticated USING (((user_id = auth.uid()) AND private.owns_assignment(workspace_id, id)));
CREATE POLICY manager_insert ON public.artisans AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY manager_read ON public.artisans AS PERMISSIVE FOR SELECT TO authenticated USING (private.is_manager(workspace_id));
CREATE POLICY manager_update ON public.artisans AS PERMISSIVE FOR UPDATE TO authenticated USING (private.is_manager(workspace_id)) WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY manager_insert ON public.clients AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY manager_read ON public.clients AS PERMISSIVE FOR SELECT TO authenticated USING (private.is_manager(workspace_id));
CREATE POLICY manager_update ON public.clients AS PERMISSIVE FOR UPDATE TO authenticated USING (private.is_manager(workspace_id)) WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY quote_insert ON public.detailed_quotes AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY quote_read ON public.detailed_quotes AS PERMISSIVE FOR SELECT TO authenticated USING (private.is_manager(workspace_id));
CREATE POLICY quote_update ON public.detailed_quotes AS PERMISSIVE FOR UPDATE TO authenticated USING (private.is_manager(workspace_id)) WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY request_insert ON public.material_requests AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((author_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM tasks t
  WHERE ((t.workspace_id = material_requests.workspace_id) AND (t.id = material_requests.task_id) AND (t.validated_at IS NULL) AND private.owns_assignment(t.workspace_id, t.artisan_id))))));
CREATE POLICY request_read ON public.material_requests AS PERMISSIVE FOR SELECT TO authenticated USING ((private.is_manager(workspace_id) OR (EXISTS ( SELECT 1
   FROM tasks t
  WHERE ((t.workspace_id = material_requests.workspace_id) AND (t.id = material_requests.task_id) AND private.owns_assignment(t.workspace_id, t.artisan_id))))));
CREATE POLICY request_update ON public.material_requests AS PERMISSIVE FOR UPDATE TO authenticated USING (private.is_manager(workspace_id)) WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY artisan_material_read ON public.materials AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM tasks t
  WHERE ((t.workspace_id = materials.workspace_id) AND (t.project_id = materials.project_id) AND ((materials.task_id IS NULL) OR (t.id = materials.task_id)) AND private.owns_assignment(t.workspace_id, t.artisan_id)))));
CREATE POLICY manager_material_delete ON public.materials AS PERMISSIVE FOR DELETE TO authenticated USING (private.is_manager(workspace_id));
CREATE POLICY manager_material_insert ON public.materials AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY manager_material_read ON public.materials AS PERMISSIVE FOR SELECT TO authenticated USING (private.is_manager(workspace_id));
CREATE POLICY manager_material_update ON public.materials AS PERMISSIVE FOR UPDATE TO authenticated USING (private.is_manager(workspace_id)) WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY membership_read ON public.memberships AS PERMISSIVE FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR private.is_manager(workspace_id)));
CREATE POLICY independent_task_card_select ON public.personal_todos AS PERMISSIVE FOR SELECT TO authenticated USING (((assignee_artisan_id IS NOT NULL) AND is_independent_task_card_recipient(workspace_id, user_id, assignee_artisan_id)));
CREATE POLICY independent_task_card_toggle ON public.personal_todos AS PERMISSIVE FOR UPDATE TO authenticated USING (((assignee_artisan_id IS NOT NULL) AND is_independent_task_card_recipient(workspace_id, user_id, assignee_artisan_id))) WITH CHECK (((assignee_artisan_id IS NOT NULL) AND is_independent_task_card_recipient(workspace_id, user_id, assignee_artisan_id)));
CREATE POLICY independent_task_recipient_select ON public.personal_todos AS PERMISSIVE FOR SELECT TO authenticated USING (((assignee_id = ( SELECT auth.uid() AS uid)) AND is_independent_task_recipient(workspace_id, user_id, assignee_id)));
CREATE POLICY independent_task_recipient_toggle ON public.personal_todos AS PERMISSIVE FOR UPDATE TO authenticated USING (((assignee_id = ( SELECT auth.uid() AS uid)) AND is_independent_task_recipient(workspace_id, user_id, assignee_id))) WITH CHECK (((assignee_id = ( SELECT auth.uid() AS uid)) AND is_independent_task_recipient(workspace_id, user_id, assignee_id)));
CREATE POLICY personal_todos_delete ON public.personal_todos AS PERMISSIVE FOR DELETE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY personal_todos_insert ON public.personal_todos AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY personal_todos_select ON public.personal_todos AS PERMISSIVE FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY personal_todos_update ON public.personal_todos AS PERMISSIVE FOR UPDATE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY profile_read ON public.profiles AS PERMISSIVE FOR SELECT TO authenticated USING ((id = auth.uid()));
CREATE POLICY manager_insert ON public.project_finance AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY manager_read ON public.project_finance AS PERMISSIVE FOR SELECT TO authenticated USING (private.is_manager(workspace_id));
CREATE POLICY manager_update ON public.project_finance AS PERMISSIVE FOR UPDATE TO authenticated USING (private.is_manager(workspace_id)) WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY manager_insert ON public.project_receptions AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY manager_read ON public.project_receptions AS PERMISSIVE FOR SELECT TO authenticated USING (private.is_manager(workspace_id));
CREATE POLICY manager_update ON public.project_receptions AS PERMISSIVE FOR UPDATE TO authenticated USING (private.is_manager(workspace_id)) WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY artisan_project_read ON public.projects AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM tasks t
  WHERE ((t.workspace_id = projects.workspace_id) AND (t.project_id = projects.id) AND private.owns_assignment(t.workspace_id, t.artisan_id)))));
CREATE POLICY manager_delete_empty ON public.projects AS PERMISSIVE FOR DELETE TO authenticated USING ((private.is_manager(workspace_id) AND (NOT (EXISTS ( SELECT 1
   FROM tasks t
  WHERE ((t.project_id = projects.id) AND (t.workspace_id = projects.workspace_id)))))));
CREATE POLICY manager_insert ON public.projects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY manager_read ON public.projects AS PERMISSIVE FOR SELECT TO authenticated USING (private.is_manager(workspace_id));
CREATE POLICY manager_update ON public.projects AS PERMISSIVE FOR UPDATE TO authenticated USING (private.is_manager(workspace_id)) WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY reception_manager_delivery_reader ON public.reception_manager_delivery AS PERMISSIVE FOR SELECT TO authenticated USING (((manager_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM memberships m
  WHERE ((m.workspace_id = reception_manager_delivery.workspace_id) AND (m.user_id = ( SELECT auth.uid() AS uid)) AND m.active AND (m.role = 'manager'::text))))));
CREATE POLICY manager_insert ON public.reception_reservations AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY manager_read ON public.reception_reservations AS PERMISSIVE FOR SELECT TO authenticated USING (private.is_manager(workspace_id));
CREATE POLICY manager_update ON public.reception_reservations AS PERMISSIVE FOR UPDATE TO authenticated USING (private.is_manager(workspace_id)) WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY reception_signed_records_manager_read ON public.reception_signed_records AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM memberships m
  WHERE ((m.workspace_id = reception_signed_records.workspace_id) AND (m.user_id = ( SELECT auth.uid() AS uid)) AND m.active AND (m.role = 'manager'::text)))));
CREATE POLICY manager_dependency_delete ON public.task_dependencies AS PERMISSIVE FOR DELETE TO authenticated USING (private.is_manager(workspace_id));
CREATE POLICY manager_dependency_insert ON public.task_dependencies AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY manager_dependency_read ON public.task_dependencies AS PERMISSIVE FOR SELECT TO authenticated USING (private.is_manager(workspace_id));
CREATE POLICY event_read ON public.task_events AS PERMISSIVE FOR SELECT TO authenticated USING (private.is_manager(workspace_id));
CREATE POLICY quality_delete ON public.task_quality_checks AS PERMISSIVE FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM tasks t
  WHERE ((t.workspace_id = task_quality_checks.workspace_id) AND (t.id = task_quality_checks.task_id) AND (t.validated_at IS NULL) AND (private.is_manager(t.workspace_id) OR private.owns_assignment(t.workspace_id, t.artisan_id))))));
CREATE POLICY quality_insert ON public.task_quality_checks AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((checked_by = auth.uid()) AND (EXISTS ( SELECT 1
   FROM tasks t
  WHERE ((t.workspace_id = task_quality_checks.workspace_id) AND (t.id = task_quality_checks.task_id) AND (t.validated_at IS NULL) AND (task_quality_checks.check_index < jsonb_array_length((t.technical_snapshot -> 'checks'::text))) AND (private.is_manager(t.workspace_id) OR private.owns_assignment(t.workspace_id, t.artisan_id)))))));
CREATE POLICY quality_read ON public.task_quality_checks AS PERMISSIVE FOR SELECT TO authenticated USING ((private.is_manager(workspace_id) OR (EXISTS ( SELECT 1
   FROM tasks t
  WHERE ((t.workspace_id = task_quality_checks.workspace_id) AND (t.id = task_quality_checks.task_id) AND private.owns_assignment(t.workspace_id, t.artisan_id))))));
CREATE POLICY report_read ON public.task_reports AS PERMISSIVE FOR SELECT TO authenticated USING ((private.is_manager(workspace_id) OR (EXISTS ( SELECT 1
   FROM tasks t
  WHERE ((t.workspace_id = task_reports.workspace_id) AND (t.id = task_reports.task_id) AND private.owns_assignment(t.workspace_id, t.artisan_id))))));
CREATE POLICY report_write ON public.task_reports AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((author_id = auth.uid()) AND (private.is_manager(workspace_id) OR (EXISTS ( SELECT 1
   FROM tasks t
  WHERE ((t.workspace_id = task_reports.workspace_id) AND (t.id = task_reports.task_id) AND private.owns_assignment(t.workspace_id, t.artisan_id)))))));
CREATE POLICY manager_insert ON public.task_templates AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY manager_read ON public.task_templates AS PERMISSIVE FOR SELECT TO authenticated USING (private.is_manager(workspace_id));
CREATE POLICY manager_update ON public.task_templates AS PERMISSIVE FOR UPDATE TO authenticated USING (private.is_manager(workspace_id)) WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY artisan_assigned_read ON public.tasks AS PERMISSIVE FOR SELECT TO authenticated USING (private.owns_assignment(workspace_id, artisan_id));
CREATE POLICY manager_insert ON public.tasks AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY manager_read ON public.tasks AS PERMISSIVE FOR SELECT TO authenticated USING (private.is_manager(workspace_id));
CREATE POLICY manager_update ON public.tasks AS PERMISSIVE FOR UPDATE TO authenticated USING (private.is_manager(workspace_id)) WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY manager_delete ON public.template_materials AS PERMISSIVE FOR DELETE TO authenticated USING (private.is_manager(workspace_id));
CREATE POLICY manager_insert ON public.template_materials AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY manager_read ON public.template_materials AS PERMISSIVE FOR SELECT TO authenticated USING (private.is_manager(workspace_id));
CREATE POLICY manager_update ON public.template_materials AS PERMISSIVE FOR UPDATE TO authenticated USING (private.is_manager(workspace_id)) WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY workspace_manager_update ON public.workspaces AS PERMISSIVE FOR UPDATE TO authenticated USING (private.is_manager(id)) WITH CHECK (private.is_manager(id));
CREATE POLICY workspace_read ON public.workspaces AS PERMISSIVE FOR SELECT TO authenticated USING (private.is_manager(id));
CREATE POLICY task_photo_read ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated USING (((bucket_id = 'task-photos'::text) AND private.can_access_task_photo(name, false)));
CREATE POLICY task_photo_upload ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'task-photos'::text) AND private.can_access_task_photo(name, true) AND (split_part(name, '/'::text, 3) = (auth.uid())::text)));

REVOKE ALL ON FUNCTION private.accept_artisan_invite_token(uuid) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.accept_artisan_invite_token(uuid) TO postgres;
GRANT EXECUTE ON FUNCTION private.accept_artisan_invite_token(uuid) TO authenticated;

REVOKE ALL ON FUNCTION private.accept_artisan_invites() FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.accept_artisan_invites() TO postgres;
GRANT EXECUTE ON FUNCTION private.accept_artisan_invites() TO authenticated;

REVOKE ALL ON FUNCTION private.advance_assignment(uuid, uuid, integer, text) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.advance_assignment(uuid, uuid, integer, text) TO postgres;
GRANT EXECUTE ON FUNCTION private.advance_assignment(uuid, uuid, integer, text) TO authenticated;

REVOKE ALL ON FUNCTION private.artisan_invite_link(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.artisan_invite_link(uuid, uuid) TO postgres;
GRANT EXECUTE ON FUNCTION private.artisan_invite_link(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION private.can_access_task_photo(text, boolean) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.can_access_task_photo(text, boolean) TO postgres;
GRANT EXECUTE ON FUNCTION private.can_access_task_photo(text, boolean) TO authenticated;

REVOKE ALL ON FUNCTION private.cancel_artisan_invite(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.cancel_artisan_invite(uuid, uuid) TO postgres;
GRANT EXECUTE ON FUNCTION private.cancel_artisan_invite(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION private.check_dependency() FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.check_dependency() TO postgres;

REVOKE ALL ON FUNCTION private.check_schedule() FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.check_schedule() TO postgres;

REVOKE ALL ON FUNCTION private.edit_artisan(uuid, uuid, text, text, text, boolean, boolean) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.edit_artisan(uuid, uuid, text, text, text, boolean, boolean) TO postgres;
GRANT EXECUTE ON FUNCTION private.edit_artisan(uuid, uuid, text, text, text, boolean, boolean) TO authenticated;

REVOKE ALL ON FUNCTION private.guard_reception() FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.guard_reception() TO PUBLIC;
GRANT EXECUTE ON FUNCTION private.guard_reception() TO postgres;

REVOKE ALL ON FUNCTION private.guard_reservation() FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.guard_reservation() TO PUBLIC;
GRANT EXECUTE ON FUNCTION private.guard_reservation() TO postgres;

REVOKE ALL ON FUNCTION private.invalidate_artisan_invite() FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.invalidate_artisan_invite() TO postgres;

REVOKE ALL ON FUNCTION private.is_manager(uuid) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.is_manager(uuid) TO postgres;
GRANT EXECUTE ON FUNCTION private.is_manager(uuid) TO authenticated;

REVOKE ALL ON FUNCTION private.list_artisan_invite_status(uuid) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.list_artisan_invite_status(uuid) TO postgres;
GRANT EXECUTE ON FUNCTION private.list_artisan_invite_status(uuid) TO authenticated;

REVOKE ALL ON FUNCTION private.list_artisan_invites(uuid) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.list_artisan_invites(uuid) TO postgres;
GRANT EXECUTE ON FUNCTION private.list_artisan_invites(uuid) TO authenticated;

REVOKE ALL ON FUNCTION private.log_task() FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.log_task() TO postgres;

REVOKE ALL ON FUNCTION private.material_version() FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.material_version() TO postgres;

REVOKE ALL ON FUNCTION private.owns_assignment(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.owns_assignment(uuid, uuid) TO postgres;
GRANT EXECUTE ON FUNCTION private.owns_assignment(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION private.prepare_artisan_invite(uuid, uuid, text) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.prepare_artisan_invite(uuid, uuid, text) TO postgres;
GRANT EXECUTE ON FUNCTION private.prepare_artisan_invite(uuid, uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION private.quote_totals() FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.quote_totals() TO postgres;

REVOKE ALL ON FUNCTION private.record_version() FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.record_version() TO postgres;

REVOKE ALL ON FUNCTION private.snapshot_task_technical() FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.snapshot_task_technical() TO postgres;

REVOKE ALL ON FUNCTION private.task_estimated_end() FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.task_estimated_end() TO postgres;

REVOKE ALL ON FUNCTION private.task_version() FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.task_version() TO postgres;

REVOKE ALL ON FUNCTION private.workspace_settings_version() FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION private.workspace_settings_version() TO PUBLIC;
GRANT EXECUTE ON FUNCTION private.workspace_settings_version() TO postgres;

REVOKE ALL ON FUNCTION public.accept_artisan_invite_token(uuid) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.accept_artisan_invite_token(uuid) TO postgres;
GRANT EXECUTE ON FUNCTION public.accept_artisan_invite_token(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.accept_artisan_invites() FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.accept_artisan_invites() TO postgres;
GRANT EXECUTE ON FUNCTION public.accept_artisan_invites() TO authenticated;

REVOKE ALL ON FUNCTION public.artisan_advance_task(uuid, uuid, integer, text) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.artisan_advance_task(uuid, uuid, integer, text) TO postgres;
GRANT EXECUTE ON FUNCTION public.artisan_advance_task(uuid, uuid, integer, text) TO authenticated;

REVOKE ALL ON FUNCTION public.artisan_invite_link(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.artisan_invite_link(uuid, uuid) TO postgres;
GRANT EXECUTE ON FUNCTION public.artisan_invite_link(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.cancel_artisan_invite(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.cancel_artisan_invite(uuid, uuid) TO postgres;
GRANT EXECUTE ON FUNCTION public.cancel_artisan_invite(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.claim_reception_gmail(uuid, uuid, text) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.claim_reception_gmail(uuid, uuid, text) TO postgres;
GRANT EXECUTE ON FUNCTION public.claim_reception_gmail(uuid, uuid, text) TO service_role;

REVOKE ALL ON FUNCTION public.claim_reception_manager_email(uuid, uuid, text) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.claim_reception_manager_email(uuid, uuid, text) TO postgres;
GRANT EXECUTE ON FUNCTION public.claim_reception_manager_email(uuid, uuid, text) TO service_role;

REVOKE ALL ON FUNCTION public.create_ai_plan(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.create_ai_plan(uuid, uuid, jsonb) TO postgres;
GRANT EXECUTE ON FUNCTION public.create_ai_plan(uuid, uuid, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.create_invited_artisan(uuid, text, text, text) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.create_invited_artisan(uuid, text, text, text) TO postgres;
GRANT EXECUTE ON FUNCTION public.create_invited_artisan(uuid, text, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.create_invited_collaborator(uuid, text, text, text, text) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.create_invited_collaborator(uuid, text, text, text, text) TO postgres;
GRANT EXECUTE ON FUNCTION public.create_invited_collaborator(uuid, text, text, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.create_project_plan(uuid, text, text, text, uuid, text, text, text, jsonb) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.create_project_plan(uuid, text, text, text, uuid, text, text, text, jsonb) TO postgres;
GRANT EXECUTE ON FUNCTION public.create_project_plan(uuid, text, text, text, uuid, text, text, text, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.create_typed_task(uuid, uuid, integer, uuid, uuid, text, text, text, date, date, numeric, boolean) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.create_typed_task(uuid, uuid, integer, uuid, uuid, text, text, text, date, date, numeric, boolean) TO postgres;
GRANT EXECUTE ON FUNCTION public.create_typed_task(uuid, uuid, integer, uuid, uuid, text, text, text, date, date, numeric, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.create_typed_task_v2(uuid, uuid, integer, uuid, uuid, text, text, text, date, date, numeric, boolean, numeric, integer, numeric) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.create_typed_task_v2(uuid, uuid, integer, uuid, uuid, text, text, text, date, date, numeric, boolean, numeric, integer, numeric) TO postgres;
GRANT EXECUTE ON FUNCTION public.create_typed_task_v2(uuid, uuid, integer, uuid, uuid, text, text, text, date, date, numeric, boolean, numeric, integer, numeric) TO authenticated;

REVOKE ALL ON FUNCTION public.decide_material_request(uuid, uuid, boolean) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.decide_material_request(uuid, uuid, boolean) TO postgres;
GRANT EXECUTE ON FUNCTION public.decide_material_request(uuid, uuid, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.edit_artisan(uuid, uuid, text, text, text, boolean, boolean) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.edit_artisan(uuid, uuid, text, text, text, boolean, boolean) TO postgres;
GRANT EXECUTE ON FUNCTION public.edit_artisan(uuid, uuid, text, text, text, boolean, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.finish_reception_manager_email(uuid, uuid, text, text) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.finish_reception_manager_email(uuid, uuid, text, text) TO postgres;
GRANT EXECUTE ON FUNCTION public.finish_reception_manager_email(uuid, uuid, text, text) TO service_role;

REVOKE ALL ON FUNCTION public.independent_task_team() FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.independent_task_team() TO postgres;
GRANT EXECUTE ON FUNCTION public.independent_task_team() TO authenticated;

REVOKE ALL ON FUNCTION public.independent_task_teammates() FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.independent_task_teammates() TO postgres;
GRANT EXECUTE ON FUNCTION public.independent_task_teammates() TO authenticated;

REVOKE ALL ON FUNCTION public.is_independent_task_card_recipient(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.is_independent_task_card_recipient(uuid, uuid, uuid) TO postgres;
GRANT EXECUTE ON FUNCTION public.is_independent_task_card_recipient(uuid, uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.is_independent_task_recipient(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.is_independent_task_recipient(uuid, uuid, uuid) TO postgres;
GRANT EXECUTE ON FUNCTION public.is_independent_task_recipient(uuid, uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.list_artisan_invite_status(uuid) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.list_artisan_invite_status(uuid) TO postgres;
GRANT EXECUTE ON FUNCTION public.list_artisan_invite_status(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.list_artisan_invites(uuid) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.list_artisan_invites(uuid) TO postgres;
GRANT EXECUTE ON FUNCTION public.list_artisan_invites(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.prepare_artisan_invite(uuid, uuid, text) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.prepare_artisan_invite(uuid, uuid, text) TO postgres;
GRANT EXECUTE ON FUNCTION public.prepare_artisan_invite(uuid, uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.reception_signing_preview(uuid) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.reception_signing_preview(uuid) TO postgres;
GRANT EXECUTE ON FUNCTION public.reception_signing_preview(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.reception_strokes_valid(jsonb) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.reception_strokes_valid(jsonb) TO postgres;

REVOKE ALL ON FUNCTION public.record_reception_signature(uuid, text, text, text, text, jsonb, jsonb, boolean) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.record_reception_signature(uuid, text, text, text, text, jsonb, jsonb, boolean) TO postgres;
GRANT EXECUTE ON FUNCTION public.record_reception_signature(uuid, text, text, text, text, jsonb, jsonb, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.reserve_ai_request(uuid) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.reserve_ai_request(uuid) TO postgres;
GRANT EXECUTE ON FUNCTION public.reserve_ai_request(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.save_independent_task(uuid, text, uuid, uuid, timestamp without time zone, timestamp without time zone) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.save_independent_task(uuid, text, uuid, uuid, timestamp without time zone, timestamp without time zone) TO postgres;
GRANT EXECUTE ON FUNCTION public.save_independent_task(uuid, text, uuid, uuid, timestamp without time zone, timestamp without time zone) TO authenticated;

REVOKE ALL ON FUNCTION public.save_independent_team_task(uuid, text, uuid, uuid, text, timestamp without time zone, timestamp without time zone) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.save_independent_team_task(uuid, text, uuid, uuid, text, timestamp without time zone, timestamp without time zone) TO postgres;
GRANT EXECUTE ON FUNCTION public.save_independent_team_task(uuid, text, uuid, uuid, text, timestamp without time zone, timestamp without time zone) TO authenticated;

REVOKE ALL ON FUNCTION public.save_project_with_client(uuid, uuid, text, text, text, text, uuid, text, text, text) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.save_project_with_client(uuid, uuid, text, text, text, text, uuid, text, text, text) TO postgres;
GRANT EXECUTE ON FUNCTION public.save_project_with_client(uuid, uuid, text, text, text, text, uuid, text, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.save_task_planning(uuid, uuid, integer, date, date, uuid[]) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.save_task_planning(uuid, uuid, integer, date, date, uuid[]) TO postgres;
GRANT EXECUTE ON FUNCTION public.save_task_planning(uuid, uuid, integer, date, date, uuid[]) TO authenticated;

REVOKE ALL ON FUNCTION public.save_task_template(uuid, uuid, integer, text, text, text, numeric, text, boolean, jsonb) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.save_task_template(uuid, uuid, integer, text, text, text, numeric, text, boolean, jsonb) TO postgres;
GRANT EXECUTE ON FUNCTION public.save_task_template(uuid, uuid, integer, text, text, text, numeric, text, boolean, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.save_template_technical(uuid, uuid, integer, text[], jsonb, text[]) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.save_template_technical(uuid, uuid, integer, text[], jsonb, text[]) TO postgres;
GRANT EXECUTE ON FUNCTION public.save_template_technical(uuid, uuid, integer, text[], jsonb, text[]) TO authenticated;

REVOKE ALL ON FUNCTION public.sign_reception_queue_gmail(uuid, text, text, text, text, jsonb, jsonb, boolean, text) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.sign_reception_queue_gmail(uuid, text, text, text, text, jsonb, jsonb, boolean, text) TO postgres;
GRANT EXECUTE ON FUNCTION public.sign_reception_queue_gmail(uuid, text, text, text, text, jsonb, jsonb, boolean, text) TO authenticated;

REVOKE ALL ON FUNCTION public.sign_reception_queue_manager_email(uuid, text, text, text, text, jsonb, jsonb, boolean, text) FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT EXECUTE ON FUNCTION public.sign_reception_queue_manager_email(uuid, text, text, text, text, jsonb, jsonb, boolean, text) TO postgres;
GRANT EXECUTE ON FUNCTION public.sign_reception_queue_manager_email(uuid, text, text, text, text, jsonb, jsonb, boolean, text) TO authenticated;

REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT CREATE ON SCHEMA private TO postgres;
GRANT USAGE ON SCHEMA private TO postgres;
GRANT USAGE ON SCHEMA private TO authenticated;

REVOKE ALL ON SCHEMA public FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT USAGE ON SCHEMA public TO PUBLIC;
GRANT CREATE ON SCHEMA public TO pg_database_owner;
GRANT USAGE ON SCHEMA public TO pg_database_owner;
GRANT USAGE ON SCHEMA public TO postgres;
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;

REVOKE ALL ON TABLE private.artisan_invitations FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE private.artisan_invitations TO postgres;
GRANT INSERT ON TABLE private.artisan_invitations TO postgres;
GRANT MAINTAIN ON TABLE private.artisan_invitations TO postgres;
GRANT REFERENCES ON TABLE private.artisan_invitations TO postgres;
GRANT SELECT ON TABLE private.artisan_invitations TO postgres;
GRANT TRIGGER ON TABLE private.artisan_invitations TO postgres;
GRANT TRUNCATE ON TABLE private.artisan_invitations TO postgres;
GRANT UPDATE ON TABLE private.artisan_invitations TO postgres;

REVOKE ALL ON TABLE public.ai_request_log FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.ai_request_log TO postgres;
GRANT INSERT ON TABLE public.ai_request_log TO postgres;
GRANT MAINTAIN ON TABLE public.ai_request_log TO postgres;
GRANT REFERENCES ON TABLE public.ai_request_log TO postgres;
GRANT SELECT ON TABLE public.ai_request_log TO postgres;
GRANT TRIGGER ON TABLE public.ai_request_log TO postgres;
GRANT TRUNCATE ON TABLE public.ai_request_log TO postgres;
GRANT UPDATE ON TABLE public.ai_request_log TO postgres;
GRANT INSERT ON TABLE public.ai_request_log TO authenticated;
GRANT SELECT ON TABLE public.ai_request_log TO authenticated;
GRANT MAINTAIN ON TABLE public.ai_request_log TO service_role;
GRANT REFERENCES ON TABLE public.ai_request_log TO service_role;
GRANT TRIGGER ON TABLE public.ai_request_log TO service_role;
GRANT TRUNCATE ON TABLE public.ai_request_log TO service_role;

REVOKE ALL ON TABLE public.artisans FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.artisans TO postgres;
GRANT INSERT ON TABLE public.artisans TO postgres;
GRANT MAINTAIN ON TABLE public.artisans TO postgres;
GRANT REFERENCES ON TABLE public.artisans TO postgres;
GRANT SELECT ON TABLE public.artisans TO postgres;
GRANT TRIGGER ON TABLE public.artisans TO postgres;
GRANT TRUNCATE ON TABLE public.artisans TO postgres;
GRANT UPDATE ON TABLE public.artisans TO postgres;
GRANT INSERT ON TABLE public.artisans TO authenticated;
GRANT SELECT ON TABLE public.artisans TO authenticated;
GRANT MAINTAIN ON TABLE public.artisans TO service_role;
GRANT REFERENCES ON TABLE public.artisans TO service_role;
GRANT TRIGGER ON TABLE public.artisans TO service_role;
GRANT TRUNCATE ON TABLE public.artisans TO service_role;

REVOKE ALL ON TABLE public.clients FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.clients TO postgres;
GRANT INSERT ON TABLE public.clients TO postgres;
GRANT MAINTAIN ON TABLE public.clients TO postgres;
GRANT REFERENCES ON TABLE public.clients TO postgres;
GRANT SELECT ON TABLE public.clients TO postgres;
GRANT TRIGGER ON TABLE public.clients TO postgres;
GRANT TRUNCATE ON TABLE public.clients TO postgres;
GRANT UPDATE ON TABLE public.clients TO postgres;
GRANT INSERT ON TABLE public.clients TO authenticated;
GRANT SELECT ON TABLE public.clients TO authenticated;
GRANT MAINTAIN ON TABLE public.clients TO service_role;
GRANT REFERENCES ON TABLE public.clients TO service_role;
GRANT TRIGGER ON TABLE public.clients TO service_role;
GRANT TRUNCATE ON TABLE public.clients TO service_role;

REVOKE ALL ON TABLE public.detailed_quotes FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.detailed_quotes TO postgres;
GRANT INSERT ON TABLE public.detailed_quotes TO postgres;
GRANT MAINTAIN ON TABLE public.detailed_quotes TO postgres;
GRANT REFERENCES ON TABLE public.detailed_quotes TO postgres;
GRANT SELECT ON TABLE public.detailed_quotes TO postgres;
GRANT TRIGGER ON TABLE public.detailed_quotes TO postgres;
GRANT TRUNCATE ON TABLE public.detailed_quotes TO postgres;
GRANT UPDATE ON TABLE public.detailed_quotes TO postgres;
GRANT INSERT ON TABLE public.detailed_quotes TO authenticated;
GRANT SELECT ON TABLE public.detailed_quotes TO authenticated;
GRANT MAINTAIN ON TABLE public.detailed_quotes TO service_role;
GRANT REFERENCES ON TABLE public.detailed_quotes TO service_role;
GRANT TRIGGER ON TABLE public.detailed_quotes TO service_role;
GRANT TRUNCATE ON TABLE public.detailed_quotes TO service_role;

REVOKE ALL ON TABLE public.material_requests FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.material_requests TO postgres;
GRANT INSERT ON TABLE public.material_requests TO postgres;
GRANT MAINTAIN ON TABLE public.material_requests TO postgres;
GRANT REFERENCES ON TABLE public.material_requests TO postgres;
GRANT SELECT ON TABLE public.material_requests TO postgres;
GRANT TRIGGER ON TABLE public.material_requests TO postgres;
GRANT TRUNCATE ON TABLE public.material_requests TO postgres;
GRANT UPDATE ON TABLE public.material_requests TO postgres;
GRANT SELECT ON TABLE public.material_requests TO authenticated;
GRANT MAINTAIN ON TABLE public.material_requests TO service_role;
GRANT REFERENCES ON TABLE public.material_requests TO service_role;
GRANT TRIGGER ON TABLE public.material_requests TO service_role;
GRANT TRUNCATE ON TABLE public.material_requests TO service_role;

REVOKE ALL ON TABLE public.materials FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.materials TO postgres;
GRANT INSERT ON TABLE public.materials TO postgres;
GRANT MAINTAIN ON TABLE public.materials TO postgres;
GRANT REFERENCES ON TABLE public.materials TO postgres;
GRANT SELECT ON TABLE public.materials TO postgres;
GRANT TRIGGER ON TABLE public.materials TO postgres;
GRANT TRUNCATE ON TABLE public.materials TO postgres;
GRANT UPDATE ON TABLE public.materials TO postgres;
GRANT DELETE ON TABLE public.materials TO authenticated;
GRANT SELECT ON TABLE public.materials TO authenticated;
GRANT MAINTAIN ON TABLE public.materials TO service_role;
GRANT REFERENCES ON TABLE public.materials TO service_role;
GRANT TRIGGER ON TABLE public.materials TO service_role;
GRANT TRUNCATE ON TABLE public.materials TO service_role;

REVOKE ALL ON TABLE public.memberships FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.memberships TO postgres;
GRANT INSERT ON TABLE public.memberships TO postgres;
GRANT MAINTAIN ON TABLE public.memberships TO postgres;
GRANT REFERENCES ON TABLE public.memberships TO postgres;
GRANT SELECT ON TABLE public.memberships TO postgres;
GRANT TRIGGER ON TABLE public.memberships TO postgres;
GRANT TRUNCATE ON TABLE public.memberships TO postgres;
GRANT UPDATE ON TABLE public.memberships TO postgres;
GRANT SELECT ON TABLE public.memberships TO authenticated;
GRANT MAINTAIN ON TABLE public.memberships TO service_role;
GRANT REFERENCES ON TABLE public.memberships TO service_role;
GRANT TRIGGER ON TABLE public.memberships TO service_role;
GRANT TRUNCATE ON TABLE public.memberships TO service_role;

REVOKE ALL ON TABLE public.personal_todos FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.personal_todos TO postgres;
GRANT INSERT ON TABLE public.personal_todos TO postgres;
GRANT MAINTAIN ON TABLE public.personal_todos TO postgres;
GRANT REFERENCES ON TABLE public.personal_todos TO postgres;
GRANT SELECT ON TABLE public.personal_todos TO postgres;
GRANT TRIGGER ON TABLE public.personal_todos TO postgres;
GRANT TRUNCATE ON TABLE public.personal_todos TO postgres;
GRANT UPDATE ON TABLE public.personal_todos TO postgres;
GRANT DELETE ON TABLE public.personal_todos TO authenticated;
GRANT SELECT ON TABLE public.personal_todos TO authenticated;
GRANT MAINTAIN ON TABLE public.personal_todos TO service_role;
GRANT REFERENCES ON TABLE public.personal_todos TO service_role;
GRANT TRIGGER ON TABLE public.personal_todos TO service_role;
GRANT TRUNCATE ON TABLE public.personal_todos TO service_role;

REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.profiles TO postgres;
GRANT INSERT ON TABLE public.profiles TO postgres;
GRANT MAINTAIN ON TABLE public.profiles TO postgres;
GRANT REFERENCES ON TABLE public.profiles TO postgres;
GRANT SELECT ON TABLE public.profiles TO postgres;
GRANT TRIGGER ON TABLE public.profiles TO postgres;
GRANT TRUNCATE ON TABLE public.profiles TO postgres;
GRANT UPDATE ON TABLE public.profiles TO postgres;
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT MAINTAIN ON TABLE public.profiles TO service_role;
GRANT REFERENCES ON TABLE public.profiles TO service_role;
GRANT TRIGGER ON TABLE public.profiles TO service_role;
GRANT TRUNCATE ON TABLE public.profiles TO service_role;

REVOKE ALL ON TABLE public.project_finance FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.project_finance TO postgres;
GRANT INSERT ON TABLE public.project_finance TO postgres;
GRANT MAINTAIN ON TABLE public.project_finance TO postgres;
GRANT REFERENCES ON TABLE public.project_finance TO postgres;
GRANT SELECT ON TABLE public.project_finance TO postgres;
GRANT TRIGGER ON TABLE public.project_finance TO postgres;
GRANT TRUNCATE ON TABLE public.project_finance TO postgres;
GRANT UPDATE ON TABLE public.project_finance TO postgres;
GRANT INSERT ON TABLE public.project_finance TO authenticated;
GRANT SELECT ON TABLE public.project_finance TO authenticated;
GRANT MAINTAIN ON TABLE public.project_finance TO service_role;
GRANT REFERENCES ON TABLE public.project_finance TO service_role;
GRANT TRIGGER ON TABLE public.project_finance TO service_role;
GRANT TRUNCATE ON TABLE public.project_finance TO service_role;

REVOKE ALL ON TABLE public.project_receptions FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.project_receptions TO postgres;
GRANT INSERT ON TABLE public.project_receptions TO postgres;
GRANT MAINTAIN ON TABLE public.project_receptions TO postgres;
GRANT REFERENCES ON TABLE public.project_receptions TO postgres;
GRANT SELECT ON TABLE public.project_receptions TO postgres;
GRANT TRIGGER ON TABLE public.project_receptions TO postgres;
GRANT TRUNCATE ON TABLE public.project_receptions TO postgres;
GRANT UPDATE ON TABLE public.project_receptions TO postgres;
GRANT INSERT ON TABLE public.project_receptions TO authenticated;
GRANT SELECT ON TABLE public.project_receptions TO authenticated;
GRANT MAINTAIN ON TABLE public.project_receptions TO service_role;
GRANT REFERENCES ON TABLE public.project_receptions TO service_role;
GRANT TRIGGER ON TABLE public.project_receptions TO service_role;
GRANT TRUNCATE ON TABLE public.project_receptions TO service_role;

REVOKE ALL ON TABLE public.projects FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.projects TO postgres;
GRANT INSERT ON TABLE public.projects TO postgres;
GRANT MAINTAIN ON TABLE public.projects TO postgres;
GRANT REFERENCES ON TABLE public.projects TO postgres;
GRANT SELECT ON TABLE public.projects TO postgres;
GRANT TRIGGER ON TABLE public.projects TO postgres;
GRANT TRUNCATE ON TABLE public.projects TO postgres;
GRANT UPDATE ON TABLE public.projects TO postgres;
GRANT DELETE ON TABLE public.projects TO authenticated;
GRANT INSERT ON TABLE public.projects TO authenticated;
GRANT SELECT ON TABLE public.projects TO authenticated;
GRANT MAINTAIN ON TABLE public.projects TO service_role;
GRANT REFERENCES ON TABLE public.projects TO service_role;
GRANT TRIGGER ON TABLE public.projects TO service_role;
GRANT TRUNCATE ON TABLE public.projects TO service_role;

REVOKE ALL ON TABLE public.reception_gmail_connections FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.reception_gmail_connections TO postgres;
GRANT INSERT ON TABLE public.reception_gmail_connections TO postgres;
GRANT MAINTAIN ON TABLE public.reception_gmail_connections TO postgres;
GRANT REFERENCES ON TABLE public.reception_gmail_connections TO postgres;
GRANT SELECT ON TABLE public.reception_gmail_connections TO postgres;
GRANT TRIGGER ON TABLE public.reception_gmail_connections TO postgres;
GRANT TRUNCATE ON TABLE public.reception_gmail_connections TO postgres;
GRANT UPDATE ON TABLE public.reception_gmail_connections TO postgres;
GRANT DELETE ON TABLE public.reception_gmail_connections TO service_role;
GRANT INSERT ON TABLE public.reception_gmail_connections TO service_role;
GRANT SELECT ON TABLE public.reception_gmail_connections TO service_role;
GRANT UPDATE ON TABLE public.reception_gmail_connections TO service_role;

REVOKE ALL ON TABLE public.reception_manager_delivery FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.reception_manager_delivery TO postgres;
GRANT INSERT ON TABLE public.reception_manager_delivery TO postgres;
GRANT MAINTAIN ON TABLE public.reception_manager_delivery TO postgres;
GRANT REFERENCES ON TABLE public.reception_manager_delivery TO postgres;
GRANT SELECT ON TABLE public.reception_manager_delivery TO postgres;
GRANT TRIGGER ON TABLE public.reception_manager_delivery TO postgres;
GRANT TRUNCATE ON TABLE public.reception_manager_delivery TO postgres;
GRANT UPDATE ON TABLE public.reception_manager_delivery TO postgres;
GRANT MAINTAIN ON TABLE public.reception_manager_delivery TO service_role;
GRANT REFERENCES ON TABLE public.reception_manager_delivery TO service_role;
GRANT TRIGGER ON TABLE public.reception_manager_delivery TO service_role;
GRANT TRUNCATE ON TABLE public.reception_manager_delivery TO service_role;

REVOKE ALL ON TABLE public.reception_reservations FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.reception_reservations TO postgres;
GRANT INSERT ON TABLE public.reception_reservations TO postgres;
GRANT MAINTAIN ON TABLE public.reception_reservations TO postgres;
GRANT REFERENCES ON TABLE public.reception_reservations TO postgres;
GRANT SELECT ON TABLE public.reception_reservations TO postgres;
GRANT TRIGGER ON TABLE public.reception_reservations TO postgres;
GRANT TRUNCATE ON TABLE public.reception_reservations TO postgres;
GRANT UPDATE ON TABLE public.reception_reservations TO postgres;
GRANT INSERT ON TABLE public.reception_reservations TO authenticated;
GRANT SELECT ON TABLE public.reception_reservations TO authenticated;
GRANT MAINTAIN ON TABLE public.reception_reservations TO service_role;
GRANT REFERENCES ON TABLE public.reception_reservations TO service_role;
GRANT TRIGGER ON TABLE public.reception_reservations TO service_role;
GRANT TRUNCATE ON TABLE public.reception_reservations TO service_role;

REVOKE ALL ON TABLE public.reception_signed_records FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.reception_signed_records TO postgres;
GRANT INSERT ON TABLE public.reception_signed_records TO postgres;
GRANT MAINTAIN ON TABLE public.reception_signed_records TO postgres;
GRANT REFERENCES ON TABLE public.reception_signed_records TO postgres;
GRANT SELECT ON TABLE public.reception_signed_records TO postgres;
GRANT TRIGGER ON TABLE public.reception_signed_records TO postgres;
GRANT TRUNCATE ON TABLE public.reception_signed_records TO postgres;
GRANT UPDATE ON TABLE public.reception_signed_records TO postgres;
GRANT SELECT ON TABLE public.reception_signed_records TO authenticated;
GRANT MAINTAIN ON TABLE public.reception_signed_records TO service_role;
GRANT REFERENCES ON TABLE public.reception_signed_records TO service_role;
GRANT TRIGGER ON TABLE public.reception_signed_records TO service_role;
GRANT TRUNCATE ON TABLE public.reception_signed_records TO service_role;

REVOKE ALL ON TABLE public.task_dependencies FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.task_dependencies TO postgres;
GRANT INSERT ON TABLE public.task_dependencies TO postgres;
GRANT MAINTAIN ON TABLE public.task_dependencies TO postgres;
GRANT REFERENCES ON TABLE public.task_dependencies TO postgres;
GRANT SELECT ON TABLE public.task_dependencies TO postgres;
GRANT TRIGGER ON TABLE public.task_dependencies TO postgres;
GRANT TRUNCATE ON TABLE public.task_dependencies TO postgres;
GRANT UPDATE ON TABLE public.task_dependencies TO postgres;
GRANT DELETE ON TABLE public.task_dependencies TO authenticated;
GRANT INSERT ON TABLE public.task_dependencies TO authenticated;
GRANT SELECT ON TABLE public.task_dependencies TO authenticated;
GRANT MAINTAIN ON TABLE public.task_dependencies TO service_role;
GRANT REFERENCES ON TABLE public.task_dependencies TO service_role;
GRANT TRIGGER ON TABLE public.task_dependencies TO service_role;
GRANT TRUNCATE ON TABLE public.task_dependencies TO service_role;

REVOKE ALL ON TABLE public.task_events FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.task_events TO postgres;
GRANT INSERT ON TABLE public.task_events TO postgres;
GRANT MAINTAIN ON TABLE public.task_events TO postgres;
GRANT REFERENCES ON TABLE public.task_events TO postgres;
GRANT SELECT ON TABLE public.task_events TO postgres;
GRANT TRIGGER ON TABLE public.task_events TO postgres;
GRANT TRUNCATE ON TABLE public.task_events TO postgres;
GRANT UPDATE ON TABLE public.task_events TO postgres;
GRANT SELECT ON TABLE public.task_events TO authenticated;
GRANT MAINTAIN ON TABLE public.task_events TO service_role;
GRANT REFERENCES ON TABLE public.task_events TO service_role;
GRANT TRIGGER ON TABLE public.task_events TO service_role;
GRANT TRUNCATE ON TABLE public.task_events TO service_role;

REVOKE ALL ON TABLE public.task_quality_checks FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.task_quality_checks TO postgres;
GRANT INSERT ON TABLE public.task_quality_checks TO postgres;
GRANT MAINTAIN ON TABLE public.task_quality_checks TO postgres;
GRANT REFERENCES ON TABLE public.task_quality_checks TO postgres;
GRANT SELECT ON TABLE public.task_quality_checks TO postgres;
GRANT TRIGGER ON TABLE public.task_quality_checks TO postgres;
GRANT TRUNCATE ON TABLE public.task_quality_checks TO postgres;
GRANT UPDATE ON TABLE public.task_quality_checks TO postgres;
GRANT DELETE ON TABLE public.task_quality_checks TO authenticated;
GRANT SELECT ON TABLE public.task_quality_checks TO authenticated;
GRANT MAINTAIN ON TABLE public.task_quality_checks TO service_role;
GRANT REFERENCES ON TABLE public.task_quality_checks TO service_role;
GRANT TRIGGER ON TABLE public.task_quality_checks TO service_role;
GRANT TRUNCATE ON TABLE public.task_quality_checks TO service_role;

REVOKE ALL ON TABLE public.task_reports FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.task_reports TO postgres;
GRANT INSERT ON TABLE public.task_reports TO postgres;
GRANT MAINTAIN ON TABLE public.task_reports TO postgres;
GRANT REFERENCES ON TABLE public.task_reports TO postgres;
GRANT SELECT ON TABLE public.task_reports TO postgres;
GRANT TRIGGER ON TABLE public.task_reports TO postgres;
GRANT TRUNCATE ON TABLE public.task_reports TO postgres;
GRANT UPDATE ON TABLE public.task_reports TO postgres;
GRANT SELECT ON TABLE public.task_reports TO authenticated;
GRANT MAINTAIN ON TABLE public.task_reports TO service_role;
GRANT REFERENCES ON TABLE public.task_reports TO service_role;
GRANT TRIGGER ON TABLE public.task_reports TO service_role;
GRANT TRUNCATE ON TABLE public.task_reports TO service_role;

REVOKE ALL ON TABLE public.task_templates FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.task_templates TO postgres;
GRANT INSERT ON TABLE public.task_templates TO postgres;
GRANT MAINTAIN ON TABLE public.task_templates TO postgres;
GRANT REFERENCES ON TABLE public.task_templates TO postgres;
GRANT SELECT ON TABLE public.task_templates TO postgres;
GRANT TRIGGER ON TABLE public.task_templates TO postgres;
GRANT TRUNCATE ON TABLE public.task_templates TO postgres;
GRANT UPDATE ON TABLE public.task_templates TO postgres;
GRANT INSERT ON TABLE public.task_templates TO authenticated;
GRANT SELECT ON TABLE public.task_templates TO authenticated;
GRANT MAINTAIN ON TABLE public.task_templates TO service_role;
GRANT REFERENCES ON TABLE public.task_templates TO service_role;
GRANT TRIGGER ON TABLE public.task_templates TO service_role;
GRANT TRUNCATE ON TABLE public.task_templates TO service_role;

REVOKE ALL ON TABLE public.tasks FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.tasks TO postgres;
GRANT INSERT ON TABLE public.tasks TO postgres;
GRANT MAINTAIN ON TABLE public.tasks TO postgres;
GRANT REFERENCES ON TABLE public.tasks TO postgres;
GRANT SELECT ON TABLE public.tasks TO postgres;
GRANT TRIGGER ON TABLE public.tasks TO postgres;
GRANT TRUNCATE ON TABLE public.tasks TO postgres;
GRANT UPDATE ON TABLE public.tasks TO postgres;
GRANT SELECT ON TABLE public.tasks TO authenticated;
GRANT MAINTAIN ON TABLE public.tasks TO service_role;
GRANT REFERENCES ON TABLE public.tasks TO service_role;
GRANT TRIGGER ON TABLE public.tasks TO service_role;
GRANT TRUNCATE ON TABLE public.tasks TO service_role;

REVOKE ALL ON TABLE public.template_materials FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.template_materials TO postgres;
GRANT INSERT ON TABLE public.template_materials TO postgres;
GRANT MAINTAIN ON TABLE public.template_materials TO postgres;
GRANT REFERENCES ON TABLE public.template_materials TO postgres;
GRANT SELECT ON TABLE public.template_materials TO postgres;
GRANT TRIGGER ON TABLE public.template_materials TO postgres;
GRANT TRUNCATE ON TABLE public.template_materials TO postgres;
GRANT UPDATE ON TABLE public.template_materials TO postgres;
GRANT DELETE ON TABLE public.template_materials TO authenticated;
GRANT INSERT ON TABLE public.template_materials TO authenticated;
GRANT SELECT ON TABLE public.template_materials TO authenticated;
GRANT MAINTAIN ON TABLE public.template_materials TO service_role;
GRANT REFERENCES ON TABLE public.template_materials TO service_role;
GRANT TRIGGER ON TABLE public.template_materials TO service_role;
GRANT TRUNCATE ON TABLE public.template_materials TO service_role;

REVOKE ALL ON TABLE public.workspaces FROM PUBLIC, anon, authenticated, service_role, postgres, pg_database_owner;
GRANT DELETE ON TABLE public.workspaces TO postgres;
GRANT INSERT ON TABLE public.workspaces TO postgres;
GRANT MAINTAIN ON TABLE public.workspaces TO postgres;
GRANT REFERENCES ON TABLE public.workspaces TO postgres;
GRANT SELECT ON TABLE public.workspaces TO postgres;
GRANT TRIGGER ON TABLE public.workspaces TO postgres;
GRANT TRUNCATE ON TABLE public.workspaces TO postgres;
GRANT UPDATE ON TABLE public.workspaces TO postgres;
GRANT SELECT ON TABLE public.workspaces TO authenticated;
GRANT MAINTAIN ON TABLE public.workspaces TO service_role;
GRANT REFERENCES ON TABLE public.workspaces TO service_role;
GRANT TRIGGER ON TABLE public.workspaces TO service_role;
GRANT TRUNCATE ON TABLE public.workspaces TO service_role;

GRANT INSERT (title) ON TABLE public.personal_todos TO authenticated;
GRANT INSERT (workspace_id, project_id, artisan_id, title, description, status, priority, start_date, end_date, template_id, work_quantity, estimated_minutes, work_unit, crew_size, wait_hours) ON TABLE public.tasks TO authenticated;
GRANT INSERT (workspace_id, project_id, task_id, author_id, name, quantity, unit, notes) ON TABLE public.material_requests TO authenticated;
GRANT INSERT (workspace_id, project_id, task_id, name, quantity, unit, supplier, reference, needed_on, ordered_on, expected_on, received_quantity, status, notes) ON TABLE public.materials TO authenticated;
GRANT INSERT (workspace_id, task_id, author_id, body) ON TABLE public.task_reports TO authenticated;
GRANT INSERT (workspace_id, task_id, check_index, checked_by) ON TABLE public.task_quality_checks TO authenticated;
GRANT SELECT (reception_id, recipient, status, attempts, first_attempt_at, last_attempt_at, accepted_at, transport) ON TABLE public.reception_manager_delivery TO authenticated;
GRANT UPDATE (artisan_id, title, description, status, priority, validated_at, start_date, end_date, estimated_minutes, crew_size, wait_hours) ON TABLE public.tasks TO authenticated;
GRANT UPDATE (client_id, name, address, description, status) ON TABLE public.projects TO authenticated;
GRANT UPDATE (is_done) ON TABLE public.personal_todos TO authenticated;
GRANT UPDATE (kind, label, amount, entry_date, status, reference, notes) ON TABLE public.project_finance TO authenticated;
GRANT UPDATE (name, address, registration, email, phone) ON TABLE public.workspaces TO authenticated;
GRANT UPDATE (name, category, unit, minutes_per_unit, description, active, version, tools, procedure_steps, quality_checks) ON TABLE public.task_templates TO authenticated;
GRANT UPDATE (name, email, phone, address) ON TABLE public.clients TO authenticated;
GRANT UPDATE (name, phone, email, active) ON TABLE public.artisans TO authenticated;
GRANT UPDATE (reference, title, issued_on, valid_until, status, issuer, customer, notes, lines) ON TABLE public.detailed_quotes TO authenticated;
GRANT UPDATE (status) ON TABLE public.material_requests TO authenticated;
GRANT UPDATE (task_id, name, quantity, unit, supplier, reference, needed_on, ordered_on, expected_on, received_quantity, status, notes) ON TABLE public.materials TO authenticated;
GRANT UPDATE (title, description, due_date, resolved_at) ON TABLE public.reception_reservations TO authenticated;
GRANT UPDATE (visit_date, status, notes) ON TABLE public.project_receptions TO authenticated;
COMMIT;