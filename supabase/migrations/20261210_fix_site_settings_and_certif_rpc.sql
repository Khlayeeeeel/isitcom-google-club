begin;

-- 1. Create public.site_settings (missing in this project) with the certif lock columns.
create table if not exists public.site_settings (
  id text primary key default 'current',
  applications_open boolean not null default true,
  applications_closed_message text
    default 'Applications are currently closed. Follow our social channels to know when the next cycle opens!',
  contact_email text default 'hello@isitcomgoogleclub.tn',
  instagram_url text default 'https://www.instagram.com/isitcomgoogleclub2/',
  linkedin_url text default 'https://www.linkedin.com/company/isitcom-google-club/',
  facebook_url text default '',
  mission_text text
    default 'We bring curious students together to learn practical skills, share brave ideas, and create projects that make campus life more connected.',
  certif_registration_open boolean not null default true,
  certif_closed_message text
    default 'Certificate registration is currently closed. Follow our channels to know when it opens again.',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

alter table public.site_settings
  add column if not exists applications_open boolean not null default true,
  add column if not exists applications_closed_message text,
  add column if not exists contact_email text,
  add column if not exists instagram_url text,
  add column if not exists linkedin_url text,
  add column if not exists facebook_url text,
  add column if not exists mission_text text,
  add column if not exists certif_registration_open boolean not null default true,
  add column if not exists certif_closed_message text,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists updated_by uuid references auth.users(id) on delete set null;

insert into public.site_settings (id) values ('current')
on conflict (id) do nothing;

alter table public.site_settings enable row level security;

revoke all on table public.site_settings from anon, authenticated;
grant select on table public.site_settings to anon, authenticated;
grant insert, update, delete on table public.site_settings to authenticated;

-- The public may read the settings. The browser needs this for the certif lock.
drop policy if exists "Public can view site settings" on public.site_settings;
create policy "Public can view site settings"
  on public.site_settings for select
  to public
  using (true);

-- The admin policy needs the helper function from the admin migration.
do $do$
begin
  if to_regprocedure('public.is_admin_or_editor()') is not null then
    execute $p$drop policy if exists "Admins can manage site settings" on public.site_settings$p$;
    execute $p$create policy "Admins can manage site settings" on public.site_settings
      for all to authenticated
      using (public.is_admin_or_editor())
      with check (public.is_admin_or_editor())$p$;
  end if;
end
$do$;

-- 2. Add the workshop name column to public.certif if it is missing.
alter table public.certif
  add column if not exists workshop_name text not null default '';

alter table public.certif drop constraint if exists certif_workshop_name_length;
alter table public.certif
  add constraint certif_workshop_name_length
  check (char_length(workshop_name) between 2 and 160);

-- 3. Public registration function: three arguments, and it reads the admin lock.
create or replace function public.submit_certif_registration(
  p_full_name text,
  p_workshop_name text,
  p_email text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_full_name text := btrim(coalesce(p_full_name, ''));
  v_workshop_name text := btrim(coalesce(p_workshop_name, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_is_open boolean;
begin
  select s.certif_registration_open
  into v_is_open
  from public.site_settings s
  where s.id = 'current';

  if not coalesce(v_is_open, true) then
    raise exception 'Certificate registration is currently closed.' using errcode = '22023';
  end if;

  if char_length(v_full_name) < 2 or char_length(v_full_name) > 120 then
    raise exception 'Please enter your full name.' using errcode = '22023';
  end if;

  if char_length(v_workshop_name) < 2 or char_length(v_workshop_name) > 160 then
    raise exception 'Please enter the workshop name.' using errcode = '22023';
  end if;

  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or char_length(v_email) > 320 then
    raise exception 'Please enter a valid email address.' using errcode = '22023';
  end if;

  insert into public.certif (full_name, workshop_name, email)
  values (v_full_name, v_workshop_name, v_email);

  return jsonb_build_object('accepted', true);
exception
  when unique_violation then
    raise exception 'This email is already registered.' using errcode = '23505';
end;
$$;

-- Remove the old two-argument version that is still in the database.
drop function if exists public.submit_certif_registration(text, text);

revoke all on function public.submit_certif_registration(text, text, text) from public;
grant execute on function public.submit_certif_registration(text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
