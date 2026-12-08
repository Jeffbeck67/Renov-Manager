-- Suivi de chantiers : schéma, droits et règles de sécurité (Supabase / PostgreSQL 15+)

create type public.member_role as enum ('manager', 'worker');
create type public.project_status as enum ('preparation', 'en_cours', 'receptionne', 'archive');
create type public.task_status as enum ('a_faire', 'en_cours', 'bloquee', 'terminee');
create type public.task_priority as enum ('basse', 'normale', 'haute', 'urgente');
create type public.quote_status as enum ('brouillon', 'envoye', 'accepte', 'refuse');
create type public.reception_decision as enum ('sans_reserve', 'avec_reserves', 'refusee');

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 200),
  address text,
  registration text,
  phone text,
  email text,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  company_id uuid references public.companies (id) on delete set null,
  role public.member_role not null default 'worker',
  created_at timestamptz not null default now(),
  unique (company_id, id)
);

-- Fonctions d'aide (security definer : évitent la récursion des règles RLS)
create function public.current_company_id() returns uuid
language sql stable security definer set search_path = '' as
$$ select company_id from public.profiles where id = auth.uid() $$;

create function public.is_manager() returns boolean
language sql stable security definer set search_path = '' as
$$ select coalesce((select role = 'manager' and company_id is not null from public.profiles where id = auth.uid()), false) $$;

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.current_company_id() references public.companies (id) on delete cascade,
  email text not null check (email = lower(email) and position('@' in email) > 1),
  role public.member_role not null default 'worker',
  token uuid not null unique default gen_random_uuid(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.current_company_id() references public.companies (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 200),
  client_name text,
  address text,
  status public.project_status not null default 'preparation',
  start_date date,
  end_date date,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  check (end_date is null or start_date is null or end_date >= start_date)
);

-- Les clés étrangères composites (company_id, ...) interdisent tout lien entre deux entreprises.
create table public.stages (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.current_company_id(),
  project_id uuid not null,
  name text not null check (length(trim(name)) > 0),
  position int not null default 0,
  unique (company_id, project_id, id),
  foreign key (company_id, project_id) references public.projects (company_id, id) on delete cascade
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.current_company_id(),
  project_id uuid not null,
  stage_id uuid,
  title text not null check (length(trim(title)) between 1 and 200),
  description text,
  priority public.task_priority not null default 'normale',
  status public.task_status not null default 'a_faire',
  start_date date,
  due_date date,
  estimated_hours numeric(8,2) check (estimated_hours >= 0),
  trade text not null default 'autre',
  assignee_id uuid,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  unique (company_id, project_id, id),
  check (due_date is null or start_date is null or due_date >= start_date),
  foreign key (company_id, project_id) references public.projects (company_id, id) on delete cascade,
  foreign key (company_id, project_id, stage_id) references public.stages (company_id, project_id, id) on delete set null (stage_id),
  foreign key (company_id, assignee_id) references public.profiles (company_id, id) on delete set null (assignee_id)
);

create table public.task_materials (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.current_company_id(),
  task_id uuid not null,
  label text not null check (length(trim(label)) > 0),
  checked boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (company_id, task_id) references public.tasks (company_id, id) on delete cascade
);

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.current_company_id(),
  task_id uuid not null,
  kind text not null check (kind in ('file', 'link')),
  name text not null,
  url text check (url ~* '^https?://'),
  storage_path text,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((kind = 'link' and url is not null and storage_path is null)
      or (kind = 'file' and storage_path is not null and url is null)),
  check (storage_path is null or storage_path like company_id::text || '/%'),
  foreign key (company_id, task_id) references public.tasks (company_id, id) on delete cascade
);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.current_company_id(),
  project_id uuid not null,
  stage_id uuid,
  storage_path text not null check (storage_path like company_id::text || '/%'),
  caption text,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (company_id, project_id) references public.projects (company_id, id) on delete cascade,
  foreign key (company_id, project_id, stage_id) references public.stages (company_id, project_id, id) on delete set null (stage_id)
);

create table public.quantities (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.current_company_id(),
  project_id uuid not null,
  designation text not null check (length(trim(designation)) > 0),
  unit text not null default 'u',
  count numeric(12,3) not null default 1 check (count >= 0),
  length numeric(12,3) check (length >= 0),
  width numeric(12,3) check (width >= 0),
  height numeric(12,3) check (height >= 0),
  quantity numeric(16,3) generated always as
    (round(count * coalesce(length, 1) * coalesce(width, 1) * coalesce(height, 1), 3)) stored,
  created_at timestamptz not null default now(),
  foreign key (company_id, project_id) references public.projects (company_id, id) on delete cascade
);

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.current_company_id(),
  project_id uuid not null,
  number text not null,
  status public.quote_status not null default 'brouillon',
  issue_date date not null default current_date,
  valid_until date,
  notes text,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  unique (company_id, number),
  foreign key (company_id, project_id) references public.projects (company_id, id) on delete cascade
);

