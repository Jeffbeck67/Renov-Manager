-- Inventories shared by active managers of a workspace. No changes to project orders.
create table public.material_checklist_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  list_key text not null check (list_key in ('protection','truck','hapsheim','garage1','garage2','garage3')),
  label text not null check (char_length(btrim(label)) between 1 and 120),
  quantity text not null default '' check (char_length(quantity) <= 40),
  checked boolean not null default false,
  version integer not null default 1,
  created_at timestamptz not null default now()
);
create unique index checklist_unique_label on public.material_checklist_items
  (workspace_id, list_key, lower(btrim(label)));
alter table public.material_checklist_items enable row level security;
revoke all on public.material_checklist_items from public, anon, authenticated;
grant select, delete on public.material_checklist_items to authenticated;
grant insert (workspace_id, list_key, label, quantity),
      update (label, quantity, checked) on public.material_checklist_items to authenticated;
create policy checklist_managers on public.material_checklist_items
  for all to authenticated using (private.is_manager(workspace_id))
  with check (private.is_manager(workspace_id));

create function private.checklist_bump_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.version := old.version + 1;
  return new;
end;
$$;
revoke all on function private.checklist_bump_version() from public, anon, authenticated;
create trigger checklist_updated before update on public.material_checklist_items
  for each row execute function private.checklist_bump_version();
