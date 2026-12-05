import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');

function read(relPath: string): string {
  return readFileSync(resolve(ROOT, relPath), 'utf8');
}

const migration = read(
  'supabase/migrations/20261203000003_close_beta_pro_and_tester_grants.sql'
);

function functionBody(sql: string, name: string): string {
  const marker = new RegExp(
    `create\\s+or\\s+replace\\s+function\\s+public\\.${name}\\b`,
    'i'
  );
  const start = sql.search(marker);
  assert.notEqual(start, -1, `missing function ${name}`);
  const next = sql.slice(start + 1).search(/create\s+or\s+replace\s+function\s+public\./i);
  return next === -1 ? sql.slice(start) : sql.slice(start, start + 1 + next);
}

describe('public Pro grant is closed', () => {
  const lock = functionBody(migration, 'lock_plan_column');
  const handle = functionBody(migration, 'handle_new_user');
  const upgrade = functionBody(migration, 'upgrade_beta_tester_profile');

  it('stops matching beta_testers emails to premium', () => {
    assert.doesNotMatch(lock, /beta_testers/i);
    assert.doesNotMatch(handle, /beta_testers/i);
    assert.match(lock, /new\.plan\s*:=\s*'free'/i);
    assert.match(lock, /new\.plan\s*:=\s*old\.plan/i);
    assert.match(lock, /new\.plan_expires_at\s*:=\s*old\.plan_expires_at/i);
    assert.match(lock, /new\.plan_source\s*:=\s*old\.plan_source/i);
  });

  it('makes upgrade_beta_tester_profile a no-op still callable by service_role', () => {
    assert.match(upgrade, /return\s+0\s*;/);
    assert.doesNotMatch(upgrade, /update\s+public\.profiles/i);
    assert.match(
      migration,
      /grant\s+execute\s+on\s+function\s+public\.upgrade_beta_tester_profile\(text\)\s+to\s+service_role/i
    );
  });

  it('removes the Pro upgrade from the beta-intake function source', () => {
    const source = read('supabase/functions/beta-intake/index.ts');
    assert.doesNotMatch(source, /upgrade_beta_tester_profile/);
  });
});

describe('named tester grants', () => {
  it('stores an audit row the client cannot read or write', () => {
    assert.match(
      migration,
      /alter\s+table\s+public\.tester_grants\s+enable\s+row\s+level\s+security/i
    );
    assert.doesNotMatch(
      migration,
      /create\s+policy[\s\S]*tester_grants/i
    );
    assert.match(
      migration,
      /revoke\s+all\s+on\s+table\s+public\.tester_grants\s+from\s+public,\s*anon,\s*authenticated/i
    );
  });

  it('grants and revokes only for service_role, and refuses anon and authenticated', () => {
    for (const name of ['grant_tester_pro', 'revoke_tester_pro', 'expire_tester_grants']) {
      const body = functionBody(migration, name);
      assert.match(body, /jwt_role\s+in\s+\('anon',\s*'authenticated'\)/i);
      assert.match(body, /security\s+definer/i);
    }
    assert.match(
      migration,
      /revoke\s+all\s+on\s+function\s+public\.grant_tester_pro\(text,\s*timestamptz,\s*text,\s*text\)\s+from\s+public,\s*anon,\s*authenticated/i
    );
    assert.match(
      migration,
      /grant\s+execute\s+on\s+function\s+public\.grant_tester_pro\(text,\s*timestamptz,\s*text,\s*text\)\s+to\s+service_role/i
    );
  });

  it('requires an existing account and does not overwrite a paid plan', () => {
    const grant = functionBody(migration, 'grant_tester_pro');
    assert.match(grant, /no workvoice account/i);
    assert.match(grant, /left_existing_paid_plan/);
    assert.match(grant, /plan_source\s+in\s+\('revenuecat',\s*'admin'\)/i);
    assert.match(grant, /p_ends_at\s*<=\s*now\(\)/i);
  });

  it('expires only tester_grant rows whose end time has been reached', () => {
    const expire = functionBody(migration, 'expire_tester_grants');
    assert.match(expire, /plan_source\s*=\s*'tester_grant'/i);
    assert.match(expire, /plan_expires_at\s*<=\s*now\(\)/i);
    assert.match(expire, /set\s+plan\s*=\s*'free'/i);
    assert.match(
      migration,
      /cron\.schedule\(\s*'expire-workvoice-tester-grants',\s*'\*\/15 \* \* \* \*'/i
    );
  });

  it('ends a tester grant immediately on revoke without touching other plan sources', () => {
    const revoke = functionBody(migration, 'revoke_tester_pro');
    assert.match(revoke, /revoked_at\s*=\s*now\(\)/i);
    assert.match(revoke, /plan_source\s*=\s*'tester_grant'/i);
    assert.match(revoke, /set\s+plan\s*=\s*'free'/i);
  });
});

describe('server readers honor plan_expires_at', () => {
  it('parse-voice-invoice treats a reached expiry as free', () => {
    const source = read('supabase/functions/parse-voice-invoice/index.ts');
    assert.match(source, /plan_expires_at/);
    assert.match(source, /expiresAt <= Date\.now\(\)/);
  });

  it('the RevenueCat webhook marks paid plans and restores an open tester grant on expiration', () => {
    const source = read('supabase/functions/revenuecat-webhook/index.ts');
    assert.match(source, /plan_source:\s*'revenuecat'/);
    assert.match(source, /plan_source:\s*'tester_grant'/);
    assert.match(source, /tester_grants/);
  });
});

describe('tester grants need a confirmed email', () => {
  const confirmed = read(
    'supabase/migrations/20261205000004_tester_grant_requires_confirmed_email.sql'
  );
  const grant = functionBody(confirmed, 'grant_tester_pro');

  it('matches only accounts whose email is confirmed', () => {
    assert.match(grant, /u\.email_confirmed_at\s+is\s+not\s+null/i);
  });

  it('refuses an unconfirmed account with a clear error', () => {
    assert.match(grant, /has not confirmed its email yet/i);
  });

  it('keeps the service_role-only gate and the paid-plan guard', () => {
    assert.match(grant, /security\s+definer/i);
    assert.match(grant, /service_role only/i);
    assert.match(grant, /left_existing_paid_plan/i);
  });
});
