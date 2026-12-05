# Tester Pro grants

Named testers get Pro on the account they create in the app. The grant has an end time. The phone reads that end time on the next launch or sign-in, and a database job also sets the account back to free.

Pro does not come from the public signup form. `beta-intake` only stores the email. `upgrade_beta_tester_profile` returns 0. A new account is free unless an admin runs `grant_tester_pro` or RevenueCat reports an active subscription.

Run these statements in the Supabase SQL editor for the `tradevoice` project. That session runs as `postgres`. Do not put the service-role key in the app.

Before applying the migration, open Integrations → Cron and enable it. The migration schedules `expire-workvoice-tester-grants` at the end. If that step fails, Postgres rolls the whole migration back, including the close of the public Pro grant.

## Add a tester

1. The tester creates an account in the app (onboarding step 3, or Settings → Create account) and signs in on the phone they will use. iPhone testers do this inside the Home Screen app, not only in Safari.
2. In Supabase → Authentication → Users, confirm that email exists and shows a **Confirmed** date. The tester must tap the link in their signup email first.
3. Grant Pro until the end of the test. Use a timestamp with a timezone:

```sql
select public.grant_tester_pro(
  p_email => 'sam@example.com',
  p_ends_at => timestamptz '2026-12-31 23:59:00+00',
  p_note => 'closed test wave 1',
  p_granted_by => 'brett'
);
```

`applied_to_profile: true` means the account is Pro until `ends_at`. The tester sees it the next time the app launches or they pull Sync Now.

If the result says `left_existing_paid_plan`, the account already has Play Pro or a manual grant with no end date. The row is still saved in `tester_grants`, and the paid plan is left alone.

The function refuses an unknown email. There is no grant-by-email before the account exists, so a stranger cannot register that address and collect the grant.

It also refuses an account that has not confirmed its email (error: `has not confirmed its email yet`). Without that check, someone who signed up first with the tester's address could collect the grant without owning the inbox. If several accounts share the address, the newest confirmed one gets it. This only protects anything while **Authentication → Sign In / Providers → Email → Confirm email** is ON in Supabase.

## See current grants

```sql
select
  g.email,
  g.starts_at,
  g.ends_at,
  g.revoked_at,
  g.granted_by,
  g.note,
  p.plan,
  p.plan_source,
  p.plan_expires_at
from public.tester_grants g
left join public.profiles p on p.id = g.user_id
order by g.created_at desc;
```

## Extend or change the end date

Run `grant_tester_pro` again with the new `ends_at`. The open grant is marked superseded and a new row is added. The profile end time becomes the new timestamp.

## End early

```sql
select public.revoke_tester_pro(
  p_email => 'sam@example.com',
  p_note => 'ended early'
);
```

`profile_downgraded: true` means the account is free now. A Play subscription (`plan_source = revenuecat`) is not downgraded. The phone drops tester Pro on the next launch or sign-in. Sign-out drops it immediately, unless Google Play still has an active entitlement.

## Automatic end

`expire-workvoice-tester-grants` runs every 15 minutes and sets `plan = free` where `plan_source = tester_grant` and `plan_expires_at` is in the past. It does not touch RevenueCat or admin plans.

The app does not wait for that job. On launch it treats a reached `plan_expires_at` as free. After `parse-voice-invoice` is redeployed, AI parsing does the same. Until that redeploy, the 15-minute job is what stops AI parsing.

## What the tester has to do

Create the account and sign in on each phone. The onboarding account step is the main prompt. They can skip it, and the voice screen keeps a banner until they sign in. Skipping leaves them on the 2-invoice limit. A hard sign-in wall was not added, so they can still try dictation before the confirmation email arrives.

iPhone install link for in-app browsers: `https://workvoice.dreki-solutions.ai/?install=ios`
