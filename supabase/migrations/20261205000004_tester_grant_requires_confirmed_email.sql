-- Tester Pro only for an account that has confirmed its email.
--
-- grant_tester_pro (20261203000003) matched auth.users by email alone.
-- If someone signed up first with a tester's address and never confirmed it,
-- a grant typed for that tester would land on their account. This version
-- only matches accounts with auth.users.email_confirmed_at set, and says so
-- plainly when the only match is unconfirmed.
--
-- Same signature, so existing grants/revokes on the function are kept.
-- Requires "Confirm email" ON in Supabase Auth; with it OFF, Supabase sets
-- email_confirmed_at at signup and this check proves nothing.

create or replace function public.grant_tester_pro(
  p_email text,
  p_ends_at timestamptz,
  p_note text default '',
  p_granted_by text default 'admin'
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  jwt_role text;
  norm_email text;
  uid uuid;
  new_id uuid;
  applied boolean := false;
  reason text := 'tester_grant';
  updated_count integer := 0;
begin
  jwt_role := coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );
  if jwt_role in ('anon', 'authenticated') then
    raise exception 'grant_tester_pro is service_role only'
      using errcode = '42501';
  end if;

  norm_email := lower(btrim(coalesce(p_email, '')));
  if norm_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter the tester account email.'
      using errcode = '22023';
  end if;
  if p_ends_at is null or p_ends_at <= now() then
    raise exception 'ends_at must be in the future.'
      using errcode = '22023';
  end if;

  select u.id
  into uid
  from auth.users u
  where lower(btrim(coalesce(u.email, ''))) = norm_email
    and u.email_confirmed_at is not null
  order by u.created_at desc
  limit 1;

  if uid is null then
    if exists (
      select 1
      from auth.users u
      where lower(btrim(coalesce(u.email, ''))) = norm_email
    ) then
      raise exception
        'Account % has not confirmed its email yet. Ask the tester to tap the confirmation link in their signup email, then grant again.',
        norm_email
        using errcode = '55000';
    end if;
    raise exception
      'No WorkVoice account for %. Ask them to create an account in the app, then grant again.',
      norm_email
      using errcode = 'P0002';
  end if;

  if not exists (select 1 from public.profiles where id = uid) then
    raise exception 'Account % has no profile row yet.', norm_email
      using errcode = 'P0002';
  end if;

  update public.tester_grants
  set revoked_at = now(),
      note = left(btrim(note || ' [superseded]'), 500)
  where email = norm_email
    and revoked_at is null
    and ends_at > now();

  insert into public.tester_grants (
    user_id,
    email,
    starts_at,
    ends_at,
    granted_by,
    note
  )
  values (
    uid,
    norm_email,
    now(),
    p_ends_at,
    left(coalesce(nullif(btrim(p_granted_by), ''), 'admin'), 120),
    left(btrim(coalesce(p_note, '')), 500)
  )
  returning id into new_id;

  if exists (
    select 1
    from public.profiles p
    where p.id = uid
      and (
        p.plan_source in ('revenuecat', 'admin')
        or (
          p.plan = 'premium'
          and p.plan_expires_at is null
          and coalesce(p.plan_source, '') is distinct from 'tester_grant'
        )
      )
  ) then
    applied := false;
    reason := 'left_existing_paid_plan';
  else
    -- SQL editor runs as postgres and has no JWT. The plan lock only lets
    -- service_role change plan, so stamp that claim for this transaction.
    perform set_config('request.jwt.claims', '{"role":"service_role"}', true);

    update public.profiles
    set plan = 'premium',
        plan_expires_at = p_ends_at,
        plan_source = 'tester_grant'
    where id = uid;

    get diagnostics updated_count = row_count;
    applied := updated_count > 0;
    reason := case when applied then 'tester_grant' else 'profile_not_updated' end;
  end if;

  return jsonb_build_object(
    'ok', true,
    'grant_id', new_id,
    'user_id', uid,
    'email', norm_email,
    'ends_at', p_ends_at,
    'applied_to_profile', applied,
    'reason', reason
  );
end;
$$;

revoke all on function public.grant_tester_pro(text, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.grant_tester_pro(text, timestamptz, text, text) to service_role;
