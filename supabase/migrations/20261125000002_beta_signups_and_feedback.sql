-- WorkVoice Beta Signups, Field Feedback & Founding Pro Auto-Unlock
-- Package: com.drekisolutions.tradevoice

-- ============================================================================
-- 1. TABLES
-- ============================================================================

create table if not exists public.beta_testers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(btrim(email)) and email <> ''),
  store_email text not null default '' check (store_email = lower(btrim(store_email))),
  tester_opt_in boolean not null default true,
  first_name text not null default '',
  shop_name text not null default '',
  phone text not null default '',
  primary_trade text not null default 'general'
    check (
      primary_trade in (
        'plumbing',
        'electrical',
        'hvac',
        'roofing_exteriors',
        'handyman',
        'mechanic',
        'landscaping',
        'general'
      )
    ),
  rig_count text not null default 'solo'
    check (rig_count in ('solo', '2_to_5', '6_plus')),
  device_platform text not null default 'android'
    check (device_platform in ('android', 'ios', 'both')),
  tester_token_hash text not null default '',
  feedback_count integer not null default 0 check (feedback_count >= 0),
  founding_reward_unlocked boolean not null default false,
  interested_in_roofbid boolean not null default false,
  roofbid_company_website text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_beta_testers_platform
  on public.beta_testers (device_platform);

create index if not exists idx_beta_testers_store_email
  on public.beta_testers (store_email);

create table if not exists public.field_feedback (
  id uuid primary key default gen_random_uuid(),
  tester_id uuid references public.beta_testers (id) on delete set null,
  reporter_email text not null default '' check (reporter_email = lower(btrim(reporter_email))),
  feedback_type text not null check (feedback_type in ('bug', 'feature', 'integration')),
  area text not null default '',
  severity text not null default 'normal'
    check (severity in ('minor', 'slowed_down', 'blocked_job', 'normal')),
  title text not null default '',
  details text not null default '',
  integrations text[] not null default '{}'::text[],
  device_info text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_field_feedback_tester_created
  on public.field_feedback (tester_id, created_at desc);

create index if not exists idx_field_feedback_type_created
  on public.field_feedback (feedback_type, created_at desc);

drop trigger if exists trg_beta_testers_updated_at on public.beta_testers;
create trigger trg_beta_testers_updated_at
  before update on public.beta_testers
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 2. FOUNDING BETA PRO AUTO-UNLOCK (auth.users <-> beta_testers)
-- ============================================================================

create or replace function public.lock_plan_column()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  jwt_role text;
  is_founding_beta boolean := false;
begin
  jwt_role := coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );

  if jwt_role <> 'service_role' then
    if tg_op = 'INSERT' then
      select exists (
        select 1
        from auth.users u
        join public.beta_testers bt
          on bt.email = lower(btrim(coalesce(u.email, '')))
          or (bt.store_email <> '' and bt.store_email = lower(btrim(coalesce(u.email, ''))))
        where u.id = new.id
      ) into is_founding_beta;

      new.plan := case when is_founding_beta then 'premium' else 'free' end;
      new.invoices_created_count := 0;
    elsif tg_op = 'UPDATE' then
      new.plan := old.plan;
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
declare
  normalized_email text;
  initial_plan text := 'free';
begin
  normalized_email := lower(btrim(coalesce(new.email, '')));

  if normalized_email <> '' and exists (
    select 1
    from public.beta_testers bt
    where bt.email = normalized_email
       or (bt.store_email <> '' and bt.store_email = normalized_email)
  ) then
    initial_plan := 'premium';
  end if;

  insert into public.profiles (id, plan, invoices_created_count)
  values (new.id, initial_plan, 0)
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

-- ============================================================================
-- 3. STRICT RLS (No anon PII leaks, no 42P17 self-reference)
-- ============================================================================

alter table public.beta_testers enable row level security;
alter table public.field_feedback enable row level security;

drop policy if exists "beta_testers_select_own_email" on public.beta_testers;
create policy "beta_testers_select_own_email"
  on public.beta_testers for select
  to authenticated
  using (
    coalesce(auth.jwt() ->> 'email', '') <> ''
    and email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "field_feedback_select_own_email" on public.field_feedback;
create policy "field_feedback_select_own_email"
  on public.field_feedback for select
  to authenticated
  using (
    coalesce(auth.jwt() ->> 'email', '') <> ''
    and reporter_email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- ============================================================================
-- 4. SERVICE-ROLE HELPER TO UPGRADE EXISTING AUTH PROFILES ON BETA SIGNUP
-- ============================================================================

create or replace function public.upgrade_beta_tester_profile(target_email text)
returns integer
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  norm_email text := lower(btrim(coalesce(target_email, '')));
  updated_count integer := 0;
begin
  if norm_email = '' then
    return 0;
  end if;

  update public.profiles p
  set plan = 'premium'
  from auth.users u
  where p.id = u.id
    and lower(btrim(coalesce(u.email, ''))) = norm_email
    and p.plan <> 'premium';

  get diagnostics updated_count = row_count;
  return updated_count;
end;
$$;

revoke all on function public.upgrade_beta_tester_profile(text) from public, anon, authenticated;
grant execute on function public.upgrade_beta_tester_profile(text) to service_role;
