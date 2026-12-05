-- Server-enforced free invoice cap.
--
-- Until now the 2-invoice limit lived only in the app (store createInvoice).
-- Editing local storage or calling the REST API directly skipped it, because
-- RLS invoices_insert_own only checks auth.uid() = user_id.
--
-- This adds a BEFORE INSERT trigger on public.invoices. A user who is not
-- effectively Pro (plan = 'premium' and plan_expires_at null or in the future)
-- cannot insert a new invoice once their server-side count reaches the limit.
-- The error is P0001 with message WV_FREE_LIMIT so the app can open the paywall.
--
-- The count lives in invoice_allowance_usage, which only this trigger writes.
-- profiles.invoices_created_count is client-writable (upward only), so it is
-- raised to match but not trusted for the check.
--
-- PostgREST upsert is INSERT ... ON CONFLICT, so BEFORE INSERT fires on edits
-- too. The trigger skips rows whose id already exists.

create table if not exists public.app_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.app_config enable row level security;
-- No policies: clients cannot read or write it. Change values in the SQL editor.

insert into public.app_config (key, value)
values ('free_invoice_limit', '2'::jsonb)
on conflict (key) do nothing;

create table if not exists public.invoice_allowance_usage (
  user_id uuid primary key references auth.users (id) on delete cascade,
  inserted_count integer not null default 0 check (inserted_count >= 0),
  updated_at timestamptz not null default now()
);

alter table public.invoice_allowance_usage enable row level security;
-- No policies: only the security definer trigger below writes it.

-- Backfill: the larger of current invoice rows and the app-reported count.
-- Users can delete invoices, so rows alone can undercount; the app count is
-- client-written but can only go up. From here on, deleting an invoice does
-- not lower inserted_count, so delete-and-recreate does not reset the cap.
insert into public.invoice_allowance_usage (user_id, inserted_count)
select u.user_id, greatest(u.rows_count, coalesce(p.invoices_created_count, 0))
from (
  select user_id, count(*)::int as rows_count
  from public.invoices
  group by user_id
) u
left join public.profiles p on p.id = u.user_id
on conflict (user_id) do update
  set inserted_count = greatest(public.invoice_allowance_usage.inserted_count, excluded.inserted_count),
      updated_at = now();

create or replace function public.enforce_free_invoice_cap()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  jwt_role text := coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );
  lim integer;
  used integer;
  is_pro boolean;
begin
  -- Admin and server inserts are not capped or counted.
  if jwt_role = 'service_role' then
    return new;
  end if;

  -- Upsert of an existing invoice (edit, status change, re-sync).
  if exists (select 1 from public.invoices i where i.id = new.id) then
    return new;
  end if;

  select coalesce((value #>> '{}')::int, 2) into lim
  from public.app_config
  where key = 'free_invoice_limit';
  lim := coalesce(lim, 2);

  insert into public.invoice_allowance_usage (user_id)
  values (new.user_id)
  on conflict (user_id) do nothing;

  -- Row lock serializes parallel inserts from the same user.
  select inserted_count into used
  from public.invoice_allowance_usage
  where user_id = new.user_id
  for update;

  select coalesce(
    p.plan = 'premium' and (p.plan_expires_at is null or p.plan_expires_at > now()),
    false
  )
  into is_pro
  from public.profiles p
  where p.id = new.user_id;
  is_pro := coalesce(is_pro, false);

  if not is_pro and used >= lim then
    raise exception 'WV_FREE_LIMIT'
      using errcode = 'P0001',
            detail = format('Free limit of %s invoices reached.', lim),
            hint = 'Upgrade to Pro to create more invoices.';
  end if;

  update public.invoice_allowance_usage
  set inserted_count = used + 1,
      updated_at = now()
  where user_id = new.user_id;

  update public.profiles
  set invoices_created_count = greatest(invoices_created_count, used + 1)
  where id = new.user_id;

  return new;
end;
$$;

revoke all on function public.enforce_free_invoice_cap() from public, anon, authenticated;

drop trigger if exists invoices_enforce_free_cap on public.invoices;
create trigger invoices_enforce_free_cap
  before insert on public.invoices
  for each row execute function public.enforce_free_invoice_cap();
