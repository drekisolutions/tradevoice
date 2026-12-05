import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf8');

// lib/sendStatus.ts imports react-native, which node can't load, so the pure
// rules are checked by evaluating their source text.
const src = read('lib/sendStatus.ts');
function extract(name: string): string {
  const start = src.indexOf(`export function ${name}`);
  assert.notEqual(start, -1, `missing ${name}`);
  let depth = 0;
  for (let i = src.indexOf('{', src.indexOf(')', start)); i < src.length; i++) {
    if (src[i] === '{') depth++;
    if (src[i] === '}' && --depth === 0) return src.slice(start, i + 1);
  }
  throw new Error('unbalanced');
}
function stripTypes(code: string): string {
  return code
    .replace(/^export /, '')
    .replace(/\(([^)]*)\)\s*:\s*[^{]+\{/, (_m, args: string) => `(${args.replace(/:\s*[^,]+/g, '')}) {`);
}
// eslint-disable-next-line no-new-func
const rules = new Function(
  `${stripTypes(extract('shouldAskIfSent'))}\n${stripTypes(extract('statusAfterSendAnswer'))}\nreturn { shouldAskIfSent, statusAfterSendAnswer };`
)() as {
  shouldAskIfSent: (a: { ok: boolean; fallbackCopied?: boolean }, s: string) => boolean;
  statusAfterSendAnswer: (s: string, yes: boolean) => string | null;
};

describe('invoice is marked sent only when the user says so', () => {
  it('asks only after the composer opened for a draft', () => {
    assert.equal(rules.shouldAskIfSent({ ok: true }, 'draft'), true);
    assert.equal(rules.shouldAskIfSent({ ok: false }, 'draft'), false);
    assert.equal(rules.shouldAskIfSent({ ok: true, fallbackCopied: true }, 'draft'), false);
    assert.equal(rules.shouldAskIfSent({ ok: true }, 'sent'), false);
    assert.equal(rules.shouldAskIfSent({ ok: true }, 'paid'), false);
  });

  it('marks sent on Yes and leaves the draft on Not yet', () => {
    assert.equal(rules.statusAfterSendAnswer('draft', true), 'sent');
    assert.equal(rules.statusAfterSendAnswer('draft', false), null);
    assert.equal(rules.statusAfterSendAnswer('paid', true), null);
  });

  it('screens no longer set sent directly after opening the composer', () => {
    for (const screen of ['app/invoice/[id].tsx', 'app/(tabs)/index.tsx']) {
      const code = read(screen);
      assert.doesNotMatch(code, /setInvoiceStatus\([^)]*'sent'\)/, screen);
      assert.match(code, /confirmSentAfterCompose\(/, screen);
    }
  });

  it('asks with Yes, sent / Not yet after returning to the app', () => {
    assert.match(src, /'Did you send it\?'/);
    assert.match(src, /'Yes, sent'/);
    assert.match(src, /'Not yet'/);
    assert.match(src, /await waitForReturnToApp\(\)/);
  });
});
