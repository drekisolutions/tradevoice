-- Close the public Founding Pro grant and add named tester grants.
-- Live database has 0 users, so this does not move existing accounts.
--
-- After this migration:
--   * beta-intake / beta_testers email matches cannot set profiles.plan
--   * upgrade_beta_tester_profile is a no-op (the already-deployed function
--     keeps calling it until that edge function is redeployed)
--   * Pro comes from service_role (grant_tester_pro / direct profile update)
--     or from the RevenueCat webhook
--   * tester grants carry ends_at and are flipped back to free by
--     expire_tester_grants(), scheduled every 15 minutes

-- ============================================================================
-- 1. PROFILE EXPIRY COLUMNS (locked the same way as plan)
-- ============================================================================

alter table public.profiles
  add column if not exists plan_expires_at timestamptz,
  add column if not exists plan_source text;

alter table public.profiles
  drop constraint if exists profiles_plan_source_check;

alter table public.profiles
  add constraint profiles_plan_source_check
  check (
    plan_source is null
    or plan_source in ('revenuecat', 'tester_grant', 'admin')
  );

comment on column public.profiles.plan_expires_at is
  'When set, tester Pro ends at this instant. Null means no scheduled end (paid or manual).';

comment on column public.profiles.plan_source is
  'revenuecat: Play subscription. tester_grant: named tester window. admin: manual service-role grant with no schedule.';

create index if not exists idx_profiles_tester_expiry
  on public.profiles (plan_expires_at)
  where plan_source = 'tester_grant' and plan = 'premium';

-- ============================================================================
-- 2. AUDIT TABLE — service role / SQL editor only
-- ============================================================================

create table if not exists public.tester_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and email <> ''),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  revoked_at timestamptz,
  granted_by text not null default 'admin',
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tester_grants_window_ok check (ends_at > starts_at)
);

create index if not exists idx_tester_grants_email
  on public.tester_grants (email);

create index if not exists idx_tester_grants_user
  on public.tester_grants (user_id);

create index if not exists idx_tester_grants_open_ends
  on public.tester_grants (ends_at)
  where revoked_at is null;

drop trigger if exists trg_tester_grants_updated_at on public.tester_grants;
create trigger trg_tester_grants_updated_at
  before update on public.tester_grants
  for each row execute function public.set_updated_at();

alter table public.tester_grants enable row level security;

-- No client policies. RLS denies anon and authenticated.
-- postgres (SQL editor) and service_role bypass RLS.
revoke all on table public.tester_grants from public, anon, authenticated;
grant select, insert, update, delete on table public.tester_grants to service_role;

comment on table public.tester_grants is
  'Audit log of named tester Pro windows. Clients cannot read or write this table.';

-- ============================================================================
-- 3. PLAN LOCK — drop the beta_testers auto-premium, lock expiry columns
-- ============================================================================

create or replace function public.lock_plan_column()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  jwt_role text;
begin
  jwt_role := coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );

  if jwt_role <> 'service_role' then
    if tg_op = 'INSERT' then
      new.plan := 'free';
      new.plan_expires_at := null;
      new.plan_source := null;
      new.invoices_created_count := 0;
    elsif tg_op = 'UPDATE' then
      new.plan := old.plan;
      new.plan_expires_at := old.plan_expires_at;
      new.plan_source := old.plan_source;
      new.invoices_created_count := greatest(
        old.invoices_created_count,
        coalesce(new.invoices_created_count, old.invoices_created_count)
      );
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, plan, invoices_created_count, plan_expires_at, plan_source)
  values (new.id, 'free', 0, null, null)
  on conflict (id) do nothing;

  insert into public.business_profiles (user_id, email)
  values (new.id, coalesce(new.email, ''))
  on conflict (user_id) do nothing;

  insert into public.lead_templates (user_id, title, body_template, channel_preference, is_default, sort_order)
  values
    (
      new.id,
      'On Another Job',
      'Hi, sorry I missed your call — {owner_name} with {trade_name} here. I am on a job right now and can call back in {eta}. Reply with what you need and your address!',
      'sms',
      true,
      1
    ),
    (
      new.id,
      'Driving Between Jobs',
      'Hey! {owner_name} at {trade_name} here. Saw your call while driving between jobs. Can I help with an estimate or repair today? Back at my phone in {eta}.',
      'sms',
      true,
      2
    ),
    (
      new.id,
      'After-Hours Callback',
      'Thanks for calling {trade_name}. This is {owner_name} — I am wrapped up for the evening, but send your issue here and I will get back to you first thing tomorrow morning.',
      'sms',
      true,
      3
    );

  return new;
