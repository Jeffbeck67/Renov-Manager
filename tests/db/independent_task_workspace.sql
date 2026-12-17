-- Test fixture only. Models the workspace tables used by the current hosted
-- schema, which are not part of this repository's legacy baseline.
create table if not exists public.profiles(id uuid primary key references auth.users(id), full_name text not null);
create table if not exists public.workspaces(id uuid primary key, name text not null);
create table if not exists public.memberships(
  workspace_id uuid not null references public.workspaces(id),
  user_id uuid not null references auth.users(id),
  role text not null, active boolean not null default true,
  primary key (workspace_id, user_id)
);
create table if not exists public.artisans (
 id uuid primary key,
 workspace_id uuid not null references public.workspaces(id),
 user_id uuid references auth.users(id),
 name text not null,
 active boolean not null default true
);
