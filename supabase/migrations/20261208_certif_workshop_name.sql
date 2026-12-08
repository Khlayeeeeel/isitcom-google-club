begin;

-- Add the workshop name to certificate registrations.
alter table public.certif
  add column if not exists workshop_name text not null default '';

alter table public.certif drop constraint if exists certif_workshop_name_length;
alter table public.certif
  add constraint certif_workshop_name_length
  check (char_length(workshop_name) between 2 and 160);

-- Public submission now also stores the workshop name.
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
begin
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

-- The new signature replaces the old two-argument function.
drop function if exists public.submit_certif_registration(text, text);
revoke all on function public.submit_certif_registration(text, text, text) from public;
grant execute on function public.submit_certif_registration(text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
