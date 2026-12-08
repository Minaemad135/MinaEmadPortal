-- ============================================================
-- MinaEmad portal: Supabase Auth + Row Level Security
-- Run once in the Supabase SQL editor.
-- ============================================================
--
-- Apply order:
--   1. Run this file.
--   2. Auth settings:
--        - disable "Confirm email" (accounts use <username>@mina.local
--          addresses that cannot receive mail)
--        - keep "Allow new users to sign up" enabled until the first
--          admin exists (the app creates it), then disable it -
--          further accounts are created by the admin-users function.
--   3. Deploy supabase/functions/admin-users (see its header comment).
--   4. Sign in with the app and use "Create the first admin".
--
-- Accounts from the old public.users table cannot be migrated
-- automatically - it stored weak password hashes, not passwords.
-- Re-create those accounts, then drop the old table:
--   -- drop table if exists public.users;
--
-- Todos created before this migration belong to old user ids and
-- will no longer be visible; re-create or reassign them deliberately.

-- ---------- profiles: one row per auth user ----------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  role_id text references public.roles (id) on delete set null,
  first_name text,
  last_name text,
  phone text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- ---------- permission helpers ----------

create or replace function public.has_perm(perm text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select (r.perms ->> perm)::boolean
      from public.profiles p
      join public.roles r on r.id = p.role_id
      where p.id = auth.uid()
    ),
    false
  );
$$;

-- ---------- profile auto-creation on sign-up ----------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, first_name, last_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'first_name',
    new.raw_user_meta_data ->> 'last_name',
    new.raw_user_meta_data ->> 'phone'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- first-admin bootstrap ----------
-- Only works while no admin exists; the caller becomes admin.

create or replace function public.bootstrap_admin(role_name text, role_perms jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null then
    raise exception 'not signed in';
  end if;

  if exists (
    select 1
    from public.profiles p
    join public.roles r on r.id = p.role_id
    where r.perms <> '{}'::jsonb
      and not exists (
        select 1 from jsonb_each_text(r.perms) e where e.value <> 'true'
      )
  ) then
    raise exception 'an admin already exists';
  end if;

  insert into public.roles (id, name, perms)
  values ('admin', coalesce(nullif(role_name, ''), 'Admin'), coalesce(role_perms, '{}'::jsonb))
  on conflict (id) do update set name = excluded.name, perms = excluded.perms;

  update public.profiles set role_id = 'admin' where id = caller;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.bootstrap_admin(text, jsonb) from public, anon;
grant execute on function public.bootstrap_admin(text, jsonb) to authenticated;

-- ---------- RLS: profiles & roles ----------

drop policy if exists "profiles_all" on public.profiles;
drop policy if exists "profiles_select" on public.profiles;
drop policy if exists "profiles_admin_write" on public.profiles;
create policy "profiles_select"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.has_perm('manageUsers'));
create policy "profiles_admin_write"
  on public.profiles for all
  to authenticated
  using (public.has_perm('manageUsers'))
  with check (public.has_perm('manageUsers'));

drop policy if exists "roles_all" on public.roles;
drop policy if exists "roles_select" on public.roles;
drop policy if exists "roles_admin_write" on public.roles;
create policy "roles_select"
  on public.roles for select
  to authenticated
  using (true);
create policy "roles_admin_write"
  on public.roles for all
  to authenticated
  using (public.has_perm('manageRoles'))
  with check (public.has_perm('manageRoles'));

-- ---------- RLS: attendance data ----------

drop policy if exists "classes_all" on public.classes;
create policy "classes_select"
  on public.classes for select
  to authenticated
  using (public.has_perm('viewAttendance'));
create policy "classes_insert"
  on public.classes for insert
  to authenticated
  with check (public.has_perm('manageDays') or public.has_perm('markAttendance'));
create policy "classes_update"
  on public.classes for update
  to authenticated
  using (public.has_perm('manageDays') or public.has_perm('markAttendance'))
  with check (public.has_perm('manageDays') or public.has_perm('markAttendance'));
create policy "classes_delete"
  on public.classes for delete
  to authenticated
  using (public.has_perm('manageDays'));

drop policy if exists "students_all" on public.students;
create policy "students_select"
  on public.students for select
  to authenticated
  using (public.has_perm('viewAttendance'));
create policy "students_insert"
  on public.students for insert
  to authenticated
  with check (public.has_perm('manageDays') or public.has_perm('markAttendance'));
create policy "students_update"
  on public.students for update
  to authenticated
  using (public.has_perm('manageDays') or public.has_perm('markAttendance'))
  with check (public.has_perm('manageDays') or public.has_perm('markAttendance'));
create policy "students_delete"
  on public.students for delete
  to authenticated
  using (public.has_perm('manageDays'));

drop policy if exists "points_all" on public.points;
create policy "points_select"
  on public.points for select
  to authenticated
  using (public.has_perm('viewAttendance'));
create policy "points_insert"
  on public.points for insert
  to authenticated
  with check (public.has_perm('markAttendance'));
create policy "points_update"
  on public.points for update
  to authenticated
  using (public.has_perm('markAttendance'))
  with check (public.has_perm('markAttendance'));
create policy "points_delete"
  on public.points for delete
  to authenticated
  using (public.has_perm('manageDays'));

-- ---------- RLS: todos (own rows only) ----------

drop policy if exists "todos_all" on public.todos;
create policy "todos_own"
  on public.todos for all
  to authenticated
  using (user_id = auth.uid()::text)
  with check (user_id = auth.uid()::text);

-- ---------- RLS: audit log ----------

drop policy if exists "audit_select" on public.audit_log;
drop policy if exists "audit_insert" on public.audit_log;
create policy "audit_insert"
  on public.audit_log for insert
  to authenticated
  with check (true);
create policy "audit_select"
  on public.audit_log for select
  to authenticated
  using (public.has_perm('viewLogs'));

-- ---------- lock the old credential table ----------

drop policy if exists "users_all" on public.users;
