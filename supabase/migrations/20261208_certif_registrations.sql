begin;

-- 1. Workshop certificate registrations
create table if not exists public.certif (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  created_at timestamptz not null default now(),
  constraint certif_full_name_length check (char_length(full_name) between 2 and 120),
  constraint certif_email_length check (char_length(email) <= 320),
  constraint certif_email_format check (email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
);

-- One registration per email address.
create unique index if not exists certif_email_key on public.certif (lower(email));
create index if not exists certif_created_idx on public.certif (created_at desc);

alter table public.certif enable row level security;

-- The browser may not touch the table directly. Submission goes through the RPC below.
revoke all on table public.certif from anon, authenticated;

drop policy if exists "Admins can view certif registrations" on public.certif;
create policy "Admins can view certif registrations"
  on public.certif for select
  to authenticated
  using (public.is_admin_or_editor());

grant select on table public.certif to authenticated;

-- 2. Public, validated submission function
create or replace function public.submit_certif_registration(
  p_full_name text,
  p_email text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_full_name text := btrim(coalesce(p_full_name, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if char_length(v_full_name) < 2 or char_length(v_full_name) > 120 then
    raise exception 'Please enter your full name.' using errcode = '22023';
  end if;

  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or char_length(v_email) > 320 then
    raise exception 'Please enter a valid email address.' using errcode = '22023';
  end if;

  insert into public.certif (full_name, email)
  values (v_full_name, v_email);

  return jsonb_build_object('accepted', true);
exception
  when unique_violation then
    raise exception 'This email is already registered.' using errcode = '23505';
end;
$$;

revoke all on function public.submit_certif_registration(text, text) from public;
grant execute on function public.submit_certif_registration(text, text) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