end;
$$;

-- The deployed beta-intake function still calls this. Keep the signature,
-- but never change a plan. Dropping it would only make that RPC return an
-- error; the signup itself would still succeed and the old triggers were
-- the other half of the hole.
create or replace function public.upgrade_beta_tester_profile(target_email text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
begin
  return 0;
end;
$$;

comment on function public.upgrade_beta_tester_profile(text) is
  'Retired. Public beta signup must not grant Pro. Use grant_tester_pro.';

-- ============================================================================
-- 4. ADMIN FUNCTIONS
-- ============================================================================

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
  order by u.created_at desc
  limit 1;

  if uid is null then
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

create or replace function public.revoke_tester_pro(
  p_email text,
  p_note text default ''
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
  revoked_count integer := 0;
  downgraded boolean := false;
  updated_count integer := 0;
  reason_note text;
begin
  jwt_role := coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );
  if jwt_role in ('anon', 'authenticated') then
    raise exception 'revoke_tester_pro is service_role only'
      using errcode = '42501';
  end if;

  norm_email := lower(btrim(coalesce(p_email, '')));
  if norm_email = '' then
    raise exception 'Enter the tester account email.'
      using errcode = '22023';
  end if;

  reason_note := left(btrim(coalesce(p_note, '')), 200);

  update public.tester_grants
  set revoked_at = now(),
      note = left(
        btrim(
          case
            when reason_note = '' then note
            when note = '' then reason_note
            else note || ' [' || reason_note || ']'
          end
        ),
        500
      )
  where email = norm_email
    and revoked_at is null
    and ends_at > now();

  get diagnostics revoked_count = row_count;

  select u.id
  into uid
  from auth.users u
  where lower(btrim(coalesce(u.email, ''))) = norm_email
  order by u.created_at desc
  limit 1;

  if uid is not null then
    perform set_config('request.jwt.claims', '{"role":"service_role"}', true);

    update public.profiles
    set plan = 'free',
        plan_expires_at = null,
        plan_source = null
    where id = uid
      and plan_source = 'tester_grant';

    get diagnostics updated_count = row_count;
    downgraded := updated_count > 0;
  end if;

  return jsonb_build_object(
    'ok', true,
    'email', norm_email,
    'user_id', uid,
    'revoked_grants', revoked_count,
    'profile_downgraded', downgraded
  );
end;
$$;

create or replace function public.expire_tester_grants()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  jwt_role text;
  updated_count integer := 0;
begin
  jwt_role := coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );
  if jwt_role in ('anon', 'authenticated') then
    raise exception 'expire_tester_grants is service_role only'
      using errcode = '42501';
  end if;

  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);

  -- Only scheduled tester grants. A Play subscription (plan_source
  -- revenuecat), an admin grant, or a premium row with no expiry is left
  -- alone. The phone also treats plan_expires_at <= now() as free on the
  -- next launch, so Pro ends even if this job is late.
  update public.profiles
  set plan = 'free',
      plan_expires_at = null,
      plan_source = null
  where plan = 'premium'
    and plan_source = 'tester_grant'
    and plan_expires_at is not null
    and plan_expires_at <= now();

  get diagnostics updated_count = row_count;
  return updated_count;
end;
$$;

revoke all on function public.upgrade_beta_tester_profile(text) from public, anon, authenticated;
grant execute on function public.upgrade_beta_tester_profile(text) to service_role;

revoke all on function public.grant_tester_pro(text, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.grant_tester_pro(text, timestamptz, text, text) to service_role;

revoke all on function public.revoke_tester_pro(text, text) from public, anon, authenticated;
grant execute on function public.revoke_tester_pro(text, text) to service_role;

revoke all on function public.expire_tester_grants() from public, anon, authenticated;
grant execute on function public.expire_tester_grants() to service_role;

-- ============================================================================
-- 5. SCHEDULED EXPIRY
--    Dashboard → Integrations → Cron must allow pg_cron. The job name is
--    expire-workvoice-tester-grants. cron.schedule upserts on that name.
-- ============================================================================

do $enable_pg_cron$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    create extension pg_cron with schema pg_catalog;
  end if;
end
$enable_pg_cron$;

select cron.schedule(
  'expire-workvoice-tester-grants',
  '*/15 * * * *',
  $$select public.expire_tester_grants()$$
);
