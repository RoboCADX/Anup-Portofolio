-- Run in the existing project's Supabase SQL Editor as postgres.
-- Public registration must also be switched off in Authentication settings.
-- Run the whole transaction. DROP POLICY replaces only the named access rules.
-- No user, model or storage object is deleted by this migration.
begin;
create schema if not exists portfolio_private;
revoke all on schema portfolio_private from public, anon, authenticated;
create table if not exists portfolio_private.owner (
  singleton boolean primary key default true check(singleton),
  user_id uuid unique not null references auth.users(id) on delete cascade
);
alter table portfolio_private.owner enable row level security;
revoke all on portfolio_private.owner from public, anon, authenticated;

do $$
declare selected_id uuid := '240b6aaf-71c8-4a01-ac4d-e8cc74193a87';
begin
  if not exists(select 1 from auth.users where id=selected_id and email_confirmed_at is not null) then
    raise exception 'Owner UID missing or unconfirmed. Check Authentication > Users in project sprhjyotvnmqysifqwve.';
  end if;
  insert into portfolio_private.owner(singleton,user_id) values(true,selected_id)
    on conflict(singleton) do nothing;
  if exists(select 1 from portfolio_private.owner where user_id is distinct from selected_id) then
    raise exception 'A different portfolio owner is already configured. Check the project and UID before continuing.';
  end if;
end;
$$;

-- Only the SQL editor can designate the owner. Require a live Supabase session.
create or replace function public.is_cad_owner()
returns boolean language sql stable security definer set search_path=''
as $$
  select exists(
    select 1 from portfolio_private.owner o
    join auth.users u on u.id=o.user_id
    join auth.sessions s on s.user_id=u.id
    where o.user_id='240b6aaf-71c8-4a01-ac4d-e8cc74193a87'::uuid
      and o.user_id=auth.uid() and u.email_confirmed_at is not null
      and s.id::text=auth.jwt()->>'session_id'
      and (s.not_after is null or s.not_after>now())
  )
$$;
revoke all on function public.is_cad_owner() from public,anon,authenticated;
-- Both API roles need the boolean check for the restrictive policy guards.
-- No UID or session data is returned to the caller.
grant execute on function public.is_cad_owner() to anon,authenticated;

create table if not exists public.cad_models (
  id text primary key check(id ~ '^([a-f0-9]{64}|[a-f0-9-]{36})$'),
  data jsonb not null check (
    jsonb_typeof(data)='object' and data ?& array['id','title','source','visible','download']
    and data->>'id'=id and jsonb_typeof(data->'visible')='boolean'
    and jsonb_typeof(data->'download')='boolean'
  )
);
alter table public.cad_models enable row level security;
revoke all on public.cad_models from public,anon,authenticated;
grant usage on schema public to anon,authenticated;
grant select on public.cad_models to anon,authenticated;
grant insert,update,delete on public.cad_models to authenticated;
drop policy if exists cad_visible on public.cad_models;
create policy cad_visible on public.cad_models for select to anon,authenticated
using (data @> '{"visible": true}');
drop policy if exists cad_owner on public.cad_models;
create policy cad_owner on public.cad_models for all to authenticated
using ((select public.is_cad_owner())) with check ((select public.is_cad_owner()));

-- Use Supabase's existing Storage RLS. Do not change other buckets or their grants.
do $$
begin
  if not (select relrowsecurity from pg_catalog.pg_class where oid='storage.objects'::regclass) then
    raise exception 'RLS is disabled on storage.objects. Check Supabase Storage before continuing.';
  end if;
end;
$$;
insert into storage.buckets(id,name,public,file_size_limit)
values ('portfolio-cad','portfolio-cad',false,12000000)
on conflict(id) do update set public=false,
  file_size_limit=case when storage.buckets.file_size_limit is null then null
    else greatest(storage.buckets.file_size_limit,excluded.file_size_limit) end;

-- The Storage API supplies its standard table grants. Policies apply to this bucket only.
drop policy if exists portfolio_read on storage.objects;
create policy portfolio_read on storage.objects for select to anon,authenticated
using (bucket_id='portfolio-cad' and exists (
  select 1 from public.cad_models m
  where m.data @> '{"visible":true}' and (
    storage.objects.name in (m.data->>'thumbnail',m.data->>'mesh')
    or (m.data @> '{"download":true}' and storage.objects.name=m.data->>'source')
  )
));
drop policy if exists portfolio_manage on storage.objects;
create policy portfolio_manage on storage.objects for all to authenticated
using (bucket_id='portfolio-cad' and (select public.is_cad_owner()))
with check (bucket_id='portfolio-cad' and (select public.is_cad_owner()));


-- Limit conflicting permissive policies, without changing access to other buckets.
drop policy if exists portfolio_models_read_guard on public.cad_models;
create policy portfolio_models_read_guard on public.cad_models as restrictive
for select to anon,authenticated
using (data @> '{"visible":true}' or (select public.is_cad_owner()));

drop policy if exists portfolio_files_read_guard on storage.objects;
create policy portfolio_files_read_guard on storage.objects as restrictive
for select to anon,authenticated
using (
  bucket_id <> 'portfolio-cad' or (select public.is_cad_owner()) or exists (
    select 1 from public.cad_models m
    where m.data @> '{"visible":true}' and (
      storage.objects.name in (m.data->>'thumbnail',m.data->>'mesh')
      or (m.data @> '{"download":true}' and storage.objects.name=m.data->>'source')
    )
  )
);

drop policy if exists portfolio_models_insert_guard on public.cad_models;
create policy portfolio_models_insert_guard on public.cad_models as restrictive
for insert to anon,authenticated
with check ((select public.is_cad_owner()));