create table public.quote_lines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.current_company_id(),
  quote_id uuid not null,
  designation text not null check (length(trim(designation)) > 0),
  unit text not null default 'u',
  quantity numeric(16,3) not null default 1 check (quantity >= 0),
  unit_price numeric(12,2) not null default 0 check (unit_price >= 0),
  vat_rate numeric(5,2) not null default 20 check (vat_rate between 0 and 100),
  created_at timestamptz not null default now(),
  foreign key (company_id, quote_id) references public.quotes (company_id, id) on delete cascade
);

create table public.receptions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.current_company_id(),
  project_id uuid not null,
  reception_date date not null default current_date,
  participants text,
  decision public.reception_decision not null default 'sans_reserve',
  observations text,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  foreign key (company_id, project_id) references public.projects (company_id, id) on delete cascade
);

create table public.reserves (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default public.current_company_id(),
  reception_id uuid not null,
  description text not null check (length(trim(description)) > 0),
  due_date date,
  lifted_at date,
  created_at timestamptz not null default now(),
  foreign key (company_id, reception_id) references public.receptions (company_id, id) on delete cascade
);

create index on public.profiles (company_id);
create index on public.tasks (company_id, project_id);
create index on public.tasks (assignee_id);
create index on public.task_materials (task_id);
create index on public.attachments (task_id);
create index on public.photos (project_id);
create index on public.quantities (project_id);
create index on public.quote_lines (quote_id);
create index on public.reserves (reception_id);

-- Création automatique du profil à l'inscription
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, lower(new.email), coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Un ouvrier ne peut modifier que le statut d'une tâche (et seulement la sienne, voir RLS)
create function public.guard_task_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' and not public.is_manager()
     and (to_jsonb(new) - 'status') is distinct from (to_jsonb(old) - 'status') then
    raise exception 'Seul un manager peut modifier cette tâche' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger tasks_guard before update on public.tasks
for each row execute function public.guard_task_update();

