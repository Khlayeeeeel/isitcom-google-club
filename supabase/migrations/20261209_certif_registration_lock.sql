begin;

-- 1. Admin-controlled lock for certificate registration.
alter table public.site_settings
  add column if not exists certif_registration_open boolean not null default true,
  add column if not exists certif_closed_message text
    default 'Certificate registration is currently closed. Follow our channels to know when it opens again.';

-- 2. The public submission function reads the lock from the database.
--    A visitor cannot bypass it by changing the page in the browser.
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

revoke all on function public.submit_certif_registration(text, text, text) from public;
grant execute on function public.submit_certif_registration(text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
