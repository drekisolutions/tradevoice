import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  DEFAULT_ANNUAL_USD,
  DEFAULT_MONTHLY_USD,
  formatUsd,
  parsePriceUsd,
} from '../lib/pricing.ts';

const ROOT = resolve(import.meta.dirname, '..');

describe('fallback prices', () => {
  it('defaults render exactly the text the app showed before', () => {
    assert.equal(formatUsd(DEFAULT_ANNUAL_USD, true), '$129.00');
    assert.equal(formatUsd(DEFAULT_ANNUAL_USD), '$129');
    assert.equal(formatUsd(DEFAULT_MONTHLY_USD), '$14.99');
  });

  it('renders the $12.99 / $109.99 option when set', () => {
    const monthly = parsePriceUsd('12.99', DEFAULT_MONTHLY_USD);
    const annual = parsePriceUsd('$109.99', DEFAULT_ANNUAL_USD);
    assert.equal(formatUsd(monthly), '$12.99');
    assert.equal(formatUsd(annual, true), '$109.99');
  });

  it('ignores empty or bad values', () => {
    assert.equal(parsePriceUsd(undefined, 14.99), 14.99);
    assert.equal(parsePriceUsd('', 14.99), 14.99);
    assert.equal(parsePriceUsd('abc', 14.99), 14.99);
    assert.equal(parsePriceUsd('0', 14.99), 14.99);
    assert.equal(parsePriceUsd('-5', 14.99), 14.99);
  });

  it('only the Android plan cards use the configured price', () => {
    const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf8');
    const upgrade = read('app/upgrade.tsx');
    assert.match(upgrade, /from '\.\.\/lib\/pricing'/);
    assert.doesNotMatch(upgrade, /\$(129|14\.99|10\.75|12\.99|109\.99)/);
    // Every price render sits after the Android gate that opens the plan cards.
    const gate = upgrade.search(/\{storeBillingAvailable \? \(\s*<>\s*<View style=\{styles\.plansStack\}>/);
    assert.ok(gate > 0, 'Android plan-card gate not found');
    for (const m of upgrade.matchAll(/\{(annual|monthly)PriceDisplay\}/g)) {
      assert.ok(m.index! > gate, `${m[0]} renders outside the Android plan cards`);
    }
    // Onboarding, terms and settings stay price-free and do not use the setting.
    for (const p of ['app/onboarding.tsx', 'app/terms.tsx', 'app/(tabs)/settings.tsx']) {
      const code = read(p);
      assert.doesNotMatch(code, /lib\/pricing/, p);
      assert.doesNotMatch(code, /\$\d/, p);
    }
  });
});
