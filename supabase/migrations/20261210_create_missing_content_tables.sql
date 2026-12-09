begin;

-- These tables are read by the public site and by the admin pages.
-- They are missing in this project, so the admin pages fail with the same
-- "Could not find the table ... in the schema cache" error.

create table if not exists public.departments (
  id text primary key,
  act text not null,
  title text not null,
  color text not null,
  accent text not null,
  copy text not null,
  chips jsonb not null default '[]'::jsonb,
  visual text not null default 'technical',
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null,
  department_id text not null,
  color text not null default '#4285f4',
  image_url text,
  initials text not null,
  featured boolean not null default false,
  linkedin_url text default '',
  email text default '',
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'upcoming' check (type in ('upcoming', 'past')),
  title text not null,
  tag text not null default 'Workshop',
  desc_text text not null,
  event_date timestamptz,
  location text default 'ISITCom',
  art text not null default '//',
  color text not null default '#a8c7fa',
  image_url text,
  registration_link text default '',
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.gallery_images (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  alt text not null,
  image_url text not null,
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.site_stats (
  id text primary key,
  value integer not null,
  suffix text not null default '+',
  label text not null,
  display_order integer not null default 0
);

create index if not exists team_members_dept_idx on public.team_members (department_id, display_order);
create index if not exists events_type_order_idx on public.events (type, display_order);
create index if not exists gallery_order_idx on public.gallery_images (display_order);

alter table public.departments enable row level security;
alter table public.team_members enable row level security;
alter table public.events enable row level security;
alter table public.gallery_images enable row level security;
alter table public.site_stats enable row level security;

revoke all on table
  public.departments, public.team_members, public.events,
  public.gallery_images, public.site_stats
from anon, authenticated;

grant select on table
  public.departments, public.team_members, public.events,
  public.gallery_images, public.site_stats
to anon, authenticated;

grant insert, update, delete on table
  public.departments, public.team_members, public.events,
  public.gallery_images, public.site_stats
to authenticated;

do $do$
declare
  t text;
begin
  foreach t in array array['departments', 'team_members', 'events', 'gallery_images', 'site_stats']
  loop
    execute format($p$drop policy if exists "Public can view %1$s" on public.%1$I$p$, t);
    execute format($p$create policy "Public can view %1$s" on public.%1$I for select to public using (true)$p$, t);

    if to_regprocedure('public.is_admin_or_editor()') is not null then
      execute format($p$drop policy if exists "Admins can manage %1$s" on public.%1$I$p$, t);
      execute format($p$create policy "Admins can manage %1$s" on public.%1$I for all to authenticated
        using (public.is_admin_or_editor()) with check (public.is_admin_or_editor())$p$, t);
    end if;
  end loop;
end
$do$;

notify pgrst, 'reload schema';

commit;
