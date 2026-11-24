-- TradeVoice Initial Schema & Security Policies
-- Package: com.drekisolutions.tradevoice

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. TABLES
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'premium')),
  invoices_created_count integer not null default 0 check (invoices_created_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.business_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  trade_name text not null default '',
  owner_name text not null default '',
  phone text not null default '',
  email text not null default '',
  trade_category text not null default 'general'
    check (trade_category in ('plumber', 'electrician', 'hvac', 'handyman', 'mechanic', 'landscaper', 'general')),
  tax_rate_percent numeric(5, 2) not null default 0
    check (tax_rate_percent >= 0 and tax_rate_percent <= 25),
  invoice_prefix text not null default '2026',
  next_invoice_number integer not null default 1 check (next_invoice_number >= 1),
  payment_link_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  invoice_number text not null,
  status text not null default 'draft' check (status in ('draft', 'sent', 'paid')),
  client_name text not null default '',
  client_phone text not null default '',
  client_email text,
  job_summary text not null default '',
  line_items jsonb not null default '[]'::jsonb,
  subtotal_cents integer not null default 0 check (subtotal_cents >= 0),
  tax_rate_percent numeric(5, 2) not null default 0
    check (tax_rate_percent >= 0 and tax_rate_percent <= 25),
  tax_cents integer not null default 0 check (tax_cents >= 0),
  total_cents integer not null default 0 check (total_cents >= 0),
  due_date date not null default ((now() at time zone 'utc')::date + 7),
  sent_at timestamptz,
  paid_at timestamptz,
  parse_source text not null default 'local-regex'
    check (parse_source in ('local-regex', 'offline_regex', 'ai_edge', 'manual', 'sample')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_invoices_user_created
  on public.invoices (user_id, created_at desc);

create index if not exists idx_invoices_user_status_due
  on public.invoices (user_id, status, due_date);

create table if not exists public.lead_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  body_template text not null,
  channel_preference text not null default 'sms' check (channel_preference in ('sms', 'whatsapp')),
  is_default boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_lead_templates_user_sort
  on public.lead_templates (user_id, sort_order asc);

create table if not exists public.lead_recovery_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  template_id uuid references public.lead_templates (id) on delete set null,
  template_title text not null,
  prospect_name text not null default '',
  prospect_phone text not null default '',
  channel text not null default 'sms' check (channel in ('sms', 'whatsapp')),
  message_sent text not null,
  status text not null default 'sent' check (status in ('sent', 'booked', 'archived')),
  created_at timestamptz not null default now()
);

create index if not exists idx_lead_recovery_logs_user_created
  on public.lead_recovery_logs (user_id, created_at desc);

create table if not exists public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null default 'parse-voice-invoice',
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_usage_logs_user_created
  on public.ai_usage_logs (user_id, created_at desc);

-- ============================================================================
-- 2. TRIGGER FUNCTIONS (TIMESTAMP, PLAN LOCK, AUTO-PROVISIONING)
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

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
begin
  insert into public.profiles (id, plan, invoices_created_count)
  values (new.id, 'free', 0)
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

drop trigger if exists trg_profiles_lock_plan on public.profiles;
create trigger trg_profiles_lock_plan
  before insert or update on public.profiles
  for each row execute function public.lock_plan_column();

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_business_profiles_updated_at on public.business_profiles;
create trigger trg_business_profiles_updated_at
  before update on public.business_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_invoices_updated_at on public.invoices;
create trigger trg_invoices_updated_at
  before update on public.invoices
  for each row execute function public.set_updated_at();

drop trigger if exists trg_lead_templates_updated_at on public.lead_templates;
create trigger trg_lead_templates_updated_at
  before update on public.lead_templates
  for each row execute function public.set_updated_at();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 3. ROW-LEVEL SECURITY (Direct auth.uid() checks — zero self-referencing)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.business_profiles enable row level security;
alter table public.invoices enable row level security;
alter table public.lead_templates enable row level security;
alter table public.lead_recovery_logs enable row level security;
alter table public.ai_usage_logs enable row level security;

-- profiles
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- business_profiles
create policy "business_profiles_select_own"
  on public.business_profiles for select
  to authenticated
  using (auth.uid() = user_id);

create policy "business_profiles_insert_own"
  on public.business_profiles for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "business_profiles_update_own"
  on public.business_profiles for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "business_profiles_delete_own"
  on public.business_profiles for delete
  to authenticated
  using (auth.uid() = user_id);

-- invoices
create policy "invoices_select_own"
  on public.invoices for select
  to authenticated
  using (auth.uid() = user_id);

create policy "invoices_insert_own"
  on public.invoices for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "invoices_update_own"
  on public.invoices for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "invoices_delete_own"
  on public.invoices for delete
  to authenticated
  using (auth.uid() = user_id);

-- lead_templates
create policy "lead_templates_select_own"
  on public.lead_templates for select
  to authenticated
  using (auth.uid() = user_id);

create policy "lead_templates_insert_own"
  on public.lead_templates for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "lead_templates_update_own"
  on public.lead_templates for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "lead_templates_delete_own"
  on public.lead_templates for delete
  to authenticated
  using (auth.uid() = user_id);

-- lead_recovery_logs
create policy "lead_recovery_logs_select_own"
  on public.lead_recovery_logs for select
  to authenticated
  using (auth.uid() = user_id);

create policy "lead_recovery_logs_insert_own"
  on public.lead_recovery_logs for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "lead_recovery_logs_update_own"
  on public.lead_recovery_logs for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "lead_recovery_logs_delete_own"
  on public.lead_recovery_logs for delete
  to authenticated
  using (auth.uid() = user_id);

-- ai_usage_logs
create policy "ai_usage_logs_select_own"
  on public.ai_usage_logs for select
  to authenticated
  using (auth.uid() = user_id);

create policy "ai_usage_logs_insert_own"
  on public.ai_usage_logs for insert
  to authenticated
  with check (auth.uid() = user_id);
