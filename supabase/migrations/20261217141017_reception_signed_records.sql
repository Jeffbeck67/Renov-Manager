-- Store a frozen reception record separately; do not rewrite previous receptions or reserves.
begin;

create table public.reception_signed_records (
  reception_id uuid primary key references public.project_receptions(id) on delete restrict,
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  signed_by uuid not null,
  signed_at timestamptz not null default now(),
  outcome text not null check (outcome in ('accepted','reserved','refused')),
  signatory_client text not null check (char_length(btrim(signatory_client)) between 1 and 150),
  signatory_manager text not null check (char_length(btrim(signatory_manager)) between 1 and 150),
  client_signature jsonb not null,
  manager_signature jsonb not null,
  snapshot jsonb not null,
  content_hash text not null check (content_hash ~ '^[0-9a-f]{64}$')
);
create index reception_signed_records_workspace_idx on public.reception_signed_records(workspace_id);
alter table public.reception_signed_records enable row level security;
revoke all on table public.reception_signed_records from public, anon, authenticated;
grant select on table public.reception_signed_records to authenticated;
create policy reception_signed_records_manager_read on public.reception_signed_records for select to authenticated
  using (exists(select 1 from public.memberships m
    where m.workspace_id = reception_signed_records.workspace_id
      and m.user_id = (select auth.uid()) and m.active and m.role = 'manager'));

create function public.reception_signing_preview(p_reception uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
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
$$;
revoke all on function public.reception_signing_preview(uuid) from public, anon, authenticated;
grant execute on function public.reception_signing_preview(uuid) to authenticated;

-- Validate normalized handwritten strokes even if the API is called without the UI.
create function public.reception_strokes_valid(strokes jsonb)
returns boolean language plpgsql immutable set search_path = ''
as $$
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
$$;
revoke all on function public.reception_strokes_valid(jsonb) from public, anon, authenticated;

create function public.record_reception_signature(
  p_reception uuid,p_hash text,p_outcome text,p_client text,p_manager text,
  p_client_strokes jsonb,p_manager_strokes jsonb,p_consent boolean
)
returns uuid language plpgsql security definer set search_path = ''
as $$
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
$$;
revoke all on function public.record_reception_signature(uuid,text,text,text,text,jsonb,jsonb,boolean) from public, anon, authenticated;
grant execute on function public.record_reception_signature(uuid,text,text,text,text,jsonb,jsonb,boolean) to authenticated;

commit;