drop policy if exists portfolio_models_update_guard on public.cad_models;
create policy portfolio_models_update_guard on public.cad_models as restrictive
for update to anon,authenticated
using ((select public.is_cad_owner()))
with check ((select public.is_cad_owner()));

drop policy if exists portfolio_models_delete_guard on public.cad_models;
create policy portfolio_models_delete_guard on public.cad_models as restrictive
for delete to anon,authenticated
using ((select public.is_cad_owner()));

drop policy if exists portfolio_files_insert_guard on storage.objects;
create policy portfolio_files_insert_guard on storage.objects as restrictive
for insert to anon,authenticated
with check (bucket_id <> 'portfolio-cad' or (select public.is_cad_owner()));

drop policy if exists portfolio_files_update_guard on storage.objects;
create policy portfolio_files_update_guard on storage.objects as restrictive
for update to anon,authenticated
using (bucket_id <> 'portfolio-cad' or (select public.is_cad_owner()))
with check (bucket_id <> 'portfolio-cad' or (select public.is_cad_owner()));

drop policy if exists portfolio_files_delete_guard on storage.objects;
create policy portfolio_files_delete_guard on storage.objects as restrictive
for delete to anon,authenticated
using (bucket_id <> 'portfolio-cad' or (select public.is_cad_owner()));

-- Import five approved metadata records once. Rerunning never resets permissions.
create table if not exists portfolio_private.migrations (name text primary key);
-- Only the database administrator runs the seed step. No API role needs a policy.
alter table portfolio_private.migrations enable row level security;
revoke all on portfolio_private.migrations from public,anon,authenticated;
do $$
begin
  insert into portfolio_private.migrations values ('bundled-models-1') on conflict do nothing;
  if found then
    insert into public.cad_models (id,data) values
      ('00a9b480368f692233796189188513f9b79b179e9799fb72099d5470a254fc6b','{"id": "00a9b480368f692233796189188513f9b79b179e9799fb72099d5470a254fc6b", "name": "MODEL-5.STEP", "ext": "step", "format": "STEP AP214", "title": "Belt Drive", "size": 9231643, "added": 1797623483684, "hasPreview": true, "software": "SolidWorks 2026", "description": "A belt links the pulleys to transfer rotation between shafts.", "download": true, "visible": true, "source": "model.step", "mesh": "model.glb", "thumbnail": "preview.png"}'::jsonb),
      ('2a08344566e456c48bbf3f6c36689665f7d77fe5037b9b95a79f18578484b9af','{"id": "2a08344566e456c48bbf3f6c36689665f7d77fe5037b9b95a79f18578484b9af", "name": "MODEL-6-.STEP", "ext": "step", "format": "STEP AP214", "title": "Leaf Spring", "size": 6043650, "added": 1797623483653, "hasPreview": true, "software": "SolidWorks 2026", "description": "A layered spring assembly that flexes under load.", "download": true, "visible": true, "source": "model.step", "mesh": "model.glb", "thumbnail": "preview.png"}'::jsonb),
      ('3d532e528de8964a04772508387fd154d66d3dee925836a01a2442efbef10f57','{"id": "3d532e528de8964a04772508387fd154d66d3dee925836a01a2442efbef10f57", "name": "MODEL-6.STEP", "ext": "step", "format": "STEP AP214", "title": "Cylindrical Sleeve", "size": 21972, "added": 1797623483664, "hasPreview": true, "software": "SolidWorks 2026", "description": "A hollow cylindrical component with a concentric bore.", "download": true, "visible": true, "source": "model.step", "mesh": "model.glb", "thumbnail": "preview.png"}'::jsonb),
      ('6952e94cd94664a0d212864f35ce6a882bfb04448368f979fa4e40a798c787eb','{"id": "6952e94cd94664a0d212864f35ce6a882bfb04448368f979fa4e40a798c787eb", "name": "CAD_MODEL_1.STEP", "ext": "step", "format": "STEP AP214", "title": "Coil Spring", "size": 184978, "added": 1797623483712, "hasPreview": true, "software": "SolidWorks 2026", "description": "Helical geometry showing the pitch and spacing of the coils.", "download": true, "visible": true, "source": "model.step", "mesh": "model.glb", "thumbnail": "preview.png"}'::jsonb),
      ('c12c7a3ff9c6754c128de71384dbea1ea2eb4a8a6a3d940876d127db6a68be4b','{"id": "c12c7a3ff9c6754c128de71384dbea1ea2eb4a8a6a3d940876d127db6a68be4b", "name": "MODEL-2.STEP", "ext": "step", "format": "STEP AP214", "title": "Bevel Gear Pair", "size": 1674970, "added": 1797623483698, "hasPreview": true, "software": "SolidWorks 2026", "description": "Meshing bevel gears transfer rotation between intersecting shafts.", "download": true, "visible": true, "source": "model.step", "mesh": "model.glb", "thumbnail": "preview.png"}'::jsonb)
    on conflict (id) do nothing;
  end if;
end;
$$;
notify pgrst, 'reload schema';
commit;

-- The SQL Editor should return the owner UUID, true for all flags and five
-- published rows on a fresh installation. Existing edits are preserved.
select o.user_id as owner_uid, not b.public as bucket_private,
  c.relrowsecurity as models_rls,
  (select relrowsecurity from pg_catalog.pg_class where oid='portfolio_private.migrations'::regclass) as migrations_rls,
  (select count(*) from public.cad_models where data @> '{"visible":true}') as published_models
from portfolio_private.owner o
cross join storage.buckets b
cross join pg_class c
where b.id='portfolio-cad' and c.oid='public.cad_models'::regclass;
