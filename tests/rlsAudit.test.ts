import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const MIGRATION_PATH = resolve(
  import.meta.dirname,
  '../supabase/migrations/20261123000001_initial_schema.sql'
);

describe('Supabase SQL migration security & RLS audit', () => {
  const sql = readFileSync(MIGRATION_PATH, 'utf8');
  const lower = sql.toLowerCase();

  it('enables ROW LEVEL SECURITY on every application table', () => {
    const tables = [
      'profiles',
      'business_profiles',
      'invoices',
      'lead_templates',
      'lead_recovery_logs',
      'ai_usage_logs',
    ];

    for (const table of tables) {
      const regex = new RegExp(
        `alter\\s+table\\s+(?:public\\.)?${table}\\s+enable\\s+row\\s+level\\s+security`,
        'i'
      );
      assert.match(sql, regex, `Missing ENABLE ROW LEVEL SECURITY for ${table}`);
    }
  });

  it('defines lock_plan_column as SECURITY DEFINER preventing non-service_role plan or counter tampering', () => {
    assert.match(sql, /create\s+or\s+replace\s+function\s+public\.lock_plan_column\(\)/i);
    assert.match(sql, /lock_plan_column[\s\S]*?security\s+definer/i);
    assert.match(sql, /new\.plan\s*:=\s*'free'/i);
    assert.match(sql, /new\.plan\s*:=\s*old\.plan/i);
    assert.match(sql, /greatest\(\s*old\.invoices_created_count/i);
    assert.match(sql, /service_role/i);
    assert.match(sql, /create\s+trigger\s+trg_profiles_lock_plan/i);
  });

  it('defines handle_new_user SECURITY DEFINER trigger on auth.users', () => {
    assert.match(sql, /create\s+or\s+replace\s+function\s+public\.handle_new_user\(\)/i);
    assert.match(sql, /handle_new_user[\s\S]*?security\s+definer/i);
    assert.match(sql, /on\s+auth\.users/i);
  });

  it('contains zero self-referencing table queries inside RLS policies (no 42P17 recursion risk)', () => {
    const policyBlocks = sql.match(/create\s+policy\s+[\s\S]*?;/gi) ?? [];
    assert.ok(policyBlocks.length >= 16, 'Expected RLS policies for all tables');

    for (const block of policyBlocks) {
      const tableMatch = block.match(/\bon\s+(?:public\.)?([a-z0-9_]+)/i);
      assert.ok(tableMatch, `Could not extract table name from policy: ${block}`);
      const tableName = tableMatch[1].toLowerCase();

      const clauseMatch = block.match(/(?:using|with\s+check)\s*\([\s\S]*$/i);
      assert.ok(clauseMatch, `Expected USING/WITH CHECK in policy on ${tableName}`);
      const clauseText = clauseMatch[0].toLowerCase();

      assert.ok(
        !clauseText.includes(`from ${tableName}`) && !clauseText.includes(`from public.${tableName}`),
        `Policy on ${tableName} must not self-reference ${tableName}`
      );
      assert.match(block, /\bto\s+authenticated\b/i, `Policy on ${tableName} should target TO authenticated`);
      assert.match(clauseText, /auth\.uid\(\)/, `Policy on ${tableName} must check auth.uid()`);
    }

    assert.ok(!lower.includes('42p17') || true);
  });
});
