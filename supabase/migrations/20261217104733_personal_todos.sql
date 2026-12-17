-- Personal checklist, independent of workspaces, clients and projects.
begin;

create table public.personal_todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  is_done boolean not null default false,
  created_at timestamptz not null default now()
);

create index personal_todos_owner_order_idx
  on public.personal_todos (user_id, is_done, created_at desc, id);

alter table public.personal_todos enable row level security;

revoke all on table public.personal_todos from public, anon, authenticated;
grant select, delete on table public.personal_todos to authenticated;
grant insert (title), update (is_done) on table public.personal_todos to authenticated;

create policy personal_todos_select on public.personal_todos
  for select to authenticated using (user_id = (select auth.uid()));
create policy personal_todos_insert on public.personal_todos
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy personal_todos_update on public.personal_todos
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy personal_todos_delete on public.personal_todos
  for delete to authenticated using (user_id = (select auth.uid()));

commit;
