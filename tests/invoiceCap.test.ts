import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { classifyInvoiceWriteError, serverAllowsInvoiceInsert } from '../lib/invoiceLimit.ts';

const ROOT = resolve(import.meta.dirname, '..');
const migration = readFileSync(
  resolve(ROOT, 'supabase/migrations/20261205000005_server_free_invoice_cap.sql'),
  'utf8'
);
const store = readFileSync(resolve(ROOT, 'store/useTradeVoiceStore.ts'), 'utf8');

const now = new Date('2026-12-05T12:00:00Z');
const base = { plan: 'free', planExpiresAt: null, usedCount: 0, limit: 2, invoiceAlreadyExists: false, now };

describe('server free invoice cap rule', () => {
  it('allows the first two invoices on free and blocks the third', () => {
    assert.equal(serverAllowsInvoiceInsert({ ...base, usedCount: 0 }), true);
    assert.equal(serverAllowsInvoiceInsert({ ...base, usedCount: 1 }), true);
    assert.equal(serverAllowsInvoiceInsert({ ...base, usedCount: 2 }), false);
  });

  it('always allows edits of an existing invoice', () => {
    assert.equal(serverAllowsInvoiceInsert({ ...base, usedCount: 9, invoiceAlreadyExists: true }), true);
  });

  it('allows Pro with no end date or a future end date, blocks a lapsed grant', () => {
    assert.equal(serverAllowsInvoiceInsert({ ...base, plan: 'premium', usedCount: 9 }), true);
    assert.equal(
      serverAllowsInvoiceInsert({ ...base, plan: 'premium', planExpiresAt: '2026-12-06T00:00:00Z', usedCount: 9 }),
      true
    );
    assert.equal(
      serverAllowsInvoiceInsert({ ...base, plan: 'premium', planExpiresAt: '2026-12-05T11:00:00Z', usedCount: 9 }),
      false
    );
  });
});

describe('classifyInvoiceWriteError', () => {
  it('spots the server limit error', () => {
    assert.equal(classifyInvoiceWriteError(null), 'ok');
    assert.equal(classifyInvoiceWriteError({ code: 'P0001', message: 'WV_FREE_LIMIT' }), 'free_limit');
    assert.equal(classifyInvoiceWriteError({ code: 'P0001', message: 'other' }), 'error');
    assert.equal(classifyInvoiceWriteError({ code: '42501', message: 'WV_FREE_LIMIT' }), 'error');
  });
});

describe('server cap migration', () => {
  it('adds a before-insert trigger that skips existing ids and raises WV_FREE_LIMIT', () => {
    assert.match(migration, /before\s+insert\s+on\s+public\.invoices/i);
    assert.match(migration, /exists\s*\(\s*select\s+1\s+from\s+public\.invoices\s+i\s+where\s+i\.id\s*=\s*new\.id/i);
    assert.match(migration, /raise\s+exception\s+'WV_FREE_LIMIT'[\s\S]*?errcode\s*=\s*'P0001'/i);
    assert.match(migration, /plan_expires_at\s+is\s+null\s+or\s+p\.plan_expires_at\s*>\s*now\(\)/i);
  });

  it('reads the limit from app_config and keeps usage in a table clients cannot touch', () => {
    assert.match(migration, /'free_invoice_limit',\s*'2'::jsonb/i);
    assert.match(migration, /alter\s+table\s+public\.invoice_allowance_usage\s+enable\s+row\s+level\s+security/i);
    assert.match(migration, /alter\s+table\s+public\.app_config\s+enable\s+row\s+level\s+security/i);
    assert.doesNotMatch(migration, /create\s+policy/i);
  });

  it('serializes parallel inserts with a row lock', () => {
    assert.match(migration, /for\s+update/i);
  });
});

describe('app reacts to the server limit', () => {
  it('raises the local count to the limit when the server refuses a new invoice', () => {
    assert.match(store, /upsertCloudInvoiceResult\(state\.userId,\s*invoice\)/);
    assert.match(store, /result\s*!==\s*'free_limit'/);
    assert.match(store, /Math\.max\(s\.invoicesCreatedCount,\s*FREE_INVOICE_LIMIT\)/);
  });
});
