-- ════════════════════════════════════════════════════════════════════════════
--  Imen Lassoued — academic portfolio: database, security rules and image storage
--  Safe to run on a NEW, EMPTY Supabase project (SQL editor → paste → Run).
--  The same file is applied automatically by the local test stack (supabase start).
-- ════════════════════════════════════════════════════════════════════════════
--
--  How it works
--  • The whole website (texts, sections, order, colours, fonts…) is ONE json document.
--    Table site_content holds two copies of it:
--      'draft'      what the dashboard edits (autosaved, only admins can read it)
--      'published'  what visitors see (anyone can read it)
--  • publish_site() copies the draft to 'published' and keeps a copy in content_history.
--  • Only accounts listed in public.admins can change anything (row-level security).
--  • Images and PDFs go to the public storage bucket "media"; only admins can upload or delete.

-- ─── Admins ──────────────────────────────────────────────────────────────────
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
-- No policy on purpose: nobody can read or change this table through the API.
-- It is managed from the SQL editor (see add_admin below).

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- Make an existing account (created in Authentication → Users) an administrator.
-- Usage, in the SQL editor:   select public.add_admin('name@example.com');
create or replace function public.add_admin(p_email text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  select u.id into v_id from auth.users u where lower(u.email) = lower(trim(p_email));
  if v_id is null then
    raise exception 'No account with the e-mail %: create it first in Authentication → Users.', p_email;
  end if;
  insert into public.admins (user_id) values (v_id) on conflict do nothing;
  return 'OK: ' || p_email || ' is an administrator.';
end;
$$;
revoke all on function public.add_admin(text) from public, anon, authenticated;
grant execute on function public.add_admin(text) to service_role;

create or replace function public.remove_admin(p_email text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.admins a using auth.users u
   where a.user_id = u.id and lower(u.email) = lower(trim(p_email));
  return 'OK: ' || p_email || ' is no longer an administrator.';
end;
$$;
revoke all on function public.remove_admin(text) from public, anon, authenticated;

-- ─── Site content (draft + published) ────────────────────────────────────────
create table if not exists public.site_content (
  id         text primary key check (id in ('draft', 'published')),
  data       jsonb not null default '{}'::jsonb,
  revision   bigint not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
alter table public.site_content enable row level security;

insert into public.site_content (id) values ('draft'), ('published') on conflict (id) do nothing;

drop policy if exists "Anyone can read the published site" on public.site_content;
create policy "Anyone can read the published site" on public.site_content
  for select to anon, authenticated
  using (id = 'published');

drop policy if exists "Admins can read the draft" on public.site_content;
create policy "Admins can read the draft" on public.site_content
  for select to authenticated
  using (public.is_admin());

-- No insert / update / delete policy: changes only go through save_draft() and publish_site().
revoke insert, update, delete, truncate, references, trigger on public.site_content from anon, authenticated;
-- Permissions are written out in full: recent Supabase projects no longer give them automatically.
grant usage on schema public to anon, authenticated, service_role;
grant select on public.site_content to authenticated;
grant select, insert, update, delete on public.site_content to service_role;
-- Visitors do not need to know which account made the last change.
revoke select on public.site_content from anon;
grant select (id, data, revision, updated_at) on public.site_content to anon;

-- ─── History (every publication, plus imports and restorations) ─────────────
create table if not exists public.content_history (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  kind       text not null check (kind in ('publish', 'import', 'restore', 'reset')),
  note       text,
  data       jsonb not null
);
alter table public.content_history enable row level security;

drop policy if exists "Admins can read the history" on public.content_history;
create policy "Admins can read the history" on public.content_history
  for select to authenticated
  using (public.is_admin());
revoke insert, update, delete, truncate, references, trigger on public.content_history from anon, authenticated;
revoke all on public.content_history from anon;
grant select on public.content_history to authenticated;
grant select, insert, update, delete on public.content_history to service_role;

-- How many versions are kept (oldest ones are removed automatically).
create or replace function public._trim_history()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.content_history h
   where h.id in (select id from public.content_history order by id desc offset 60);
$$;
revoke all on function public._trim_history() from public, anon, authenticated;

-- ─── Save the draft (dashboard autosave) ─────────────────────────────────────
-- p_revision: the draft revision the dashboard started from. If the draft changed in the meantime
-- (another tab or device), the save is refused with HTTP 409 so nothing is silently overwritten.
-- p_kind: set to 'import', 'restore' or 'reset' to also keep the previous draft in the history.
create or replace function public.save_draft(p_data jsonb, p_revision bigint, p_kind text default null, p_note text default null)
returns table (revision bigint, updated_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_current bigint;
  v_old     jsonb;
begin
  if not public.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'The content must be a JSON object' using errcode = '22023';
  end if;
  if octet_length(p_data::text) > 3 * 1024 * 1024 then
    raise exception 'The content is too large (over 3 MB of text)' using errcode = 'PT413';
  end if;

  select c.revision, c.data into v_current, v_old from public.site_content c where c.id = 'draft' for update;
  if p_revision is distinct from v_current then
    raise exception 'The draft was changed elsewhere (revision % instead of %)', v_current, p_revision
      using errcode = 'PT409';
  end if;

  if p_kind in ('import', 'restore', 'reset') and v_old <> '{}'::jsonb then
    insert into public.content_history (created_by, kind, note, data)
    values (auth.uid(), p_kind, coalesce(p_note, 'Brouillon avant remplacement'), v_old);
    perform public._trim_history();
  end if;

  return query
    update public.site_content c
       set data = p_data, revision = c.revision + 1, updated_at = now(), updated_by = auth.uid()
     where c.id = 'draft'
    returning c.revision, c.updated_at;
end;
$$;
revoke all on function public.save_draft(jsonb, bigint, text, text) from public, anon;
grant execute on function public.save_draft(jsonb, bigint, text, text) to authenticated;

-- ─── Publish: copy the draft to the public site ──────────────────────────────
-- p_revision: the draft revision the admin is looking at (so exactly what she previewed is published).
create or replace function public.publish_site(p_revision bigint, p_note text default null)
returns table (revision bigint, updated_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_data jsonb;
  v_rev  bigint;
begin
  if not public.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select c.data, c.revision into v_data, v_rev from public.site_content c where c.id = 'draft' for update;
  if v_rev is distinct from p_revision then
    raise exception 'The draft was changed elsewhere (revision % instead of %)', v_rev, p_revision
      using errcode = 'PT409';
  end if;
  if v_data = '{}'::jsonb then
    raise exception 'The draft is empty' using errcode = '22023';
  end if;

  insert into public.content_history (created_by, kind, note, data) values (auth.uid(), 'publish', p_note, v_data);
  perform public._trim_history();

  return query
    update public.site_content c
       set data = v_data, revision = c.revision + 1, updated_at = now(), updated_by = auth.uid()
     where c.id = 'published'
    returning c.revision, c.updated_at;
end;
$$;
revoke all on function public.publish_site(bigint, text) from public, anon;
grant execute on function public.publish_site(bigint, text) to authenticated;

-- ─── Image and PDF storage ───────────────────────────────────────────────────
-- Public bucket: anyone can VIEW a file through its public link (needed for the website).
-- Only admins can upload, replace, list or delete. 10 MB per file. No SVG (it can contain scripts).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media: admins can list" on storage.objects;
create policy "media: admins can list" on storage.objects
  for select to authenticated
  using (bucket_id = 'media' and public.is_admin());

drop policy if exists "media: admins can upload" on storage.objects;
create policy "media: admins can upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media' and public.is_admin());

drop policy if exists "media: admins can replace" on storage.objects;
create policy "media: admins can replace" on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and public.is_admin())
  with check (bucket_id = 'media' and public.is_admin());

drop policy if exists "media: admins can delete" on storage.objects;
create policy "media: admins can delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'media' and public.is_admin());