-- Opérations sensibles
create function public.create_company(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform 1 from public.profiles where id = auth.uid() and company_id is null for update;
  if not found then raise exception 'Vous appartenez déjà à une entreprise'; end if;
  insert into public.companies (name) values (trim(p_name)) returning id into v_id;
  update public.profiles set company_id = v_id, role = 'manager' where id = auth.uid();
  return v_id;
end $$;

create function public.accept_invitation(p_token uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_inv public.invitations; v_email text;
begin
  select lower(email) into v_email from auth.users where id = auth.uid() and email_confirmed_at is not null;
  select * into v_inv from public.invitations
   where token = p_token and accepted_at is null and expires_at > now() for update;
  if v_inv.id is null then raise exception 'Invitation invalide ou expirée'; end if;
  if v_email is distinct from v_inv.email then
    raise exception 'Cette invitation est destinée à une autre adresse e-mail';
  end if;
  update public.profiles set company_id = v_inv.company_id, role = v_inv.role
   where id = auth.uid() and company_id is null;
  if not found then raise exception 'Vous appartenez déjà à une entreprise'; end if;
  update public.invitations set accepted_at = now() where id = v_inv.id;
end $$;

create function public.set_member_role(p_user uuid, p_role public.member_role) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_manager() then raise exception 'Réservé aux managers'; end if;
  if p_user = auth.uid() then raise exception 'Vous ne pouvez pas modifier votre propre rôle'; end if;
  update public.profiles set role = p_role where id = p_user and company_id = public.current_company_id();
  if not found then raise exception 'Membre introuvable'; end if;
end $$;

create function public.remove_member(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_company uuid := public.current_company_id();
begin
  if not public.is_manager() then raise exception 'Réservé aux managers'; end if;
  if p_user = auth.uid() then raise exception 'Vous ne pouvez pas vous retirer vous-même'; end if;
  update public.tasks set assignee_id = null where company_id = v_company and assignee_id = p_user;
  update public.profiles set company_id = null, role = 'worker' where id = p_user and company_id = v_company;
  if not found then raise exception 'Membre introuvable'; end if;
end $$;

-- Droits explicites : sans GRANT, les règles RLS ne suffisent pas (« permission denied »)
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon;
grant usage on schema public to authenticated;
grant execute on function public.current_company_id(), public.is_manager(), public.create_company(text),
  public.accept_invitation(uuid), public.set_member_role(uuid, public.member_role),
  public.remove_member(uuid) to authenticated;

grant select, update on public.companies to authenticated;
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant select, insert, delete on public.invitations to authenticated;
grant select, insert, update, delete on public.projects, public.stages, public.tasks, public.task_materials,
  public.quantities, public.quotes, public.quote_lines, public.receptions, public.reserves to authenticated;
grant select, insert, delete on public.attachments, public.photos to authenticated;

alter table public.companies enable row level security;
alter table public.profiles enable row level security;
alter table public.invitations enable row level security;
alter table public.projects enable row level security;
alter table public.stages enable row level security;
alter table public.tasks enable row level security;
alter table public.task_materials enable row level security;
alter table public.attachments enable row level security;
alter table public.photos enable row level security;
alter table public.quantities enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_lines enable row level security;
alter table public.receptions enable row level security;
alter table public.reserves enable row level security;

create policy read on public.companies for select to authenticated using (id = public.current_company_id());
create policy edit on public.companies for update to authenticated
  using (id = public.current_company_id() and public.is_manager());

create policy read on public.profiles for select to authenticated
  using (id = auth.uid() or company_id = public.current_company_id());
create policy edit_self on public.profiles for update to authenticated using (id = auth.uid());

create policy manage on public.invitations for all to authenticated
  using (company_id = public.current_company_id() and public.is_manager())
  with check (company_id = public.current_company_id() and public.is_manager());

-- Lecture par toute l'entreprise, écriture par les managers
do $$
declare t text;
begin
  foreach t in array array['projects', 'stages', 'tasks', 'quantities', 'receptions', 'reserves', 'task_materials'] loop
    execute format('create policy read on public.%I for select to authenticated using (company_id = public.current_company_id())', t);
    execute format('create policy manage on public.%I for all to authenticated
      using (company_id = public.current_company_id() and public.is_manager())
      with check (company_id = public.current_company_id() and public.is_manager())', t);
  end loop;
  -- Les devis (prix) sont réservés aux managers, lecture comprise
  foreach t in array array['quotes', 'quote_lines'] loop
    execute format('create policy manage on public.%I for all to authenticated
      using (company_id = public.current_company_id() and public.is_manager())
      with check (company_id = public.current_company_id() and public.is_manager())', t);
  end loop;
  -- Photos et pièces jointes : tout membre ajoute, l'auteur ou un manager supprime
  foreach t in array array['photos', 'attachments'] loop
    execute format('create policy read on public.%I for select to authenticated using (company_id = public.current_company_id())', t);
    execute format('create policy add on public.%I for insert to authenticated
      with check (company_id = public.current_company_id() and created_by = auth.uid())', t);
    execute format('create policy remove on public.%I for delete to authenticated
      using (company_id = public.current_company_id() and (created_by = auth.uid() or public.is_manager()))', t);
  end loop;
end $$;

-- Ouvrier affecté : statut de la tâche et pointage de la checklist
create policy assignee_status on public.tasks for update to authenticated
  using (company_id = public.current_company_id() and assignee_id = auth.uid())
  with check (company_id = public.current_company_id() and assignee_id = auth.uid());

create policy assignee_check on public.task_materials for update to authenticated
  using (company_id = public.current_company_id() and exists
    (select 1 from public.tasks t where t.id = task_id and t.assignee_id = auth.uid()))
  with check (company_id = public.current_company_id() and exists
    (select 1 from public.tasks t where t.id = task_id and t.assignee_id = auth.uid()));

-- Stockage privé : un dossier par entreprise
insert into storage.buckets (id, name, public, file_size_limit)
values ('chantier', 'chantier', false, 15728640) on conflict (id) do nothing;

create policy chantier_read on storage.objects for select to authenticated
  using (bucket_id = 'chantier' and (storage.foldername(name))[1] = public.current_company_id()::text);
create policy chantier_add on storage.objects for insert to authenticated
  with check (bucket_id = 'chantier' and (storage.foldername(name))[1] = public.current_company_id()::text);
create policy chantier_remove on storage.objects for delete to authenticated
  using (bucket_id = 'chantier' and (storage.foldername(name))[1] = public.current_company_id()::text
         and (owner_id = auth.uid()::text or public.is_manager()));
